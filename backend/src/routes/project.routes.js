import { Router } from "express";

export function createProjectRouter({ projectController, authenticate, optionalAuth }) {
  const router = Router();

  // 列表公开，但带上登录态才能看到自己未发布的草稿
  router.get("/", optionalAuth, projectController.list);
  router.post("/", authenticate, projectController.create);
  router.get("/:id", optionalAuth, projectController.detail);
  router.patch("/:id", authenticate, projectController.update);

  router.post("/:id/applications", authenticate, projectController.apply);
  router.get("/:id/applications", authenticate, projectController.listApplications);
  router.post("/:id/members/:userId/remove", authenticate, projectController.removeMember);
  router.post("/:id/complete", authenticate, projectController.complete);

  return router;
}

export function createProjectApplicationRouter({ projectController, authenticate }) {
  const router = Router();
  router.patch("/:applicationId", authenticate, projectController.reviewApplication);
  return router;
}

export default createProjectRouter;
