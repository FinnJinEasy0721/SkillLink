import http, { toQuery } from "./http.js";

/** 四项评价维度的稳定顺序，与后端 config/enums.js 的 REVIEW_DIMENSIONS 一致。 */
export const REVIEW_DIMENSION_KEYS = [
  "punctuality",
  "communication",
  "quality",
  "professionalism",
];

/**
 * 提交评价：仅已完成合作的参与方可评价，每位伙伴各一条。
 * dimensions 为四项各 1-5 的整数，后端取均值写入 rating 作为总评。
 */
export function createReview({ targetType, targetId, revieweeId, dimensions, content }) {
  return http.post("/reviews", { targetType, targetId, revieweeId, dimensions, content });
}

/** 某次合作的评价列表（公开）。 */
export function listReviews(targetType, targetId, { page = 1, pageSize = 12 } = {}) {
  return http.get(
    `/reviews/${encodeURIComponent(targetType)}/${encodeURIComponent(targetId)}${toQuery({
      page,
      pageSize,
    })}`,
    { auth: false }
  );
}

/** 我参与的已完成合作里，每位伙伴的评价状态；详情弹窗与个人中心共用。 */
export function listMyReviewable() {
  return http.get("/me/reviewable");
}

export default { createReview, listReviews, listMyReviewable };
