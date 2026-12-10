import { asyncHandler } from "../utils/asyncHandler.js";
import { success, created } from "../utils/respond.js";
import { resolvePagination } from "../utils/pagination.js";

export function createDemandController({ demandService }) {
  return {
    list: asyncHandler(async (req, res) => {
      const data = await demandService.list({
        type: req.query.type ?? null,
        status: req.query.status ?? null,
        categoryCode: req.query.categoryCode ?? null,
        q: req.query.q ?? "",
        publisherId: req.query.publisherId ?? null,
        pagination: resolvePagination(req.query),
      });
      success(res, data);
    }),

    detail: asyncHandler(async (req, res) => {
      const data = await demandService.detail(req.params.id, {
        viewerId: req.auth?.user?.id ?? null,
      });
      success(res, data);
    }),

    create: asyncHandler(async (req, res) => {
      const data = await demandService.create(req.auth.user.id, req.body ?? {});
      created(res, data, "需求已创建");
    }),

    update: asyncHandler(async (req, res) => {
      const data = await demandService.update(req.params.id, req.auth.user.id, req.body ?? {});
      success(res, data, "需求已更新");
    }),

    publish: asyncHandler(async (req, res) => {
      const data = await demandService.publish(req.params.id, req.auth.user.id);
      success(res, data, "需求已发布");
    }),

    close: asyncHandler(async (req, res) => {
      const data = await demandService.close(req.params.id, req.auth.user.id);
      success(res, data, "需求已关闭");
    }),

    complete: asyncHandler(async (req, res) => {
      const data = await demandService.complete(req.params.id, req.auth.user.id);
      success(res, data, "已发起完成确认");
    }),

    confirm: asyncHandler(async (req, res) => {
      const data = await demandService.confirm(req.params.id, req.auth.user.id);
      success(res, data, "合作已完成");
    }),

    apply: asyncHandler(async (req, res) => {
      const data = await demandService.apply(req.params.id, req.auth.user.id, req.body ?? {});
      created(res, data, "申请已提交");
    }),

    listApplications: asyncHandler(async (req, res) => {
      const items = await demandService.listApplications(req.params.id, req.auth.user.id);
      success(res, { items, total: items.length });
    }),

    reviewApplication: asyncHandler(async (req, res) => {
      const action = String(req.body?.action ?? "").toUpperCase();
      const data = await demandService.reviewApplication(req.params.applicationId, req.auth.user.id, action);
      success(res, data, "申请已处理");
    }),

    withdrawApplication: asyncHandler(async (req, res) => {
      const data = await demandService.withdrawApplication(req.params.applicationId, req.auth.user.id);
      success(res, data, "申请已撤回");
    }),

    listMine: asyncHandler(async (req, res) => {
      const data = await demandService.listMine(req.auth.user.id, {
        pagination: resolvePagination(req.query),
      });
      success(res, data);
    }),
  };
}

export default createDemandController;
