import config from "../config/index.js";

/**
 * 解析并归一化分页参数。
 * 返回 { page, pageSize, offset }，分页上限由配置控制。
 */
export function resolvePagination(query = {}, options = {}) {
  const defaultPageSize = options.defaultPageSize ?? config.pagination.defaultPageSize;
  const maxPageSize = options.maxPageSize ?? config.pagination.maxPageSize;

  const rawPage = Number.parseInt(query.page, 10);
  const rawPageSize = Number.parseInt(query.pageSize, 10);

  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const pageSize =
    Number.isFinite(rawPageSize) && rawPageSize > 0
      ? Math.min(rawPageSize, maxPageSize)
      : defaultPageSize;

  return {
    page,
    pageSize,
    offset: (page - 1) * pageSize,
  };
}

/** 对内存数组做分页并返回统一分页结构。 */
export function paginate(items, { page, pageSize, offset }) {
  const total = items.length;
  const slice = items.slice(offset, offset + pageSize);
  return {
    items: slice,
    page,
    pageSize,
    total,
    hasMore: offset + slice.length < total,
  };
}

/** 游标分页（消息场景）：按时间倒序切片，返回 nextCursor。 */
export function paginateByCursor(items, { limit, before }) {
  const size = Math.min(Math.max(Number.parseInt(limit, 10) || 20, 1), 100);
  let pool = items;
  if (before) {
    const index = items.findIndex((item) => item.id === before);
    if (index >= 0) pool = items.slice(index + 1);
  }
  const slice = pool.slice(0, size);
  return {
    items: slice,
    nextCursor: slice.length === size ? slice[slice.length - 1].id : null,
    hasMore: pool.length > slice.length,
  };
}

export default { resolvePagination, paginate, paginateByCursor };
