import { Router } from "express";

export function createReviewRouter({ reviewController, authenticate, requireCapability }) {
  const router = Router();
  const cap =
    typeof requireCapability === "function"
      ? requireCapability
      : () => (_req, _res, next) => next();

  router.post("/", authenticate, cap("COOPERATE"), reviewController.create);
  router.get("/:targetType/:targetId", reviewController.listForTarget);

  return router;
}

export default createReviewRouter;
