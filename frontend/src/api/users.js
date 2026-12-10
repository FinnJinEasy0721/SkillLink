import http, { toQuery } from "./http.js";

export function getPublicProfile(id) {
  return http.get(`/users/${encodeURIComponent(id)}`, { auth: false });
}

export function getUserSkills(id, { page = 1, pageSize = 12 } = {}) {
  return http.get(`/users/${encodeURIComponent(id)}/skills${toQuery({ page, pageSize })}`, {
    auth: false,
  });
}

export function getUserReviews(id, { page = 1, pageSize = 12 } = {}) {
  return http.get(`/users/${encodeURIComponent(id)}/reviews${toQuery({ page, pageSize })}`, {
    auth: false,
  });
}

/** 评价汇总：{ average, count }，用于个人主页评分块。 */
export function getUserReviewSummary(id) {
  return http.get(`/users/${encodeURIComponent(id)}/review-summary`, { auth: false });
}

export function getMyProfile() {
  return http.get("/me/profile");
}

export function updateMyProfile(payload) {
  return http.patch("/me/profile", payload);
}

export function getMySkills({ page = 1, pageSize = 12 } = {}) {
  return http.get(`/me/skills${toQuery({ page, pageSize })}`);
}

export function getMyApplications({ page = 1, pageSize = 12 } = {}) {
  return http.get(`/me/applications${toQuery({ page, pageSize })}`);
}

export function getMyDemands({ page = 1, pageSize = 12 } = {}) {
  return http.get(`/me/demands${toQuery({ page, pageSize })}`);
}

export default {
  getPublicProfile,
  getUserSkills,
  getUserReviews,
  getUserReviewSummary,
  getMyProfile,
  updateMyProfile,
  getMySkills,
  getMyApplications,
  getMyDemands,
};
