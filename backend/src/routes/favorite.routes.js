import { Router } from "express";

export function createFavoriteRouter({ favoriteController, authenticate }) {
  const router = Router();

  router.get("/check", authenticate, favoriteController.check);
  router.post("/", authenticate, favoriteController.create);
  router.delete("/", authenticate, favoriteController.removeByTarget);
  router.delete("/:id", authenticate, favoriteController.remove);

  return router;
}

export default createFavoriteRouter;
