import { BaseRepository } from "./base.repository.js";
import { nowIso } from "../utils/time.js";

export class FavoriteRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "favorite" });
  }

  async findActive(userId, targetType, targetId) {
    return this.findOne(
      (item) =>
        item.userId === userId &&
        item.targetType === targetType &&
        item.targetId === targetId &&
        !item.deletedAt
    );
  }

  async listByUser(userId, { targetType = null } = {}) {
    const rows = await this.filter(
      (item) => item.userId === userId && !item.deletedAt && (!targetType || item.targetType === targetType)
    );
    return rows.sort((left, right) =>
      String(right.createdAt).localeCompare(String(left.createdAt))
    );
  }

  async softDeleteByTarget(userId, targetType, targetId) {
    const existing = await this.findActive(userId, targetType, targetId);
    if (!existing) return null;
    return this.updateById(existing.id, { deletedAt: nowIso() });
  }
}

export class ReviewRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "review" });
  }

  async listByReviewee(revieweeId, { targetType = null } = {}) {
    const rows = await this.filter(
      (item) =>
        item.revieweeId === revieweeId &&
        item.status === "VISIBLE" &&
        (!targetType || item.targetType === targetType)
    );
    return rows.sort((left, right) =>
      String(right.createdAt).localeCompare(String(left.createdAt))
    );
  }

  async listByTarget(targetType, targetId) {
    const rows = await this.filter(
      (item) => item.targetType === targetType && item.targetId === targetId && item.status === "VISIBLE"
    );
    return rows.sort((left, right) =>
      String(right.createdAt).localeCompare(String(left.createdAt))
    );
  }

  /** 我提交过的全部评价（含已隐藏），用于判断某合作里哪些对象已经评过。 */
  async listByReviewer(reviewerId) {
    return this.filter((item) => item.reviewerId === reviewerId && !item.deletedAt);
  }

  async findByUniqueKey({ targetType, targetId, reviewerId, revieweeId }) {
    return this.findOne(
      (item) =>
        item.targetType === targetType &&
        item.targetId === targetId &&
        item.reviewerId === reviewerId &&
        item.revieweeId === revieweeId
    );
  }

  async averageRating(revieweeId) {
    const rows = await this.filter((item) => item.revieweeId === revieweeId && item.status === "VISIBLE");
    if (rows.length === 0) return { average: 0, count: 0 };
    const sum = rows.reduce((total, item) => total + Number(item.rating ?? 0), 0);
    return { average: Number((sum / rows.length).toFixed(2)), count: rows.length };
  }
}

export default { FavoriteRepository, ReviewRepository };
