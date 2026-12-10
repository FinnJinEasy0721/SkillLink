import ApiError from "../utils/ApiError.js";
import { paginate } from "../utils/pagination.js";
import { asText, includesKeyword, joinSearchable } from "../utils/text.js";
import { assert, assertOneOf, assertOwner } from "../utils/validate.js";
import { isPast, nowIso } from "../utils/time.js";
import { toDemandApplication } from "../mappers/demand.mapper.js";
import {
  ApplicationStatus,
  DemandStatus,
  DemandType,
  ENUM_VALUES,
  NotificationType,
  Visibility,
  ContactPreference,
} from "../config/enums.js";

const TERMINAL_STATUSES = new Set([DemandStatus.CANCELLED, DemandStatus.EXPIRED]);

/**
 * 需求（技能需求 / 项目组队 / 技能交换）全流程。
 * 状态流转严格由服务端控制，前端只负责展示可用操作。
 */
export function createDemandService({
  repositories,
  readModel,
  categoryService,
  notificationService,
  conversationService,
}) {
  const {
    demandRepository,
    demandRequirementRepository,
    demandApplicationRepository,
    categoryRepository,
    userRepository,
    profileRepository,
    verificationRepository,
  } = repositories;

  function sortNewestFirst(demands) {
    return [...demands].sort((left, right) =>
      String(right.createdAt).localeCompare(String(left.createdAt))
    );
  }

  async function list({ type = null, status = null, categoryCode = null, q = "", pagination, publisherId = null } = {}) {
    let demands = await demandRepository.listActive();

    if (type) {
      assertOneOf(type, ENUM_VALUES.demandType, "type");
      demands = demands.filter((demand) => demand.type === type);
    } else {
      // 未指定类型时默认排除项目组队：该类型已迁出到项目板块
      demands = demands.filter((demand) => demand.type !== DemandType.PROJECT_TEAM);
    }
    if (status) {
      assertOneOf(status, ENUM_VALUES.demandStatus, "status");
      demands = demands.filter((demand) => demand.status === status);
    }
    if (publisherId) {
      demands = demands.filter((demand) => demand.publisherId === publisherId);
    }
    if (categoryCode) {
      const category = await categoryService.getByCode(categoryCode);
      demands = demands.filter((demand) => demand.categoryId === category.id);
    }

    let summaries = await readModel.mapDemands(sortNewestFirst(demands));

    const keyword = asText(q);
    if (keyword) {
      summaries = summaries.filter((item) =>
        includesKeyword(
          joinSearchable(
            item.title,
            item.description,
            item.type,
            item.publisher?.name,
            item.publisher?.major,
            item.category?.name,
            item.rewardText
          ),
          keyword
        )
      );
    }

    const page = pagination ?? { page: 1, pageSize: 12, offset: 0 };
    const { items, ...meta } = paginate(summaries, page);
    return { items, ...meta };
  }

  async function loadDemandOrThrow(id, { includeDeleted = false } = {}) {
    const demand = includeDeleted
      ? await demandRepository.findById(id)
      : await demandRepository.findActiveById(id);
    if (!demand) {
      throw ApiError.notFound("需求不存在或已删除");
    }
    return demand;
  }

  async function detail(id, { viewerId = null } = {}) {
    const demand = await loadDemandOrThrow(id);
    if (viewerId && viewerId !== demand.publisherId) {
      await demandRepository.incrementViewCount(id, 1);
    }
    return readModel.mapDemandDetail(demand);
  }

  async function ensureAutoExpired(demand) {
    if (
      demand.status === DemandStatus.RECRUITING &&
      demand.deadlineAt &&
      isPast(demand.deadlineAt)
    ) {
      return demandRepository.updateById(demand.id, {
        status: DemandStatus.EXPIRED,
        updatedAt: nowIso(),
      });
    }
    return demand;
  }

  function parseDeadline(value) {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw ApiError.validation("截止时间格式不正确", { field: "deadlineAt" });
    }
    return date.toISOString();
  }

  async function create(userId, payload = {}) {
    const title = asText(payload.title);
    const description = asText(payload.description);
    const type = payload.type ?? DemandType.SKILL_HELP;
    const visibility = payload.visibility ?? Visibility.PUBLIC;
    const contactPreference = payload.contactPreference ?? ContactPreference.IN_APP;
    const budgetFen = payload.budgetFen === null || payload.budgetFen === undefined
      ? null
      : Number(payload.budgetFen);

    assert(title.length >= 4 && title.length <= 80, "需求标题需 4-80 个字符", { field: "title" });
    assert(description.length >= 10 && description.length <= 300, "需求描述需 10-300 个字符", {
      field: "description",
    });
    assertOneOf(type, ENUM_VALUES.demandType, "type");
    // 项目组队已独立成项目板块，需求大厅只保留技能交换 / 技能求助
    assert(
      type !== DemandType.PROJECT_TEAM,
      "项目组队请前往「项目组队」板块发布",
      { field: "type" }
    );
    assertOneOf(visibility, ENUM_VALUES.visibility, "visibility");
    assertOneOf(contactPreference, ENUM_VALUES.contactPreference, "contactPreference");
    assert(
      budgetFen === null || (Number.isInteger(budgetFen) && budgetFen >= 0),
      "预算必须是大于等于 0 的整数（单位：分）",
      { field: "budgetFen" }
    );

    const category = payload.categoryCode
      ? await categoryService.getByCode(payload.categoryCode)
      : null;

    const shouldPublish = payload.publish !== false;
    const timestamp = nowIso();

    const demand = await demandRepository.insert({
      publisherId: userId,
      categoryId: category?.id ?? null,
      type,
      status: shouldPublish ? DemandStatus.RECRUITING : DemandStatus.DRAFT,
      title,
      description,
      longDescription: asText(payload.longDescription) || null,
      rewardText: asText(payload.rewardText) || null,
      budgetFen,
      deadlineAt: parseDeadline(payload.deadlineAt),
      memberSummary: asText(payload.memberSummary) || null,
      applicantCount: 0,
      viewCount: 0,
      visibility,
      contactPreference,
      publishedAt: shouldPublish ? timestamp : null,
      closedAt: null,
      completedAt: null,
      deletedAt: null,
    });

    if (Array.isArray(payload.requirements) && payload.requirements.length > 0) {
      await demandRequirementRepository.replaceDemandRequirements(demand.id, payload.requirements);
    }

    return readModel.mapDemandDetail(demand);
  }

  async function update(id, userId, payload = {}) {
    const demand = await loadDemandOrThrow(id);
    assertOwner(demand.publisherId === userId, "只能编辑自己发布的需求");
    if (TERMINAL_STATUSES.has(demand.status)) {
      throw ApiError.illegalState("已关闭或已过期的需求不能编辑", { status: demand.status });
    }

    const patch = {};

    if (payload.title !== undefined) {
      const title = asText(payload.title);
      assert(title.length >= 4 && title.length <= 80, "需求标题需 4-80 个字符", { field: "title" });
      patch.title = title;
    }
    if (payload.description !== undefined) {
      const description = asText(payload.description);
      assert(description.length >= 10 && description.length <= 300, "需求描述需 10-300 个字符", {
        field: "description",
      });
      patch.description = description;
    }
    if (payload.longDescription !== undefined) {
      patch.longDescription = asText(payload.longDescription) || null;
    }
    if (payload.type !== undefined) {
      assertOneOf(payload.type, ENUM_VALUES.demandType, "type");
      assert(
        payload.type !== DemandType.PROJECT_TEAM,
        "项目组队请前往「项目组队」板块发布",
        { field: "type" }
      );
      patch.type = payload.type;
    }
    if (payload.rewardText !== undefined) {
      patch.rewardText = asText(payload.rewardText) || null;
    }
    if (payload.memberSummary !== undefined) {
      patch.memberSummary = asText(payload.memberSummary) || null;
    }
    if (payload.deadlineAt !== undefined) {
      patch.deadlineAt = parseDeadline(payload.deadlineAt);
    }
    if (payload.budgetFen !== undefined) {
      const budgetFen = payload.budgetFen === null ? null : Number(payload.budgetFen);
      assert(
        budgetFen === null || (Number.isInteger(budgetFen) && budgetFen >= 0),
        "预算必须是大于等于 0 的整数（单位：分）",
        { field: "budgetFen" }
      );
      patch.budgetFen = budgetFen;
    }
    if (payload.visibility !== undefined) {
      assertOneOf(payload.visibility, ENUM_VALUES.visibility, "visibility");
      patch.visibility = payload.visibility;
    }
    if (payload.contactPreference !== undefined) {
      assertOneOf(payload.contactPreference, ENUM_VALUES.contactPreference, "contactPreference");
      patch.contactPreference = payload.contactPreference;
    }
    if (payload.categoryCode !== undefined) {
      const category = payload.categoryCode
        ? await categoryService.getByCode(payload.categoryCode)
        : null;
      patch.categoryId = category?.id ?? null;
    }

    const updated = Object.keys(patch).length > 0
      ? await demandRepository.updateById(id, patch)
      : demand;

    if (payload.requirements !== undefined) {
      await demandRequirementRepository.replaceDemandRequirements(id, payload.requirements ?? []);
    }

    return readModel.mapDemandDetail(updated);
  }

  async function publish(id, userId) {
    const demand = await loadDemandOrThrow(id);
    assertOwner(demand.publisherId === userId, "只能发布自己的需求");
    if (demand.status === DemandStatus.RECRUITING) {
      return readModel.mapDemandDetail(demand);
    }
    if (demand.status !== DemandStatus.DRAFT) {
      throw ApiError.illegalState("只有草稿需求可以发布", { status: demand.status });
    }

    const updated = await demandRepository.updateById(id, {
      status: DemandStatus.RECRUITING,
      publishedAt: nowIso(),
      updatedAt: nowIso(),
    });
    return readModel.mapDemandDetail(updated);
  }

  async function close(id, userId) {
    const demand = await loadDemandOrThrow(id);
    assertOwner(demand.publisherId === userId, "只能关闭自己的需求");
    if (![DemandStatus.DRAFT, DemandStatus.RECRUITING, DemandStatus.IN_PROGRESS].includes(demand.status)) {
      throw ApiError.illegalState("当前状态的需求不能关闭", { status: demand.status });
    }

    const updated = await demandRepository.updateById(id, {
      status: DemandStatus.CANCELLED,
      closedAt: nowIso(),
      updatedAt: nowIso(),
    });

    // 撤回进行中的申请，避免申请人悬空
    const applications = await demandApplicationRepository.listByDemandId(id);
    for (const application of applications) {
      if (["PENDING", "APPROVED"].includes(application.status)) {
        await demandApplicationRepository.updateById(application.id, {
          status: ApplicationStatus.WITHDRAWN,
          reviewedAt: nowIso(),
          updatedAt: nowIso(),
        });
        await notificationService.notify({
          userId: application.applicantId,
          type: NotificationType.APPLICATION_RESULT,
          title: "需求已关闭",
          body: `你申请的「${demand.title}」已被发布者关闭。`,
          linkUrl: `/demands/${demand.id}`,
        });
      }
    }

    return readModel.mapDemandDetail(updated);
  }

  async function complete(id, userId) {
    const demand = await loadDemandOrThrow(id);
    assertOwner(demand.publisherId === userId, "只有发布者可以发起完成确认");
    if (![DemandStatus.RECRUITING, DemandStatus.IN_PROGRESS].includes(demand.status)) {
      throw ApiError.illegalState("当前状态的需求不能发起完成确认", { status: demand.status });
    }

    const updated = await demandRepository.updateById(id, {
      status: DemandStatus.PENDING_CONFIRM,
      updatedAt: nowIso(),
    });

    const approved = (await demandApplicationRepository.listByDemandId(id)).filter(
      (application) => application.status === ApplicationStatus.APPROVED
    );
    for (const application of approved) {
      await notificationService.notify({
        userId: application.applicantId,
        type: NotificationType.APPLICATION_RESULT,
        title: "合作等待确认完成",
        body: `「${demand.title}」的发布者发起了完成确认，请确认后互相评价。`,
        linkUrl: `/demands/${demand.id}`,
      });
    }

    return readModel.mapDemandDetail(updated);
  }

  async function confirm(id, userId) {
    const demand = await loadDemandOrThrow(id);
    if (demand.status !== DemandStatus.PENDING_CONFIRM) {
      throw ApiError.illegalState("该需求不在待确认状态", { status: demand.status });
    }

    const isPublisher = demand.publisherId === userId;
    const applications = await demandApplicationRepository.listByDemandId(id);
    const isParticipant = applications.some(
      (application) =>
        application.applicantId === userId && application.status === ApplicationStatus.APPROVED
    );
    if (!isPublisher && !isParticipant) {
      throw ApiError.forbidden("只有合作双方可以确认完成");
    }

    const updated = await demandRepository.updateById(id, {
      status: DemandStatus.COMPLETED,
      completedAt: nowIso(),
      updatedAt: nowIso(),
    });

    const recipients = new Set([demand.publisherId, ...applications.map((item) => item.applicantId)]);
    for (const recipientId of recipients) {
      if (recipientId === userId) continue;
      await notificationService.notify({
        userId: recipientId,
        type: NotificationType.APPLICATION_RESULT,
        title: "合作已完成",
        body: `「${demand.title}」已完成，现在可以给伙伴提交评价了。`,
        linkUrl: `/demands/${demand.id}`,
      });
    }

    return readModel.mapDemandDetail(updated);
  }

  async function apply(demandId, userId, payload = {}) {
    let demand = await loadDemandOrThrow(demandId);
    demand = await ensureAutoExpired(demand);

    if (demand.publisherId === userId) {
      throw ApiError.forbidden("不能申请自己发布的需求");
    }
    if (demand.status !== DemandStatus.RECRUITING) {
      throw ApiError.illegalState("该需求当前不接受申请", { status: demand.status });
    }

    const existing = await demandApplicationRepository.findActiveByDemandAndApplicant(demandId, userId);
    if (existing) {
      throw ApiError.duplicate("你已经申请过该需求，请等待发布者处理", { applicationId: existing.id });
    }

    const message = asText(payload.message);
    assert(message.length <= 500, "申请说明最多 500 个字符", { field: "message" });

    const application = await demandApplicationRepository.insert({
      demandId,
      applicantId: userId,
      message: message || null,
      availableTime: asText(payload.availableTime) || null,
      status: ApplicationStatus.PENDING,
      reviewedBy: null,
      reviewedAt: null,
    });

    await demandRepository.incrementApplicantCount(demandId, 1);

    await notificationService.notify({
      userId: demand.publisherId,
      type: NotificationType.DEMAND_APPLICATION,
      title: "收到新的需求申请",
      body: `有同学申请了「${demand.title}」。`,
      linkUrl: `/demands/${demand.id}`,
    });

    const applicant = await userRepository.findById(userId);
    const applicantProfile = await profileRepository.findByUserId(userId);
    const verificationStatus = await verificationRepository.statusOf(userId);

    return toDemandApplication({
      application,
      applicant,
      profile: applicantProfile,
      verificationStatus,
    });
  }

  async function listApplications(demandId, userId) {
    const demand = await loadDemandOrThrow(demandId);

    const rows = await demandApplicationRepository.listByDemandId(demandId);
    const isPublisher = demand.publisherId === userId;

    // 发布者能看到全部申请，申请人只能看到自己的记录
    const visible = isPublisher
      ? rows
      : rows.filter((application) => application.applicantId === userId);

    const users = await userRepository.all();
    const profiles = await profileRepository.all();
    const verifications = await verificationRepository.all();
    const userMap = new Map(users.map((item) => [item.id, item]));
    const profileMap = new Map(profiles.map((item) => [item.userId, item]));
    const verificationMap = new Map(verifications.map((item) => [item.userId, item.status]));

    return visible.map((application) =>
      toDemandApplication({
        application,
        applicant: userMap.get(application.applicantId) ?? null,
        profile: profileMap.get(application.applicantId) ?? null,
        verificationStatus: verificationMap.get(application.applicantId) ?? "UNVERIFIED",
      })
    );
  }

  async function reviewApplication(applicationId, userId, action) {
    const application = await demandApplicationRepository.findById(applicationId);
    if (!application) {
      throw ApiError.notFound("申请记录不存在");
    }

    const demand = await loadDemandOrThrow(application.demandId);
    assertOwner(demand.publisherId === userId, "只有发布者可以处理申请");
    if (application.status !== ApplicationStatus.PENDING) {
      throw ApiError.illegalState("该申请已处理，不能重复操作", { status: application.status });
    }
    if (action !== "APPROVE" && action !== "REJECT") {
      throw ApiError.validation("处理动作只能是 APPROVE 或 REJECT", { field: "action" });
    }

    const nextStatus =
      action === "APPROVE" ? ApplicationStatus.APPROVED : ApplicationStatus.REJECTED;

    const updated = await demandApplicationRepository.updateById(applicationId, {
      status: nextStatus,
      reviewedBy: userId,
      reviewedAt: nowIso(),
      updatedAt: nowIso(),
    });

    let conversation = null;
    if (nextStatus === ApplicationStatus.APPROVED) {
      if ([DemandStatus.RECRUITING, DemandStatus.DRAFT].includes(demand.status)) {
        await demandRepository.updateById(demand.id, {
          status: DemandStatus.IN_PROGRESS,
          updatedAt: nowIso(),
        });
      }
      const result = await conversationService.createOrGet({
        userId,
        targetUserId: application.applicantId,
        contextType: "DEMAND",
        contextId: demand.id,
      });
      conversation = result.conversation;
      await conversationService.sendSystemMessage(
        conversation.id,
        `申请已通过，「${demand.title}」的合作会话已建立。`
      );
    }

    await notificationService.notify({
      userId: application.applicantId,
      type: NotificationType.APPLICATION_RESULT,
      title: nextStatus === ApplicationStatus.APPROVED ? "申请已通过" : "申请未通过",
      body:
        nextStatus === ApplicationStatus.APPROVED
          ? `「${demand.title}」的发布者通过了你的申请，可以开始沟通了。`
          : `「${demand.title}」的发布者暂时没有通过你的申请。`,
      linkUrl: `/demands/${demand.id}`,
    });

    return {
      application: { ...updated },
      conversationId: conversation?.id ?? null,
    };
  }

  async function withdrawApplication(applicationId, userId) {
    const application = await demandApplicationRepository.findById(applicationId);
    if (!application) {
      throw ApiError.notFound("申请记录不存在");
    }
    assertOwner(application.applicantId === userId, "只能撤回自己的申请");
    if (application.status !== ApplicationStatus.PENDING) {
      throw ApiError.illegalState("只有待处理的申请可以撤回", { status: application.status });
    }

    const updated = await demandApplicationRepository.updateById(applicationId, {
      status: ApplicationStatus.WITHDRAWN,
      reviewedAt: nowIso(),
      updatedAt: nowIso(),
    });
    await demandRepository.incrementApplicantCount(application.demandId, -1);

    return { id: updated.id, status: updated.status };
  }

  async function listMine(userId, { pagination } = {}) {
    const demands = (await demandRepository.listActive()).filter(
      (demand) => demand.publisherId === userId
    );
    const summaries = await readModel.mapDemands(sortNewestFirst(demands));
    const page = pagination ?? { page: 1, pageSize: 12, offset: 0 };
    const { items, ...meta } = paginate(summaries, page);
    return { items, ...meta };
  }

  return {
    list,
    detail,
    create,
    update,
    publish,
    close,
    complete,
    confirm,
    apply,
    listApplications,
    reviewApplication,
    withdrawApplication,
    listMine,
  };
}

export default createDemandService;
