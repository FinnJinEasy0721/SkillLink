import { randomUUID } from "node:crypto";

/**
 * 生成带前缀的业务 ID，例如 skill_3f6a1c2d9e8b4a70。
 * 前缀让日志与 URL 自解释，UUID 片段保证唯一。
 */
export function createId(prefix) {
  return `${prefix}_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

export function createRequestId() {
  return `req_${randomUUID().replace(/-/g, "").slice(0, 20)}`;
}

export default createId;
