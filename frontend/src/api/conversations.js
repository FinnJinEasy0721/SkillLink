import http, { toQuery } from "./http.js";

export function listConversations({ page = 1, pageSize = 20 } = {}) {
  return http.get(`/conversations${toQuery({ page, pageSize })}`);
}

export function createConversation({ targetUserId, contextType = "DIRECT", contextId, firstMessage }) {
  return http.post("/conversations", { targetUserId, contextType, contextId, firstMessage });
}

export function getConversation(id) {
  return http.get(`/conversations/${encodeURIComponent(id)}`);
}

export function listMessages(id, { before, limit = 20 } = {}) {
  return http.get(`/conversations/${encodeURIComponent(id)}/messages${toQuery({ before, limit })}`);
}

export function sendMessage(id, { type = "TEXT", content, attachmentId } = {}) {
  return http.post(`/conversations/${encodeURIComponent(id)}/messages`, {
    type,
    content,
    attachmentId,
  });
}

export function markRead(id, lastMessageId) {
  return http.post(`/conversations/${encodeURIComponent(id)}/read`, { lastMessageId });
}

/**
 * 更新会话内的合作状态。
 * action = CONFIRM / CANCEL / COMPLETE / REQUEST_TERMINATE /
 *          WITHDRAW_TERMINATE / CONFIRM_TERMINATE / REJECT_TERMINATE。
 */
export function updateCooperation(id, action) {
  return http.patch(`/conversations/${encodeURIComponent(id)}/cooperation`, { action });
}

export default {
  listConversations,
  createConversation,
  getConversation,
  listMessages,
  sendMessage,
  markRead,
  updateCooperation,
};
