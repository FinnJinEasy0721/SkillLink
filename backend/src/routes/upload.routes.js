import { Router } from "express";
import { uploadMiddleware } from "../middlewares/upload.js";

export function createUploadRouter({ uploadController, authenticate }) {
  const router = Router();

  router.use(authenticate);

  router.post("/", uploadMiddleware, uploadController.upload);
  router.get("/mine", uploadController.listMine);
  router.delete("/:id", uploadController.remove);

  return router;
}

export default createUploadRouter;
