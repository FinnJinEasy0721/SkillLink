import { Router } from "express";

export function createReviewRouter({ reviewController, authenticate }) {
  const router = Router();

  router.post("/", authenticate, reviewController.create);
  router.get("/:targetType/:targetId", reviewController.listForTarget);

  return router;
}

export default createReviewRouter;
