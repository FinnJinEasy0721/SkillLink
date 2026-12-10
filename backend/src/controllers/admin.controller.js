import { asyncHandler } from "../utils/asyncHandler.js";
import { success } from "../utils/respond.js";

/**
 * 管理后台控制器。
 * 只做参数搬运与响应封装，业务规则全部在 adminService 里。
 * req.auth 由 authenticateAdmin 注入，形如 { admin, payload, token }。
 */
export function createAdminController({ adminService }) {
  const actor = (req) => req.auth?.admin ?? null;
  const ip = (req) => req.ip ?? null;

  return {
    login: asyncHandler(async (req, res) => {
      const data = await adminService.login({
        account: req.body?.account,
        password: req.body?.password,
        ip: ip(req),
      });
      success(res, data, "登录成功");
    }),

    me: asyncHandler(async (req, res) => {
      success(res, await adminService.me(actor(req)?.id));
    }),

    logout: asyncHandler(async (req, res) => {
      success(res, await adminService.logout(req.auth), "已退出管理后台");
    }),

    changePassword: asyncHandler(async (req, res) => {
      const data = await adminService.changePassword(actor(req)?.id, {
        currentPassword: req.body?.currentPassword,
        newPassword: req.body?.newPassword,
      });
      success(res, data, "密码已更新");
    }),

    stats: asyncHandler(async (req, res) => {
      success(res, await adminService.stats());
    }),

    listUsers: asyncHandler(async (req, res) => {
      const data = await adminService.listUsers({
        keyword: req.query?.keyword,
        status: req.query?.status,
        page: req.query?.page,
        pageSize: req.query?.pageSize,
      });
      success(res, data);
    }),

    getUser: asyncHandler(async (req, res) => {
      success(res, await adminService.getUser(req.params.id));
    }),

    resetUserPassword: asyncHandler(async (req, res) => {
      const data = await adminService.resetUserPassword(req.params.id, {
        newPassword: req.body?.newPassword,
        admin: actor(req),
        ip: ip(req),
      });
      success(res, data, "用户密码已重置");
    }),

    purgeUser: asyncHandler(async (req, res) => {
      const data = await adminService.purgeUser(req.params.id, {
        confirmAccount: req.body?.confirmAccount,
        admin: actor(req),
        ip: ip(req),
      });
      success(res, data, "账号已彻底删除");
    }),

    purgeUserContent: asyncHandler(async (req, res) => {
      const data = await adminService.purgeUserContent(req.params.id, {
        admin: actor(req),
        ip: ip(req),
      });
      success(res, data, "该用户的内容已清空");
    }),

    listContent: asyncHandler(async (req, res) => {
      const data = await adminService.listContent({
        type: req.query?.type,
        keyword: req.query?.keyword,
        page: req.query?.page,
        pageSize: req.query?.pageSize,
      });
      success(res, data);
    }),

    deleteContent: asyncHandler(async (req, res) => {
      const data = await adminService.deleteContent({
        type: req.params.type,
        id: req.params.id,
        admin: actor(req),
        ip: ip(req),
      });
      success(res, data, "内容已删除");
    }),

    listUserReviews: asyncHandler(async (req, res) => {
      const data = await adminService.listUserReviews(req.params.id, {
        page: req.query?.page,
        pageSize: req.query?.pageSize,
      });
      success(res, data);
    }),

    listReviews: asyncHandler(async (req, res) => {
      const data = await adminService.listReviews({
        userId: req.query?.userId,
        keyword: req.query?.keyword,
        page: req.query?.page,
        pageSize: req.query?.pageSize,
      });
      success(res, data);
    }),

    deleteReview: asyncHandler(async (req, res) => {
      const data = await adminService.deleteReview({
        id: req.params.id,
        admin: actor(req),
        ip: ip(req),
      });
      success(res, data, "评价已删除");
    }),

    listLogs: asyncHandler(async (req, res) => {
      success(
        res,
        await adminService.listLogs({ page: req.query?.page, pageSize: req.query?.pageSize })
      );
    }),
  };
}

export default createAdminController;
