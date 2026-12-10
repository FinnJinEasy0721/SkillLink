import { isPast } from "../utils/time.js";

/**
 * 举报 / 封禁 DTO。
 * 与实体分离：内部字段（createdBy、内部 id 等）由这里决定是否对外，
 * 中文文案与颜色仍由前端 utils/enumMaps.js 映射。
 */

/** 后台视图：含举报人与被举报对象归属，便于从举报直接定位账号。 */
export function toReport(row) {
  return {
    id: row.id,
    targetType: row.targetType,
    targetId: row.targetId,
    targetTitle: row.targetTitle ?? null,
    targetLink: row.targetLink ?? null,
    targetOwnerId: row.targetOwnerId ?? null,
    targetOwnerAccount: row.targetOwnerAccount ?? null,
    targetOwnerName: row.targetOwnerName ?? null,
    targetRemoved: row.targetRemoved === true,
    reasons: Array.isArray(row.reasons) ? [...row.reasons] : [],
    detail: row.detail ?? null,
    status: row.status,
    reporterId: row.reporterId,
    reporterAccount: row.reporterAccount ?? null,
    reporterName: row.reporterName ?? null,
    handledByAccount: row.handledByAccount ?? null,
    handledAt: row.handledAt ?? null,
    resolution: row.resolution ?? null,
    createdAt: row.createdAt,
  };
}

/** 用户端「我的举报」：不暴露处理人等后台内部信息。 */
export function toMineReport(row) {
  return {
    id: row.id,
    targetType: row.targetType,
    targetId: row.targetId,
    targetTitle: row.targetTitle ?? null,
    reasons: Array.isArray(row.reasons) ? [...row.reasons] : [],
    detail: row.detail ?? null,
    status: row.status,
    resolution: row.resolution ?? null,
    handledAt: row.handledAt ?? null,
    createdAt: row.createdAt,
  };
}

/** 封禁记录：把「到期」作为读时计算的展示态，不改写数据库。 */
export function toBan(row) {
  const restrictions = (Array.isArray(row.restrictions) ? row.restrictions : []).map((item) => ({
    capability: item.capability,
    expiresAt: item.expiresAt ?? null,
    expired: Boolean(item.expiresAt && isPast(item.expiresAt)),
  }));
  const live = restrictions.filter((item) => !item.expired);
  const effectiveStatus =
    row.status === "LIFTED" ? "LIFTED" : live.length === 0 ? "EXPIRED" : "ACTIVE";

  return {
    id: row.id,
    userId: row.userId,
    userAccount: row.userAccount ?? null,
    userName: row.userName ?? null,
    restrictions,
    capabilities: live.map((item) => item.capability),
    effectiveStatus,
    status: row.status,
    reason: row.reason ?? null,
    createdByAccount: row.createdByAccount ?? null,
    createdAt: row.createdAt,
    liftedAt: row.liftedAt ?? null,
    liftedByAccount: row.liftedByAccount ?? null,
    liftNote: row.liftNote ?? null,
  };
}

export default { toReport, toMineReport, toBan };
