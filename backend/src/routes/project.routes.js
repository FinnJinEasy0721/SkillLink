import { Router } from "express";

export function createProjectRouter({
  projectController,
  authenticate,
  optionalAuth,
  requireCapability,
}) {
  const router = Router();
  const cap =
    typeof requireCapability === "function"
      ? requireCapability
      : () => (_req, _res, next) => next();

  // 列表公开，但带上登录态才能看到自己未发布的草稿
  router.get("/", optionalAuth, projectController.list);
  router.post("/", authenticate, cap("PUBLISH"), projectController.create);
  router.get("/:id", optionalAuth, projectController.detail);
  router.patch("/:id", authenticate, cap("PUBLISH"), projectController.update);

  router.post("/:id/applications", authenticate, cap("COOPERATE"), projectController.apply);
  router.get("/:id/applications", authenticate, projectController.listApplications);
  router.post(
    "/:id/members/:userId/remove",
    authenticate,
    cap("COOPERATE"),
    projectController.removeMember
  );
  router.post("/:id/complete", authenticate, cap("COOPERATE"), projectController.complete);

  return router;
}

export function createProjectApplicationRouter({
  projectController,
  authenticate,
  requireCapability,
}) {
  const router = Router();
  const cap =
    typeof requireCapability === "function"
      ? requireCapability
      : () => (_req, _res, next) => next();
  router.patch("/:applicationId", authenticate, cap("COOPERATE"), projectController.reviewApplication);
  return router;
}

export default createProjectRouter;
