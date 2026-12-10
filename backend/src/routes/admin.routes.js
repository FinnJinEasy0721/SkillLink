import { Router } from "express";

/**
 * /api/admin 路由。
 * 除登录外全部挂 authenticateAdmin：token 里没有 role=ADMIN 一律 403。
 * 举报与功能限制由独立 controller 提供，但同样挂在后台前缀下统一鉴权。
 */
export function createAdminRouter({
  adminController,
  reportController,
  banController,
  authenticateAdmin,
  loginRateLimiter,
}) {
  const router = Router();

  router.post("/auth/login", loginRateLimiter, adminController.login);
  router.get("/auth/me", authenticateAdmin, adminController.me);
  router.post("/auth/logout", authenticateAdmin, adminController.logout);
  router.patch("/auth/password", authenticateAdmin, adminController.changePassword);

  router.get("/stats", authenticateAdmin, adminController.stats);

  router.get("/users", authenticateAdmin, adminController.listUsers);
  router.get("/users/:id", authenticateAdmin, adminController.getUser);
  router.get("/users/:id/reviews", authenticateAdmin, adminController.listUserReviews);
  router.get("/users/:id/restrictions", authenticateAdmin, banController.userStatus);
  router.patch("/users/:id/password", authenticateAdmin, adminController.resetUserPassword);
  router.delete("/users/:id", authenticateAdmin, adminController.purgeUser);
  router.post("/users/:id/purge-content", authenticateAdmin, adminController.purgeUserContent);

  router.get("/content", authenticateAdmin, adminController.listContent);
  router.delete("/content/:type/:id", authenticateAdmin, adminController.deleteContent);

  // 删除某账号下的某条评价：按用户维度查，按评价 id 删
  router.get("/reviews", authenticateAdmin, adminController.listReviews);
  router.delete("/reviews/:id", authenticateAdmin, adminController.deleteReview);

  // 举报管理
  router.get("/reports", authenticateAdmin, reportController.adminList);
  router.get("/reports/:id", authenticateAdmin, reportController.adminDetail);
  router.patch("/reports/:id", authenticateAdmin, reportController.adminResolve);
  router.post("/reports/:id/remove-target", authenticateAdmin, reportController.adminRemoveTarget);

  // 账号功能限制（封禁）
  router.get("/bans", authenticateAdmin, banController.list);
  router.post("/bans/lift-user", authenticateAdmin, banController.liftByUser);
  router.post("/bans", authenticateAdmin, banController.set);
  router.post("/bans/:id/lift", authenticateAdmin, banController.lift);

  router.get("/logs", authenticateAdmin, adminController.listLogs);

  return router;
}

export default createAdminRouter;
