import http, { toQuery } from "./http.js";

/**
 * 用户端举报与账号限制查询。
 * 统一从 api/index.js 的 reportApi 命名空间调用，必须用具名导出。
 */

/** 举报理由顺序与后端 ReportReason 一致。 */
export const REPORT_REASON_KEYS = [
  "FAKE_INFO",
  "FRAUD",
  "INACCURATE",
  "IDENTITY_FAKE",
  "INAPPROPRIATE",
  "HARASSMENT",
  "SPAM",
  "INFRINGEMENT",
  "OFF_TOPIC",
  "OTHER",
];

/** 可举报对象类型，供各入口传 targetType。 */
export const REPORT_TARGET_TYPES = [
  "SKILL",
  "DEMAND",
  "PROJECT",
  "REVIEW",
  "PROFILE",
  "USER",
  "MESSAGE",
];

export function createReport({ targetType, targetId, targetTitle, reasons, detail }) {
  return http.post("/reports", { targetType, targetId, targetTitle, reasons, detail });
}

export function listMyReports({ page = 1, pageSize = 12 } = {}) {
  return http.get(`/reports/mine${toQuery({ page, pageSize })}`);
}

/** 当前账号的功能限制状态（被封禁时个人中心会显示提示）。 */
export function myRestrictions() {
  return http.get("/me/restrictions");
}

export default { createReport, listMyReports, myRestrictions };
