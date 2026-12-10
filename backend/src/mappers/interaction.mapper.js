import { toAnonymousReviewer } from "../utils/anonymize.js";
import { toUserSummary } from "./user.mapper.js";

export function toNotification(notification) {
  return {
    id: notification.id,
    type: notification.type,
    title: notification.title,
    body: notification.body ?? null,
    linkUrl: notification.linkUrl ?? null,
    isRead: notification.isRead === true,
    readAt: notification.readAt ?? null,
    createdAt: notification.createdAt,
  };
}

export function toReview({ review, reviewer, reviewerProfile, reviewee, revieweeProfile, revieweeVerification }) {
  return {
    id: review.id,
    targetType: review.targetType,
    targetId: review.targetId,
    // 评价者一律匿名（含被评价人本人）：只给打码姓名与头像配色，不给 id 与资料
    reviewer: toAnonymousReviewer(reviewer, reviewerProfile),
    reviewee: toUserSummary(reviewee, revieweeProfile, revieweeVerification),
    rating: review.rating,
    // 旧评价只有总评没有分项，返回 null 让前端只展示星级，不伪造维度数据
    dimensions: review.dimensions ?? null,
    content: review.content ?? null,
    createdAt: review.createdAt,
  };
}

export function toFavorite({ favorite, target }) {
  return {
    id: favorite.id,
    targetType: favorite.targetType,
    targetId: favorite.targetId,
    target: target ?? null,
    createdAt: favorite.createdAt,
  };
}

export default { toNotification, toReview, toFavorite };
