import { toUserBrief } from "./user.mapper.js";
import { CooperationStatus } from "../config/enums.js";

/**
 * 会话 DTO。
 *
 * cooperation 描述这条会话里的合作进度：
 * - myRole 由 viewerId 换算，前端据此决定显示哪些操作按钮；
 * - termination 是待对方确认的终止请求，status 仍为 CONFIRMED；
 * - 历史会话（无 cooperationStatus）按已确认处理，避免老数据被要求二次确认。
 */
export function toConversation({
  conversation,
  participants = [],
  lastMessage = null,
  unreadCount = 0,
  title = null,
  viewerId = null,
}) {
  const initiatorId = conversation.cooperationInitiatorId ?? null;
  const status = conversation.cooperationStatus ?? CooperationStatus.CONFIRMED;
  const myRole = initiatorId && viewerId
    ? (initiatorId === viewerId ? "INITIATOR" : "RECEIVER")
    : null;
  const rawTermination = conversation.terminationRequest ?? null;

  return {
    id: conversation.id,
    contextType: conversation.contextType,
    contextId: conversation.contextId ?? null,
    title,
    participants: participants.map((item) => toUserBrief(item.user, item.profile)),
    lastMessage: lastMessage
      ? {
          id: lastMessage.id,
          senderId: lastMessage.senderId,
          type: lastMessage.type,
          content: lastMessage.content,
          createdAt: lastMessage.createdAt,
        }
      : null,
    unreadCount,
    cooperation: {
      status,
      initiatorId,
      myRole,
      confirmedAt: conversation.cooperationConfirmedAt ?? null,
      cancelledAt: conversation.cooperationCancelledAt ?? null,
      completedAt: conversation.cooperationCompletedAt ?? null,
      completedBy: conversation.cooperationCompletedBy ?? null,
      terminatedAt: conversation.cooperationTerminatedAt ?? null,
      termination: rawTermination
        ? {
            requestedBy: rawTermination.requestedBy ?? null,
            requestedAt: rawTermination.requestedAt ?? null,
          }
        : null,
      updatedAt: conversation.cooperationUpdatedAt ?? null,
      updatedBy: conversation.cooperationUpdatedBy ?? null,
    },
    lastMessageAt: conversation.lastMessageAt ?? null,
    createdAt: conversation.createdAt,
  };
}

export function toMessage({ message, sender = null, profile = null, attachment = null }) {
  return {
    id: message.id,
    conversationId: message.conversationId,
    sender: toUserBrief(sender, profile),
    senderId: message.senderId,
    type: message.type,
    content: message.content,
    attachment: attachment
      ? {
          id: attachment.id,
          url: attachment.url,
          mimeType: attachment.mimeType,
          sizeBytes: attachment.sizeBytes,
        }
      : null,
    createdAt: message.createdAt,
  };
}

export default { toConversation, toMessage };
