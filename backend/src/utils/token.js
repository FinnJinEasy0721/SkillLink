import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import config from "../config/index.js";

/** 把 24h / 3600 / 7d 这类配置解析成秒。 */
export function parseDurationToSeconds(value, fallback = 86400) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const text = String(value ?? "").trim().toLowerCase();
  if (!text) return fallback;

  const match = text.match(/^(\d+)([smhd])?$/);
  if (!match) return fallback;

  const amount = Number(match[1]);
  const unit = match[2] ?? "s";
  const multipliers = { s: 1, m: 60, h: 3600, d: 86400 };
  return amount * (multipliers[unit] ?? 1);
}

export function createTokenService() {
  const expiresIn = parseDurationToSeconds(config.jwt.expiresIn);
  // 管理后台单独一个有效期：后台是高危入口，过期比学生端更快，默认 8 小时
  const adminExpiresIn = Math.min(parseDurationToSeconds(config.jwt.expiresIn), 8 * 3600);

  function issue(payload, ttl) {
    const jti = randomUUID();
    const accessToken = jwt.sign({ ...payload, jti }, config.jwt.secret, { expiresIn: ttl });
    return {
      accessToken,
      tokenType: "Bearer",
      expiresIn: ttl,
      jti,
      expiresAt: new Date(Date.now() + ttl * 1000).toISOString(),
    };
  }

  return {
    expiresIn,
    adminExpiresIn,

    sign(user) {
      return issue({ sub: user.id, account: user.account }, expiresIn);
    },

    /** 管理员 token 带 role=ADMIN，学生 token 没有这个字段 —— 两边天然隔离。 */
    signAdmin(admin) {
      return issue({ sub: admin.id, account: admin.account, role: "ADMIN" }, adminExpiresIn);
    },
  };
}

export default createTokenService;
