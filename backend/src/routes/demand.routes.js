import { Router } from "express";

export function createDemandRouter({
  demandController,
  authenticate,
  optionalAuth,
  requireCapability,
}) {
  const router = Router();
  const cap =
    typeof requireCapability === "function"
      ? requireCapability
      : () => (_req, _res, next) => next();

  router.get("/", demandController.list);
  router.post("/", authenticate, cap("PUBLISH"), demandController.create);

  router.get("/:id", optionalAuth, demandController.detail);
  router.patch("/:id", authenticate, cap("PUBLISH"), demandController.update);

  router.post("/:id/publish", authenticate, cap("PUBLISH"), demandController.publish);
  router.post("/:id/close", authenticate, cap("PUBLISH"), demandController.close);
  router.post("/:id/complete", authenticate, cap("COOPERATE"), demandController.complete);
  router.post("/:id/confirm", authenticate, cap("COOPERATE"), demandController.confirm);

  router.post("/:id/applications", authenticate, cap("COOPERATE"), demandController.apply);
  router.get("/:id/applications", authenticate, demandController.listApplications);

  return router;
}

/** 申请维度的操作单独挂载，避免和需求 ID 混淆。 */
export function createApplicationRouter({ demandController, authenticate, requireCapability }) {
  const router = Router();
  const cap =
    typeof requireCapability === "function"
      ? requireCapability
      : () => (_req, _res, next) => next();

  router.patch("/:applicationId", authenticate, cap("COOPERATE"), demandController.reviewApplication);
  router.delete("/:applicationId", authenticate, cap("COOPERATE"), demandController.withdrawApplication);

  return router;
}

export default createDemandRouter;
