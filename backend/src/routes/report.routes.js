import { Router } from "express";

/** /api/reports：登录用户提交举报、查看自己的举报记录。 */
export function createReportRouter({ reportController, authenticate }) {
  const router = Router();

  router.post("/", authenticate, reportController.create);
  router.get("/mine", authenticate, reportController.listMine);

  return router;
}

export default createReportRouter;
