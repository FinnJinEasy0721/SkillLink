import { toUserSummary } from "./user.mapper.js";

function toCategoryRef(category) {
  if (!category) return null;
  return { id: category.id, code: category.code, name: category.name };
}

function toRating(value) {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? Number(number.toFixed(1)) : 0;
}

export function toSkillSummary({ skill, owner, profile, verificationStatus, category, tags = [] }) {
  return {
    id: skill.id,
    owner: toUserSummary(owner, profile, verificationStatus),
    title: skill.title,
    category: toCategoryRef(category),
    description: skill.description,
    tags,
    availabilityStatus: skill.availabilityStatus,
    rating: toRating(skill.ratingAvg),
    ratingCount: skill.ratingCount ?? 0,
    collabCount: skill.collabCount ?? 0,
    responseTime: skill.responseTime ?? null,
    createdAt: skill.createdAt,
  };
}

export function toSkillDetail({ skill, works = [], ...rest }) {
  return {
    ...toSkillSummary({ skill, ...rest }),
    longDescription: skill.longDescription ?? null,
    availability: skill.availabilityNote ?? null,
    works: works
      .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0))
      .map((work) => ({
        id: work.id,
        title: work.title,
        description: work.description ?? null,
        url: work.url ?? null,
        coverUrl: work.coverUrl ?? null,
      })),
  };
}

export default { toSkillSummary, toSkillDetail };
