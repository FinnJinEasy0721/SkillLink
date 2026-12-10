import { asyncHandler } from "../utils/asyncHandler.js";
import { success, created } from "../utils/respond.js";
import { resolvePagination } from "../utils/pagination.js";

/**
 * 举报控制器。
 * 用户端从 req.auth.user.id 取举报人；后台端从 req.auth.admin 取操作者。
 * 只做参数搬运，业务规则全部在 reportService。
 */
export function createReportController({ reportService }) {
  const actor = (req) => req.auth?.admin ?? null;
  const ip = (req) => req.ip ?? null;

  return {
    create: asyncHandler(async (req, res) => {
      const data = await reportService.create(req.auth.user.id, req.body ?? {});
      created(res, data, "举报已提交，我们会在 1-3 个工作日内处理");
    }),

    listMine: asyncHandler(async (req, res) => {
      success(res, await reportService.listMine(req.auth.user.id, {
        pagination: resolvePagination(req.query, { defaultPageSize: 12 }),
      }));
    }),

    adminList: asyncHandler(async (req, res) => {
      success(
        res,
        await reportService.adminList({
          status: req.query?.status,
          targetType: req.query?.targetType,
          keyword: req.query?.keyword,
          pagination: resolvePagination(req.query, { defaultPageSize: 12 }),
        })
      );
    }),

    adminDetail: asyncHandler(async (req, res) => {
      success(res, await reportService.adminDetail(req.params.id));
    }),

    adminResolve: asyncHandler(async (req, res) => {
      success(
        res,
        await reportService.adminResolve(req.params.id, {
          action: req.body?.action,
          note: req.body?.note,
          admin: actor(req),
          ip: ip(req),
        }),
        "举报已处理"
      );
    }),

    adminRemoveTarget: asyncHandler(async (req, res) => {
      success(
        res,
        await reportService.adminRemoveTarget(req.params.id, {
          admin: actor(req),
          ip: ip(req),
        }),
        "已下架被举报内容"
      );
    }),
  };
}

export default createReportController;
