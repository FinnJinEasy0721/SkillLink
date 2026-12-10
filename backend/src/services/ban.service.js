import { BanCapability, BanStatus, ENUM_VALUES, NotificationType } from "../config/enums.js";
import ApiError from "../utils/ApiError.js";
import { assert, assertLength, assertOneOf } from "../utils/validate.js";
import { asText } from "../utils/text.js";
import { nowIso, toIso, isPast } from "../utils/time.js";
import { toBan } from "../mappers/report.mapper.js";

/**
 * 账号功能限制（封禁）服务。
 *
 * 与 users.status 完全解耦：这里只按「发言 / 合作 / 发布」三个维度拦写接口，
 * 用户仍能登录与浏览。每个能力可单独带解除时间（expiresAt 为空表示永久），
 * 到期是读时惰性判定，不依赖后台定时任务。
 */
export function createBanService({ repositories, notificationService }) {
  const { banRepository, userRepository, profileRepository, adminLogRepository } = repositories;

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

  async function decorate(row) {
    const user = row.userId ? await userRepository.findById(row.userId) : null;
    const profile = row.userId ? await profileRepository.findByUserId(row.userId) : null;
    return {
      ...row,
      userAccount: user?.account ?? null,
      userName: profile?.name ?? user?.account ?? null,
    };
  }

  function liveRestrictions(row) {
    if (!row || row.status !== BanStatus.ACTIVE) return [];
    return (Array.isArray(row.restrictions) ? row.restrictions : []).filter(
      (item) => item?.capability && (!item.expiresAt || !isPast(item.expiresAt))
    );
  }

  async function setBan({ userId, capabilities = [], expiresAt = null, reason = "", admin, ip } = {}) {
    const user = await userRepository.findById(userId);
    if (!user || user.deletedAt) throw ApiError.notFound("用户不存在或已被删除");

    const input = Array.isArray(capabilities) ? capabilities : [];
    const picked = [...new Set(input.map((item) => asText(item).toUpperCase()).filter(Boolean))];
    assert(picked.length > 0, "请至少选择一项要限制的功能", { capabilities: "至少选择一项" });
    assert(picked.length <= ENUM_VALUES.banCapability.length, "功能项不合法");
    for (const capability of picked) {
      assertOneOf(capability, ENUM_VALUES.banCapability, "capabilities", "功能项不正确");
    }

    let until = null;
    if (expiresAt !== null && asText(expiresAt) !== "") {
      until = toIso(expiresAt);
      assert(Boolean(until), "解除时间格式不正确", { expiresAt: "请输入有效的日期时间" });
      assert(new Date(until).getTime() > Date.now(), "解除时间必须晚于当前时间", {
        expiresAt: "解除时间必须晚于当前时间",
      });
    }

    const note = asText(reason).trim();
    assertLength(note, { field: "reason", max: 200, message: "限制原因不能超过 200 字" });

    // 同一时刻只保留一条生效记录；旧记录标记覆盖，保留历史便于审计。
    const existing = await banRepository.findActiveByUser(userId);
    if (existing) {
      await banRepository.updateById(existing.id, {
        status: BanStatus.LIFTED,
        liftedAt: nowIso(),
        liftedByAccount: admin?.account ?? null,
        liftNote: "被新的功能限制设置覆盖",
      });
    }

    const record = await banRepository.insert({
      userId,
      restrictions: picked.map((capability) => ({ capability, expiresAt: until })),
      reason: note || null,
      status: BanStatus.ACTIVE,
      createdByAccount: admin?.account ?? null,
      liftedAt: null,
      liftedByAccount: null,
      liftNote: null,
    });

    await writeLog({
      action: "USER_BAN_SET",
      admin,
      targetType: "USER",
      targetId: userId,
      targetLabel: user.account,
      detail: `设置功能限制：${picked.join("、")}；解除时间：${until ? until : "永久"}`,
      ip,
    });

    await notificationService.notify({
      userId,
      type: NotificationType.ACCOUNT_RESTRICTED,
      title: "账号功能受限通知",
      body: `你的账号被限制「${picked.join("、")}」相关功能${until ? `，至 ${until.slice(0, 16).replace("T", " ")}（UTC）` : ""}。${note ? `原因：${note}。` : ""}`,
      linkUrl: "/me",
    });

    return toBan(await decorate(record));
  }

  async function liftBan({ banId, note = "", admin, ip } = {}) {
    const row = await banRepository.findById(banId);
    if (!row || row.deletedAt) throw ApiError.notFound("限制记录不存在");
    if (row.status !== BanStatus.ACTIVE) {
      throw ApiError.illegalState("该限制已解除，无需重复操作");
    }

    const liftNote = asText(note).trim();
    assertLength(liftNote, { field: "note", max: 200, message: "备注不能超过 200 字" });

    const updated = await banRepository.updateById(banId, {
      status: BanStatus.LIFTED,
      liftedAt: nowIso(),
      liftedByAccount: admin?.account ?? null,
      liftNote: liftNote || "管理员提前解除",
    });

    const user = await userRepository.findById(row.userId);
    await writeLog({
      action: "USER_BAN_LIFT",
      admin,
      targetType: "USER",
      targetId: row.userId,
      targetLabel: user?.account ?? row.userId,
      detail: `解除功能限制${liftNote ? `；${liftNote}` : ""}`,
      ip,
    });

    await notificationService.notify({
      userId: row.userId,
      type: NotificationType.ACCOUNT_RESTRICTION_LIFTED,
      title: "账号功能限制已解除",
      body: "你的账号功能限制已解除，现在可以正常使用全部功能。",
      linkUrl: "/me",
    });

    return toBan(await decorate(updated));
  }

  async function liftByUser({ userId, note = "", admin, ip } = {}) {
    const row = await banRepository.findActiveByUser(userId);
    if (!row) throw ApiError.illegalState("该账号当前没有生效的功能限制");
    return liftBan({ banId: row.id, note, admin, ip });
  }

  async function listBans({ status = "", keyword = "", pagination } = {}) {
    const rows = await banRepository.listAll();
    const decorated = await Promise.all(rows.map(decorate));
    let list = decorated.map(toBan);

    const wanted = asText(status).toUpperCase();
    if (wanted) {
      assertOneOf(wanted, ["ACTIVE", "EXPIRED", "LIFTED"], "status", "状态不正确");
      list = list.filter((item) => item.effectiveStatus === wanted);
    }

    const needle = asText(keyword).trim().toLowerCase();
    if (needle) {
      list = list.filter((item) =>
        [item.userAccount, item.userName, item.reason, item.userId]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(needle))
      );
    }

    const page = pagination ?? { page: 1, pageSize: 12, offset: 0 };
    const slice = list.slice(page.offset, page.offset + page.pageSize);
    const total = list.length;
    return {
      items: slice,
      page: page.page,
      pageSize: page.pageSize,
      total,
      hasMore: page.offset + slice.length < total,
    };
  }

  /** 当前登录用户查询自己的限制状态（个人中心提示条用）。 */
  async function myRestrictions(userId) {
    const row = await banRepository.findActiveByUser(userId);
    const items = liveRestrictions(row);
    return {
      restricted: items.length > 0,
      items: items.map((item) => ({
        capability: item.capability,
        expiresAt: item.expiresAt ?? null,
      })),
      reason: items.length > 0 ? (row.reason ?? null) : null,
      banId: items.length > 0 ? row.id : null,
    };
  }

  /** 后台用户列表 / 详情展示用的精简状态。 */
  async function statusForUsers(userIds = []) {
    const rows = await banRepository.listAll();
    const active = new Map();
    for (const row of rows) {
      if (row.status !== BanStatus.ACTIVE) continue;
      const items = liveRestrictions(row);
      if (items.length > 0) {
        active.set(row.userId, items.map((item) => item.capability));
      }
    }
    const result = {};
    for (const userId of userIds) {
      const capabilities = active.get(userId);
      if (capabilities) result[userId] = { restricted: true, capabilities };
    }
    return result;
  }

  async function statsForAdmin() {
    const rows = await banRepository.listAll();
    let active = 0;
    let expired = 0;
    let lifted = 0;
    for (const row of rows) {
      if (row.status === BanStatus.LIFTED) lifted += 1;
      else if (liveRestrictions(row).length > 0) active += 1;
      else expired += 1;
    }
    return { total: rows.length, active, expired, lifted };
  }

  return {
    setBan,
    liftBan,
    liftByUser,
    listBans,
    myRestrictions,
    statusForUsers,
    statsForAdmin,
  };
}

export default createBanService;
