import ApiError from "./ApiError.js";

/** 断言失败统一抛 42200，details 保留字段级原因便于前端定位。 */
export function assert(condition, message, details = null) {
  if (!condition) {
    throw ApiError.validation(message, details);
  }
}

export function assertTruthy(value, field, message) {
  if (value === undefined || value === null || value === "") {
    throw ApiError.validation(message ?? `${field} 不能为空`, { field });
  }
}

export function assertLength(value, { field, min = 0, max = Infinity, message }) {
  const text = String(value ?? "");
  if (text.length < min || text.length > max) {
    throw ApiError.validation(message ?? `${field} 长度需在 ${min}-${max} 之间`, { field });
  }
}

export function assertOneOf(value, allowed, field, message) {
  if (!allowed.includes(value)) {
    throw ApiError.validation(message ?? `${field} 取值不合法`, { field, allowed });
  }
}

export function assertOwner(isOwner, message = "只有创建者可以执行该操作") {
  if (!isOwner) {
    throw ApiError.forbidden(message);
  }
}

export function assertFound(entity, message = "资源不存在") {
  if (!entity) {
    throw ApiError.notFound(message);
  }
  return entity;
}

export default {
  assert,
  assertTruthy,
  assertLength,
  assertOneOf,
  assertOwner,
  assertFound,
};
