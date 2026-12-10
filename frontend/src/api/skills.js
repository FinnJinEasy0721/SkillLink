import http, { toQuery } from "./http.js";

/** 技能列表，支持分类、关键词、排序与分页。 */
export function listSkills({ categoryCode, q, sort = "recommended", page = 1, pageSize = 12 } = {}) {
  return http.get(`/skills${toQuery({ categoryCode, q, sort, page, pageSize })}`, { auth: false });
}

/** 技能详情：比列表多出长描述、可合作时间与作品。 */
export function getSkill(id) {
  return http.get(`/skills/${encodeURIComponent(id)}`, { auth: false });
}

export function createSkill(payload) {
  return http.post("/skills", payload);
}

export function updateSkill(id, payload) {
  return http.patch(`/skills/${encodeURIComponent(id)}`, payload);
}

export function removeSkill(id) {
  return http.delete(`/skills/${encodeURIComponent(id)}`);
}

export default { listSkills, getSkill, createSkill, updateSkill, removeSkill };
