import { BaseRepository } from "./base.repository.js";
import { nowIso } from "../utils/time.js";

export class ConversationRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "conversation" });
  }

  async listByMemberIds(conversationIds) {
    const ids = new Set(conversationIds);
    const rows = await this.filter((item) => ids.has(item.id));
    return rows.sort((left, right) =>
      String(right.lastMessageAt ?? right.createdAt).localeCompare(
        String(left.lastMessageAt ?? left.createdAt)
      )
    );
  }

  /** 按业务上下文查找候选会话，成员是否一致由 service 判定。 */
  async findByContext({ contextType, contextId = null }) {
    return this.filter(
      (item) =>
        item.contextType === contextType && (item.contextId ?? null) === (contextId ?? null)
    );
  }

  async touchLastMessage(conversationId, timestamp = nowIso()) {
    return this.updateById(conversationId, (item) => ({
      ...item,
      lastMessageAt: timestamp,
    }));
  }
}

/** 会话成员表，使用 (conversationId, userId) 复合主键。 */
export class ConversationMemberRepository {
  constructor(store) {
    this.store = store;
  }

  async all() {
    return this.store.read();
  }

  async listByConversationId(conversationId) {
    const rows = await this.all();
    return rows.filter((member) => member.conversationId === conversationId);
  }

  async listByUserId(userId) {
    const rows = await this.all();
    return rows.filter((member) => member.userId === userId);
  }

  async findMember(conversationId, userId) {
    const rows = await this.all();
    return (
      rows.find(
        (member) => member.conversationId === conversationId && member.userId === userId
      ) ?? null
    );
  }

  async isMember(conversationId, userId) {
    return Boolean(await this.findMember(conversationId, userId));
  }

  async addMembers(conversationId, userIds) {
    return this.store.mutate((rows) => {
      const created = [];
      for (const userId of userIds) {
        const exists = rows.some(
          (member) => member.conversationId === conversationId && member.userId === userId
        );
        if (exists) continue;
        const record = {
          conversationId,
          userId,
          lastReadMessageId: null,
          unreadCount: 0,
          joinedAt: nowIso(),
        };
        rows.push(record);
        created.push(record);
      }
      return structuredClone(created);
    });
  }

  async incrementUnread(conversationId, excludeUserId) {
    return this.store.mutate((rows) => {
      for (const member of rows) {
        if (member.conversationId === conversationId && member.userId !== excludeUserId) {
          member.unreadCount = (member.unreadCount ?? 0) + 1;
        }
      }
    });
  }

  async markRead(conversationId, userId, lastReadMessageId) {
    return this.store.mutate((rows) => {
      const member = rows.find(
        (item) => item.conversationId === conversationId && item.userId === userId
      );
      if (!member) return null;
      member.unreadCount = 0;
      member.lastReadMessageId = lastReadMessageId ?? member.lastReadMessageId ?? null;
      return structuredClone(member);
    });
  }
}

export class MessageRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "message" });
  }

  async listByConversationId(conversationId, { before = null, limit = 20 } = {}) {
    const rows = await this.filter(
      (message) => message.conversationId === conversationId && !message.deletedAt
    );
    // 统一按时间倒序，游标分页更直观
    const sorted = rows.sort((left, right) =>
      String(right.createdAt).localeCompare(String(left.createdAt))
    );
    let pool = sorted;
    if (before) {
      const index = sorted.findIndex((message) => message.id === before);
      if (index >= 0) pool = sorted.slice(index + 1);
    }
    const size = Math.min(Math.max(Number(limit) || 20, 1), 100);
    const slice = pool.slice(0, size);
    return {
      items: slice,
      hasMore: pool.length > slice.length,
      nextCursor: slice.length === size && pool.length > slice.length ? slice[slice.length - 1].id : null,
    };
  }

  async latestOfConversation(conversationId) {
    const rows = await this.filter(
      (message) => message.conversationId === conversationId && !message.deletedAt
    );
    return (
      rows.sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)))[0] ??
      null
    );
  }
}

export default { ConversationRepository, ConversationMemberRepository, MessageRepository };
