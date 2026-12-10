import { BaseRepository } from "./base.repository.js";
import { normalizeTag } from "../utils/text.js";

export class SkillRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "skill" });
  }

  async listVisible() {
    const rows = await this.all();
    return rows.filter((skill) => skill.isVisible !== false && !skill.deletedAt && !skill.isDeleted);
  }

  async findVisibleById(id) {
    return this.findOne((skill) => skill.id === id && skill.isVisible !== false && !skill.deletedAt);
  }

  async listByUser(userId) {
    return this.filter((skill) => skill.userId === userId && !skill.deletedAt);
  }
}

export class SkillTagRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "tag" });
  }

  async findByNormalizedName(name) {
    const normalized = normalizeTag(name);
    if (!normalized) return null;
    return this.findOne((tag) => tag.normalizedName === normalized);
  }

  async ensureMany(names = []) {
    const created = [];
    for (const raw of names) {
      const name = String(raw ?? "").trim();
      if (!name) continue;
      const existing = await this.findByNormalizedName(name);
      if (existing) {
        created.push(existing);
        continue;
      }
      created.push(
        await this.insert({ name, normalizedName: normalizeTag(name) })
      );
    }
    return created;
  }
}

/** 技能与标签的关联表，使用 (skillId, tagId) 复合主键。 */
export class SkillTagLinkRepository {
  constructor(store) {
    this.store = store;
  }

  async all() {
    return this.store.read();
  }

  async listBySkillId(skillId) {
    const rows = await this.all();
    return rows.filter((link) => link.skillId === skillId);
  }

  async listBySkillIds(skillIds) {
    const ids = new Set(skillIds);
    const rows = await this.all();
    return rows.filter((link) => ids.has(link.skillId));
  }

  async replaceSkillTags(skillId, tagIds) {
    const unique = [...new Set(tagIds)];
    await this.store.mutate((rows) => {
      for (let index = rows.length - 1; index >= 0; index -= 1) {
        if (rows[index].skillId === skillId) rows.splice(index, 1);
      }
      for (const tagId of unique) {
        rows.push({ skillId, tagId });
      }
    });
    return unique;
  }

  async deleteBySkillId(skillId) {
    return this.store.mutate((rows) => {
      for (let index = rows.length - 1; index >= 0; index -= 1) {
        if (rows[index].skillId === skillId) rows.splice(index, 1);
      }
    });
  }
}

export class SkillWorkRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "work" });
  }

  async listBySkillId(skillId) {
    const rows = await this.filter((work) => work.skillId === skillId);
    return rows.sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0));
  }

  async replaceSkillWorks(skillId, works = []) {
    await this.deleteWhere((work) => work.skillId === skillId);
    if (works.length === 0) return [];
    return this.insertMany(
      works.map((work, index) => ({
        skillId,
        title: work.title,
        description: work.description ?? null,
        url: work.url ?? null,
        coverUrl: work.coverUrl ?? null,
        sortOrder: work.sortOrder ?? (index + 1) * 10,
      }))
    );
  }
}

export default { SkillRepository, SkillTagRepository, SkillTagLinkRepository, SkillWorkRepository };
