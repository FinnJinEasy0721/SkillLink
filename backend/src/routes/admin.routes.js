import { Router } from "express";

/**
 * /api/admin 路由。
 * 除登录外全部挂 authenticateAdmin：token 里没有 role=ADMIN 一律 403。
 */
export function createAdminRouter({ adminController, authenticateAdmin, loginRateLimiter }) {
  const router = Router();

  router.post("/auth/login", loginRateLimiter, adminController.login);
  router.get("/auth/me", authenticateAdmin, adminController.me);
  router.post("/auth/logout", authenticateAdmin, adminController.logout);
  router.patch("/auth/password", authenticateAdmin, adminController.changePassword);

  router.get("/stats", authenticateAdmin, adminController.stats);

  router.get("/users", authenticateAdmin, adminController.listUsers);
  router.get("/users/:id", authenticateAdmin, adminController.getUser);
  router.patch("/users/:id/password", authenticateAdmin, adminController.resetUserPassword);
  router.delete("/users/:id", authenticateAdmin, adminController.purgeUser);
  router.post("/users/:id/purge-content", authenticateAdmin, adminController.purgeUserContent);

  router.get("/content", authenticateAdmin, adminController.listContent);
  router.delete("/content/:type/:id", authenticateAdmin, adminController.deleteContent);

  router.get("/logs", authenticateAdmin, adminController.listLogs);

  return router;
}

export default createAdminRouter;
