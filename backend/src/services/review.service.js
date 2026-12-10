import ApiError from "../utils/ApiError.js";
import { paginate } from "../utils/pagination.js";
import { asText } from "../utils/text.js";
import { assert, assertOneOf } from "../utils/validate.js";
import {
  ApplicationStatus,
  CooperationStatus,
  DemandStatus,
  ENUM_VALUES,
  NotificationType,
  ProjectStatus,
  REVIEW_DIMENSIONS,
  ReviewStatus,
  ReviewTargetType,
} from "../config/enums.js";
import { toReview } from "../mappers/interaction.mapper.js";
import { toUserSummary } from "../mappers/user.mapper.js";

/**
 * 评价：只有已完成合作的参与方可以互评，且同一合作对同一人只能评价一次。
 *
 * 评分形态为四项维度（守时履约 / 沟通协作 / 交付质量 / 专业能力）各 1-5 星，
 * 服务端取均值（保留一位小数）写入 rating 作为总评，保证个人主页均分与旧数据兼容。
 * 不设提交时间窗口：合作完成后随时可评，评价提交后长期可见。
 */
export function createReviewService({ repositories, notificationService }) {
  const {
    reviewRepository,
    demandRepository,
    demandApplicationRepository,
    projectRepository,
    projectMemberRepository,
    conversationRepository,
    conversationMemberRepository,
    userRepository,
    profileRepository,
    verificationRepository,
  } = repositories;

  /** 解析四项维度；兼容只传 rating 的旧客户端与冒烟脚本（四项同分）。 */
  function resolveDimensions(payload) {
    const raw = payload.dimensions;
    if (raw === undefined || raw === null) {
      const legacy = Number(payload.rating);
      assert(Number.isInteger(legacy) && legacy >= 1 && legacy <= 5, "评分必须是 1-5 的整数", {
        field: "rating",
      });
      return Object.fromEntries(REVIEW_DIMENSIONS.map((key) => [key, legacy]));
    }

    assert(typeof raw === "object" && !Array.isArray(raw), "dimensions 必须是对象", {
      field: "dimensions",
    });
    const dimensions = {};
    for (const key of REVIEW_DIMENSIONS) {
      const value = Number(raw[key]);
      assert(Number.isInteger(value) && value >= 1 && value <= 5, `${key} 评分必须是 1-5 的整数`, {
        field: `dimensions.${key}`,
      });
      dimensions[key] = value;
    }
    return dimensions;
  }

  async function resolveCollab(targetType, targetId) {
    if (targetType === ReviewTargetType.DEMAND) {
      const demand = await demandRepository.findActiveById(targetId);
      if (!demand) {
        throw ApiError.notFound("需求不存在");
      }
      if (demand.status !== DemandStatus.COMPLETED) {
        throw ApiError.illegalState("需求完成后才能评价", { status: demand.status });
      }

      const applications = await demandApplicationRepository.listByDemandId(targetId);
      const participants = new Set([
        demand.publisherId,
        ...applications
          .filter((item) => item.status === ApplicationStatus.APPROVED)
          .map((item) => item.applicantId),
      ]);

      return { target: demand, participants, title: demand.title };
    }

    if (targetType === ReviewTargetType.PROJECT) {
      const project = await projectRepository.findActiveById(targetId);
      if (!project) {
        throw ApiError.notFound("项目不存在");
      }
      if (project.status !== ProjectStatus.COMPLETED) {
        throw ApiError.illegalState("项目完成后才能评价", { status: project.status });
      }

      const members = await projectMemberRepository.listActiveByProjectId(targetId);
      const participants = new Set([project.ownerId, ...members.map((item) => item.userId)]);
      return { target: project, participants, title: project.title };
    }

    if (targetType === ReviewTargetType.CONVERSATION) {
      const conversation = await conversationRepository.findById(targetId);
      if (!conversation) {
        throw ApiError.notFound("会话不存在");
      }
      const status = conversation.cooperationStatus ?? CooperationStatus.CONFIRMED;
      if (status !== CooperationStatus.COMPLETED) {
        throw ApiError.illegalState("会话合作完成后才能评价", { status });
      }

      const members = await conversationMemberRepository.listByConversationId(targetId);
      const participants = new Set(members.map((item) => item.userId));
      const initiatorProfile = await profileRepository.findByUserId(conversation.cooperationInitiatorId);
      return {
        target: conversation,
        participants,
        title: `与 ${initiatorProfile?.name ?? "同学"} 的合作`,
      };
    }

    throw ApiError.validation("targetType 只能是 DEMAND、PROJECT 或 CONVERSATION", {
      field: "targetType",
    });
  }

  async function create(userId, payload = {}) {
    const targetType = payload.targetType;
    const targetId = asText(payload.targetId);
    const revieweeId = asText(payload.revieweeId);
    const content = asText(payload.content);
    const dimensions = resolveDimensions(payload);
    const rating = Number(
      (
        REVIEW_DIMENSIONS.reduce((total, key) => total + dimensions[key], 0) /
        REVIEW_DIMENSIONS.length
      ).toFixed(1)
    );

    assertOneOf(targetType, ENUM_VALUES.reviewTargetType, "targetType");
    assert(targetId, "targetId 不能为空", { field: "targetId" });
    assert(revieweeId, "revieweeId 不能为空", { field: "revieweeId" });
    assert(content.length <= 500, "评价内容最多 500 个字符", { field: "content" });
    assert(revieweeId !== userId, "不能评价自己");

    const { target, participants, title } = await resolveCollab(targetType, targetId);

    if (!participants.has(userId)) {
      throw ApiError.forbidden("你不是该合作的参与方，无法评价");
    }
    if (!participants.has(revieweeId)) {
      throw ApiError.validation("被评价人不是该合作的参与方", { field: "revieweeId" });
    }

    const existing = await reviewRepository.findByUniqueKey({
      targetType,
      targetId,
      reviewerId: userId,
      revieweeId,
    });
    if (existing) {
      throw ApiError.duplicate("你已经评价过该合作", { reviewId: existing.id });
    }

    const review = await reviewRepository.insert({
      targetType,
      targetId,
      reviewerId: userId,
      revieweeId,
      rating,
      dimensions,
      content: content || null,
      status: ReviewStatus.VISIBLE,
    });

    await notificationService.notify({
      userId: revieweeId,
      type: NotificationType.REVIEW_RECEIVED,
      title: "收到新的合作评价",
      body: `你在「${title}」中收到一条 ${rating} 星评价。`,
      linkUrl: `/users/${revieweeId}`,
    });

    const reviewer = await userRepository.findById(userId);
    const reviewerProfile = await profileRepository.findByUserId(userId);
    const reviewerVerification = await verificationRepository.statusOf(userId);
    const reviewee = await userRepository.findById(revieweeId);
    const revieweeProfile = await profileRepository.findByUserId(revieweeId);
    const revieweeVerification = await verificationRepository.statusOf(revieweeId);

    return toReview({
      review,
      reviewer,
      reviewerProfile,
      reviewerVerification,
      reviewee,
      revieweeProfile,
      revieweeVerification,
    });
  }

  async function listForTarget(targetType, targetId, { pagination } = {}) {
    assertOneOf(targetType, ENUM_VALUES.reviewTargetType, "targetType");
    const rows = await reviewRepository.listByTarget(targetType, targetId);

    const [users, profiles, verifications] = await Promise.all([
      userRepository.all(),
      profileRepository.all(),
      verificationRepository.all(),
    ]);
    const userMap = new Map(users.map((item) => [item.id, item]));
    const profileMap = new Map(profiles.map((item) => [item.userId, item]));
    const verificationMap = new Map(verifications.map((item) => [item.userId, item.status]));

    const items = rows.map((review) =>
      toReview({
        review,
        reviewer: userMap.get(review.reviewerId) ?? null,
        reviewerProfile: profileMap.get(review.reviewerId) ?? null,
        reviewerVerification: verificationMap.get(review.reviewerId) ?? "UNVERIFIED",
        reviewee: userMap.get(review.revieweeId) ?? null,
        revieweeProfile: profileMap.get(review.revieweeId) ?? null,
        revieweeVerification: verificationMap.get(review.revieweeId) ?? "UNVERIFIED",
      })
    );

    const page = pagination ?? { page: 1, pageSize: 12, offset: 0 };
    const { items: slice, ...meta } = paginate(items, page);
    return { items: slice, ...meta };
  }

  /** 总评均分 + 四项维度各自均分（旧评价没有维度时该项返回 0）。 */
  async function summaryOf(revieweeId) {
    const [{ average, count }, rows] = await Promise.all([
      reviewRepository.averageRating(revieweeId),
      reviewRepository.listByReviewee(revieweeId),
    ]);

    const dimensions = {};
    for (const key of REVIEW_DIMENSIONS) {
      const values = rows
        .map((row) => Number(row.dimensions?.[key]))
        .filter((value) => Number.isFinite(value) && value > 0);
      dimensions[key] = values.length
        ? Number((values.reduce((total, value) => total + value, 0) / values.length).toFixed(2))
        : 0;
    }

    return { average, count, dimensions };
  }

  /**
   * 我参与的已完成合作里，每个「合作 × 可评价对象」的状态清单。
   * 详情弹窗按 targetId 过滤、个人中心整表渲染，两处共用这一份数据。
   * 需求 / 项目 / 会话合作三类来源统一在这里汇总。
   */
  async function listReviewable(userId) {
    const myConversationMemberships = await conversationMemberRepository.listByUserId(userId);
    const conversations = await conversationRepository.listByMemberIds(
      myConversationMemberships.map((item) => item.conversationId)
    );

    const [
      demands,
      myApplications,
      projects,
      myMemberships,
      myReviews,
      users,
      profiles,
      verifications,
    ] = await Promise.all([
      demandRepository.listActive(),
      demandApplicationRepository.listByApplicantId(userId),
      projectRepository.listActive(),
      projectMemberRepository.listByUserId(userId),
      reviewRepository.listByReviewer(userId),
      userRepository.all(),
      profileRepository.all(),
      verificationRepository.all(),
    ]);

    const userMap = new Map(users.map((item) => [item.id, item]));
    const profileMap = new Map(profiles.map((item) => [item.userId, item]));
    const verificationMap = new Map(verifications.map((item) => [item.userId, item.status]));
    const reviewed = new Map(
      myReviews.map((item) => [
        `${item.targetType}:${item.targetId}:${item.revieweeId}`,
        item.id,
      ])
    );

    const approvedDemandIds = new Set(
      myApplications
        .filter((item) => item.status === ApplicationStatus.APPROVED)
        .map((item) => item.demandId)
    );
    const memberProjectIds = new Set(myMemberships.map((item) => item.projectId));

    const collabs = [];

    for (const demand of demands) {
      if (demand.status !== DemandStatus.COMPLETED) continue;
      if (demand.publisherId !== userId && !approvedDemandIds.has(demand.id)) continue;

      const applications = await demandApplicationRepository.listByDemandId(demand.id);
      const participants = new Set([
        demand.publisherId,
        ...applications
          .filter((item) => item.status === ApplicationStatus.APPROVED)
          .map((item) => item.applicantId),
      ]);
      collabs.push({
        targetType: ReviewTargetType.DEMAND,
        targetId: demand.id,
        title: demand.title,
        completedAt: demand.completedAt ?? demand.updatedAt ?? null,
        participants,
      });
    }

    for (const project of projects) {
      if (project.status !== ProjectStatus.COMPLETED) continue;
      if (project.ownerId !== userId && !memberProjectIds.has(project.id)) continue;

      const members = await projectMemberRepository.listActiveByProjectId(project.id);
      const participants = new Set([project.ownerId, ...members.map((item) => item.userId)]);
      collabs.push({
        targetType: ReviewTargetType.PROJECT,
        targetId: project.id,
        title: project.title,
        completedAt: project.completedAt ?? project.updatedAt ?? null,
        participants,
      });
    }

    for (const conversation of conversations) {
      const status = conversation.cooperationStatus ?? CooperationStatus.CONFIRMED;
      if (status !== CooperationStatus.COMPLETED) continue;

      const members = await conversationMemberRepository.listByConversationId(conversation.id);
      const participants = new Set(members.map((item) => item.userId));
      if (!participants.has(userId)) continue;

      const peerId = [...participants].find((id) => id !== userId);
      const peerProfile = peerId ? profileMap.get(peerId) : null;
      collabs.push({
        targetType: ReviewTargetType.CONVERSATION,
        targetId: conversation.id,
        title: `与 ${peerProfile?.name ?? userMap.get(peerId)?.name ?? "同学"} 的合作`,
        completedAt:
          conversation.cooperationCompletedAt ?? conversation.cooperationUpdatedAt ?? null,
        participants,
      });
    }

    collabs.sort((left, right) =>
      String(right.completedAt ?? "").localeCompare(String(left.completedAt ?? ""))
    );

    const items = [];
    for (const collab of collabs) {
      for (const revieweeId of collab.participants) {
        if (revieweeId === userId) continue;
        const user = userMap.get(revieweeId);
        if (!user) continue;

        const key = `${collab.targetType}:${collab.targetId}:${revieweeId}`;
        items.push({
          targetType: collab.targetType,
          targetId: collab.targetId,
          title: collab.title,
          completedAt: collab.completedAt,
          reviewee: toUserSummary(
            user,
            profileMap.get(revieweeId) ?? null,
            verificationMap.get(revieweeId) ?? "UNVERIFIED"
          ),
          reviewed: reviewed.has(key),
          reviewId: reviewed.get(key) ?? null,
        });
      }
    }

    return { items };
  }

  return { create, listForTarget, summaryOf, listReviewable };
}

export default createReviewService;
