import express from "express";
import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import config from "./config/index.js";
import { createControllers } from "./controllers/index.js";
import { createApiRouter } from "./routes/index.js";
import { createAuthMiddleware } from "./middlewares/auth.js";
import { createCapabilityMiddleware } from "./middlewares/capability.js";
import { requestContext } from "./middlewares/requestContext.js";
import { securityHeaders } from "./middlewares/securityHeaders.js";
import {
  createGlobalRateLimiter,
  createLoginRateLimiter,
  createRegisterRateLimiter,
} from "./middlewares/rateLimit.js";
import { errorHandler, notFoundHandler } from "./middlewares/error.js";

const CORS_OPTIONS = Object.freeze({
  methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
  exposedHeaders: ["X-Request-Id"],
  credentials: false,
  maxAge: 86400,
});

/**
 * 跨域策略。
 *
 * 同源请求必须放行：ES module 脚本会带 Origin 头，若按跨域白名单拒绝，
 * 整站静态资源都会 500。未授权来源只返回“不带 CORS 头”的响应，
 * 由浏览器自行拦截读取，服务端不抛错，避免把页面打崩。
 */
function buildCorsMiddleware() {
  const allowed = new Set(config.corsOrigins);
  const localhostPattern = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

  return cors((req, callback) => {
    const origin = req.headers.origin;
    if (!origin) {
      // curl、服务端调用、同源普通请求
      callback(null, { ...CORS_OPTIONS, origin: true });
      return;
    }

    const selfOrigin = `${req.protocol}://${req.get("host") ?? ""}`;
    const isSameOrigin = origin === selfOrigin;
    const isWhitelisted =
      allowed.has(origin) || (config.publicOrigin && origin === config.publicOrigin);
    const isDevLocalhost = !config.isProduction && localhostPattern.test(origin);

    if (isSameOrigin || isWhitelisted || isDevLocalhost) {
      callback(null, { ...CORS_OPTIONS, origin: true });
      return;
    }

    callback(null, { ...CORS_OPTIONS, origin: false });
  });
}

/** 前端静态资源：带 hash 的 assets 长缓存，index.html 不缓存。 */
function mountFrontend(app) {
  const distDir = config.frontendDist;
  const indexFile = path.join(distDir, "index.html");

  app.use(
    express.static(distDir, {
      index: false,
      fallthrough: true,
      setHeaders(res, filePath) {
        const normalized = filePath.replace(/\\/g, "/");
        if (normalized.endsWith("/index.html")) {
          res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
          return;
        }
        if (normalized.includes("/assets/")) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          return;
        }
        res.setHeader("Cache-Control", "public, max-age=86400");
      },
    })
  );

  // SPA 兜底：非 API、非上传、GET/HEAD 的路径都交给前端路由
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }
    if (req.path.startsWith(config.apiPrefix) || req.path.startsWith("/uploads")) {
      next();
      return;
    }
    res.sendFile(indexFile, { headers: { "Cache-Control": "no-cache" } }, (error) => {
      if (error) next(error);
    });
  });
}

/**
 * 创建 Express 应用。
 * 依赖从容器注入，应用本身只负责中间件顺序与路由挂载。
 */
export function createApp(container, options = {}) {
  const { services, repositories } = container;
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);

  app.use(requestContext);
  app.use(securityHeaders);
  app.use(buildCorsMiddleware());
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: false, limit: "1mb" }));

  if (options.rateLimit !== false) {
    app.use(createGlobalRateLimiter());
  }

  // 静态资源：上传文件直接通过 /uploads 访问
  fs.mkdirSync(config.uploadDir, { recursive: true });
  app.use(
    "/uploads",
    express.static(config.uploadDir, {
      fallthrough: true,
      maxAge: "7d",
      setHeaders(res) {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      },
    })
  );

  const auth = createAuthMiddleware(repositories);
  const requireCapability = createCapabilityMiddleware({
    banRepository: repositories.banRepository,
  });
  const controllers = createControllers(services);

  app.use(
    config.apiPrefix,
    createApiRouter({
      controllers,
      middlewares: {
        authenticate: auth.authenticate,
        optionalAuth: auth.optionalAuth,
        authenticateAdmin: auth.authenticateAdmin,
        requireCapability,
        loginRateLimiter: createLoginRateLimiter(),
        registerRateLimiter: createRegisterRateLimiter(),
      },
    })
  );

  // API 未匹配时返回 JSON 404，不能落到前端页面兜底里
  app.use(config.apiPrefix, notFoundHandler);

  if (config.serveFrontend) {
    mountFrontend(app);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
