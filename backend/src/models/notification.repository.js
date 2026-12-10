import { BaseRepository } from "./base.repository.js";
import { nowIso } from "../utils/time.js";

export class NotificationRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "notification" });
  }

  async listByUser(userId, { isRead = null } = {}) {
    const rows = await this.filter((item) => {
      if (item.userId !== userId) return false;
      if (isRead === true) return item.isRead === true;
      if (isRead === false) return item.isRead !== true;
      return true;
    });
    return rows.sort((left, right) =>
      String(right.createdAt).localeCompare(String(left.createdAt))
    );
  }

  async countUnread(userId) {
    return this.count((item) => item.userId === userId && item.isRead !== true);
  }

  async markRead(id, userId) {
    const target = await this.findById(id);
    if (!target || target.userId !== userId) return null;
    return this.updateById(id, { isRead: true, readAt: nowIso() });
  }

  async markAllRead(userId) {
    let updated = 0;
    const rows = await this.listByUser(userId, { isRead: false });
    for (const row of rows) {
      await this.updateById(row.id, { isRead: true, readAt: nowIso() });
      updated += 1;
    }
    return updated;
  }
}

export default { NotificationRepository };
