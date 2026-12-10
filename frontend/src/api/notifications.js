import http, { toQuery } from "./http.js";

export function listNotifications({ page = 1, pageSize = 20, isRead } = {}) {
  return http.get(`/notifications${toQuery({ page, pageSize, isRead })}`);
}

export function markNotificationRead(id) {
  return http.post(`/notifications/${encodeURIComponent(id)}/read`, {});
}

export function markAllNotificationsRead() {
  return http.post("/notifications/read-all", {});
}

export function getUnreadCount() {
  return http.get("/notifications/unread-count");
}

export default { listNotifications, markNotificationRead, markAllNotificationsRead, getUnreadCount };
