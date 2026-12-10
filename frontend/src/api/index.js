/**
 * 接口层统一出口。
 * 页面只从这里导入，方便后续替换实现或加缓存。
 */
export * as authApi from "./auth.js";
export * as homeApi from "./home.js";
export * as categoryApi from "./categories.js";
export * as skillApi from "./skills.js";
export * as demandApi from "./demands.js";
export * as searchApi from "./search.js";
export * as favoriteApi from "./favorites.js";
export * as conversationApi from "./conversations.js";
export * as projectApi from "./projects.js";
export * as notificationApi from "./notifications.js";
export * as reviewApi from "./reviews.js";
export * as userApi from "./users.js";
export * as uploadApi from "./uploads.js";
export * as adminApi from "./admin.js";
export * as reportApi from "./reports.js";

export {
  API_BASE_URL,
  ApiRequestError,
  adminTokenStore,
  isOfflineError,
  resolveMediaUrl,
  tokenStore,
} from "./http.js";
export * from "./adapters.js";
