import { Router } from "express";

export function createSkillRouter({ skillController, authenticate }) {
  const router = Router();

  router.get("/", skillController.list);
  router.post("/", authenticate, skillController.create);
  router.get("/:id", skillController.detail);
  router.patch("/:id", authenticate, skillController.update);
  router.delete("/:id", authenticate, skillController.remove);

  return router;
}

export default createSkillRouter;
