import { asyncHandler } from "../utils/asyncHandler.js";
import { success } from "../utils/respond.js";
import { resolvePagination } from "../utils/pagination.js";

export function createNotificationController({ notificationService }) {
  return {
    list: asyncHandler(async (req, res) => {
      const isRead =
        req.query.isRead === undefined || req.query.isRead === ""
          ? null
          : req.query.isRead === "true";
      const data = await notificationService.list(req.auth.user.id, {
        pagination: resolvePagination(req.query, { defaultPageSize: 20 }),
        isRead,
      });
      success(res, data);
    }),

    markRead: asyncHandler(async (req, res) => {
      success(res, await notificationService.markRead(req.params.id, req.auth.user.id), "已读");
    }),

    markAllRead: asyncHandler(async (req, res) => {
      success(res, await notificationService.markAllRead(req.auth.user.id), "全部已读");
    }),

    unreadCount: asyncHandler(async (req, res) => {
      success(res, { unreadCount: await notificationService.unreadCount(req.auth.user.id) });
    }),
  };
}

export default createNotificationController;
