import { createId } from "../utils/ids.js";
import { nowIso } from "../utils/time.js";

/**
 * 通用仓储基类。
 * 只提供"集合 + 实体"级别的原子操作，不写业务规则；
 * 领域查询通过 predicate 函数表达，避免把 JSON 集合写成一个 SQL 解析器。
 */
export class BaseRepository {
  constructor(store, { idPrefix } = {}) {
    this.store = store;
    this.idPrefix = idPrefix;
  }

  nextId(prefix = this.idPrefix) {
    return createId(prefix);
  }

  async all() {
    return this.store.read();
  }

  async findById(id) {
    if (!id) return null;
    const rows = await this.all();
    return rows.find((row) => row.id === id) ?? null;
  }

  async findOne(predicate) {
    const rows = await this.all();
    return rows.find(predicate) ?? null;
  }

  async filter(predicate) {
    const rows = await this.all();
    return rows.filter(predicate);
  }

  async count(predicate) {
    const rows = await this.all();
    return predicate ? rows.filter(predicate).length : rows.length;
  }

  async exists(predicate) {
    const rows = await this.all();
    return rows.some(predicate);
  }

  /** 插入一条实体；id 缺省时按前缀生成。 */
  async insert(entity) {
    const timestamp = nowIso();
    const record = {
      id: entity.id ?? this.nextId(),
      ...entity,
      createdAt: entity.createdAt ?? timestamp,
    };

    await this.store.mutate((rows) => {
      rows.push(record);
    });

    return structuredClone(record);
  }

  async insertMany(entities) {
    const timestamp = nowIso();
    const records = entities.map((entity) => ({
      id: entity.id ?? this.nextId(),
      ...entity,
      createdAt: entity.createdAt ?? timestamp,
    }));

    await this.store.mutate((rows) => {
      rows.push(...records);
    });

    return structuredClone(records);
  }

  /**
   * 更新一条实体。
   * 传入对象时按浅合并处理并自动维护 updatedAt；传入函数时可自定义合并逻辑。
   */
  async updateById(id, patchOrUpdater) {
    return this.store.mutate((rows) => {
      const index = rows.findIndex((row) => row.id === id);
      if (index < 0) return null;

      const current = rows[index];
      const next =
        typeof patchOrUpdater === "function"
          ? patchOrUpdater(structuredClone(current))
          : { ...current, ...patchOrUpdater, updatedAt: nowIso() };

      if (!next) return null;
      rows[index] = next;
      return structuredClone(next);
    });
  }

  /** 软删除：标记 deletedAt，保留历史数据。 */
  async softDeleteById(id) {
    return this.updateById(id, { deletedAt: nowIso() });
  }

  async hardDeleteById(id) {
    return this.store.mutate((rows) => {
      const index = rows.findIndex((row) => row.id === id);
      if (index < 0) return false;
      rows.splice(index, 1);
      return true;
    });
  }

  async deleteWhere(predicate) {
    return this.store.mutate((rows) => {
      let removed = 0;
      for (let index = rows.length - 1; index >= 0; index -= 1) {
        if (predicate(rows[index])) {
          rows.splice(index, 1);
          removed += 1;
        }
      }
      return removed;
    });
  }
}

export default BaseRepository;
