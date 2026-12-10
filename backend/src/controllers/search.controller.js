import { asyncHandler } from "../utils/asyncHandler.js";
import { success } from "../utils/respond.js";

export function createSearchController({ searchService }) {
  return {
    search: asyncHandler(async (req, res) => {
      const data = await searchService.search({
        q: req.query.q ?? "",
        type: req.query.type ?? "all",
        limit: req.query.limit,
      });
      success(res, data);
    }),
  };
}

export default createSearchController;
