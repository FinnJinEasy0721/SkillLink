import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import config from "../config/index.js";
import ApiError from "../utils/ApiError.js";

const ALLOWED_MIME_TYPES = Object.freeze({
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "application/pdf": ".pdf",
  "text/plain": ".txt",
});

const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".pdf", ".txt"]);

function ensureUploadDir() {
  fs.mkdirSync(config.uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination(req, file, callback) {
    ensureUploadDir();
    callback(null, config.uploadDir);
  },
  filename(req, file, callback) {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : ALLOWED_MIME_TYPES[file.mimetype] ?? ".bin";
    callback(null, `${Date.now()}_${randomUUID().replace(/-/g, "").slice(0, 12)}${safeExt}`);
  },
});

function fileFilter(req, file, callback) {
  if (!ALLOWED_MIME_TYPES[file.mimetype]) {
    callback(ApiError.validation("不支持的文件类型，请上传图片、PDF 或文本文件", { mimeType: file.mimetype }));
    return;
  }
  const ext = path.extname(file.originalname).toLowerCase();
  if (ext && !ALLOWED_EXTENSIONS.has(ext)) {
    callback(ApiError.validation("文件扩展名与类型不匹配", { extension: ext }));
    return;
  }
  callback(null, true);
}

export const uploadSingle = multer({
  storage,
  fileFilter,
  limits: { fileSize: config.uploadMaxSize, files: 1 },
}).single("file");

/** 把 multer 的错误转成统一业务错误。 */
export function uploadMiddleware(req, res, next) {
  uploadSingle(req, res, (error) => {
    if (!error) {
      next();
      return;
    }
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        next(ApiError.validation(`文件过大，最大支持 ${(config.uploadMaxSize / 1024 / 1024).toFixed(1)}MB`));
        return;
      }
      next(ApiError.badRequest(`上传失败：${error.message}`));
      return;
    }
    next(error);
  });
}

export { ALLOWED_MIME_TYPES };
export default uploadMiddleware;
