import { Router } from "express";

export function createSkillRouter({ skillController, authenticate, requireCapability }) {
  const router = Router();
  const cap =
    typeof requireCapability === "function"
      ? requireCapability
      : () => (_req, _res, next) => next();

  router.get("/", skillController.list);
  router.post("/", authenticate, cap("PUBLISH"), skillController.create);
  router.get("/:id", skillController.detail);
  router.patch("/:id", authenticate, cap("PUBLISH"), skillController.update);
  router.delete("/:id", authenticate, cap("PUBLISH"), skillController.remove);

  return router;
}

export default createSkillRouter;
