import http from "./http.js";

/** 分类列表：{ items: [{ id, code, name, skillCount, iconKey, themeKey }], total } */
export function listCategories() {
  return http.get("/categories", { auth: false });
}

export default { listCategories };
