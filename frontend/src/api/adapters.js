import {
  APPLICATION_STATUS_VIEW,
  AVAILABILITY_VIEW,
  DEMAND_STATUS_VIEW,
  DEMAND_TYPE_VIEW,
  PROJECT_STATUS_VIEW,
  viewOf,
} from "../utils/enumMaps.js";
import {
  formatDateRange,
  formatDeadline,
  formatFen,
  formatMajor,
  formatRating,
  formatRelativeTime,
  formatSkillCount,
  formatStatValue,
} from "../utils/format.js";

/**
 * 接口 DTO -> 现有组件的视图模型。
 *
 * 组件只认识 mock 时代的中文字段（name / status / category / works 等），
 * 这一层负责把语义枚举翻译成展示字段，避免为了接后端而改动 UI 结构。
 */

export function toSkillView(skill) {
  if (!skill) return null;
  const availability = viewOf(AVAILABILITY_VIEW, skill.availabilityStatus);

  return {
    id: skill.id,
    ownerId: skill.owner?.id ?? null,
    name: skill.owner?.name ?? "同学",
    avatar: skill.owner?.avatarKey ?? "lin",
    major: formatMajor(skill.owner?.major, skill.owner?.grade),
    verificationStatus: skill.owner?.verificationStatus ?? "UNVERIFIED",
    title: skill.title,
    category: skill.category?.name ?? "其他技能",
    categoryCode: skill.category?.code ?? "other",
    description: skill.description ?? "",
    longDescription: skill.longDescription ?? skill.description ?? "",
    tags: Array.isArray(skill.tags) ? skill.tags : [],
    status: availability.label,
    statusTone: availability.tone,
    availabilityStatus: skill.availabilityStatus,
    rating: formatRating(skill.rating),
    collabs: skill.collabCount ?? 0,
    response: skill.responseTime ?? "通常 1 天内回复",
    availability: skill.availability ?? "时间可协商",
    availabilityNote: skill.availabilityNote ?? "",
    works: Array.isArray(skill.works)
      ? skill.works.map((work) => (typeof work === "string" ? work : work?.title)).filter(Boolean)
      : [],
    createdAt: skill.createdAt ?? null,
    isFavorite: Boolean(skill.isFavorited),
    source: "api",
  };
}

export function toSkillViews(skills) {
  return Array.isArray(skills) ? skills.map(toSkillView).filter(Boolean) : [];
}

export function toDemandView(demand) {
  if (!demand) return null;
  const type = viewOf(DEMAND_TYPE_VIEW, demand.type);
  const status = viewOf(DEMAND_STATUS_VIEW, demand.status);

  return {
    id: demand.id,
    publisherId: demand.publisher?.id ?? null,
    type: type.label,
    typeCode: demand.type,
    categoryCode: demand.category?.code ?? null,
    tone: type.tone,
    icon: type.icon ?? "Users",
    status: status.label,
    statusTone: status.tone,
    statusCode: demand.status,
    title: demand.title ?? "",
    description: demand.description ?? "",
    longDescription: demand.longDescription ?? demand.description ?? "",
    author: demand.publisher?.name ?? "同学",
    avatar: demand.publisher?.avatarKey ?? "lin",
    major: formatMajor(demand.publisher?.major, demand.publisher?.grade),
    time: formatRelativeTime(demand.createdAt),
    applicants: demand.applicantCount ?? 0,
    members: demand.memberSummary ?? "正在招募",
    deadline: formatDeadline(demand.deadlineAt, { status: demand.status }),
    deadlineAt: demand.deadlineAt ?? null,
    reward: demand.rewardText ?? formatFen(demand.budgetFen) ?? "面议",
    requirements: Array.isArray(demand.requirements) ? demand.requirements : [],
    createdAt: demand.createdAt ?? null,
    isFavorite: Boolean(demand.isFavorited),
    source: "api",
  };
}

export function toDemandViews(demands) {
  return Array.isArray(demands) ? demands.map(toDemandView).filter(Boolean) : [];
}

export function toCategoryView(category) {
  return {
    id: category.id,
    code: category.code,
    name: category.name,
    count: formatSkillCount(category.skillCount),
    skillCount: category.skillCount ?? 0,
    icon: category.iconKey ?? "Shapes",
    tone: category.themeKey ?? "blue",
  };
}

export function toCategoryViews(categories) {
  return Array.isArray(categories) ? categories.map(toCategoryView) : [];
}

/** 社区统计：接口返回数字，UI 需要 "2,800+" 这种文案。 */
export function toCommunityStats(stats) {
  if (!stats) return null;
  return [
    { value: formatStatValue(stats.studentCount), label: "在校同学" },
    { value: formatStatValue(stats.skillCount), label: "技能展示" },
    { value: formatStatValue(stats.projectCount), label: "组队项目" },
  ];
}

/** 登录用户 -> Header 需要的字段。 */
export function toAuthUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    account: user.account,
    name: user.name,
    avatar: user.avatarKey ?? "lin",
    major: formatMajor(user.major, user.grade),
    school: user.school ?? null,
    verificationStatus: user.verificationStatus ?? "UNVERIFIED",
    agreementAcceptedAt: user.agreementAcceptedAt ?? null,
    agreementVersion: user.agreementVersion ?? null,
  };
}

/**
 * 项目 DTO -> 视图模型。
 * 列表接口只有摘要，详情接口额外带 roles / members，这里统一成同一套字段，
 * 组件用 `members.length` 还是 `memberCount` 都不会踩空。
 */
export function toProjectView(project) {
  if (!project) return null;
  const status = viewOf(PROJECT_STATUS_VIEW, project.status);

  const roles = Array.isArray(project.roles)
    ? project.roles.map((role) => ({
        id: role.id,
        name: role.name,
        description: role.description ?? "",
        headcount: role.headcount ?? 1,
        filledCount: role.filledCount ?? 0,
        openCount: Math.max(0, (role.headcount ?? 1) - (role.filledCount ?? 0)),
      }))
    : [];
  const roleNameById = new Map(roles.map((role) => [role.id, role.name]));

  const members = Array.isArray(project.members)
    ? project.members.map((member) => ({
        id: member.id,
        name: member.name ?? "同学",
        avatar: member.avatarKey ?? "lin",
        major: formatMajor(member.major, member.grade),
        verificationStatus: member.verificationStatus ?? "UNVERIFIED",
        roleId: member.roleId ?? null,
        roleName: member.roleId ? roleNameById.get(member.roleId) ?? "" : "",
        joinedAt: member.joinedAt ?? null,
      }))
    : [];

  const memberCount = project.memberCount ?? members.length;
  const memberLimit = project.memberLimit ?? null;

  return {
    id: project.id,
    ownerId: project.owner?.id ?? null,
    title: project.title ?? "",
    description: project.description ?? "",
    longDescription: project.longDescription ?? project.description ?? "",
    category: project.category?.name ?? "未分类",
    categoryCode: project.category?.code ?? null,
    status: status.label,
    statusCode: project.status,
    statusTone: status.tone,
    memberCount,
    memberLimit,
    memberLimitText: memberLimit ? `${memberCount} / ${memberLimit} 人` : `${memberCount} 人`,
    roleCount: roles.length,
    roles,
    members,
    roleSummary: roles.map((role) => role.name).join(" · "),
    openRoleCount: roles.reduce((total, role) => total + role.openCount, 0),
    owner: project.owner?.name ?? "同学",
    avatar: project.owner?.avatarKey ?? "lin",
    major: formatMajor(project.owner?.major, project.owner?.grade),
    verificationStatus: project.owner?.verificationStatus ?? "UNVERIFIED",
    startAt: project.startAt ?? null,
    endAt: project.endAt ?? null,
    periodText: formatDateRange(project.startAt, project.endAt),
    time: formatRelativeTime(project.createdAt),
    createdAt: project.createdAt ?? null,
    source: "api",
  };
}

export function toProjectViews(projects) {
  return Array.isArray(projects) ? projects.map(toProjectView).filter(Boolean) : [];
}

export function toProjectApplicationView(application) {
  if (!application) return null;
  const status = viewOf(APPLICATION_STATUS_VIEW, application.status);

  return {
    id: application.id,
    projectId: application.projectId,
    applicantId: application.applicant?.id ?? null,
    name: application.applicant?.name ?? "同学",
    avatar: application.applicant?.avatarKey ?? "lin",
    major: formatMajor(application.applicant?.major, application.applicant?.grade),
    verificationStatus: application.applicant?.verificationStatus ?? "UNVERIFIED",
    roleId: application.roleId ?? null,
    message: application.message ?? "",
    status: status.label,
    statusCode: application.status,
    statusTone: status.tone,
    time: formatRelativeTime(application.createdAt),
    createdAt: application.createdAt ?? null,
  };
}

export function toProjectApplicationViews(applications) {
  return Array.isArray(applications)
    ? applications.map(toProjectApplicationView).filter(Boolean)
    : [];
}
