import ApiError from "../utils/ApiError.js";
import { paginate } from "../utils/pagination.js";
import { asText, includesKeyword, joinSearchable } from "../utils/text.js";
import { assert, assertOneOf, assertOwner } from "../utils/validate.js";
import { nowIso } from "../utils/time.js";
import { ApplicationStatus, ENUM_VALUES, NotificationType, ProjectMemberStatus, ProjectStatus } from "../config/enums.js";
import { toProjectApplication } from "../mappers/project.mapper.js";

/**
 * 项目组队。
 * 创建者自动成为成员；申请通过后写入 project_members 并维护角色已招人数。
 */
export function createProjectService({ repositories, readModel, categoryService, notificationService }) {
  const {
    projectRepository,
    projectRoleRepository,
    projectMemberRepository,
    projectApplicationRepository,
    userRepository,
    profileRepository,
    verificationRepository,
  } = repositories;

  async function loadProjectOrThrow(id) {
    const project = await projectRepository.findActiveById(id);
    if (!project) {
      throw ApiError.notFound("项目不存在或已解散");
    }
    return project;
  }

  /**
   * 项目列表。
   * 草稿属于未完成编辑态，只对发起人本人可见；其他人即便显式查询 status=DRAFT 也拿不到。
   */
  async function list({ status = null, q = "", ownerId = null, viewerId = null, pagination } = {}) {
    let projects = await projectRepository.listActive();

    projects = projects.filter(
      (project) =>
        project.status !== ProjectStatus.DRAFT || (viewerId && project.ownerId === viewerId)
    );

    if (ownerId) {
      projects = projects.filter((project) => project.ownerId === ownerId);
    }
    if (status) {
      assertOneOf(status, ENUM_VALUES.projectStatus, "status");
      projects = projects.filter((project) => project.status === status);
    }

    let summaries = await readModel.mapProjects(
      projects.sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)))
    );

    const keyword = asText(q);
    if (keyword) {
      summaries = summaries.filter((item) =>
        includesKeyword(
          joinSearchable(item.title, item.description, item.owner?.name, item.category?.name),
          keyword
        )
      );
    }

    const page = pagination ?? { page: 1, pageSize: 12, offset: 0 };
    const { items, ...meta } = paginate(summaries, page);
    return { items, ...meta };
  }

  async function detail(id, { viewerId = null } = {}) {
    const project = await loadProjectOrThrow(id);
    // 草稿对外等同于不存在，避免未完成的招募内容被提前看到
    if (project.status === ProjectStatus.DRAFT && project.ownerId !== viewerId) {
      throw ApiError.notFound("项目不存在或已解散");
    }
    return readModel.mapProjectDetail(project);
  }

  function normalizeRoles(roles) {
    if (!Array.isArray(roles)) return [];
    return roles
      .slice(0, 6)
      .map((role) => ({
        name: asText(role?.name),
        description: asText(role?.description) || null,
        headcount: Number.parseInt(role?.headcount, 10) || 1,
      }))
      .filter((role) => role.name);
  }

  function validateRoles(roles) {
    for (const role of roles) {
      assert(role.name.length <= 20, "角色名称最多 20 个字符", { field: "roles" });
      assert(
        role.headcount >= 1 && role.headcount <= 20,
        "单个角色招募人数需在 1-20 之间",
        { field: "roles" }
      );
    }
  }

  function parseDate(value, field) {
    if (!value) return null;
    const date = new Date(value);
    assert(!Number.isNaN(date.getTime()), "时间格式不正确", { field });
    return date.toISOString();
  }

  async function create(userId, payload = {}) {
    const title = asText(payload.title);
    const description = asText(payload.description);
    assert(title.length >= 2 && title.length <= 80, "项目名称需 2-80 个字符", { field: "title" });
    assert(description.length >= 5 && description.length <= 300, "项目简介需 5-300 个字符", {
      field: "description",
    });

    const publish = payload.publish !== false;
    const status = payload.status ?? (publish ? ProjectStatus.RECRUITING : ProjectStatus.DRAFT);
    assertOneOf(status, ENUM_VALUES.projectStatus, "status");

    const memberLimit =
      payload.memberLimit === null || payload.memberLimit === undefined || payload.memberLimit === ""
        ? null
        : Number.parseInt(payload.memberLimit, 10);
    assert(
      memberLimit === null || (memberLimit >= 2 && memberLimit <= 50),
      "队伍人数上限需在 2-50 之间",
      { field: "memberLimit" }
    );

    const startAt = parseDate(payload.startAt, "startAt");
    const endAt = parseDate(payload.endAt, "endAt");
    assert(!startAt || !endAt || endAt >= startAt, "结束时间不能早于开始时间", { field: "endAt" });

    const roles = normalizeRoles(payload.roles);
    validateRoles(roles);

    const category = payload.categoryCode
      ? await categoryService.getByCode(payload.categoryCode)
      : null;

    const project = await projectRepository.insert({
      ownerId: userId,
      categoryId: category?.id ?? null,
      title,
      description,
      longDescription: asText(payload.longDescription) || null,
      coverUrl: asText(payload.coverUrl) || null,
      status,
      memberLimit,
      startAt,
      endAt,
      deletedAt: null,
    });

    for (const [index, role] of roles.entries()) {
      await projectRoleRepository.insert({
        projectId: project.id,
        ...role,
        filledCount: 0,
        sortOrder: (index + 1) * 10,
      });
    }

    await projectMemberRepository.upsertMember(project.id, userId, {
      roleId: null,
      status: ProjectMemberStatus.ACTIVE,
    });

    return readModel.mapProjectDetail(project);
  }

  async function update(id, userId, payload = {}) {
    const project = await loadProjectOrThrow(id);
    assertOwner(project.ownerId === userId, "只有项目发起人可以编辑");

    const patch = {};
    if (payload.title !== undefined) {
      const title = asText(payload.title);
      assert(title.length >= 2 && title.length <= 80, "项目名称需 2-80 个字符", { field: "title" });
      patch.title = title;
    }
    if (payload.description !== undefined) {
      const description = asText(payload.description);
      assert(description.length >= 5 && description.length <= 300, "项目简介需 5-300 个字符", {
        field: "description",
      });
      patch.description = description;
    }
    if (payload.longDescription !== undefined) {
      patch.longDescription = asText(payload.longDescription) || null;
    }
    if (payload.coverUrl !== undefined) {
      patch.coverUrl = asText(payload.coverUrl) || null;
    }
    if (payload.status !== undefined) {
      assertOneOf(payload.status, ENUM_VALUES.projectStatus, "status");
      patch.status = payload.status;
    }
    if (payload.memberLimit !== undefined) {
      const memberLimit =
        payload.memberLimit === null || payload.memberLimit === ""
          ? null
          : Number.parseInt(payload.memberLimit, 10);
      assert(
        memberLimit === null || (memberLimit >= 2 && memberLimit <= 50),
        "队伍人数上限需在 2-50 之间",
        { field: "memberLimit" }
      );
      patch.memberLimit = memberLimit;
    }
    if (payload.startAt !== undefined) {
      patch.startAt = parseDate(payload.startAt, "startAt");
    }
    if (payload.endAt !== undefined) {
      patch.endAt = parseDate(payload.endAt, "endAt");
    }
    const nextStartAt = patch.startAt !== undefined ? patch.startAt : project.startAt;
    const nextEndAt = patch.endAt !== undefined ? patch.endAt : project.endAt;
    if (nextStartAt && nextEndAt && nextEndAt < nextStartAt) {
      throw ApiError.validation("结束时间不能早于开始时间", { field: "endAt" });
    }
    if (payload.categoryCode !== undefined) {
      const category = payload.categoryCode
        ? await categoryService.getByCode(payload.categoryCode)
        : null;
      patch.categoryId = category?.id ?? null;
    }

    if (payload.roles !== undefined) {
      const nextRoles = normalizeRoles(payload.roles);
      validateRoles(nextRoles);
      const existing = await projectRoleRepository.listByProjectId(id);

      for (let index = 0; index < Math.max(existing.length, nextRoles.length); index += 1) {
        const current = existing[index];
        const next = nextRoles[index];

        if (current && next) {
          assert(
            next.headcount >= (current.filledCount ?? 0),
            `角色「${next.name}」已招募 ${current.filledCount ?? 0} 人，人数不能少于已招募人数`,
            { field: "roles" }
          );
          await projectRoleRepository.updateById(current.id, {
            name: next.name,
            description: next.description,
            headcount: next.headcount,
            sortOrder: (index + 1) * 10,
          });
        } else if (current && !next) {
          if ((current.filledCount ?? 0) > 0) {
            throw ApiError.illegalState(`角色「${current.name}」已有人加入，不能删除`, {
              field: "roles",
            });
          }
          await projectRoleRepository.hardDeleteById(current.id);
        } else if (!current && next) {
          await projectRoleRepository.insert({
            projectId: id,
            ...next,
            filledCount: 0,
            sortOrder: (index + 1) * 10,
          });
        }
      }
    }

    const updated = Object.keys(patch).length > 0
      ? await projectRepository.updateById(id, patch)
      : project;
    return readModel.mapProjectDetail(updated);
  }

  async function apply(projectId, userId, payload = {}) {
    const project = await loadProjectOrThrow(projectId);

    if (project.ownerId === userId) {
      throw ApiError.forbidden("不能申请自己发起的项目");
    }
    if (project.status !== ProjectStatus.RECRUITING) {
      throw ApiError.illegalState("该项目当前不接受申请", { status: project.status });
    }

    const isMember = await projectMemberRepository.isActiveMember(projectId, userId);
    if (isMember) {
      throw ApiError.duplicate("你已经是该项目成员");
    }

    if (project.memberLimit) {
      const activeMembers = await projectMemberRepository.listActiveByProjectId(projectId);
      if (activeMembers.length >= project.memberLimit) {
        throw ApiError.illegalState("该项目人数已满", { memberLimit: project.memberLimit });
      }
    }

    const existing = await projectApplicationRepository.findActiveByProjectAndApplicant(projectId, userId);
    if (existing) {
      throw ApiError.duplicate("你已经提交过申请，请等待发起人处理", { applicationId: existing.id });
    }

    let roleId = null;
    if (payload.roleId) {
      const role = await projectRoleRepository.findById(payload.roleId);
      if (!role || role.projectId !== projectId) {
        throw ApiError.notFound("申请的角色不存在");
      }
      if ((role.filledCount ?? 0) >= (role.headcount ?? 1)) {
        throw ApiError.illegalState("该角色已招满", { roleId });
      }
      roleId = role.id;
    }

    const message = asText(payload.message);
    assert(message.length <= 500, "申请说明最多 500 个字符", { field: "message" });

    const application = await projectApplicationRepository.insert({
      projectId,
      applicantId: userId,
      roleId,
      message: message || null,
      status: ApplicationStatus.PENDING,
      reviewedAt: null,
    });

    await notificationService.notify({
      userId: project.ownerId,
      type: NotificationType.PROJECT_APPLICATION,
      title: "收到新的项目申请",
      body: `有同学申请加入「${project.title}」。`,
      linkUrl: `/projects/${project.id}`,
    });

    const applicant = await userRepository.findById(userId);
    const profile = await profileRepository.findByUserId(userId);
    const verificationStatus = await verificationRepository.statusOf(userId);

    return toProjectApplication({ application, applicant, profile, verificationStatus });
  }

  async function listApplications(projectId, userId) {
    const project = await loadProjectOrThrow(projectId);
    const rows = await projectApplicationRepository.listByProjectId(projectId);
    const visible = project.ownerId === userId
      ? rows
      : rows.filter((application) => application.applicantId === userId);

    const [users, profiles, verifications] = await Promise.all([
      userRepository.all(),
      profileRepository.all(),
      verificationRepository.all(),
    ]);
    const userMap = new Map(users.map((item) => [item.id, item]));
    const profileMap = new Map(profiles.map((item) => [item.userId, item]));
    const verificationMap = new Map(verifications.map((item) => [item.userId, item.status]));

    return visible.map((application) =>
      toProjectApplication({
        application,
        applicant: userMap.get(application.applicantId) ?? null,
        profile: profileMap.get(application.applicantId) ?? null,
        verificationStatus: verificationMap.get(application.applicantId) ?? "UNVERIFIED",
      })
    );
  }

  async function reviewApplication(applicationId, userId, action) {
    const application = await projectApplicationRepository.findById(applicationId);
    if (!application) {
      throw ApiError.notFound("申请记录不存在");
    }

    const project = await loadProjectOrThrow(application.projectId);
    assertOwner(project.ownerId === userId, "只有项目发起人可以处理申请");
    if (application.status !== ApplicationStatus.PENDING) {
      throw ApiError.illegalState("该申请已处理，不能重复操作", { status: application.status });
    }
    if (action !== "APPROVE" && action !== "REJECT") {
      throw ApiError.validation("处理动作只能是 APPROVE 或 REJECT", { field: "action" });
    }

    const nextStatus = action === "APPROVE" ? ApplicationStatus.APPROVED : ApplicationStatus.REJECTED;
    const updated = await projectApplicationRepository.updateById(applicationId, {
      status: nextStatus,
      reviewedAt: nowIso(),
      updatedAt: nowIso(),
    });

    if (nextStatus === ApplicationStatus.APPROVED) {
      if (project.memberLimit) {
        const currentMembers = await projectMemberRepository.listActiveByProjectId(project.id);
        if (currentMembers.length >= project.memberLimit) {
          throw ApiError.illegalState("项目人数已满，无法通过更多申请", {
            memberLimit: project.memberLimit,
          });
        }
      }
      await projectMemberRepository.upsertMember(project.id, application.applicantId, {
        roleId: application.roleId ?? null,
        status: ProjectMemberStatus.ACTIVE,
      });
      if (application.roleId) {
        await projectRoleRepository.incrementFilledCount(application.roleId, 1);
      }

      const activeMembers = await projectMemberRepository.listActiveByProjectId(project.id);
      if (project.memberLimit && activeMembers.length >= project.memberLimit) {
        await projectRepository.updateById(project.id, { status: ProjectStatus.TEAM_FORMED });
      }
    }

    await notificationService.notify({
      userId: application.applicantId,
      type: NotificationType.APPLICATION_RESULT,
      title: nextStatus === ApplicationStatus.APPROVED ? "项目申请已通过" : "项目申请未通过",
      body:
        nextStatus === ApplicationStatus.APPROVED
          ? `你已加入「${project.title}」，可以和发起人沟通了。`
          : `「${project.title}」的发起人暂时没有通过你的申请。`,
      linkUrl: `/projects/${project.id}`,
    });

    return { application: updated, conversationId: null };
  }

  async function removeMember(projectId, userId, targetUserId) {
    const project = await loadProjectOrThrow(projectId);
    assertOwner(project.ownerId === userId, "只有项目发起人可以移除成员");
    if (targetUserId === project.ownerId) {
      throw ApiError.forbidden("不能移除项目发起人");
    }

    const member = await projectMemberRepository.findMember(projectId, targetUserId);
    if (!member || member.status !== ProjectMemberStatus.ACTIVE) {
      throw ApiError.notFound("该成员不在项目中");
    }

    await projectMemberRepository.updateStatus(projectId, targetUserId, ProjectMemberStatus.REMOVED);
    if (member.roleId) {
      await projectRoleRepository.incrementFilledCount(member.roleId, -1);
    }

    await notificationService.notify({
      userId: targetUserId,
      type: NotificationType.SYSTEM,
      title: "你已被移出项目",
      body: `你已被移出项目「${project.title}」。`,
      linkUrl: `/projects/${project.id}`,
    });

    return { projectId, userId: targetUserId, status: ProjectMemberStatus.REMOVED };
  }

  async function complete(projectId, userId) {
    const project = await loadProjectOrThrow(projectId);
    assertOwner(project.ownerId === userId, "只有项目发起人可以完成项目");
    if (
      ![ProjectStatus.IN_PROGRESS, ProjectStatus.TEAM_FORMED, ProjectStatus.RECRUITING].includes(
        project.status
      )
    ) {
      throw ApiError.illegalState("当前状态的项目不能标记完成", { status: project.status });
    }

    const updated = await projectRepository.updateById(projectId, {
      status: ProjectStatus.COMPLETED,
      completedAt: nowIso(),
      updatedAt: nowIso(),
    });

    const members = await projectMemberRepository.listActiveByProjectId(projectId);
    for (const member of members) {
      if (member.userId === userId) continue;
      await notificationService.notify({
        userId: member.userId,
        type: NotificationType.SYSTEM,
        title: "项目已完成",
        body: `「${project.title}」已标记完成，可以提交评价了。`,
        linkUrl: `/projects/${project.id}`,
      });
    }

    return readModel.mapProjectDetail(updated);
  }

  return { list, detail, create, update, apply, listApplications, reviewApplication, removeMember, complete };
}

export default createProjectService;
