import { asyncHandler } from "../utils/asyncHandler.js";
import { success, created } from "../utils/respond.js";
import { resolvePagination } from "../utils/pagination.js";

export function createConversationController({ conversationService }) {
  return {
    list: asyncHandler(async (req, res) => {
      const data = await conversationService.list(req.auth.user.id, {
        pagination: resolvePagination(req.query, { defaultPageSize: 20 }),
      });
      success(res, data);
    }),

    create: asyncHandler(async (req, res) => {
      const result = await conversationService.createOrGet({
        userId: req.auth.user.id,
        targetUserId: req.body?.targetUserId,
        contextType: req.body?.contextType ?? "DIRECT",
        contextId: req.body?.contextId ?? null,
        firstMessage: req.body?.firstMessage ?? null,
      });
      const data = {
        id: result.conversation.id,
        created: result.created,
        conversation: await conversationService.detail(result.conversation.id, req.auth.user.id),
      };
      if (result.created) {
        created(res, data, "会话已创建");
        return;
      }
      success(res, data, "已复用已有会话");
    }),

    detail: asyncHandler(async (req, res) => {
      success(res, await conversationService.detail(req.params.id, req.auth.user.id));
    }),

    listMessages: asyncHandler(async (req, res) => {
      const data = await conversationService.listMessages(req.params.id, req.auth.user.id, {
        before: req.query.before ?? null,
        limit: req.query.limit ?? 20,
      });
      success(res, data);
    }),

    sendMessage: asyncHandler(async (req, res) => {
      const data = await conversationService.sendMessage(req.params.id, req.auth.user.id, req.body ?? {});
      created(res, data, "消息已发送");
    }),

    markRead: asyncHandler(async (req, res) => {
      const data = await conversationService.markRead(req.params.id, req.auth.user.id, {
        lastMessageId: req.body?.lastMessageId ?? null,
      });
      success(res, data);
    }),

    /** 确认合作 / 取消合作。action 为 CONFIRM 或 CANCEL。 */
    updateCooperation: asyncHandler(async (req, res) => {
      const data = await conversationService.updateCooperation(
        req.params.id,
        req.auth.user.id,
        req.body?.action
      );
      success(res, data, "合作状态已更新");
    }),
  };
}

export default createConversationController;
