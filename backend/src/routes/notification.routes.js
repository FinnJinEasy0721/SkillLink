import { Router } from "express";

export function createNotificationRouter({ notificationController, authenticate }) {
  const router = Router();

  router.use(authenticate);

  router.get("/", notificationController.list);
  router.get("/unread-count", notificationController.unreadCount);
  router.post("/read-all", notificationController.markAllRead);
  router.post("/:id/read", notificationController.markRead);

  return router;
}

export default createNotificationRouter;
