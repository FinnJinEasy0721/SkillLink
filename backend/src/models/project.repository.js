import { BaseRepository } from "./base.repository.js";
import { nowIso } from "../utils/time.js";

export class ProjectRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "project" });
  }

  async listActive() {
    return this.filter((project) => !project.deletedAt);
  }

  async findActiveById(id) {
    return this.findOne((project) => project.id === id && !project.deletedAt);
  }
}

export class ProjectRoleRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "role" });
  }

  async listByProjectId(projectId) {
    const rows = await this.filter((role) => role.projectId === projectId);
    return rows.sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0));
  }

  async incrementFilledCount(roleId, delta = 1) {
    return this.updateById(roleId, (role) => ({
      ...role,
      filledCount: Math.max(0, (role.filledCount ?? 0) + delta),
      updatedAt: nowIso(),
    }));
  }
}

/** 项目成员表，使用 (projectId, userId) 复合主键。 */
export class ProjectMemberRepository {
  constructor(store) {
    this.store = store;
  }

  async all() {
    return this.store.read();
  }

  async listByProjectId(projectId) {
    const rows = await this.all();
    return rows.filter((member) => member.projectId === projectId);
  }

  async listActiveByProjectId(projectId) {
    const rows = await this.listByProjectId(projectId);
    return rows.filter((member) => member.status === "ACTIVE");
  }

  async listByUserId(userId) {
    const rows = await this.all();
    return rows.filter((member) => member.userId === userId && member.status === "ACTIVE");
  }

  async findMember(projectId, userId) {
    const rows = await this.all();
    return rows.find((member) => member.projectId === projectId && member.userId === userId) ?? null;
  }

  async isActiveMember(projectId, userId) {
    const member = await this.findMember(projectId, userId);
    return member?.status === "ACTIVE";
  }

  async upsertMember(projectId, userId, { roleId = null, status = "ACTIVE" } = {}) {
    return this.store.mutate((rows) => {
      const index = rows.findIndex(
        (member) => member.projectId === projectId && member.userId === userId
      );
      if (index >= 0) {
        rows[index] = {
          ...rows[index],
          roleId: roleId ?? rows[index].roleId,
          status,
          joinedAt: nowIso(),
        };
        return structuredClone(rows[index]);
      }
      const record = { projectId, userId, roleId, status, joinedAt: nowIso() };
      rows.push(record);
      return structuredClone(record);
    });
  }

  async updateStatus(projectId, userId, status) {
    return this.store.mutate((rows) => {
      const index = rows.findIndex(
        (member) => member.projectId === projectId && member.userId === userId
      );
      if (index < 0) return null;
      rows[index] = { ...rows[index], status };
      return structuredClone(rows[index]);
    });
  }
}

export class ProjectApplicationRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "project_application" });
  }

  async listByProjectId(projectId) {
    const rows = await this.filter((item) => item.projectId === projectId);
    return rows.sort((left, right) => String(left.createdAt).localeCompare(String(right.createdAt)));
  }

  async findActiveByProjectAndApplicant(projectId, applicantId) {
    return this.findOne(
      (item) =>
        item.projectId === projectId &&
        item.applicantId === applicantId &&
        ["PENDING", "APPROVED"].includes(item.status)
    );
  }
}

export default {
  ProjectRepository,
  ProjectRoleRepository,
  ProjectMemberRepository,
  ProjectApplicationRepository,
};
