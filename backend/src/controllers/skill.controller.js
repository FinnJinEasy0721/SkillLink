import { asyncHandler } from "../utils/asyncHandler.js";
import { success, created } from "../utils/respond.js";
import { resolvePagination } from "../utils/pagination.js";

export function createSkillController({ skillService }) {
  return {
    list: asyncHandler(async (req, res) => {
      const data = await skillService.list({
        categoryCode: req.query.categoryCode ?? null,
        q: req.query.q ?? "",
        sort: req.query.sort ?? "recommended",
        pagination: resolvePagination(req.query),
        ownerId: req.query.ownerId ?? null,
      });
      success(res, data);
    }),

    detail: asyncHandler(async (req, res) => {
      success(res, await skillService.detail(req.params.id));
    }),

    create: asyncHandler(async (req, res) => {
      const data = await skillService.create(req.auth.user.id, req.body ?? {});
      created(res, data, "技能已发布");
    }),

    update: asyncHandler(async (req, res) => {
      const data = await skillService.update(req.params.id, req.auth.user.id, req.body ?? {});
      success(res, data, "技能已更新");
    }),

    remove: asyncHandler(async (req, res) => {
      success(res, await skillService.remove(req.params.id, req.auth.user.id), "技能已下架");
    }),
  };
}

export default createSkillController;
