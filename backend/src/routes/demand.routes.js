import { Router } from "express";

export function createDemandRouter({ demandController, authenticate, optionalAuth }) {
  const router = Router();

  router.get("/", demandController.list);
  router.post("/", authenticate, demandController.create);

  router.get("/:id", optionalAuth, demandController.detail);
  router.patch("/:id", authenticate, demandController.update);

  router.post("/:id/publish", authenticate, demandController.publish);
  router.post("/:id/close", authenticate, demandController.close);
  router.post("/:id/complete", authenticate, demandController.complete);
  router.post("/:id/confirm", authenticate, demandController.confirm);

  router.post("/:id/applications", authenticate, demandController.apply);
  router.get("/:id/applications", authenticate, demandController.listApplications);

  return router;
}

/** 申请维度的操作单独挂载，避免和需求 ID 混淆。 */
export function createApplicationRouter({ demandController, authenticate }) {
  const router = Router();

  router.patch("/:applicationId", authenticate, demandController.reviewApplication);
  router.delete("/:applicationId", authenticate, demandController.withdrawApplication);

  return router;
}

export default createDemandRouter;
