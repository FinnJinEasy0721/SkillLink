/** 统一时间工具：数据库与接口一律使用 ISO 8601 UTC。 */

export function nowIso() {
  return new Date().toISOString();
}

export function toIso(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function isPast(value) {
  const iso = toIso(value);
  return iso ? new Date(iso).getTime() < Date.now() : false;
}

export function addDaysIso(days, base = Date.now()) {
  return new Date(base + days * 24 * 60 * 60 * 1000).toISOString();
}

export function addHoursIso(hours, base = Date.now()) {
  return new Date(base + hours * 60 * 60 * 1000).toISOString();
}

export default { nowIso, toIso, isPast, addDaysIso, addHoursIso };
