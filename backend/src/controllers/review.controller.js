import { asyncHandler } from "../utils/asyncHandler.js";
import { success, created } from "../utils/respond.js";
import { resolvePagination } from "../utils/pagination.js";

export function createReviewController({ reviewService }) {
  return {
    create: asyncHandler(async (req, res) => {
      const data = await reviewService.create(req.auth.user.id, req.body ?? {});
      created(res, data, "评价已提交");
    }),

    listForTarget: asyncHandler(async (req, res) => {
      const data = await reviewService.listForTarget(req.params.targetType, req.params.targetId, {
        pagination: resolvePagination(req.query),
      });
      success(res, data);
    }),

    summary: asyncHandler(async (req, res) => {
      success(res, await reviewService.summaryOf(req.params.userId));
    }),

    /** 我参与的已完成合作里，每位伙伴的评价状态。 */
    listReviewable: asyncHandler(async (req, res) => {
      success(res, await reviewService.listReviewable(req.auth.user.id));
    }),
  };
}

export default createReviewController;
