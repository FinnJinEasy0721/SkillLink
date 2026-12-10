import { asyncHandler } from "../utils/asyncHandler.js";
import { success } from "../utils/respond.js";

export function createCategoryController({ categoryService }) {
  return {
    list: asyncHandler(async (req, res) => {
      const items = await categoryService.list();
      success(res, { items, total: items.length });
    }),
  };
}

export default createCategoryController;
