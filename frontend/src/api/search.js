import http, { toQuery } from "./http.js";

/** 聚合搜索：q 必填，type 可选 all / skills / demands / users / projects。 */
export function search(q, { type = "all", limit } = {}) {
  return http.get(`/search${toQuery({ q, type, limit })}`, { auth: false });
}

export default { search };
