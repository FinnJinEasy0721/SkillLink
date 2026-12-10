import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
/** backend/ 根目录 */
export const BACKEND_ROOT = path.resolve(currentDir, "..", "..");

dotenv.config({ path: path.join(BACKEND_ROOT, ".env") });

function readString(key, fallback) {
  const value = process.env[key];
  return value === undefined || value === "" ? fallback : value;
}

function readNumber(key, fallback) {
  const parsed = Number(process.env[key]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function readBoolean(key, fallback) {
  const value = process.env[key];
  if (value === undefined || value === "") return fallback;
  return !["false", "0", "no", "off"].includes(String(value).toLowerCase());
}

function readList(key, fallback) {
  const value = readString(key, "");
  if (!value) return fallback;
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

const nodeEnv = readString("NODE_ENV", "development");
const dataDir = path.resolve(BACKEND_ROOT, readString("DATA_DIR", "data"));
const uploadDir = path.resolve(BACKEND_ROOT, readString("UPLOAD_DIR", "uploads"));

/** 默认开发密钥：生产环境启动时会强制要求替换。 */
export const DEFAULT_DEV_JWT_SECRET = "skilllink-dev-secret-please-change-in-production";

function resolveFromRoot(value, fallback) {
  const raw = readString(value, "");
  const target = raw || fallback;
  return path.isAbsolute(target) ? target : path.resolve(BACKEND_ROOT, target);
}

export const config = {
  nodeEnv,
  isProduction: nodeEnv === "production",
  port: readNumber("PORT", 3000),
  backendRoot: BACKEND_ROOT,

  apiPrefix: "/api",

  // 单进程部署开关：为 true 时后端同时托管前端 dist（同源，无需 CORS）
  serveFrontend: readBoolean("SERVE_FRONTEND", false),
  frontendDist: resolveFromRoot("FRONTEND_DIST", path.join("..", "frontend", "dist")),

  // 对外访问地址，仅用于日志提示，例如 http://1.2.3.4
  publicOrigin: readString("PUBLIC_ORIGIN", ""),

  // 反向代理层数；直连可设为 0，经过一层代理设为 1
  trustProxy: readNumber("TRUST_PROXY", 1),

  corsOrigins: readList("CORS_ORIGINS", [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
  ]),

  jwt: {
    secret: readString("JWT_SECRET", DEFAULT_DEV_JWT_SECRET),
    expiresIn: readString("JWT_EXPIRES_IN", "24h"),
  },

  /**
   * 管理后台初始账号。
   * 只在 admins 集合为空时创建一次；上线后应立即在后台改掉默认密码，
   * 或者部署时用 ADMIN_INIT_PASSWORD 指定一个强密码。
   */
  admin: {
    initAccount: readString("ADMIN_INIT_ACCOUNT", "admin"),
    initPassword: readString("ADMIN_INIT_PASSWORD", "SkillLink@2026"),
  },

  pagination: {
    defaultPageSize: 12,
    maxPageSize: 50,
  },

  dataDir,
  uploadDir,
  uploadMaxSize: readNumber("UPLOAD_MAX_SIZE", 5 * 1024 * 1024),
  seedOnStart: readBoolean("SEED_ON_START", true),

  search: {
    maxQueryLength: 30,
    defaultGroupLimit: 5,
    maxGroupLimit: 20,
  },

  rateLimit: {
    windowMs: readNumber("RATE_LIMIT_WINDOW_MS", 60 * 1000),
    maxRequests: readNumber("RATE_LIMIT_MAX", 300),
    authWindowMs: readNumber("AUTH_RATE_LIMIT_WINDOW_MS", 5 * 60 * 1000),
    authMaxRequests: readNumber("AUTH_RATE_LIMIT_MAX", 20),
  },
};

export default config;
