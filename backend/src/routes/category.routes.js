import { Router } from "express";

export function createCategoryRouter({ categoryController }) {
  const router = Router();
  router.get("/", categoryController.list);
  return router;
}

export default createCategoryRouter;
