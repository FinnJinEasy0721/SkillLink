/**
 * 统一请求封装。
 *
 * - 自动带上 Bearer token（只在本地存在 token 时）
 * - 统一解包 { code, message, data, requestId }，code !== 0 抛 ApiRequestError
 * - 网络不可用 / 超时抛 code 为 NETWORK_ERROR / TIMEOUT 的错误，供上层降级到 mock
 */

// 生产构建默认走同源 /api（后端托管前端 dist）；本地开发默认连 3000 端口
const CONFIGURED_BASE = import.meta.env.VITE_API_BASE_URL;
const DEFAULT_BASE = import.meta.env.PROD ? "/api" : "http://localhost:3000/api";

export const API_BASE_URL = (CONFIGURED_BASE || DEFAULT_BASE).replace(/\/+$/, "");

const TOKEN_STORAGE_KEY = "skilllink_access_token";
// 管理后台用独立 key：同一个人可能同时开着学生端和后台，两套登录态不能互相顶掉
const ADMIN_TOKEN_STORAGE_KEY = "skilllink_admin_token";
const DEFAULT_TIMEOUT = 12000;

export class ApiRequestError extends Error {
  constructor(message, { status = 0, code = null, requestId = null, details = null } = {}) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.details = details;
  }
}

function createTokenStore(storageKey) {
  return {
    get() {
      try {
        return window.localStorage.getItem(storageKey);
      } catch {
        return null;
      }
    },
    set(token) {
      try {
        window.localStorage.setItem(storageKey, token);
      } catch {
        // localStorage 不可用时忽略，登录态仅在内存中保持
      }
    },
    clear() {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // 忽略
      }
    },
  };
}

export const tokenStore = createTokenStore(TOKEN_STORAGE_KEY);

/** 管理后台令牌，与学生端完全独立。 */
export const adminTokenStore = createTokenStore(ADMIN_TOKEN_STORAGE_KEY);

/** 判断是否为"连不上后端"，用于决定是否降级到本地 mock。 */
export function isOfflineError(error) {
  return error?.name === "ApiRequestError" && ["NETWORK_ERROR", "TIMEOUT"].includes(error.code);
}

/**
 * 把后端返回的媒体地址（头像、消息图片）统一成可访问地址。
 *
 * 后端按请求 Host 拼绝对 URL，换域名 / 端口 / HTTPS 反代后就会打不开；
 * 生产统一走同源相对路径，开发环境指向后端端口（Vite 不代理 /uploads）。
 */
export function resolveMediaUrl(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url, window.location.origin);
    if (!parsed.pathname.startsWith("/uploads/")) return url;
    if (import.meta.env.DEV) {
      const apiOrigin = new URL(API_BASE_URL, window.location.origin).origin;
      return `${apiOrigin}${parsed.pathname}`;
    }
    return parsed.pathname;
  } catch {
    return url;
  }
}

async function request(
  path,
  { method = "GET", body, timeout = DEFAULT_TIMEOUT, auth = true, as = "user" } = {}
) {
  const headers = {};
  const store = as === "admin" ? adminTokenStore : tokenStore;
  const token = auth ? store.get() : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeout);

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: payload,
      signal: controller.signal,
    });
  } catch (error) {
    if (error.name === "AbortError") {
      throw new ApiRequestError("请求超时，请确认后端服务已启动", { code: "TIMEOUT" });
    }
    throw new ApiRequestError("无法连接后端服务", { code: "NETWORK_ERROR", details: error?.message });
  } finally {
    window.clearTimeout(timer);
  }

  const text = await response.text();
  let envelope = null;
  try {
    envelope = text ? JSON.parse(text) : null;
  } catch {
    envelope = null;
  }

  if (!response.ok || (envelope && envelope.code !== 0)) {
    throw new ApiRequestError(envelope?.message || `请求失败（HTTP ${response.status}）`, {
      status: response.status,
      code: envelope?.code ?? response.status,
      requestId: envelope?.requestId ?? null,
      details: envelope?.data?.details ?? null,
    });
  }

  return envelope?.data ?? null;
}

export const http = {
  get: (path, options) => request(path, { ...options, method: "GET" }),
  post: (path, body, options) => request(path, { ...options, method: "POST", body }),
  patch: (path, body, options) => request(path, { ...options, method: "PATCH", body }),
  delete: (path, options) => request(path, { ...options, method: "DELETE" }),
  upload: (path, formData, options) => request(path, { ...options, method: "POST", body: formData }),
};

/** 把查询参数拼成 query string，忽略空值。 */
export function toQuery(params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export default http;
