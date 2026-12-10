import { Router } from "express";

/** 当前登录用户相关接口（/api/me 前缀）。 */
export function createMeRouter({
  userController,
  favoriteController,
  demandController,
  reviewController,
  banController,
  authenticate,
}) {
  const router = Router();

  router.use(authenticate);

  router.get("/profile", userController.myProfile);
  router.patch("/profile", userController.updateMyProfile);
  router.get("/skills", userController.mySkills);
  router.get("/applications", userController.myApplications);
  router.get("/demands", demandController.listMine);
  router.get("/favorites", favoriteController.list);
  router.get("/reviewable", reviewController.listReviewable);
  router.get("/restrictions", banController.myRestrictions);

  return router;
}

export default createMeRouter;
