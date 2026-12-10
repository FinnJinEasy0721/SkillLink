import { toUserSummary } from "./user.mapper.js";

export function toProjectSummary({ project, owner, profile, verificationStatus, category, roles = [], memberCount = 0 }) {
  return {
    id: project.id,
    owner: toUserSummary(owner, profile, verificationStatus),
    title: project.title,
    description: project.description,
    category: category ? { id: category.id, code: category.code, name: category.name } : null,
    status: project.status,
    coverUrl: project.coverUrl ?? null,
    memberLimit: project.memberLimit ?? null,
    memberCount,
    roleCount: roles.length,
    // 列表卡片要展示招募进度，摘要里带轻量角色信息（详情接口会返回完整字段）
    roles: roles
      .slice()
      .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0))
      .map((role) => ({
        id: role.id,
        name: role.name,
        headcount: role.headcount ?? 1,
        filledCount: role.filledCount ?? 0,
      })),
    startAt: project.startAt ?? null,
    endAt: project.endAt ?? null,
    createdAt: project.createdAt,
  };
}

export function toProjectDetail({ project, roles = [], members = [], ...rest }) {
  return {
    ...toProjectSummary({ project, roles, memberCount: members.length, ...rest }),
    longDescription: project.longDescription ?? null,
    roles: roles
      .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0))
      .map((role) => ({
        id: role.id,
        name: role.name,
        description: role.description ?? null,
        headcount: role.headcount ?? 1,
        filledCount: role.filledCount ?? 0,
      })),
    members: members.map((member) => ({
      ...toUserSummary(member.user, member.profile, member.verificationStatus),
      roleId: member.roleId ?? null,
      status: member.status,
      joinedAt: member.joinedAt,
    })),
    updatedAt: project.updatedAt ?? project.createdAt,
  };
}

export function toProjectApplication({ application, applicant, profile, verificationStatus }) {
  return {
    id: application.id,
    projectId: application.projectId,
    applicant: toUserSummary(applicant, profile, verificationStatus),
    roleId: application.roleId ?? null,
    message: application.message ?? null,
    status: application.status,
    reviewedAt: application.reviewedAt ?? null,
    createdAt: application.createdAt,
  };
}

export default { toProjectSummary, toProjectDetail, toProjectApplication };
