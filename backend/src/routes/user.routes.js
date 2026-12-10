import { Router } from "express";

export function createUserRouter({ userController }) {
  const router = Router();

  router.get("/:id", userController.publicProfile);
  router.get("/:id/skills", userController.userSkills);
  router.get("/:id/reviews", userController.reviews);
  router.get("/:id/review-summary", userController.reviewSummary);

  return router;
}

export default createUserRouter;
