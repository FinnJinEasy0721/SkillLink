import { asyncHandler } from "../utils/asyncHandler.js";
import { success, created } from "../utils/respond.js";
import { resolvePagination } from "../utils/pagination.js";

export function createFavoriteController({ favoriteService }) {
  return {
    list: asyncHandler(async (req, res) => {
      const data = await favoriteService.listMine(req.auth.user.id, {
        targetType: req.query.type ?? null,
        pagination: resolvePagination(req.query),
      });
      success(res, data);
    }),

    create: asyncHandler(async (req, res) => {
      const data = await favoriteService.add(req.auth.user.id, req.body ?? {});
      created(res, data, "收藏成功");
    }),

    remove: asyncHandler(async (req, res) => {
      success(res, await favoriteService.remove(req.auth.user.id, req.params.id), "已取消收藏");
    }),

    removeByTarget: asyncHandler(async (req, res) => {
      const data = await favoriteService.removeByTarget(req.auth.user.id, {
        targetType: req.query.targetType,
        targetId: req.query.targetId,
      });
      success(res, data, "已取消收藏");
    }),

    check: asyncHandler(async (req, res) => {
      const favorited = await favoriteService.isFavorited(
        req.auth?.user?.id ?? null,
        req.query.targetType,
        req.query.targetId
      );
      success(res, { favorited });
    }),
  };
}

export default createFavoriteController;
