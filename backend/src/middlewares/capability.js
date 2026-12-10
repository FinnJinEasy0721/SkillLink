import ApiError from "../utils/ApiError.js";
import { isPast } from "../utils/time.js";

/**
 * 按能力维度拦截写操作。
 *
 * 封禁记录不改动 users.status —— 那个字段是全站开关，一旦置为 DISABLED 会让用户
 * 连只读接口都进不来。这里独立读 userBans 集合，只拦「发言 / 合作 / 发布」三类写接口，
 * 用户仍能正常登录与浏览。每次请求实时读 JSON 库，封禁与解除都立即生效，无需撤销 token。
 *
 * 用法：router.post("/", authenticate, requireCapability("PUBLISH"), controller.create);
 * 可一次传多个能力，命中任意一个即拒绝。
 */
export function createCapabilityMiddleware({ banRepository }) {
  /** 过滤掉已到期的限制项；空数组表示当前没有生效的限制。 */
  function activeRestrictions(ban) {
    if (!ban || ban.status !== "ACTIVE") return [];
    return (ban.restrictions ?? []).filter(
      (item) => item?.capability && (!item.expiresAt || !isPast(item.expiresAt))
    );
  }

  return function requireCapability(...capabilities) {
    const required = capabilities.flat().filter(Boolean);

    return async function checkCapability(req, res, next) {
      try {
        const userId = req.auth?.user?.id ?? null;
        if (!userId) {
          next(ApiError.unauthorized("请先登录"));
          return;
        }

        const ban = await banRepository.findActiveByUser(userId);
        const active = activeRestrictions(ban);
        const hit = required.find((capability) =>
          active.some((item) => item.capability === capability)
        );

        if (hit) {
          const restriction = active.find((item) => item.capability === hit);
          next(
            ApiError.restricted("账号功能受限，暂无法执行该操作", {
              capability: hit,
              reason: ban.reason ?? null,
              expiresAt: restriction?.expiresAt ?? null,
            })
          );
          return;
        }

        next();
      } catch (error) {
        next(error);
      }
    };
  };
}

export default createCapabilityMiddleware;
