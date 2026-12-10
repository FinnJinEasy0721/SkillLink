import { asyncHandler } from "../utils/asyncHandler.js";
import { success } from "../utils/respond.js";

export function createHomeController({ homeService }) {
  return {
    getHome: asyncHandler(async (req, res) => {
      success(res, await homeService.getHome());
    }),
  };
}

export default createHomeController;
