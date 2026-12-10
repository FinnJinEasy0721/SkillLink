import http, { toQuery } from "./http.js";

/**
 * 管理后台接口。
 * 所有请求带 as: "admin" —— 用 skilllink_admin_token 而不是学生令牌，
 * 两套登录态互不影响。后台路由自身还有 authenticateAdmin 兜底，前端只是第一步。
 *
 * 注意：这里必须是具名导出。`api/index.js` 用 `export * as adminApi`
 * 收集的是模块的具名导出，挂在对象上的方法不会被收集到。
 */
const AS_ADMIN = { as: "admin" };

export function login({ account, password }) {
  return http.post("/admin/auth/login", { account, password }, { auth: false });
}

export function me() {
  return http.get("/admin/auth/me", AS_ADMIN);
}

export function logout() {
  return http.post("/admin/auth/logout", {}, AS_ADMIN);
}

export function changePassword({ currentPassword, newPassword }) {
  return http.patch("/admin/auth/password", { currentPassword, newPassword }, AS_ADMIN);
}

export function stats() {
  return http.get("/admin/stats", AS_ADMIN);
}

export function users({ keyword = "", status = "", page = 1, pageSize = 10 } = {}) {
  return http.get(`/admin/users${toQuery({ keyword, status, page, pageSize })}`, AS_ADMIN);
}

export function user(id) {
  return http.get(`/admin/users/${id}`, AS_ADMIN);
}

export function resetUserPassword(id, { newPassword }) {
  return http.patch(`/admin/users/${id}/password`, { newPassword }, AS_ADMIN);
}

export function purgeUser(id, { confirmAccount }) {
  return http.delete(`/admin/users/${id}`, { ...AS_ADMIN, body: { confirmAccount } });
}

export function purgeUserContent(id) {
  return http.post(`/admin/users/${id}/purge-content`, {}, AS_ADMIN);
}

export function content({ type = "SKILL", keyword = "", page = 1, pageSize = 10 } = {}) {
  return http.get(`/admin/content${toQuery({ type, keyword, page, pageSize })}`, AS_ADMIN);
}

export function deleteContent(type, id) {
  return http.delete(`/admin/content/${type}/${id}`, AS_ADMIN);
}

export function logs({ page = 1, pageSize = 20 } = {}) {
  return http.get(`/admin/logs${toQuery({ page, pageSize })}`, AS_ADMIN);
}

/* ---------------------------------------------------------- 举报管理 */

export function reports({ status = "", targetType = "", keyword = "", page = 1, pageSize = 12 } = {}) {
  return http.get(`/admin/reports${toQuery({ status, targetType, keyword, page, pageSize })}`, AS_ADMIN);
}

export function report(id) {
  return http.get(`/admin/reports/${id}`, AS_ADMIN);
}

export function resolveReport(id, { action, note = "" }) {
  return http.patch(`/admin/reports/${id}`, { action, note }, AS_ADMIN);
}

export function removeReportTarget(id) {
  return http.post(`/admin/reports/${id}/remove-target`, {}, AS_ADMIN);
}

/* ------------------------------------------------------ 账号功能限制 */

export function bans({ status = "", keyword = "", page = 1, pageSize = 12 } = {}) {
  return http.get(`/admin/bans${toQuery({ status, keyword, page, pageSize })}`, AS_ADMIN);
}

export function setBan({ userId, capabilities, expiresAt = null, reason = "" }) {
  return http.post(`/admin/bans`, { userId, capabilities, expiresAt, reason }, AS_ADMIN);
}

export function liftBan(id, { note = "" } = {}) {
  return http.post(`/admin/bans/${id}/lift`, { note }, AS_ADMIN);
}

export function liftBanByUser({ userId, note = "" }) {
  return http.post(`/admin/bans/lift-user`, { userId, note }, AS_ADMIN);
}

export function userRestrictions(id) {
  return http.get(`/admin/users/${id}/restrictions`, AS_ADMIN);
}

/* ---------------------------------------------------------- 评价管理 */

export function userReviews(id, { page = 1, pageSize = 12 } = {}) {
  return http.get(`/admin/users/${id}/reviews${toQuery({ page, pageSize })}`, AS_ADMIN);
}

export function reviews({ userId = "", keyword = "", page = 1, pageSize = 12 } = {}) {
  return http.get(`/admin/reviews${toQuery({ userId, keyword, page, pageSize })}`, AS_ADMIN);
}

export function deleteReview(id) {
  return http.delete(`/admin/reviews/${id}`, AS_ADMIN);
}

export default {
  login,
  me,
  logout,
  changePassword,
  stats,
  users,
  user,
  resetUserPassword,
  purgeUser,
  purgeUserContent,
  content,
  deleteContent,
  logs,
  reports,
  report,
  resolveReport,
  removeReportTarget,
  bans,
  setBan,
  liftBan,
  liftBanByUser,
  userRestrictions,
  userReviews,
  reviews,
  deleteReview,
};
