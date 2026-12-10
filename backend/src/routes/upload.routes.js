import { Router } from "express";
import { uploadMiddleware } from "../middlewares/upload.js";

export function createUploadRouter({ uploadController, authenticate, requireCapability }) {
  const router = Router();
  const cap =
    typeof requireCapability === "function"
      ? requireCapability
      : () => (_req, _res, next) => next();

  router.use(authenticate);

  // 能力检查必须排在 uploadMiddleware 之前，否则被限制用户仍会先把文件落盘
  router.post("/", cap("PUBLISH"), uploadMiddleware, uploadController.upload);
  router.get("/mine", uploadController.listMine);
  router.delete("/:id", uploadController.remove);

  return router;
}

export default createUploadRouter;
