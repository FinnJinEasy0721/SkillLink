import { Router } from "express";

export function createSearchRouter({ searchController }) {
  const router = Router();
  router.get("/", searchController.search);
  return router;
}

export default createSearchRouter;
