import http, { toQuery } from "./http.js";

export function listFavorites({ type, page = 1, pageSize = 12 } = {}) {
  return http.get(`/me/favorites${toQuery({ type, page, pageSize })}`);
}

/** 收藏技能 / 需求 / 项目 / 用户。 */
export function addFavorite(targetType, targetId) {
  return http.post("/favorites", { targetType, targetId });
}

export function removeFavorite(favoriteId) {
  return http.delete(`/favorites/${encodeURIComponent(favoriteId)}`);
}

export function removeFavoriteByTarget(targetType, targetId) {
  return http.delete(`/favorites${toQuery({ targetType, targetId })}`);
}

export function checkFavorite(targetType, targetId) {
  return http.get(`/favorites/check${toQuery({ targetType, targetId })}`);
}

/** 已收藏则取消，未收藏则新增；返回最终收藏状态。 */
export async function toggleFavorite(targetType, targetId) {
  try {
    await addFavorite(targetType, targetId);
    return true;
  } catch (error) {
    if (error?.code === 40901 || error?.status === 409) {
      await removeFavoriteByTarget(targetType, targetId);
      return false;
    }
    throw error;
  }
}

export default {
  listFavorites,
  addFavorite,
  removeFavorite,
  removeFavoriteByTarget,
  checkFavorite,
  toggleFavorite,
};
