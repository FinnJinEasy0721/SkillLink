import { toUserSummary } from "./user.mapper.js";

function toCategoryRef(category) {
  if (!category) return null;
  return { id: category.id, code: category.code, name: category.name };
}

export function toDemandSummary({ demand, publisher, profile, verificationStatus, category }) {
  return {
    id: demand.id,
    type: demand.type,
    status: demand.status,
    title: demand.title,
    description: demand.description,
    category: toCategoryRef(category),
    publisher: toUserSummary(publisher, profile, verificationStatus),
    applicantCount: demand.applicantCount ?? 0,
    memberSummary: demand.memberSummary ?? null,
    deadlineAt: demand.deadlineAt ?? null,
    rewardText: demand.rewardText ?? null,
    budgetFen: demand.budgetFen ?? null,
    createdAt: demand.createdAt,
  };
}

export function toDemandDetail({ demand, requirements = [], ...rest }) {
  return {
    ...toDemandSummary({ demand, ...rest }),
    longDescription: demand.longDescription ?? null,
    requirements: requirements
      .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0))
      .map((item) => item.content),
    reward: {
      text: demand.rewardText ?? null,
      amountFen: demand.budgetFen ?? null,
    },
    visibility: demand.visibility ?? "PUBLIC",
    contactPreference: demand.contactPreference ?? "IN_APP",
    viewCount: demand.viewCount ?? 0,
    publishedAt: demand.publishedAt ?? null,
    closedAt: demand.closedAt ?? null,
    completedAt: demand.completedAt ?? null,
    updatedAt: demand.updatedAt ?? demand.createdAt,
  };
}

export function toDemandApplication({ application, applicant, profile, verificationStatus }) {
  return {
    id: application.id,
    demandId: application.demandId,
    applicant: toUserSummary(applicant, profile, verificationStatus),
    message: application.message ?? null,
    availableTime: application.availableTime ?? null,
    status: application.status,
    reviewedAt: application.reviewedAt ?? null,
    createdAt: application.createdAt,
  };
}

export default { toDemandSummary, toDemandDetail, toDemandApplication };
