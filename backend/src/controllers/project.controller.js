import { asyncHandler } from "../utils/asyncHandler.js";
import { success, created } from "../utils/respond.js";
import { resolvePagination } from "../utils/pagination.js";

export function createProjectController({ projectService }) {
  return {
    list: asyncHandler(async (req, res) => {
      const data = await projectService.list({
        status: req.query.status ?? null,
        q: req.query.q ?? "",
        ownerId: req.query.ownerId ?? null,
        viewerId: req.auth?.user?.id ?? null,
        pagination: resolvePagination(req.query),
      });
      success(res, data);
    }),

    detail: asyncHandler(async (req, res) => {
      success(
        res,
        await projectService.detail(req.params.id, { viewerId: req.auth?.user?.id ?? null })
      );
    }),

    create: asyncHandler(async (req, res) => {
      const data = await projectService.create(req.auth.user.id, req.body ?? {});
      created(res, data, "项目已创建");
    }),

    update: asyncHandler(async (req, res) => {
      const data = await projectService.update(req.params.id, req.auth.user.id, req.body ?? {});
      success(res, data, "项目已更新");
    }),

    apply: asyncHandler(async (req, res) => {
      const data = await projectService.apply(req.params.id, req.auth.user.id, req.body ?? {});
      created(res, data, "申请已提交");
    }),

    listApplications: asyncHandler(async (req, res) => {
      const items = await projectService.listApplications(req.params.id, req.auth.user.id);
      success(res, { items, total: items.length });
    }),

    reviewApplication: asyncHandler(async (req, res) => {
      const action = String(req.body?.action ?? "").toUpperCase();
      const data = await projectService.reviewApplication(
        req.params.applicationId,
        req.auth.user.id,
        action
      );
      success(res, data, "申请已处理");
    }),

    removeMember: asyncHandler(async (req, res) => {
      const data = await projectService.removeMember(
        req.params.id,
        req.auth.user.id,
        req.params.userId
      );
      success(res, data, "成员已移除");
    }),

    complete: asyncHandler(async (req, res) => {
      const data = await projectService.complete(req.params.id, req.auth.user.id);
      success(res, data, "项目已完成");
    }),
  };
}

export default createProjectController;
