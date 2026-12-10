import { BaseRepository } from "./base.repository.js";

/**
 * 账号功能限制（封禁）仓储。
 * 一个用户最多存在一条 ACTIVE 记录；restrictions 里每项能力可单独设置解除时间。
 * 到期判定是惰性读时计算（utils/time.js 的 isPast），不依赖定时任务改库。
 */
export class BanRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "ban" });
  }

  async findActiveByUser(userId) {
    return this.findOne(
      (row) => row.userId === userId && row.status === "ACTIVE" && !row.deletedAt
    );
  }

  async listByUser(userId) {
    const rows = await this.filter((row) => row.userId === userId && !row.deletedAt);
    return rows.sort((left, right) =>
      String(right.createdAt).localeCompare(String(left.createdAt))
    );
  }

  async listAll() {
    const rows = await this.filter((row) => !row.deletedAt);
    return rows.sort((left, right) =>
      String(right.createdAt).localeCompare(String(left.createdAt))
    );
  }
}

export default { BanRepository };
