import { BaseRepository } from "./base.repository.js";
import { nowIso } from "../utils/time.js";

/**
 * 管理员账号。
 * 与学生账号（users）完全分离：管理员 token 带 role=ADMIN，
 * 学生 token 没有该字段，两边接口互相进不去。
 */
export class AdminRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "admin" });
  }

  async findByAccount(account) {
    const normalized = String(account ?? "").trim().toLowerCase();
    if (!normalized) return null;
    return this.findOne(
      (admin) => String(admin.account).toLowerCase() === normalized && admin.status !== "DISABLED"
    );
  }

  async findActiveById(id) {
    return this.findOne((admin) => admin.id === id && admin.status === "ACTIVE");
  }

  async countAll() {
    return this.count();
  }

  async touchLogin(id) {
    return this.updateById(id, { lastLoginAt: nowIso(), updatedAt: nowIso() });
  }
}

/**
 * 管理后台操作日志。
 * 只记录“改变了数据”的动作（登录、重置密码、删除），不记录浏览，
 * 否则日志会被翻页请求刷满。
 */
export class AdminLogRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "alog" });
  }

  async latest(limit = 50) {
    const rows = await this.all();
    return rows
      .sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)))
      .slice(0, Math.min(Math.max(Number(limit) || 50, 1), 200));
  }

  async paginate({ page = 1, pageSize = 20 } = {}) {
    const rows = (await this.all()).sort((left, right) =>
      String(right.createdAt).localeCompare(String(left.createdAt))
    );
    const size = Math.min(Math.max(Number(pageSize) || 20, 1), 100);
    const current = Math.max(Number(page) || 1, 1);
    const start = (current - 1) * size;
    return {
      items: rows.slice(start, start + size),
      total: rows.length,
      page: current,
      pageSize: size,
    };
  }
}

export default { AdminRepository, AdminLogRepository };
