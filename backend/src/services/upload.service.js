import path from "node:path";
import fs from "node:fs/promises";
import ApiError from "../utils/ApiError.js";
import config from "../config/index.js";

/**
 * 附件上传。
 * 只负责把 multer 落盘的文件登记成附件记录并拼出可访问 URL。
 */
export function createUploadService({ attachmentRepository }) {
  function toDto(attachment, baseUrl = "") {
    return {
      id: attachment.id,
      url: attachment.url?.startsWith("http") ? attachment.url : `${baseUrl}${attachment.url}`,
      path: attachment.url,
      mimeType: attachment.mimeType,
      sizeBytes: attachment.sizeBytes,
      createdAt: attachment.createdAt,
    };
  }

  async function save(userId, file, { baseUrl = "" } = {}) {
    if (!file) {
      throw ApiError.badRequest("请选择要上传的文件");
    }

    const attachment = await attachmentRepository.insert({
      ownerId: userId,
      url: `/uploads/${file.filename}`,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      originalName: file.originalname,
    });

    return toDto(attachment, baseUrl);
  }

  async function listMine(userId) {
    const rows = await attachmentRepository.listByOwner(userId);
    return rows.map((row) => toDto(row));
  }

  async function remove(userId, attachmentId) {
    const attachment = await attachmentRepository.findById(attachmentId);
    if (!attachment) {
      throw ApiError.notFound("附件不存在");
    }
    if (attachment.ownerId !== userId) {
      throw ApiError.forbidden("只能删除自己上传的附件");
    }

    await attachmentRepository.hardDeleteById(attachmentId);

    const fileName = path.basename(attachment.url ?? "");
    if (fileName) {
      await fs.rm(path.join(config.uploadDir, fileName), { force: true });
    }

    return { id: attachmentId, removed: true };
  }

  return { save, listMine, remove };
}

export default createUploadService;
