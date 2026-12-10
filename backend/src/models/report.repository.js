import { BaseRepository } from "./base.repository.js";

/**
 * 举报仓储。
 * 只做集合级查询，状态流转与权限规则在 report.service.js。
 */
export class ReportRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "report" });
  }

  /** 同一举报人对同一目标只允许存在一条未处理举报，避免刷屏。 */
  async findPendingDuplicate({ reporterId, targetType, targetId }) {
    return this.findOne(
      (row) =>
        row.reporterId === reporterId &&
        row.targetType === targetType &&
        row.targetId === targetId &&
        !row.deletedAt &&
        (row.status === "PENDING" || row.status === "REVIEWING")
    );
  }

  async listByReporter(reporterId) {
    const rows = await this.filter((row) => row.reporterId === reporterId && !row.deletedAt);
    return rows.sort((left, right) =>
      String(right.createdAt).localeCompare(String(left.createdAt))
    );
  }

  async listByTarget(targetType, targetId) {
    const rows = await this.filter(
      (row) => row.targetType === targetType && row.targetId === targetId && !row.deletedAt
    );
    return rows.sort((left, right) =>
      String(right.createdAt).localeCompare(String(left.createdAt))
    );
  }

  async listAll({ status = null, targetType = null, reporterId = null } = {}) {
    const rows = await this.filter(
      (row) =>
        !row.deletedAt &&
        (!status || row.status === status) &&
        (!targetType || row.targetType === targetType) &&
        (!reporterId || row.reporterId === reporterId)
    );
    return rows.sort((left, right) =>
      String(right.createdAt).localeCompare(String(left.createdAt))
    );
  }
}

export default { ReportRepository };
