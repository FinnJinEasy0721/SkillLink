import { BaseRepository } from "./base.repository.js";

export class CategoryRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "cat" });
  }

  async listActive() {
    const rows = await this.all();
    return rows
      .filter((category) => category.isActive !== false)
      .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0));
  }

  async findByCode(code) {
    if (!code) return null;
    const normalized = String(code).trim().toLowerCase();
    return this.findOne((category) => String(category.code).toLowerCase() === normalized);
  }

  async findByIdSafe(id) {
    return this.findById(id);
  }

  /** 增量维护分类技能数缓存。 */
  async incrementSkillCount(categoryId, delta = 1) {
    return this.updateById(categoryId, (category) => ({
      ...category,
      skillCount: Math.max(0, (category.skillCount ?? 0) + delta),
      updatedAt: new Date().toISOString(),
    }));
  }
}

export default { CategoryRepository };
