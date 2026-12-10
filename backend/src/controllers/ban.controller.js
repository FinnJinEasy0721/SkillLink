import { asyncHandler } from "../utils/asyncHandler.js";
import { success } from "../utils/respond.js";
import { resolvePagination } from "../utils/pagination.js";

/** 账号功能限制控制器（后台设置 / 解除 / 列表 + 用户查自己的状态）。 */
export function createBanController({ banService }) {
  const actor = (req) => req.auth?.admin ?? null;
  const ip = (req) => req.ip ?? null;

  return {
    list: asyncHandler(async (req, res) => {
      success(
        res,
        await banService.listBans({
          status: req.query?.status,
          keyword: req.query?.keyword,
          pagination: resolvePagination(req.query, { defaultPageSize: 12 }),
        })
      );
    }),

    set: asyncHandler(async (req, res) => {
      success(
        res,
        await banService.setBan({
          userId: req.body?.userId,
          capabilities: req.body?.capabilities,
          expiresAt: req.body?.expiresAt,
          reason: req.body?.reason,
          admin: actor(req),
          ip: ip(req),
        }),
        "功能限制已生效"
      );
    }),

    lift: asyncHandler(async (req, res) => {
      success(
        res,
        await banService.liftBan({
          banId: req.params.id,
          note: req.body?.note,
          admin: actor(req),
          ip: ip(req),
        }),
        "功能限制已解除"
      );
    }),

    liftByUser: asyncHandler(async (req, res) => {
      success(
        res,
        await banService.liftByUser({
          userId: req.body?.userId,
          note: req.body?.note,
          admin: actor(req),
          ip: ip(req),
        }),
        "功能限制已解除"
      );
    }),

    userStatus: asyncHandler(async (req, res) => {
      success(res, await banService.myRestrictions(req.params.id));
    }),

    /** 当前登录用户查看自己的限制状态。 */
    myRestrictions: asyncHandler(async (req, res) => {
      success(res, await banService.myRestrictions(req.auth.user.id));
    }),
  };
}

export default createBanController;
