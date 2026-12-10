import jwt from "jsonwebtoken";
import config from "../config/index.js";
import ApiError from "../utils/ApiError.js";

/**
 * 鉴权中间件工厂。
 * 依赖通过参数注入，中间件本身不直接访问数据库实现。
 */
export function createAuthMiddleware({
  userRepository,
  profileRepository,
  verificationRepository,
  revocationRepository,
  adminRepository,
}) {
  async function resolveUser(token) {
    let payload;
    try {
      payload = jwt.verify(token, config.jwt.secret);
    } catch (error) {
      if (error.name === "TokenExpiredError") {
        throw ApiError.unauthorized("登录已过期，请重新登录");
      }
      throw ApiError.unauthorized("登录凭证无效，请重新登录");
    }

    if (payload.jti && (await revocationRepository.isRevoked(payload.jti))) {
      throw ApiError.unauthorized("登录已失效，请重新登录");
    }

    const user = await userRepository.findActiveById(payload.sub);
    if (!user) {
      throw ApiError.unauthorized("账号不存在或已被禁用");
    }

    const profile = await profileRepository.findByUserId(user.id);
    const verificationStatus = await verificationRepository.statusOf(user.id);

    return { user, profile, verificationStatus, token, payload };
  }

  function readToken(req) {
    const header = req.get("Authorization") ?? "";
    const [scheme, value] = header.split(" ");
    if (!value || scheme.toLowerCase() !== "bearer") return null;
    return value.trim();
  }

  async function authenticate(req, res, next) {
    try {
      const token = readToken(req);
      if (!token) {
        throw ApiError.unauthorized("请先登录");
      }
      req.auth = await resolveUser(token);
      next();
    } catch (error) {
      next(error);
    }
  }

  /** 可选登录：无 token 时静默放过，用于首页、列表等公开接口。 */
  async function optionalAuth(req, res, next) {
    try {
      const token = readToken(req);
      if (token) {
        req.auth = await resolveUser(token);
      }
      next();
    } catch {
      // 公开接口不因 token 过期而失败
      req.auth = null;
      next();
    }
  }

  /**
   * 管理员鉴权。
   *
   * 与学生端共用 JWT 密钥，但强依赖 payload.role === "ADMIN"：
   * 学生 token 没有该字段，即使拿到 /api/admin 的地址也只会收到 403。
   * 反过来，管理员 id 前缀是 admin_，学生端 findActiveById 也查不到。
   */
  async function authenticateAdmin(req, res, next) {
    try {
      const token = readToken(req);
      if (!token) {
        throw ApiError.unauthorized("请先登录管理后台");
      }

      let payload;
      try {
        payload = jwt.verify(token, config.jwt.secret);
      } catch (error) {
        if (error.name === "TokenExpiredError") {
          throw ApiError.unauthorized("管理后台登录已过期，请重新登录");
        }
        throw ApiError.unauthorized("管理凭证无效，请重新登录");
      }

      if (payload.role !== "ADMIN") {
        throw ApiError.forbidden("当前账号没有管理权限");
      }

      if (payload.jti && (await revocationRepository.isRevoked(payload.jti))) {
        throw ApiError.unauthorized("管理后台登录已失效，请重新登录");
      }

      const admin = await adminRepository?.findActiveById(payload.sub);
      if (!admin) {
        throw ApiError.unauthorized("管理员账号不存在或已停用");
      }

      req.auth = { admin, payload, token };
      next();
    } catch (error) {
      next(error);
    }
  }

  return { authenticate, optionalAuth, authenticateAdmin };
}

export default createAuthMiddleware;
