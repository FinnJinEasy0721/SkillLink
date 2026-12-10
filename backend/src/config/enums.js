/**
 * 全局语义枚举。
 * 数据库与接口只保存/返回这里的常量，中文文案与颜色由前端映射。
 */

export const UserStatus = Object.freeze({
  ACTIVE: "ACTIVE",
  DISABLED: "DISABLED",
  DELETED: "DELETED",
});

export const VerificationStatus = Object.freeze({
  UNVERIFIED: "UNVERIFIED",
  PENDING: "PENDING",
  VERIFIED: "VERIFIED",
  REJECTED: "REJECTED",
});

export const VerificationMethod = Object.freeze({
  EMAIL: "EMAIL",
  STUDENT_CARD: "STUDENT_CARD",
});

export const Visibility = Object.freeze({
  PUBLIC: "PUBLIC",
  CAMPUS: "CAMPUS",
  PRIVATE: "PRIVATE",
});

export const ContactPreference = Object.freeze({
  IN_APP: "IN_APP",
  VERIFIED_ONLY: "VERIFIED_ONLY",
});

export const AvailabilityStatus = Object.freeze({
  AVAILABLE: "AVAILABLE",
  LOOKING: "LOOKING",
  BUSY: "BUSY",
  CLOSED: "CLOSED",
});

export const DemandType = Object.freeze({
  PROJECT_TEAM: "PROJECT_TEAM",
  SKILL_EXCHANGE: "SKILL_EXCHANGE",
  SKILL_HELP: "SKILL_HELP",
});

export const DemandStatus = Object.freeze({
  DRAFT: "DRAFT",
  RECRUITING: "RECRUITING",
  IN_PROGRESS: "IN_PROGRESS",
  PENDING_CONFIRM: "PENDING_CONFIRM",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
  EXPIRED: "EXPIRED",
});

export const ProjectStatus = Object.freeze({
  DRAFT: "DRAFT",
  RECRUITING: "RECRUITING",
  TEAM_FORMED: "TEAM_FORMED",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  DISSOLVED: "DISSOLVED",
});

export const ApplicationStatus = Object.freeze({
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  WITHDRAWN: "WITHDRAWN",
  EXPIRED: "EXPIRED",
});

export const ProjectMemberStatus = Object.freeze({
  ACTIVE: "ACTIVE",
  REMOVED: "REMOVED",
  LEFT: "LEFT",
});

export const ConversationContextType = Object.freeze({
  SKILL: "SKILL",
  DEMAND: "DEMAND",
  PROJECT: "PROJECT",
  DIRECT: "DIRECT",
});

export const MessageType = Object.freeze({
  TEXT: "TEXT",
  IMAGE: "IMAGE",
  FILE: "FILE",
  SYSTEM: "SYSTEM",
});

/**
 * 会话内的合作状态。
 * PENDING    发起方已发出合作邀请，等待对方确认
 * CONFIRMED  接收方已确认合作，双方协作中
 * COMPLETED  咨询人（发起方）标记合作完成，双方可互评
 * TERMINATED 一方请求终止、另一方确认后终止
 * CANCELLED  待确认阶段任一方取消 / 放弃，会话仍可继续聊天
 *
 * 注：COMPLETED / TERMINATED 是终态且需要保留为历史记录，
 * 终态会话不会被重新发起合作时复用，避免记录被覆盖。
 */
export const CooperationStatus = Object.freeze({
  PENDING: "PENDING",
  CONFIRMED: "CONFIRMED",
  COMPLETED: "COMPLETED",
  TERMINATED: "TERMINATED",
  CANCELLED: "CANCELLED",
});

/** 会话内合作状态的操作动作（接口入参）。 */
export const CooperationAction = Object.freeze({
  CONFIRM: "CONFIRM", // 接收方确认合作：PENDING -> CONFIRMED
  CANCEL: "CANCEL", // 待确认阶段取消 / 放弃：-> CANCELLED
  COMPLETE: "COMPLETE", // 咨询人标记完成：CONFIRMED -> COMPLETED
  REQUEST_TERMINATE: "REQUEST_TERMINATE", // 任一方请求终止：写入 terminationRequest
  WITHDRAW_TERMINATE: "WITHDRAW_TERMINATE", // 请求方撤回：清除 terminationRequest
  CONFIRM_TERMINATE: "CONFIRM_TERMINATE", // 对方同意终止：-> TERMINATED
  REJECT_TERMINATE: "REJECT_TERMINATE", // 对方驳回：回到 CONFIRMED 继续合作
});

export const FavoriteTargetType = Object.freeze({
  SKILL: "SKILL",
  DEMAND: "DEMAND",
  PROJECT: "PROJECT",
  USER: "USER",
});

export const ReviewTargetType = Object.freeze({
  DEMAND: "DEMAND",
  PROJECT: "PROJECT",
  CONVERSATION: "CONVERSATION",
});

export const ReviewStatus = Object.freeze({
  VISIBLE: "VISIBLE",
  HIDDEN: "HIDDEN",
});

/**
 * 合作评价维度，数组顺序即前端展示顺序。
 * 每项独立打 1-5 星，服务端取均值写入 review.rating 作为总评。
 */
export const REVIEW_DIMENSIONS = Object.freeze([
  "punctuality",
  "communication",
  "quality",
  "professionalism",
]);

export const NotificationType = Object.freeze({
  DEMAND_APPLICATION: "DEMAND_APPLICATION",
  APPLICATION_RESULT: "APPLICATION_RESULT",
  PROJECT_INVITE: "PROJECT_INVITE",
  PROJECT_APPLICATION: "PROJECT_APPLICATION",
  REVIEW_RECEIVED: "REVIEW_RECEIVED",
  COOPERATION_CONFIRMED: "COOPERATION_CONFIRMED",
  COOPERATION_COMPLETED: "COOPERATION_COMPLETED",
  TERMINATION_REQUESTED: "TERMINATION_REQUESTED",
  TERMINATION_CONFIRMED: "TERMINATION_CONFIRMED",
  TERMINATION_REJECTED: "TERMINATION_REJECTED",
  TERMINATION_WITHDRAWN: "TERMINATION_WITHDRAWN",
  SYSTEM: "SYSTEM",
});

export const ReportTargetType = Object.freeze({
  USER: "USER",
  SKILL: "SKILL",
  DEMAND: "DEMAND",
  PROJECT: "PROJECT",
  MESSAGE: "MESSAGE",
});

export const ReportStatus = Object.freeze({
  PENDING: "PENDING",
  REVIEWING: "REVIEWING",
  RESOLVED: "RESOLVED",
  REJECTED: "REJECTED",
});

/**
 * 枚举合法性校验表：字段名 -> 允许值集合。
 * service 层用它做入参校验，避免各处重复写数组。
 */
export const ENUM_VALUES = Object.freeze({
  availabilityStatus: Object.values(AvailabilityStatus),
  demandType: Object.values(DemandType),
  demandStatus: Object.values(DemandStatus),
  projectStatus: Object.values(ProjectStatus),
  applicationStatus: Object.values(ApplicationStatus),
  messageType: Object.values(MessageType),
  favoriteTargetType: Object.values(FavoriteTargetType),
  reviewTargetType: Object.values(ReviewTargetType),
  cooperationAction: Object.values(CooperationAction),
  visibility: Object.values(Visibility),
  contactPreference: Object.values(ContactPreference),
});
