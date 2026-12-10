import ApiError from "../utils/ApiError.js";
import { paginate } from "../utils/pagination.js";
import { asText, includesKeyword, joinSearchable } from "../utils/text.js";
import { assertOneOf } from "../utils/validate.js";
import {
  ApplicationStatus,
  ConversationContextType,
  CooperationStatus,
  DemandStatus,
  ENUM_VALUES,
  ProjectMemberStatus,
  ProjectStatus,
} from "../config/enums.js";
import { toPublicProfile, toCurrentUser } from "../mappers/user.mapper.js";
import { toReview } from "../mappers/interaction.mapper.js";

/** 个人主页、资料编辑、我的技能与我的申请。 */
export function createUserService({ repositories, readModel }) {
  const {
    userRepository,
    profileRepository,
    verificationRepository,
    skillRepository,
    demandRepository,
    demandApplicationRepository,
    projectRepository,
    projectMemberRepository,
    conversationRepository,
    conversationMemberRepository,
    reviewRepository,
    notificationRepository,
  } = repositories;

  async function loadUserOrThrow(userId) {
    const user = await userRepository.findActiveById(userId);
    if (!user) {
      throw ApiError.notFound("用户不存在");
    }
    return user;
  }

  /**
   * 合作次数 = 真实完成的合作数量，不再累加技能上的展示字段。
   *
   * 三类来源：
   * - 需求：我发布且已完成的，以及我申请通过、需求已完成的那次合作
   * - 项目：我发起且已完成的项目，以及我作为在队成员参与并已完成的项目
   * - 会话：在「合作记录」里标记完成的合作（技能交换、私聊发起）
   *
   * 同一次合作可能同时出现在需求与会话两边（会话的 contextId 指向需求），
   * 所以统一用 `demand:id` / `project:id` 作为去重键，避免一次合作算两次。
   */
  async function countCompletedCollabs(userId) {
    const myConversationMemberships = await conversationMemberRepository.listByUserId(userId);

    const [demands, applications, projects, projectMemberships, conversations] = await Promise.all([
      demandRepository.listActive(),
      demandApplicationRepository.listByApplicantId(userId),
      projectRepository.listActive(),
      projectMemberRepository.listByUserId(userId),
      conversationRepository.listByMemberIds(
        myConversationMemberships.map((item) => item.conversationId)
      ),
    ]);

    const demandMap = new Map(demands.map((demand) => [demand.id, demand]));
    const projectMap = new Map(projects.map((project) => [project.id, project]));
    const completedKeys = new Set();

    for (const demand of demands) {
      if (demand.status === DemandStatus.COMPLETED && demand.publisherId === userId) {
        completedKeys.add(`demand:${demand.id}`);
      }
    }
    for (const application of applications) {
      if (application.status !== ApplicationStatus.APPROVED) continue;
      const demand = demandMap.get(application.demandId);
      if (demand?.status === DemandStatus.COMPLETED) {
        completedKeys.add(`demand:${demand.id}`);
      }
    }

    for (const project of projects) {
      if (project.status === ProjectStatus.COMPLETED && project.ownerId === userId) {
        completedKeys.add(`project:${project.id}`);
      }
    }
    for (const membership of projectMemberships) {
      if (membership.status && membership.status !== ProjectMemberStatus.ACTIVE) continue;
      const project = projectMap.get(membership.projectId);
      if (project?.status === ProjectStatus.COMPLETED) {
        completedKeys.add(`project:${project.id}`);
      }
    }

    for (const conversation of conversations) {
      const status = conversation.cooperationStatus ?? CooperationStatus.CONFIRMED;
      if (status !== CooperationStatus.COMPLETED) continue;

      if (
        conversation.contextType === ConversationContextType.DEMAND &&
        conversation.contextId
      ) {
        completedKeys.add(`demand:${conversation.contextId}`);
      } else if (
        conversation.contextType === ConversationContextType.PROJECT &&
        conversation.contextId
      ) {
        completedKeys.add(`project:${conversation.contextId}`);
      } else {
        completedKeys.add(`conversation:${conversation.id}`);
      }
    }

    return completedKeys.size;
  }

  async function statsOf(userId) {
    const [skills, rating, collabCount] = await Promise.all([
      skillRepository.listByUser(userId),
      reviewRepository.averageRating(userId),
      countCompletedCollabs(userId),
    ]);

    return {
      skillCount: skills.filter((skill) => skill.isVisible !== false && !skill.deletedAt).length,
      collabCount,
      reviewCount: rating.count,
      ratingAvg: rating.average,
    };
  }

  async function publicProfile(userId) {
    const user = await loadUserOrThrow(userId);
    const [profile, verificationStatus, stats] = await Promise.all([
      profileRepository.findByUserId(userId),
      verificationRepository.statusOf(userId),
      statsOf(userId),
    ]);
    return toPublicProfile(user, profile, verificationStatus, stats);
  }

  async function myProfile(auth) {
    const [profile, verificationStatus, stats, unreadCount] = await Promise.all([
      profileRepository.findByUserId(auth.user.id),
      verificationRepository.statusOf(auth.user.id),
      statsOf(auth.user.id),
      notificationRepository.countUnread(auth.user.id),
    ]);
    return {
      ...toCurrentUser(auth.user, profile, verificationStatus),
      stats,
      unreadNotificationCount: unreadCount,
    };
  }

  async function updateMyProfile(userId, payload = {}) {
    const patch = {};

    if (payload.name !== undefined) {
      const name = asText(payload.name);
      if (name.length < 1 || name.length > 30) {
        throw ApiError.validation("昵称需 1-30 个字符", { field: "name" });
      }
      patch.name = name;
    }
    if (payload.avatarKey !== undefined) {
      patch.avatarKey = asText(payload.avatarKey) || null;
    }
    if (payload.avatarUrl !== undefined) {
      patch.avatarUrl = asText(payload.avatarUrl) || null;
    }
    if (payload.school !== undefined) {
      patch.school = asText(payload.school) || null;
    }
    if (payload.major !== undefined) {
      patch.major = asText(payload.major) || null;
    }
    if (payload.grade !== undefined) {
      patch.grade = asText(payload.grade) || null;
    }
    if (payload.bio !== undefined) {
      const bio = asText(payload.bio);
      if (bio.length > 300) {
        throw ApiError.validation("个人简介最多 300 个字符", { field: "bio" });
      }
      patch.bio = bio || null;
    }
    if (payload.profileVisibility !== undefined) {
      assertOneOf(payload.profileVisibility, ENUM_VALUES.visibility, "profileVisibility");
      patch.profileVisibility = payload.profileVisibility;
    }
    if (payload.contactVisibility !== undefined) {
      assertOneOf(payload.contactVisibility, ENUM_VALUES.contactPreference, "contactVisibility");
      patch.contactVisibility = payload.contactVisibility;
    }

    if (Object.keys(patch).length === 0) {
      throw ApiError.validation("没有需要更新的字段");
    }

    await profileRepository.upsert(userId, patch);
    const user = await loadUserOrThrow(userId);
    const profile = await profileRepository.findByUserId(userId);
    const verificationStatus = await verificationRepository.statusOf(userId);
    return toCurrentUser(user, profile, verificationStatus);
  }

  async function skillsOf(userId, { pagination } = {}) {
    const skills = await skillRepository.listByUser(userId);
    const visible = skills.filter((skill) => skill.isVisible !== false && !skill.deletedAt);
    const summaries = await readModel.mapSkills(visible);
    const page = pagination ?? { page: 1, pageSize: 12, offset: 0 };
    const { items, ...meta } = paginate(summaries, page);
    return { items, ...meta };
  }

  async function mySkills(userId, options) {
    return skillsOf(userId, options);
  }

  async function myApplications(userId, { pagination } = {}) {
    const applications = await demandApplicationRepository.listByApplicantId(userId);
    const items = [];
    for (const application of applications) {
      const demand = await demandRepository.findActiveById(application.demandId);
      items.push({
        id: application.id,
        status: application.status,
        message: application.message ?? null,
        availableTime: application.availableTime ?? null,
        reviewedAt: application.reviewedAt ?? null,
        createdAt: application.createdAt,
        demand: demand ? await readModel.mapDemand(demand) : null,
      });
    }
    const page = pagination ?? { page: 1, pageSize: 12, offset: 0 };
    const { items: slice, ...meta } = paginate(items, page);
    return { items: slice, ...meta };
  }

  async function reviewsOf(userId, { pagination } = {}) {
    await loadUserOrThrow(userId);
    const rows = await reviewRepository.listByReviewee(userId);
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
        reviewee: userMap.get(review.revieweeId) ?? null,
        revieweeProfile: profileMap.get(review.revieweeId) ?? null,
        revieweeVerification: verificationMap.get(review.revieweeId) ?? "UNVERIFIED",
      })
    );

    const page = pagination ?? { page: 1, pageSize: 12, offset: 0 };
    const { items: slice, ...meta } = paginate(items, page);
    return { items: slice, ...meta };
  }

  async function searchUsers(keyword = "") {
    const text = asText(keyword);
    const [users, profiles] = await Promise.all([userRepository.all(), profileRepository.all()]);
    const profileMap = new Map(profiles.map((item) => [item.userId, item]));
    return users
      .filter((user) => user.status === "ACTIVE" && !user.deletedAt)
      .filter((user) => {
        const profile = profileMap.get(user.id);
        return (
          !text ||
          includesKeyword(
            joinSearchable(profile?.name, profile?.major, profile?.school, user.account),
            text
          )
        );
      })
      .map((user) => ({
        id: user.id,
        name: profileMap.get(user.id)?.name ?? user.account,
        avatarKey: profileMap.get(user.id)?.avatarKey ?? null,
      }));
  }

  return {
    publicProfile,
    myProfile,
    updateMyProfile,
    skillsOf,
    mySkills,
    myApplications,
    reviewsOf,
    searchUsers,
  };
}

export default createUserService;
