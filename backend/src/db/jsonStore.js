import fs from "node:fs/promises";
import path from "node:path";

/**
 * 单集合 JSON 仓储底层。
 *
 * 设计要点：
 * 1. 内存缓存 + 惰性加载：集合数据量小，读性能足够；
 * 2. 写操作串行化：所有写入排进同一条 Promise 队列，避免并发写坏文件；
 * 3. 原子落盘：先写临时文件再 rename，进程中断不会留下半个 JSON；
 * 4. 与业务无关：只负责一个 JSON 数组的读写，不包含任何领域逻辑。
 */
export class JsonStore {
  constructor({ collection, filePath }) {
    this.collection = collection;
    this.filePath = filePath;
    this.cache = null;
    this.writeQueue = Promise.resolve();
  }

  async ensureDirectory() {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
  }

  async load() {
    if (this.cache) return this.cache;

    await this.ensureDirectory();

    try {
      const raw = await fs.readFile(this.filePath, "utf8");
      const parsed = raw.trim() ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) {
        throw new Error(`集合 ${this.collection} 的数据文件不是数组`);
      }
      this.cache = parsed;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      this.cache = [];
      await this.persist(this.cache);
    }

    return this.cache;
  }

  /** 返回深拷贝，调用方修改不会影响缓存，写操作必须走 mutate。 */
  async read() {
    const rows = await this.load();
    return structuredClone(rows);
  }

  async persist(rows) {
    await this.ensureDirectory();
    const tempPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    const payload = `${JSON.stringify(rows, null, 2)}\n`;
    await fs.writeFile(tempPath, payload, "utf8");
    await fs.rename(tempPath, this.filePath);
  }

  /**
   * 串行执行一次写事务。
   * mutator 接收当前行数组，可直接修改，也可以返回任意结果。
   */
  async mutate(mutator) {
    const run = async () => {
      const rows = await this.load();
      const result = await mutator(rows);
      await this.persist(rows);
      return result;
    };

    const task = this.writeQueue.then(run, run);
    // 队列本身不能因为某次失败而中断后续写入
    this.writeQueue = task.catch(() => undefined);
    return task;
  }

  /** 整体替换集合内容，仅供种子导入与测试重置使用。 */
  async replaceAll(rows) {
    return this.mutate((current) => {
      current.length = 0;
      current.push(...structuredClone(rows));
      return current.length;
    });
  }

  async isEmpty() {
    const rows = await this.load();
    return rows.length === 0;
  }
}

export default JsonStore;
