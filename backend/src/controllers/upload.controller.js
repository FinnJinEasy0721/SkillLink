import { asyncHandler } from "../utils/asyncHandler.js";
import { success } from "../utils/respond.js";

function resolveBaseUrl(req) {
  return `${req.protocol}://${req.get("host")}`;
}

export function createUploadController({ uploadService }) {
  return {
    upload: asyncHandler(async (req, res) => {
      const data = await uploadService.save(req.auth.user.id, req.file, {
        baseUrl: resolveBaseUrl(req),
      });
      success(res, data, "上传成功");
    }),

    listMine: asyncHandler(async (req, res) => {
      const items = await uploadService.listMine(req.auth.user.id);
      success(res, { items, total: items.length });
    }),

    remove: asyncHandler(async (req, res) => {
      success(res, await uploadService.remove(req.auth.user.id, req.params.id), "附件已删除");
    }),
  };
}

export default createUploadController;
