import { BaseRepository } from "./base.repository.js";
import { nowIso } from "../utils/time.js";

export class UserRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "user" });
  }

  async findByAccount(account) {
    const normalized = String(account ?? "").trim().toLowerCase();
    if (!normalized) return null;
    return this.findOne(
      (user) => !user.deletedAt && String(user.account).toLowerCase() === normalized
    );
  }

  async findActiveById(id) {
    return this.findOne((user) => user.id === id && user.status === "ACTIVE" && !user.deletedAt);
  }

  async touchLogin(id) {
    return this.updateById(id, { lastLoginAt: nowIso(), updatedAt: nowIso() });
  }
}

export class UserProfileRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "profile" });
  }

  async findByUserId(userId) {
    return this.findOne((profile) => profile.userId === userId);
  }

  async upsert(userId, patch) {
    const existing = await this.findByUserId(userId);
    if (!existing) {
      return this.insert({ userId, ...patch, updatedAt: nowIso() });
    }
    return this.updateById(existing.id, patch);
  }
}

export class CampusVerificationRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "verify" });
  }

  async findByUserId(userId) {
    return this.findOne((item) => item.userId === userId);
  }

  async statusOf(userId) {
    const record = await this.findByUserId(userId);
    return record?.status ?? "UNVERIFIED";
  }
}

export class TokenRevocationRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "revoked" });
  }

  async revoke({ jti, userId, expiresAt }) {
    if (!jti) return null;
    const existing = await this.findOne((item) => item.jti === jti);
    if (existing) return existing;
    return this.insert({ jti, userId, expiresAt, revokedAt: nowIso() });
  }

  async isRevoked(jti) {
    if (!jti) return false;
    return this.exists((item) => item.jti === jti);
  }

  /** 清理已过期的撤销记录，token 本身已失效。 */
  async purgeExpired() {
    const now = Date.now();
    return this.deleteWhere((item) => {
      const expiresAt = item.expiresAt ? new Date(item.expiresAt).getTime() : 0;
      return Number.isFinite(expiresAt) && expiresAt < now;
    });
  }
}

export default { UserRepository, UserProfileRepository, CampusVerificationRepository, TokenRevocationRepository };
