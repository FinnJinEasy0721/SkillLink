import { asyncHandler } from "../utils/asyncHandler.js";
import { success } from "../utils/respond.js";
import { resolvePagination } from "../utils/pagination.js";

export function createUserController({ userService, reviewService }) {
  return {
    publicProfile: asyncHandler(async (req, res) => {
      success(res, await userService.publicProfile(req.params.id));
    }),

    myProfile: asyncHandler(async (req, res) => {
      success(res, await userService.myProfile(req.auth));
    }),

    updateMyProfile: asyncHandler(async (req, res) => {
      const data = await userService.updateMyProfile(req.auth.user.id, req.body ?? {});
      success(res, data, "资料已更新");
    }),

    userSkills: asyncHandler(async (req, res) => {
      const data = await userService.skillsOf(req.params.id, {
        pagination: resolvePagination(req.query),
      });
      success(res, data);
    }),

    mySkills: asyncHandler(async (req, res) => {
      const data = await userService.mySkills(req.auth.user.id, {
        pagination: resolvePagination(req.query),
      });
      success(res, data);
    }),

    myApplications: asyncHandler(async (req, res) => {
      const data = await userService.myApplications(req.auth.user.id, {
        pagination: resolvePagination(req.query),
      });
      success(res, data);
    }),

    reviews: asyncHandler(async (req, res) => {
      const data = await userService.reviewsOf(req.params.id, {
        pagination: resolvePagination(req.query),
      });
      success(res, data);
    }),

    reviewSummary: asyncHandler(async (req, res) => {
      success(res, await reviewService.summaryOf(req.params.id));
    }),
  };
}

export default createUserController;
