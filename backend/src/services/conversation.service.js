import ApiError from "../utils/ApiError.js";
import { assert, assertOneOf } from "../utils/validate.js";
import { asText } from "../utils/text.js";
import { nowIso } from "../utils/time.js";
import {
  ENUM_VALUES,
  MessageType,
  CooperationAction,
  CooperationStatus,
  NotificationType,
} from "../config/enums.js";
import { toConversation, toMessage } from "../mappers/conversation.mapper.js";

const MAX_MESSAGE_LENGTH = 2000;

/**
 * 会话与消息。
 * 上下文（技能 / 需求 / 项目）只作为会话的归属标记，会话本身与业务解耦。
 */
export function createConversationService({ repositories, notificationService = null }) {
  const {
    conversationRepository,
    conversationMemberRepository,
    messageRepository,
    userRepository,
    profileRepository,
    attachmentRepository,
  } = repositories;

  function sameMembers(memberIds, expected) {
    const left = [...memberIds].sort();
    const right = [...expected].sort();
    return left.length === right.length && left.every((id, index) => id === right[index]);
  }

  async function ensureMember(conversationId, userId) {
    const isMember = await conversationMemberRepository.isMember(conversationId, userId);
    if (!isMember) {
      throw ApiError.forbidden("你不是该会话的成员");
    }
  }

  async function loadConversation(conversationId) {
    const conversation = await conversationRepository.findById(conversationId);
    if (!conversation) {
      throw ApiError.notFound("会话不存在");
    }
    return conversation;
  }

  /** 会话里除自己之外的成员 id，用于站内通知。 */
  async function peerIds(conversationId, userId) {
    const members = await conversationMemberRepository.listByConversationId(conversationId);
    return members.map((member) => member.userId).filter((id) => id !== userId);
  }

  /** 合作状态变更统一通知对方，点击后直接回到对应会话处理。 */
  async function notifyPeers(conversationId, userId, notification) {
    if (!notificationService?.notify) return;
    const peers = await peerIds(conversationId, userId);
    for (const peerId of peers) {
      await notificationService.notify({
        userId: peerId,
        type: notification.type,
        title: notification.title,
        body: notification.body ?? null,
        linkUrl: `/messages/${conversationId}`,
      });
    }
  }

  async function buildMessageDto(message) {
    const sender = message.senderId ? await userRepository.findById(message.senderId) : null;
    const profile = sender ? await profileRepository.findByUserId(sender.id) : null;
    const attachment = message.attachmentId
      ? await attachmentRepository.findById(message.attachmentId)
      : null;
    return toMessage({ message, sender, profile, attachment });
  }

  /**
   * 创建或复用会话。
   * 相同上下文 + 相同成员视为同一会话，避免重复建会话。
   * 已完成 / 已终止是终态历史记录，不复用，另建新会话，避免记录被覆盖。
   */
  async function createOrGet({ userId, targetUserId, contextType, contextId = null, firstMessage = null }) {
    assert(targetUserId, "targetUserId 不能为空", { field: "targetUserId" });
    assert(userId !== targetUserId, "不能和自己发起会话");

    const target = await userRepository.findActiveById(targetUserId);
    if (!target) {
      throw ApiError.notFound("目标用户不存在");
    }

    const candidates = await conversationRepository.findByContext({ contextType, contextId });
    for (const candidate of candidates) {
      const members = await conversationMemberRepository.listByConversationId(candidate.id);
      if (sameMembers(members.map((member) => member.userId), [userId, targetUserId])) {
        const candidateStatus = candidate.cooperationStatus ?? CooperationStatus.CONFIRMED;

        // 终态保留为历史记录，重新发起时另建会话
        if (
          candidateStatus === CooperationStatus.COMPLETED ||
          candidateStatus === CooperationStatus.TERMINATED
        ) {
          continue;
        }

        // 之前取消过的合作，再次发起时重新进入待确认，由对方决定是否继续
        let conversation = candidate;
        if (candidateStatus === CooperationStatus.CANCELLED) {
          conversation = await conversationRepository.updateById(candidate.id, {
            cooperationStatus: CooperationStatus.PENDING,
            cooperationInitiatorId: userId,
            cooperationConfirmedAt: null,
            cooperationCancelledAt: null,
            cooperationCompletedAt: null,
            cooperationCompletedBy: null,
            cooperationTerminatedAt: null,
            terminationRequest: null,
            cooperationUpdatedAt: nowIso(),
            cooperationUpdatedBy: userId,
          });
          await sendSystemMessage(candidate.id, "合作邀请已重新发起，等待对方确认。");
        }

        // 复用会话时只在还没有任何消息时补一条开场白，避免反复点「发起合作」刷屏
        if (firstMessage) {
          const latest = await messageRepository.latestOfConversation(candidate.id);
          if (!latest) {
            await sendMessage(candidate.id, userId, { type: MessageType.TEXT, content: firstMessage });
          }
        }
        return { conversation, created: false };
      }
    }

    const conversation = await conversationRepository.insert({
      contextType,
      contextId: contextId ?? null,
      lastMessageAt: null,
      cooperationStatus: CooperationStatus.PENDING,
      cooperationInitiatorId: userId,
      cooperationConfirmedAt: null,
      cooperationCancelledAt: null,
      cooperationCompletedAt: null,
      cooperationCompletedBy: null,
      cooperationTerminatedAt: null,
      terminationRequest: null,
      cooperationUpdatedAt: nowIso(),
      cooperationUpdatedBy: userId,
    });
    await conversationMemberRepository.addMembers(conversation.id, [userId, targetUserId]);

    if (firstMessage) {
      await sendMessage(conversation.id, userId, { type: MessageType.TEXT, content: firstMessage });
    }

    return { conversation, created: true };
  }

  async function participantContexts(conversationId) {
    const members = await conversationMemberRepository.listByConversationId(conversationId);
    const result = [];
    for (const member of members) {
      result.push({
        userId: member.userId,
        unreadCount: member.unreadCount ?? 0,
        user: await userRepository.findById(member.userId),
        profile: await profileRepository.findByUserId(member.userId),
      });
    }
    return result;
  }

  async function list(userId, { pagination } = {}) {
    const memberships = await conversationMemberRepository.listByUserId(userId);
    if (memberships.length === 0) {
      return { items: [], page: 1, pageSize: 20, total: 0, hasMore: false };
    }

    const conversations = await conversationRepository.listByMemberIds(
      memberships.map((member) => member.conversationId)
    );

    const items = [];
    for (const conversation of conversations) {
      const participants = await participantContexts(conversation.id);
      const self = participants.find((item) => item.userId === userId);
      const others = participants.filter((item) => item.userId !== userId);
      const lastMessage = await messageRepository.latestOfConversation(conversation.id);

      items.push(
        toConversation({
          conversation,
          participants: others.map((item) => ({ user: item.user, profile: item.profile })),
          lastMessage,
          unreadCount: self?.unreadCount ?? 0,
          title: others[0]?.profile?.name ?? "会话",
          viewerId: userId,
        })
      );
    }

    const page = pagination ?? { page: 1, pageSize: 20, offset: 0 };
    const slice = items.slice(page.offset, page.offset + page.pageSize);
    return {
      items: slice,
      page: page.page,
      pageSize: page.pageSize,
      total: items.length,
      hasMore: page.offset + slice.length < items.length,
    };
  }

  async function detail(conversationId, userId) {
    const conversation = await loadConversation(conversationId);
    await ensureMember(conversationId, userId);

    const members = await participantContexts(conversationId);
    const others = members.filter((item) => item.userId !== userId);
    const lastMessage = await messageRepository.latestOfConversation(conversationId);
    const self = members.find((item) => item.userId === userId);

    return toConversation({
      conversation,
      participants: others.map((item) => ({ user: item.user, profile: item.profile })),
      lastMessage,
      unreadCount: self?.unreadCount ?? 0,
      title: others[0]?.profile?.name ?? "会话",
      viewerId: userId,
    });
  }

  async function listMessages(conversationId, userId, { before = null, limit = 20 } = {}) {
    await loadConversation(conversationId);
    await ensureMember(conversationId, userId);

    const result = await messageRepository.listByConversationId(conversationId, { before, limit });
    const items = [];
    for (const message of result.items) {
      items.push(await buildMessageDto(message));
    }

    return { items, nextCursor: result.nextCursor, hasMore: result.hasMore };
  }

  async function createMessageRecord({ conversationId, senderId, type, content, attachmentId = null }) {
    const message = await messageRepository.insert({
      conversationId,
      senderId,
      type,
      content,
      attachmentId,
      deletedAt: null,
    });
    await conversationRepository.touchLastMessage(conversationId, message.createdAt);
    if (senderId) {
      await conversationMemberRepository.incrementUnread(conversationId, senderId);
    }
    return message;
  }

  async function sendMessage(conversationId, userId, payload = {}) {
    await loadConversation(conversationId);
    await ensureMember(conversationId, userId);

    const type = payload.type ?? MessageType.TEXT;
    assertOneOf(type, ENUM_VALUES.messageType, "type");

    const content = asText(payload.content);
    if (type === MessageType.TEXT) {
      assert(content.length > 0, "消息内容不能为空", { field: "content" });
      assert(content.length <= MAX_MESSAGE_LENGTH, `消息内容最多 ${MAX_MESSAGE_LENGTH} 个字符`, {
        field: "content",
      });
    }

    let attachmentId = null;
    if (type === MessageType.IMAGE || type === MessageType.FILE) {
      assert(payload.attachmentId, "图片或文件消息需要先上传附件", { field: "attachmentId" });
      const attachment = await attachmentRepository.findById(payload.attachmentId);
      if (!attachment) {
        throw ApiError.notFound("附件不存在");
      }
      attachmentId = attachment.id;
    }

    const message = await createMessageRecord({
      conversationId,
      senderId: userId,
      type,
      content,
      attachmentId,
    });

    return buildMessageDto(message);
  }

  async function sendSystemMessage(conversationId, content) {
    return createMessageRecord({
      conversationId,
      senderId: null,
      type: MessageType.SYSTEM,
      content: asText(content),
    });
  }

  async function markRead(conversationId, userId, { lastMessageId = null } = {}) {
    await loadConversation(conversationId);
    await ensureMember(conversationId, userId);

    const lastMessage = lastMessageId
      ? { id: lastMessageId }
      : await messageRepository.latestOfConversation(conversationId);

    const updated = await conversationMemberRepository.markRead(
      conversationId,
      userId,
      lastMessage?.id ?? null
    );

    return { conversationId, unreadCount: updated?.unreadCount ?? 0 };
  }

  /** 状态变更收尾：会话内系统消息留痕 + 通知对方 + 返回最新 DTO。 */
  async function finishCooperation(conversationId, userId, systemMessage, notification) {
    await sendSystemMessage(conversationId, systemMessage);
    if (notification) {
      await notifyPeers(conversationId, userId, notification);
    }
    return detail(conversationId, userId);
  }

  /**
   * 更新会话里的合作状态。
   *
   * CONFIRM            仅接收方，PENDING -> CONFIRMED
   * CANCEL             待确认阶段双方取消 / 放弃 -> CANCELLED
   * COMPLETE           仅咨询人（发起方），CONFIRMED -> COMPLETED
   * REQUEST_TERMINATE  任一方发起终止请求，写入 terminationRequest（状态仍 CONFIRMED）
   * WITHDRAW_TERMINATE 仅请求方撤回，清除请求，合作继续
   * CONFIRM_TERMINATE  仅对方同意，-> TERMINATED
   * REJECT_TERMINATE   仅对方驳回，清除请求，合作继续
   *
   * 每一步都写系统消息并给对方发站内通知，双方都能看到完整留痕。
   */
  async function updateCooperation(conversationId, userId, action) {
    const conversation = await loadConversation(conversationId);
    await ensureMember(conversationId, userId);

    assertOneOf(action, ENUM_VALUES.cooperationAction, "action");

    const status = conversation.cooperationStatus ?? CooperationStatus.CONFIRMED;
    const initiatorId = conversation.cooperationInitiatorId ?? null;
    const isInitiator = Boolean(initiatorId) && initiatorId === userId;
    const termination = conversation.terminationRequest ?? null;
    const isRequester = termination?.requestedBy === userId;

    const patch = (extra) =>
      conversationRepository.updateById(conversationId, {
        ...extra,
        cooperationUpdatedAt: nowIso(),
        cooperationUpdatedBy: userId,
      });

    if (action === CooperationAction.CONFIRM) {
      if (status === CooperationStatus.CONFIRMED) return detail(conversationId, userId);
      if (status !== CooperationStatus.PENDING) {
        throw ApiError.illegalState("当前合作状态无法确认", { status });
      }
      if (isInitiator) {
        throw ApiError.forbidden("不能确认自己发起的合作，请等待对方确认");
      }
      await patch({
        cooperationStatus: CooperationStatus.CONFIRMED,
        cooperationConfirmedAt: nowIso(),
        terminationRequest: null,
      });
      return finishCooperation(
        conversationId,
        userId,
        "合作已确认，双方可以开始协作了。",
        {
          type: NotificationType.COOPERATION_CONFIRMED,
          title: "合作已确认",
          body: "对方已确认合作，可以开始协作了。",
        }
      );
    }

    if (action === CooperationAction.CANCEL) {
      if (status === CooperationStatus.CANCELLED) return detail(conversationId, userId);
      if (status !== CooperationStatus.PENDING) {
        throw ApiError.illegalState("进行中的合作请使用「终止合作」流程", { status });
      }
      await patch({
        cooperationStatus: CooperationStatus.CANCELLED,
        cooperationCancelledAt: nowIso(),
        terminationRequest: null,
      });
      return finishCooperation(
        conversationId,
        userId,
        isInitiator ? "发起方取消了本次合作。" : "对方放弃本次合作沟通。",
        {
          type: NotificationType.SYSTEM,
          title: "合作已取消",
          body: isInitiator ? "发起方取消了本次合作。" : "对方放弃了本次合作沟通。",
        }
      );
    }

    if (action === CooperationAction.COMPLETE) {
      if (status !== CooperationStatus.CONFIRMED) {
        throw ApiError.illegalState("只有进行中的合作可以标记完成", { status });
      }
      if (!isInitiator) {
        throw ApiError.forbidden("只有咨询人（发起合作的一方）可以标记合作完成");
      }
      if (termination) {
        throw ApiError.illegalState("请先处理待确认的终止合作请求");
      }
      await patch({
        cooperationStatus: CooperationStatus.COMPLETED,
        cooperationCompletedAt: nowIso(),
        cooperationCompletedBy: userId,
        terminationRequest: null,
      });
      return finishCooperation(
        conversationId,
        userId,
        "合作已完成，双方可以互评本次合作了。",
        {
          type: NotificationType.COOPERATION_COMPLETED,
          title: "合作已完成",
          body: "咨询人已标记合作完成，现在可以互评本次合作了。",
        }
      );
    }

    if (action === CooperationAction.REQUEST_TERMINATE) {
      if (status !== CooperationStatus.CONFIRMED) {
        throw ApiError.illegalState("只有进行中的合作可以发起终止请求", { status });
      }
      if (termination) {
        throw ApiError.illegalState("已有待处理的终止合作请求，请等待对方回应");
      }
      await patch({ terminationRequest: { requestedBy: userId, requestedAt: nowIso() } });
      return finishCooperation(
        conversationId,
        userId,
        "一方请求终止合作，等待另一方确认。",
        {
          type: NotificationType.TERMINATION_REQUESTED,
          title: "对方请求终止合作",
          body: "有一条终止合作请求待你处理，请在合作消息里确认或驳回。",
        }
      );
    }

    if (action === CooperationAction.WITHDRAW_TERMINATE) {
      if (!termination) {
        throw ApiError.illegalState("当前没有待处理的终止合作请求");
      }
      if (!isRequester) {
        throw ApiError.forbidden("只有发起终止请求的一方可以撤回");
      }
      await patch({ terminationRequest: null });
      return finishCooperation(
        conversationId,
        userId,
        "发起方撤回了终止合作请求，合作继续。",
        {
          type: NotificationType.TERMINATION_WITHDRAWN,
          title: "终止合作请求已撤回",
          body: "对方撤回了终止合作请求，本次合作继续。",
        }
      );
    }

    if (action === CooperationAction.CONFIRM_TERMINATE) {
      if (!termination) {
        throw ApiError.illegalState("当前没有待处理的终止合作请求");
      }
      if (isRequester) {
        throw ApiError.forbidden("不能确认自己发起的终止请求，请等待对方处理");
      }
      await patch({
        cooperationStatus: CooperationStatus.TERMINATED,
        cooperationTerminatedAt: nowIso(),
        terminationRequest: null,
      });
      return finishCooperation(
        conversationId,
        userId,
        "双方已确认终止本次合作。",
        {
          type: NotificationType.TERMINATION_CONFIRMED,
          title: "合作已终止",
          body: "双方已确认终止本次合作。",
        }
      );
    }

    if (action === CooperationAction.REJECT_TERMINATE) {
      if (!termination) {
        throw ApiError.illegalState("当前没有待处理的终止合作请求");
      }
      if (isRequester) {
        throw ApiError.forbidden("不能驳回自己发起的终止请求，请使用撤回");
      }
      await patch({ terminationRequest: null });
      return finishCooperation(
        conversationId,
        userId,
        "对方驳回了终止合作请求，合作继续。",
        {
          type: NotificationType.TERMINATION_REJECTED,
          title: "终止合作请求被驳回",
          body: "对方驳回了终止合作请求，本次合作继续。",
        }
      );
    }

    throw ApiError.validation("不支持的合作操作", { field: "action" });
  }

  async function listForContext({ contextType, contextId }) {
    return conversationRepository.findByContext({ contextType, contextId });
  }

  async function lastActivity(conversationId) {
    const lastMessage = await messageRepository.latestOfConversation(conversationId);
    return lastMessage?.createdAt ?? nowIso();
  }

  return {
    createOrGet,
    list,
    detail,
    listMessages,
    sendMessage,
    sendSystemMessage,
    markRead,
    updateCooperation,
    listForContext,
    lastActivity,
  };
}

export default createConversationService;
