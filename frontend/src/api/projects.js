import http, { toQuery } from "./http.js";

/**
 * 项目列表。
 * 默认携带登录态：后端据此让发起人看到自己的草稿，未登录请求仍可正常访问。
 */
export function listProjects({ status, q, ownerId, page = 1, pageSize = 12 } = {}) {
  return http.get(`/projects${toQuery({ status, q, ownerId, page, pageSize })}`);
}

export function getProject(id) {
  return http.get(`/projects/${encodeURIComponent(id)}`);
}

export function createProject(payload) {
  return http.post("/projects", payload);
}

export function updateProject(id, payload) {
  return http.patch(`/projects/${encodeURIComponent(id)}`, payload);
}

export function applyToProject(id, { roleId, message } = {}) {
  return http.post(`/projects/${encodeURIComponent(id)}/applications`, { roleId, message });
}

export function listProjectApplications(id) {
  return http.get(`/projects/${encodeURIComponent(id)}/applications`);
}

export function reviewProjectApplication(applicationId, action) {
  return http.patch(`/project-applications/${encodeURIComponent(applicationId)}`, { action });
}

export function removeProjectMember(id, userId) {
  return http.post(`/projects/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}/remove`, {});
}

export function completeProject(id) {
  return http.post(`/projects/${encodeURIComponent(id)}/complete`, {});
}

export default {
  listProjects,
  getProject,
  createProject,
  updateProject,
  applyToProject,
  listProjectApplications,
  reviewProjectApplication,
  removeProjectMember,
  completeProject,
};
