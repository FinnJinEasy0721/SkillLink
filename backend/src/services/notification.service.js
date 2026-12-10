import { paginate } from "../utils/pagination.js";
import ApiError from "../utils/ApiError.js";
import { toNotification } from "../mappers/interaction.mapper.js";

/** 站内通知：所有业务动作通过 notify 统一写入。 */
export function createNotificationService({ notificationRepository }) {
  async function notify({ userId, type, title, body = null, linkUrl = null }) {
    if (!userId || !title) return null;
    return notificationRepository.insert({
      userId,
      type,
      title,
      body,
      linkUrl,
      isRead: false,
      readAt: null,
    });
  }

  async function list(userId, { pagination, isRead = null } = {}) {
    const rows = await notificationRepository.listByUser(userId, { isRead });
    const mapped = rows.map(toNotification);
    const page = pagination ?? { page: 1, pageSize: 20, offset: 0 };
    const { items, ...meta } = paginate(mapped, page);
    return { items, ...meta, unreadCount: await notificationRepository.countUnread(userId) };
  }

  async function markRead(id, userId) {
    const updated = await notificationRepository.markRead(id, userId);
    if (!updated) {
      // 不存在与不属于当前用户做同一处理，避免探测他人通知
      throw ApiError.notFound("通知不存在");
    }
    return toNotification(updated);
  }

  async function markAllRead(userId) {
    const updated = await notificationRepository.markAllRead(userId);
    return { updated };
  }

  async function unreadCount(userId) {
    return notificationRepository.countUnread(userId);
  }

  return { notify, list, markRead, markAllRead, unreadCount };
}

export default createNotificationService;
