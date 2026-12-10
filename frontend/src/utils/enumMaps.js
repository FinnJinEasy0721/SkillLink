/**
 * 后端语义枚举 -> 前端展示文案与样式键。
 * 后端只返回枚举，颜色、图标、中文文案统一在这里映射。
 */

export const AVAILABILITY_VIEW = {
  AVAILABLE: { label: "可合作", tone: "available" },
  LOOKING: { label: "寻找伙伴", tone: "looking" },
  BUSY: { label: "暂时忙碌", tone: "busy" },
  CLOSED: { label: "已下架", tone: "closed" },
};

export const DEMAND_TYPE_VIEW = {
  PROJECT_TEAM: { label: "项目组队", tone: "blue", icon: "Users" },
  SKILL_EXCHANGE: { label: "技能交换", tone: "violet", icon: "Repeat2" },
  SKILL_HELP: { label: "技能需求", tone: "amber", icon: "Presentation" },
};

export const DEMAND_STATUS_VIEW = {
  DRAFT: { label: "草稿", tone: "muted" },
  RECRUITING: { label: "招募中", tone: "available" },
  IN_PROGRESS: { label: "进行中", tone: "looking" },
  PENDING_CONFIRM: { label: "待确认", tone: "looking" },
  COMPLETED: { label: "已完成", tone: "done" },
  CANCELLED: { label: "已取消", tone: "closed" },
  EXPIRED: { label: "已过期", tone: "closed" },
};

export const APPLICATION_STATUS_VIEW = {
  PENDING: { label: "待处理", tone: "looking" },
  APPROVED: { label: "已通过", tone: "available" },
  REJECTED: { label: "已拒绝", tone: "closed" },
  WITHDRAWN: { label: "已撤回", tone: "muted" },
  EXPIRED: { label: "已过期", tone: "closed" },
};

export const PROJECT_STATUS_VIEW = {
  DRAFT: { label: "草稿", tone: "muted" },
  RECRUITING: { label: "招募中", tone: "available" },
  TEAM_FORMED: { label: "组队完成", tone: "looking" },
  IN_PROGRESS: { label: "进行中", tone: "looking" },
  COMPLETED: { label: "已完成", tone: "done" },
  DISSOLVED: { label: "已解散", tone: "closed" },
};

/** 会话合作状态：SkillLink 记录页与状态徽章共用。 */
export const COOPERATION_STATUS_VIEW = {
  PENDING: { label: "等待对方接受", tone: "pending" },
  CONFIRMED: { label: "进行中", tone: "confirmed" },
  COMPLETED: { label: "已完成", tone: "done" },
  TERMINATED: { label: "已终止", tone: "closed" },
  CANCELLED: { label: "已取消", tone: "closed" },
};

/** 会话来源的中文标签（私信页与记录页共用）。 */
export const CONVERSATION_CONTEXT_VIEW = {
  SKILL: { label: "来自技能", tone: "blue" },
  DEMAND: { label: "来自需求", tone: "violet" },
  PROJECT: { label: "来自项目", tone: "amber" },
  DIRECT: { label: "直接私聊", tone: "muted" },
};

/** 站内通知类型 -> 展示标签与色调。 */
export const NOTIFICATION_TYPE_VIEW = {
  DEMAND_APPLICATION: { label: "需求申请", tone: "blue" },
  APPLICATION_RESULT: { label: "申请结果", tone: "violet" },
  PROJECT_INVITE: { label: "项目邀请", tone: "blue" },
  PROJECT_APPLICATION: { label: "项目申请", tone: "violet" },
  REVIEW_RECEIVED: { label: "收到评价", tone: "amber" },
  COOPERATION_CONFIRMED: { label: "合作已确认", tone: "green" },
  COOPERATION_COMPLETED: { label: "合作已完成", tone: "green" },
  TERMINATION_REQUESTED: { label: "终止合作请求", tone: "amber" },
  TERMINATION_CONFIRMED: { label: "合作已终止", tone: "muted" },
  TERMINATION_REJECTED: { label: "请求被驳回", tone: "muted" },
  TERMINATION_WITHDRAWN: { label: "请求已撤回", tone: "muted" },
  SYSTEM: { label: "系统通知", tone: "muted" },
};

/** 合作评价的四项维度，顺序与后端 REVIEW_DIMENSIONS 一致。 */
export const REVIEW_DIMENSION_VIEW = [
  { key: "punctuality", label: "守时履约", hint: "按约定时间推进、按时交付" },
  { key: "communication", label: "沟通协作", hint: "回应及时、配合顺畅" },
  { key: "quality", label: "交付质量", hint: "成果完整、符合预期" },
  { key: "professionalism", label: "专业能力", hint: "技能扎实、解决问题到位" },
];

/** 评价所属合作类型的中文文案。 */
export const REVIEW_TARGET_VIEW = {
  DEMAND: { label: "需求合作", tone: "violet" },
  PROJECT: { label: "项目组队", tone: "blue" },
  CONVERSATION: { label: "技能合作", tone: "green" },
};

export function viewOf(map, key, fallback) {
  return map[key] ?? fallback ?? { label: key ?? "", tone: "muted" };
}
