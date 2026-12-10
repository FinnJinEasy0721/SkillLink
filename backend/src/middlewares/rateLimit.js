import config from "../config/index.js";
import ApiError from "../utils/ApiError.js";

/**
 * 进程内滑动窗口限流。
 * 课程项目单实例部署足够；多实例场景应换成 Redis。
 */
export function createRateLimiter({ windowMs, maxRequests, keyGenerator }) {
  const buckets = new Map();

  return function rateLimiter(req, res, next) {
    const key = keyGenerator ? keyGenerator(req) : req.ip;
    const now = Date.now();
    const bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    bucket.count += 1;
    if (bucket.count > maxRequests) {
      const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
      res.setHeader("Retry-After", String(retryAfter));
      next(new ApiError(42900, `操作过于频繁，请 ${retryAfter} 秒后再试`, { status: 429 }));
      return;
    }

    next();
  };
}

export function createGlobalRateLimiter() {
  return createRateLimiter({
    windowMs: config.rateLimit.windowMs,
    maxRequests: config.rateLimit.maxRequests,
    keyGenerator: (req) => req.ip,
  });
}

export function createLoginRateLimiter() {
  return createRateLimiter({
    windowMs: config.rateLimit.authWindowMs,
    maxRequests: config.rateLimit.authMaxRequests,
    keyGenerator: (req) => `login:${req.ip}:${String(req.body?.account ?? "").toLowerCase()}`,
  });
}

/** 注册按 IP 限流，阈值比登录更紧，减少批量注册脚本。 */
export function createRegisterRateLimiter() {
  return createRateLimiter({
    windowMs: config.rateLimit.authWindowMs,
    maxRequests: 10,
    keyGenerator: (req) => `register:${req.ip}`,
  });
}

export default {
  createRateLimiter,
  createGlobalRateLimiter,
  createLoginRateLimiter,
  createRegisterRateLimiter,
};
