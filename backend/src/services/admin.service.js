import fs from "node:fs/promises";
import path from "node:path";
import config from "../config/index.js";
import ApiError from "../utils/ApiError.js";
import { asText } from "../utils/text.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { nowIso } from "../utils/time.js";

/**
 * 管理后台服务。
 *
 * 三条设计原则：
 * 1. 管理员与学生账号物理隔离（admins 集合 + token 里的 role=ADMIN）。
 * 2. 高危操作（删除）先落一份备份到 backups/，再真删 —— 产品上是“彻底删除”，
 *    运维层面留一条命，误删可以在服务器上找回。
 * 3. 任何改动数据的动作都写一条 adminLogs，后台能看到“谁在什么时候删了什么”。
 */

const CONTENT_TYPES = Object.freeze({
  SKILL: "SKILL",
  DEMAND: "DEMAND",
  PROJECT: "PROJECT",
  REVIEW: "REVIEW",
});

/** 把 bcrypt 摘要收成 $2b$10$WjIr… 这种片段，既能证明“确实加密”，又不把凭据整串摊在页面上。 */
function maskHash(hash) {
  if (!hash) return null;
  const text = String(hash);
  return `${text.slice(0, 12)}…`;
}

function normalizePagination({ page = 1, pageSize = 20 } = {}, maxSize = 50) {
  const size = Math.min(Math.max(Number(pageSize) || 20, 1), maxSize);
  const current = Math.max(Number(page) || 1, 1);
  return { page: current, pageSize: size, start: (current - 1) * size };
}

function startOfToday() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function timestamp(value) {
  const time = new Date(value ?? 0).getTime();
  return Number.isFinite(time) ? time : 0;
}

/** 统一删除：BaseRepository 有 deleteWhere，复合主键表只有 store.mutate。 */
async function removeMatching(repository, predicate) {
  if (typeof repository?.deleteWhere === "function") {
    return repository.deleteWhere(predicate);
  }
  return repository.store.mutate((rows) => {
    let removed = 0;
    for (let index = rows.length - 1; index >= 0; index -= 1) {
      if (predicate(rows[index])) {
        rows.splice(index, 1);
        removed += 1;
      }
    }
    return removed;
  });
}

function uniqueIds(list) {
  return [...new Set(list.filter(Boolean))];
}

export function createAdminService({
  repositories,
  tokenService,
  reportService,
  banService,
  notificationService,
}) {
  const {
    adminRepository,
    adminLogRepository,
    userRepository,
    profileRepository,
    verificationRepository,
    revocationRepository,
    skillRepository,
    skillTagLinkRepository,
    skillWorkRepository,
    demandRepository,
    demandRequirementRepository,
    demandApplicationRepository,
    projectRepository,
    projectRoleRepository,
    projectMemberRepository,
    projectApplicationRepository,
    conversationRepository,
    conversationMemberRepository,
    messageRepository,
    favoriteRepository,
    reviewRepository,
    notificationRepository,
    reportRepository,
    banRepository,
  } = repositories;

  async function writeLog({ action, admin, targetType, targetId, targetLabel, detail, ip }) {
    return adminLogRepository.insert({
      adminId: admin?.id ?? null,
      adminAccount: admin?.account ?? null,
      action,
      targetType: targetType ?? null,
      targetId: targetId ?? null,
      targetLabel: targetLabel ?? null,
      detail: detail ?? null,
      ip: ip ?? null,
      createdAt: nowIso(),
    });
  }

  /** 把即将删除的行按集合落盘，文件名带时间戳，服务器上可直接翻。 */
  async function backupSnapshot(tag, groups, meta) {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const dir = path.join(config.backendRoot, "backups", `admin-${tag}-${stamp}`);
    await fs.mkdir(dir, { recursive: true });

    let rowCount = 0;
    for (const [name, rows] of Object.entries(groups)) {
      if (!Array.isArray(rows) || rows.length === 0) continue;
      rowCount += rows.length;
      await fs.writeFile(path.join(dir, `${name}.json`), JSON.stringify(rows, null, 2), "utf8");
    }

    await fs.writeFile(
      path.join(dir, "_meta.json"),
      JSON.stringify({ ...meta, createdAt: nowIso(), rowCount, collections: Object.keys(groups) }, null, 2),
      "utf8"
    );

    return { dir, rowCount, stamp };
  }

  /** 首次启动时创建默认管理员；已存在则什么都不做。 */
  async function ensureDefaultAdmin() {
    const existing = await adminRepository.countAll();
    if (existing > 0) return { created: false };

    const account = asText(config.admin?.initAccount) || "admin";
    const password = String(config.admin?.initPassword || "SkillLink@2026");

    const admin = await adminRepository.insert({
      account,
      name: "超级管理员",
      passwordHash: await hashPassword(password),
      status: "ACTIVE",
      lastLoginAt: null,
    });

    return { created: true, account: admin.account, password };
  }

  function toAdminDto(admin) {
    if (!admin) return null;
    return {
      id: admin.id,
      account: admin.account,
      name: admin.name ?? admin.account,
      status: admin.status,
      lastLoginAt: admin.lastLoginAt ?? null,
      createdAt: admin.createdAt,
    };
  }

  async function login({ account, password, ip }) {
    const accountText = asText(account);
    if (!accountText || !password) {
      throw ApiError.validation("请输入管理员账号和密码", {
        account: accountText ? undefined : "账号不能为空",
        password: password ? undefined : "密码不能为空",
      });
    }

    const admin = await adminRepository.findByAccount(accountText);
    const matched = admin ? await verifyPassword(password, admin.passwordHash) : false;
    if (!admin || !matched) {
      throw ApiError.invalidCredentials("管理员账号或密码不正确");
    }

    await adminRepository.touchLogin(admin.id);
    const token = tokenService.signAdmin(admin);
    await writeLog({
      action: "ADMIN_LOGIN",
      admin,
      targetType: "ADMIN",
      targetId: admin.id,
      targetLabel: admin.account,
      detail: "登录管理后台",
      ip,
    });

    return {
      accessToken: token.accessToken,
      tokenType: token.tokenType,
      expiresIn: token.expiresIn,
      admin: toAdminDto({ ...admin, lastLoginAt: nowIso() }),
    };
  }

  async function logout(auth) {
    const expiresAt = auth?.payload?.exp
      ? new Date(auth.payload.exp * 1000).toISOString()
      : new Date(Date.now() + 8 * 3600 * 1000).toISOString();

    await revocationRepository.revoke({
      jti: auth?.payload?.jti,
      userId: auth?.admin?.id,
      expiresAt,
    });

    return { loggedOut: true };
  }

  async function me(adminId) {
    const admin = await adminRepository.findActiveById(adminId);
    if (!admin) throw ApiError.unauthorized("管理员账号不存在或已停用");
    return toAdminDto(admin);
  }

  async function changePassword(adminId, { currentPassword, newPassword }) {
    const admin = await adminRepository.findActiveById(adminId);
    if (!admin) throw ApiError.unauthorized("管理员账号不存在或已停用");

    const matched = await verifyPassword(String(currentPassword ?? ""), admin.passwordHash);
    if (!matched) {
      throw ApiError.validation("当前密码不正确", { currentPassword: "当前密码不正确" });
    }

    const next = String(newPassword ?? "");
    if (next.length < 8 || next.length > 64) {
      throw ApiError.validation("新密码需为 8-64 个字符", { newPassword: "新密码需 8-64 位" });
    }
    if (!next.trim()) {
      throw ApiError.validation("新密码不能全部是空格", { newPassword: "新密码不能全部是空格" });
    }

    await adminRepository.updateById(admin.id, { passwordHash: await hashPassword(next) });
    await writeLog({
      action: "ADMIN_PASSWORD_CHANGE",
      admin,
      targetType: "ADMIN",
      targetId: admin.id,
      targetLabel: admin.account,
      detail: "修改管理员密码",
    });

    return { updated: true };
  }

  /** 概览页用的一组数字。集合都很小，直接全量读，不做缓存。 */
  async function stats() {
    const [users, profiles, skills, demands, projects, messages, reviews, logs] = await Promise.all([
      userRepository.all(),
      profileRepository.all(),
      skillRepository.all(),
      demandRepository.all(),
      projectRepository.all(),
      messageRepository.all(),
      reviewRepository.all(),
      adminLogRepository.latest(8),
    ]);

    const activeUsers = users.filter((user) => !user.deletedAt);
    const todayStart = startOfToday();
    const profileMap = new Map(profiles.map((profile) => [profile.userId, profile]));
    const [reportStats, banStats] = await Promise.all([
      reportService?.statsForAdmin?.() ?? { total: 0, pending: 0, reviewing: 0, resolved: 0, rejected: 0 },
      banService?.statsForAdmin?.() ?? { total: 0, active: 0, expired: 0, lifted: 0 },
    ]);

    const latestUsers = [...activeUsers]
      .sort((left, right) => timestamp(right.createdAt) - timestamp(left.createdAt))
      .slice(0, 6)
      .map((user) => ({
        id: user.id,
        account: user.account,
        name: profileMap.get(user.id)?.name ?? user.account,
        avatarKey: profileMap.get(user.id)?.avatarKey ?? null,
        school: profileMap.get(user.id)?.school ?? null,
        createdAt: user.createdAt,
        lastLoginAt: user.lastLoginAt ?? null,
      }));

    return {
      users: {
        total: activeUsers.length,
        today: activeUsers.filter((user) => timestamp(user.createdAt) >= todayStart).length,
        activeToday: activeUsers.filter((user) => timestamp(user.lastLoginAt) >= todayStart).length,
      },
      skills: {
        total: skills.filter((skill) => !skill.deletedAt).length,
        hidden: skills.filter((skill) => skill.deletedAt || skill.isVisible === false).length,
      },
      demands: {
        total: demands.filter((demand) => !demand.deletedAt).length,
        open: demands.filter((demand) => !demand.deletedAt && demand.status === "RECRUITING").length,
      },
      projects: {
        total: projects.filter((project) => !project.deletedAt).length,
        recruiting: projects.filter((project) => !project.deletedAt && project.status === "RECRUITING")
          .length,
      },
      messages: { total: messages.filter((message) => !message.deletedAt).length },
      reviews: { total: reviews.filter((review) => review.status === "VISIBLE").length },
      reports: reportStats,
      restrictions: banStats,
      latestUsers,
      recentLogs: logs,
    };
  }

  /** 用户列表：分页 + 关键字 + 状态筛选，附带内容数量。 */
  async function listUsers({ keyword = "", page, pageSize, status = "" } = {}) {
    const [users, profiles, skills, demands, projects, verifications] = await Promise.all([
      userRepository.all(),
      profileRepository.all(),
      skillRepository.all(),
      demandRepository.all(),
      projectRepository.all(),
      verificationRepository.all(),
    ]);

    const profileMap = new Map(profiles.map((profile) => [profile.userId, profile]));
    const verificationMap = new Map(verifications.map((item) => [item.userId, item.status]));

    const countBy = (rows, field) => {
      const map = new Map();
      for (const row of rows) {
        if (row.deletedAt) continue;
        const key = row[field];
        if (!key) continue;
        map.set(key, (map.get(key) ?? 0) + 1);
      }
      return map;
    };
    const skillCount = countBy(skills, "userId");
    const demandCount = countBy(demands, "publisherId");
    const projectCount = countBy(projects, "ownerId");

    const needle = asText(keyword).toLowerCase();
    let list = users.filter((user) => !user.deletedAt);

    if (status) {
      list = list.filter((user) => user.status === status);
    }

    if (needle) {
      list = list.filter((user) => {
        const profile = profileMap.get(user.id);
        return [user.account, profile?.name, profile?.school, profile?.major]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(needle));
      });
    }

    list.sort((left, right) => timestamp(right.createdAt) - timestamp(left.createdAt));

    const { page: current, pageSize: size, start } = normalizePagination({ page, pageSize });
    const slice = list.slice(start, start + size);
    const restrictionMap =
      (await banService?.statusForUsers?.(slice.map((user) => user.id))) ?? {};

    return {
      items: slice.map((user) => {
        const profile = profileMap.get(user.id);
        const restriction = restrictionMap[user.id];
        return {
          id: user.id,
          account: user.account,
          name: profile?.name ?? user.account,
          avatarKey: profile?.avatarKey ?? null,
          avatarUrl: profile?.avatarUrl ?? null,
          school: profile?.school ?? null,
          major: profile?.major ?? null,
          grade: profile?.grade ?? null,
          status: user.status,
          restricted: Boolean(restriction?.restricted),
          restrictedCapabilities: restriction?.capabilities ?? [],
          verificationStatus: verificationMap.get(user.id) ?? "UNVERIFIED",
          createdAt: user.createdAt,
          lastLoginAt: user.lastLoginAt ?? null,
          counts: {
            skills: skillCount.get(user.id) ?? 0,
            demands: demandCount.get(user.id) ?? 0,
            projects: projectCount.get(user.id) ?? 0,
          },
        };
      }),
      total: list.length,
      page: current,
      pageSize: size,
    };
  }

  /** 用户详情：资料 + 密码摘要片段 + 内容清单。 */
  async function getUser(userId) {
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.notFound("用户不存在或已被删除");

    const [profile, verificationStatus, skills, demands, projects, memberships, reviews, favorites] =
      await Promise.all([
        profileRepository.findByUserId(userId),
        verificationRepository.statusOf(userId),
        skillRepository.filter((skill) => skill.userId === userId && !skill.deletedAt),
        demandRepository.filter((demand) => demand.publisherId === userId && !demand.deletedAt),
        projectRepository.filter((project) => project.ownerId === userId && !project.deletedAt),
        conversationMemberRepository.listByUserId(userId),
        reviewRepository.filter(
          (review) => review.reviewerId === userId || review.revieweeId === userId
        ),
        favoriteRepository.filter((favorite) => favorite.userId === userId && !favorite.deletedAt),
      ]);

    const conversationIds = uniqueIds(memberships.map((member) => member.conversationId));
    const messages = conversationIds.length
      ? await messageRepository.filter((message) => conversationIds.includes(message.conversationId))
      : [];
    const restriction = (await banService?.myRestrictions?.(userId)) ?? {
      restricted: false,
      items: [],
      reason: null,
      banId: null,
    };

    return {
      id: user.id,
      account: user.account,
      name: profile?.name ?? user.account,
      avatarKey: profile?.avatarKey ?? null,
      avatarUrl: profile?.avatarUrl ?? null,
      school: profile?.school ?? null,
      major: profile?.major ?? null,
      grade: profile?.grade ?? null,
      bio: profile?.bio ?? null,
      profileVisibility: profile?.profileVisibility ?? "PUBLIC",
      status: user.status,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt ?? null,
      agreementVersion: user.agreementVersion ?? null,
      agreementAcceptedAt: user.agreementAcceptedAt ?? null,
      verificationStatus,
      password: {
        algorithm: "bcrypt",
        // 只给片段：证明密码确实是加密存的，又不把整串摘要摊在页面上
        preview: maskHash(user.passwordHash),
        length: user.passwordHash ? String(user.passwordHash).length : 0,
        note: "bcrypt 为单向哈希，无法还原明文；遗忘密码请使用「重置密码」。",
      },
      counts: {
        skills: skills.length,
        demands: demands.length,
        projects: projects.length,
        conversations: conversationIds.length,
        messages: messages.length,
        reviews: reviews.length,
        favorites: favorites.length,
      },
      skills: skills
        .sort((left, right) => timestamp(right.createdAt) - timestamp(left.createdAt))
        .map((skill) => ({
          id: skill.id,
          title: skill.title,
          status: skill.isVisible === false ? "HIDDEN" : "VISIBLE",
          createdAt: skill.createdAt,
        })),
      demands: demands
        .sort((left, right) => timestamp(right.createdAt) - timestamp(left.createdAt))
        .map((demand) => ({
          id: demand.id,
          title: demand.title,
          status: demand.status,
          createdAt: demand.createdAt,
        })),
      projects: projects
        .sort((left, right) => timestamp(right.createdAt) - timestamp(left.createdAt))
        .map((project) => ({
          id: project.id,
          title: project.title,
          status: project.status,
          createdAt: project.createdAt,
        })),
      reviews: reviews
        .sort((left, right) => timestamp(right.createdAt) - timestamp(left.createdAt))
        .map((review) => ({
          id: review.id,
          direction: review.reviewerId === userId ? "OUT" : "IN",
          rating: review.rating,
          content: review.content ?? null,
          status: review.status,
          targetType: review.targetType,
          targetId: review.targetId,
          createdAt: review.createdAt,
        })),
      restriction: {
        restricted: Boolean(restriction.restricted),
        items: restriction.items ?? [],
        reason: restriction.reason ?? null,
        banId: restriction.banId ?? null,
      },
    };
  }

  async function resetUserPassword(userId, { newPassword, admin, ip }) {
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.notFound("用户不存在或已被删除");

    const next = String(newPassword ?? "");
    if (next.length < 6 || next.length > 32) {
      throw ApiError.validation("新密码需为 6-32 个字符", { newPassword: "新密码需 6-32 位" });
    }
    if (!next.trim()) {
      throw ApiError.validation("新密码不能全部是空格", { newPassword: "新密码不能全部是空格" });
    }

    await userRepository.updateById(user.id, { passwordHash: await hashPassword(next) });
    await writeLog({
      action: "USER_PASSWORD_RESET",
      admin,
      targetType: "USER",
      targetId: user.id,
      targetLabel: user.account,
      detail: "重置用户密码（不记录新密码）",
      ip,
    });

    return { updated: true };
  }

  /**
   * 彻底删除账号。
   *
   * 顺序：先收集 → 备份 → 删子表 → 删主表 → 写日志。
   * 备份失败就直接中止，不允许“没备份就删”。
   */
  async function purgeUser(userId, { confirmAccount, admin, ip }) {
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.notFound("用户不存在或已被删除");

    const expected = String(user.account ?? "").trim().toLowerCase();
    if (String(confirmAccount ?? "").trim().toLowerCase() !== expected) {
      throw ApiError.validation("账号名不一致，已取消删除", {
        confirmAccount: "请输入完整的账号名以确认删除",
      });
    }

    const profile = await profileRepository.findByUserId(userId);
    const skills = await skillRepository.filter((skill) => skill.userId === userId);
    const demands = await demandRepository.filter((demand) => demand.publisherId === userId);
    const projects = await projectRepository.filter((project) => project.ownerId === userId);

    const skillIds = skills.map((skill) => skill.id);
    const demandIds = demands.map((demand) => demand.id);
    const projectIds = projects.map((project) => project.id);

    const [works, tagLinks, requirements, demandApplications, projectApplications, roles, members] =
      await Promise.all([
        skillWorkRepository.filter((work) => skillIds.includes(work.skillId)),
        skillTagLinkRepository.all().then((rows) => rows.filter((link) => skillIds.includes(link.skillId))),
        demandRequirementRepository.filter((item) => demandIds.includes(item.demandId)),
        demandApplicationRepository.filter(
          (item) => demandIds.includes(item.demandId) || item.applicantId === userId
        ),
        projectApplicationRepository.filter(
          (item) => projectIds.includes(item.projectId) || item.applicantId === userId
        ),
        projectRoleRepository.filter((role) => projectIds.includes(role.projectId)),
        projectMemberRepository
          .all()
          .then((rows) => rows.filter((row) => row.userId === userId || projectIds.includes(row.projectId))),
      ]);

    const memberships = await conversationMemberRepository.listByUserId(userId);
    const conversationIds = uniqueIds(memberships.map((member) => member.conversationId));
    const [messages, conversations, favorites, reviews, notifications, verifications, reports, bans] =
      await Promise.all([
        messageRepository.filter(
          (message) => conversationIds.includes(message.conversationId) || message.senderId === userId
        ),
        conversationRepository.filter((conversation) => conversationIds.includes(conversation.id)),
        favoriteRepository.filter(
          (favorite) =>
            favorite.userId === userId ||
            (favorite.targetType === "SKILL" && skillIds.includes(favorite.targetId)) ||
            (favorite.targetType === "DEMAND" && demandIds.includes(favorite.targetId)) ||
            (favorite.targetType === "PROJECT" && projectIds.includes(favorite.targetId)) ||
            (favorite.targetType === "USER" && favorite.targetId === userId)
        ),
        reviewRepository.filter(
          (review) => review.reviewerId === userId || review.revieweeId === userId
        ),
        notificationRepository.filter((notification) => notification.userId === userId),
        verificationRepository.filter((verification) => verification.userId === userId),
        reportRepository.filter(
          (report) =>
            report.reporterId === userId ||
            report.targetOwnerId === userId ||
            (report.targetType === "USER" && report.targetId === userId)
        ),
        banRepository.filter((ban) => ban.userId === userId),
      ]);

    const targetRef = (row) =>
      row.reporterId === userId ||
      row.targetOwnerId === userId ||
      (row.targetType === "USER" && row.targetId === userId);

    const snapshot = {
      users: [user],
      userProfiles: profile ? [profile] : [],
      campusVerifications: verifications,
      skills,
      skillWorks: works,
      skillTagLinks: tagLinks,
      demands,
      demandRequirements: requirements,
      demandApplications,
      projects,
      projectRoles: roles,
      projectMembers: members,
      projectApplications,
      conversations,
      conversationMembers: memberships,
      messages,
      favorites,
      reviews,
      notifications,
      reports,
      userBans: bans,
    };

    const backup = await backupSnapshot("purge-user", snapshot, {
      action: "PURGE_USER",
      userId,
      account: user.account,
      adminAccount: admin?.account ?? null,
    });

    const removed = {};
    // 子表先删，避免删完主表后找不到关联
    removed.skillWorks = await removeMatching(skillWorkRepository, (row) => skillIds.includes(row.skillId));
    removed.skillTagLinks = await removeMatching(skillTagLinkRepository, (row) =>
      skillIds.includes(row.skillId)
    );
    removed.skills = await removeMatching(skillRepository, (row) => row.userId === userId);
    removed.demandRequirements = await removeMatching(demandRequirementRepository, (row) =>
      demandIds.includes(row.demandId)
    );
    removed.demandApplications = await removeMatching(
      demandApplicationRepository,
      (row) => demandIds.includes(row.demandId) || row.applicantId === userId
    );
    removed.demands = await removeMatching(demandRepository, (row) => row.publisherId === userId);
    removed.projectApplications = await removeMatching(
      projectApplicationRepository,
      (row) => projectIds.includes(row.projectId) || row.applicantId === userId
    );
    removed.projectRoles = await removeMatching(projectRoleRepository, (row) =>
      projectIds.includes(row.projectId)
    );
    removed.projectMembers = await removeMatching(
      projectMemberRepository,
      (row) => row.userId === userId || projectIds.includes(row.projectId)
    );
    removed.projects = await removeMatching(projectRepository, (row) => row.ownerId === userId);
    removed.messages = await removeMatching(
      messageRepository,
      (row) => conversationIds.includes(row.conversationId) || row.senderId === userId
    );
    removed.conversationMembers = await removeMatching(conversationMemberRepository, (row) =>
      conversationIds.includes(row.conversationId)
    );
    removed.conversations = await removeMatching(conversationRepository, (row) =>
      conversationIds.includes(row.id)
    );
    removed.favorites = await removeMatching(
      favoriteRepository,
      (row) =>
        row.userId === userId ||
        (row.targetType === "SKILL" && skillIds.includes(row.targetId)) ||
        (row.targetType === "DEMAND" && demandIds.includes(row.targetId)) ||
        (row.targetType === "PROJECT" && projectIds.includes(row.targetId)) ||
        (row.targetType === "USER" && row.targetId === userId)
    );
    removed.reviews = await removeMatching(
      reviewRepository,
      (row) => row.reviewerId === userId || row.revieweeId === userId
    );
    removed.notifications = await removeMatching(notificationRepository, (row) => row.userId === userId);
    removed.reports = await removeMatching(reportRepository, targetRef);
    removed.userBans = await removeMatching(banRepository, (row) => row.userId === userId);
    removed.campusVerifications = await removeMatching(verificationRepository, (row) =>
      row.userId === userId
    );
    removed.userProfiles = await removeMatching(profileRepository, (row) => row.userId === userId);
    await userRepository.hardDeleteById(userId);
    removed.users = 1;

    const totalRows = Object.values(removed).reduce((sum, value) => sum + Number(value || 0), 0);

    await writeLog({
      action: "USER_PURGE",
      admin,
      targetType: "USER",
      targetId: userId,
      targetLabel: `${user.account}${profile?.name ? ` / ${profile.name}` : ""}`,
      detail: `彻底删除账号，清理 ${totalRows} 条记录；备份：${path.basename(backup.dir)}`,
      ip,
    });

    return {
      deleted: true,
      account: user.account,
      removed,
      totalRows,
      backupPath: backup.dir,
    };
  }

  /** 跨用户的内容总览，可按类型与关键字筛选。 */
  async function listContent({ type = "SKILL", keyword = "", page, pageSize } = {}) {
    const contentType = CONTENT_TYPES[String(type).toUpperCase()] ?? CONTENT_TYPES.SKILL;
    const needle = asText(keyword).toLowerCase();

    const [users, profiles, rows] = await Promise.all([
      userRepository.all(),
      profileRepository.all(),
      contentType === CONTENT_TYPES.SKILL
        ? skillRepository.all()
        : contentType === CONTENT_TYPES.DEMAND
          ? demandRepository.all()
          : contentType === CONTENT_TYPES.REVIEW
            ? reviewRepository.all()
            : projectRepository.all(),
    ]);

    const userMap = new Map(users.map((user) => [user.id, user]));
    const profileMap = new Map(profiles.map((profile) => [profile.userId, profile]));

    const ownerIdOf = (row) =>
      contentType === CONTENT_TYPES.SKILL
        ? row.userId
        : contentType === CONTENT_TYPES.DEMAND
          ? row.publisherId
          : contentType === CONTENT_TYPES.REVIEW
            ? row.reviewerId
            : row.ownerId;

    const titleOf = (row) =>
      contentType === CONTENT_TYPES.REVIEW
        ? asText(row.content).slice(0, 40) || `${row.rating} 星评价`
        : row.title ?? "(未命名)";

    const statusOf = (row) =>
      contentType === CONTENT_TYPES.REVIEW
        ? row.status
        : row.status ?? (row.isVisible === false ? "HIDDEN" : null);

    let list = rows.filter((row) => !row.deletedAt);
    if (needle) {
      list = list.filter((row) => {
        const ownerId = ownerIdOf(row);
        const profile = profileMap.get(ownerId);
        return [titleOf(row), userMap.get(ownerId)?.account, profile?.name]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(needle));
      });
    }

    list.sort((left, right) => timestamp(right.createdAt) - timestamp(left.createdAt));

    const { page: current, pageSize: size, start } = normalizePagination({ page, pageSize });
    const slice = list.slice(start, start + size);

    return {
      type: contentType,
      items: slice.map((row) => {
        const ownerId = ownerIdOf(row);
        const profile = profileMap.get(ownerId);
        return {
          id: row.id,
          title: titleOf(row),
          status: statusOf(row),
          createdAt: row.createdAt,
          ownerId,
          ownerAccount: userMap.get(ownerId)?.account ?? "(已注销)",
          ownerName: profile?.name ?? userMap.get(ownerId)?.account ?? "(已注销)",
        };
      }),
      total: list.length,
      page: current,
      pageSize: size,
    };
  }

  /** 删除单条内容，连同它的子表与指向它的收藏。 */
  async function deleteContent({ type, id, admin, ip }) {
    const contentType = CONTENT_TYPES[String(type).toUpperCase()];
    if (!contentType) {
      throw ApiError.badRequest("内容类型不正确，只支持 SKILL / DEMAND / PROJECT / REVIEW");
    }

    // 评价走软删并单独留痕，复用 deleteReview，避免两处逻辑分叉
    if (contentType === CONTENT_TYPES.REVIEW) {
      return deleteReview({ id, admin, ip });
    }

    let label = "";

    if (contentType === CONTENT_TYPES.SKILL) {
      const skill = await skillRepository.findById(id);
      if (!skill) throw ApiError.notFound("技能不存在或已被删除");
      label = skill.title;

      const backup = await backupSnapshot(
        "delete-skill",
        {
          skills: [skill],
          skillWorks: await skillWorkRepository.filter((work) => work.skillId === id),
          skillTagLinks: (await skillTagLinkRepository.all()).filter((link) => link.skillId === id),
        },
        { action: "CONTENT_DELETE", type: contentType, id, adminAccount: admin?.account ?? null }
      );

      await removeMatching(skillWorkRepository, (row) => row.skillId === id);
      await removeMatching(skillTagLinkRepository, (row) => row.skillId === id);
      await skillRepository.hardDeleteById(id);
      await removeMatching(
        favoriteRepository,
        (row) => row.targetType === "SKILL" && row.targetId === id
      );

      await writeLog({
        action: "CONTENT_DELETE",
        admin,
        targetType: contentType,
        targetId: id,
        targetLabel: label,
        detail: `删除技能；备份：${path.basename(backup.dir)}`,
        ip,
      });

      return { deleted: true, type: contentType, id, backupPath: backup.dir };
    }

    if (contentType === CONTENT_TYPES.DEMAND) {
      const demand = await demandRepository.findById(id);
      if (!demand) throw ApiError.notFound("需求不存在或已被删除");
      label = demand.title;

      const backup = await backupSnapshot(
        "delete-demand",
        {
          demands: [demand],
          demandRequirements: await demandRequirementRepository.filter((item) => item.demandId === id),
          demandApplications: await demandApplicationRepository.filter((item) => item.demandId === id),
        },
        { action: "CONTENT_DELETE", type: contentType, id, adminAccount: admin?.account ?? null }
      );

      await removeMatching(demandRequirementRepository, (row) => row.demandId === id);
      await removeMatching(demandApplicationRepository, (row) => row.demandId === id);
      await demandRepository.hardDeleteById(id);
      await removeMatching(
        favoriteRepository,
        (row) => row.targetType === "DEMAND" && row.targetId === id
      );

      await writeLog({
        action: "CONTENT_DELETE",
        admin,
        targetType: contentType,
        targetId: id,
        targetLabel: label,
        detail: `删除需求；备份：${path.basename(backup.dir)}`,
        ip,
      });

      return { deleted: true, type: contentType, id, backupPath: backup.dir };
    }

    const project = await projectRepository.findById(id);
    if (!project) throw ApiError.notFound("项目不存在或已被删除");
    label = project.title;

    const backup = await backupSnapshot(
      "delete-project",
      {
        projects: [project],
        projectRoles: await projectRoleRepository.filter((role) => role.projectId === id),
        projectMembers: await projectMemberRepository.listByProjectId(id),
        projectApplications: await projectApplicationRepository.filter((item) => item.projectId === id),
      },
      { action: "CONTENT_DELETE", type: contentType, id, adminAccount: admin?.account ?? null }
    );

    await removeMatching(projectRoleRepository, (row) => row.projectId === id);
    await removeMatching(projectMemberRepository, (row) => row.projectId === id);
    await removeMatching(projectApplicationRepository, (row) => row.projectId === id);
    await projectRepository.hardDeleteById(id);
    await removeMatching(
      favoriteRepository,
      (row) => row.targetType === "PROJECT" && row.targetId === id
    );

    await writeLog({
      action: "CONTENT_DELETE",
      admin,
      targetType: contentType,
      targetId: id,
      targetLabel: label,
      detail: `删除项目；备份：${path.basename(backup.dir)}`,
      ip,
    });

    return { deleted: true, type: contentType, id, backupPath: backup.dir };
  }

  /** 一键清空某用户名下全部内容，但保留账号本身。 */
  async function purgeUserContent(userId, { admin, ip }) {
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.notFound("用户不存在或已被删除");

    const skills = await skillRepository.filter((skill) => skill.userId === userId);
    const demands = await demandRepository.filter((demand) => demand.publisherId === userId);
    const projects = await projectRepository.filter((project) => project.ownerId === userId);

    const skillIds = skills.map((skill) => skill.id);
    const demandIds = demands.map((demand) => demand.id);
    const projectIds = projects.map((project) => project.id);

    const backup = await backupSnapshot(
      "purge-content",
      { skills, demands, projects },
      { action: "USER_CONTENT_PURGE", userId, account: user.account, adminAccount: admin?.account ?? null }
    );

    const removed = {};
    removed.skillWorks = await removeMatching(skillWorkRepository, (row) => skillIds.includes(row.skillId));
    removed.skillTagLinks = await removeMatching(skillTagLinkRepository, (row) =>
      skillIds.includes(row.skillId)
    );
    removed.skills = await removeMatching(skillRepository, (row) => row.userId === userId);
    removed.demandRequirements = await removeMatching(demandRequirementRepository, (row) =>
      demandIds.includes(row.demandId)
    );
    removed.demandApplications = await removeMatching(demandApplicationRepository, (row) =>
      demandIds.includes(row.demandId)
    );
    removed.demands = await removeMatching(demandRepository, (row) => row.publisherId === userId);
    removed.projectRoles = await removeMatching(projectRoleRepository, (row) =>
      projectIds.includes(row.projectId)
    );
    removed.projectMembers = await removeMatching(projectMemberRepository, (row) =>
      projectIds.includes(row.projectId)
    );
    removed.projectApplications = await removeMatching(projectApplicationRepository, (row) =>
      projectIds.includes(row.projectId)
    );
    removed.projects = await removeMatching(projectRepository, (row) => row.ownerId === userId);

    const totalRows = Object.values(removed).reduce((sum, value) => sum + Number(value || 0), 0);

    await writeLog({
      action: "USER_CONTENT_PURGE",
      admin,
      targetType: "USER",
      targetId: userId,
      targetLabel: user.account,
      detail: `清空用户内容，共 ${totalRows} 条；账号保留；备份：${path.basename(backup.dir)}`,
      ip,
    });

    return { cleared: true, removed, totalRows, backupPath: backup.dir };
  }

  /** 后台评价视图：用户端评价者匿名，后台管理需要真实归属，故这里读真实资料。 */
  async function listUserReviews(userId, { page, pageSize } = {}) {
    const user = await userRepository.findById(userId);
    if (!user || user.deletedAt) throw ApiError.notFound("用户不存在或已被删除");
    return listReviews({ userId, page, pageSize });
  }

  async function listReviews({ userId = "", keyword = "", page, pageSize } = {}) {
    const [rows, users, profiles] = await Promise.all([
      reviewRepository.all(),
      userRepository.all(),
      profileRepository.all(),
    ]);
    const userMap = new Map(users.map((user) => [user.id, user]));
    const profileMap = new Map(profiles.map((profile) => [profile.userId, profile]));

    const nameOf = (id) => profileMap.get(id)?.name ?? userMap.get(id)?.account ?? "(已注销)";
    const accountOf = (id) => userMap.get(id)?.account ?? "(已注销)";

    let list = rows.filter((review) => !review.deletedAt);
    if (userId) {
      list = list.filter(
        (review) => review.reviewerId === userId || review.revieweeId === userId
      );
    }

    let items = list.map((review) => ({
      id: review.id,
      direction: userId
        ? review.reviewerId === userId
          ? "OUT"
          : "IN"
        : "ALL",
      reviewerId: review.reviewerId,
      reviewerName: nameOf(review.reviewerId),
      reviewerAccount: accountOf(review.reviewerId),
      revieweeId: review.revieweeId,
      revieweeName: nameOf(review.revieweeId),
      revieweeAccount: accountOf(review.revieweeId),
      rating: review.rating,
      content: review.content ?? null,
      status: review.status,
      targetType: review.targetType,
      targetId: review.targetId,
      createdAt: review.createdAt,
    }));

    const needle = asText(keyword).trim().toLowerCase();
    if (needle) {
      items = items.filter((item) =>
        [item.content, item.reviewerName, item.reviewerAccount, item.revieweeName, item.revieweeAccount]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(needle))
      );
    }

    items.sort((left, right) => timestamp(right.createdAt) - timestamp(left.createdAt));

    const { page: current, pageSize: size, start } = normalizePagination({ page, pageSize });
    return {
      items: items.slice(start, start + size),
      total: items.length,
      page: current,
      pageSize: size,
    };
  }

  /**
   * 删除某账号的某条评价。
   * 用软删（HIDDEN + deletedAt）而不是物理删除：reviewRepository.findByUniqueKey
   * 不检查 status，物理删掉后用户会对同一次合作重复评价；软删则列表、均分、
   * 主页 stats 都会按 VISIBLE 过滤自动生效。
   */
  async function deleteReview({ id, admin, ip }) {
    const review = await reviewRepository.findById(id);
    if (!review || review.deletedAt || review.status === "HIDDEN") {
      throw ApiError.notFound("评价不存在或已被删除");
    }

    const backup = await backupSnapshot(
      "delete-review",
      { reviews: [review] },
      { action: "REVIEW_DELETE", id, adminAccount: admin?.account ?? null }
    );

    await reviewRepository.updateById(id, { status: "HIDDEN", deletedAt: nowIso() });

    await writeLog({
      action: "REVIEW_DELETE",
      admin,
      targetType: "REVIEW",
      targetId: id,
      targetLabel: asText(review.content).slice(0, 40) || `${review.rating} 星评价`,
      detail: `删除评价（被评价人 ${review.revieweeId}）；备份：${path.basename(backup.dir)}`,
      ip,
    });

    await notificationService?.notify?.({
      userId: review.revieweeId,
      type: "REVIEW_REMOVED",
      title: "一条评价已被移除",
      body: "你收到的一条合作评价因违反社区规范被管理员移除，评分已重新计算。",
      linkUrl: `/users/${review.revieweeId}?tab=reviews`,
    });

    return { deleted: true, id, backupPath: backup.dir };
  }

  async function listLogs({ page, pageSize } = {}) {
    return adminLogRepository.paginate({ page, pageSize });
  }

  return {
    ensureDefaultAdmin,
    login,
    logout,
    me,
    changePassword,
    stats,
    listUsers,
    getUser,
    resetUserPassword,
    purgeUser,
    listContent,
    deleteContent,
    purgeUserContent,
    listUserReviews,
    listReviews,
    deleteReview,
    listLogs,
  };
}

export default createAdminService;
