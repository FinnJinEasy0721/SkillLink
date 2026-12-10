import fs from "node:fs/promises";
import path from "node:path";
import config from "../config/index.js";
import { JsonStore } from "./jsonStore.js";
import { buildSeedData } from "./seedData.js";
import { hashPassword, isHashed } from "../utils/password.js";

/**
 * 集合注册表：集合名 -> 业务 ID 前缀。
 * 新增业务实体时只需要在这里登记，仓储层无需改动。
 */
export const COLLECTIONS = Object.freeze({
  admins: "admin",
  adminLogs: "alog",
  users: "user",
  userProfiles: "profile",
  campusVerifications: "verify",
  categories: "cat",
  skills: "skill",
  skillTags: "tag",
  skillTagLinks: null,
  skillWorks: "work",
  demands: "demand",
  demandRequirements: "requirement",
  demandApplications: "application",
  projects: "project",
  projectRoles: "role",
  projectMembers: null,
  projectApplications: "project_application",
  conversations: "conversation",
  conversationMembers: null,
  messages: "message",
  favorites: "favorite",
  reviews: "review",
  notifications: "notification",
  attachments: "attachment",
  reports: "report",
  userBans: "ban",
  tokenRevocations: "revoked",
});

async function prepareSeedRows() {
  const seed = buildSeedData();

  const users = await Promise.all(
    seed.users.map(async ({ password, ...rest }) => ({
      ...rest,
      passwordHash: isHashed(password) ? password : await hashPassword(password),
    }))
  );

  return { ...seed, users };
}

/**
 * 创建 JSON 数据库实例。
 * 返回对象只暴露集合级读写接口，业务层不感知文件路径与落盘细节。
 */
export async function createDatabase(options = {}) {
  const dataDir = options.dataDir ?? config.dataDir;
  await fs.mkdir(dataDir, { recursive: true });

  const stores = new Map(
    Object.keys(COLLECTIONS).map((name) => [
      name,
      new JsonStore({ collection: name, filePath: path.join(dataDir, `${name}.json`) }),
    ])
  );

  function store(name) {
    const target = stores.get(name);
    if (!target) {
      throw new Error(`未注册的集合：${name}`);
    }
    return target;
  }

  const db = {
    dataDir,
    store,

    async read(name) {
      return store(name).read();
    },

    async mutate(name, mutator) {
      return store(name).mutate(mutator);
    },

    async replaceAll(name, rows) {
      return store(name).replaceAll(rows);
    },

    async count(name) {
      const rows = await store(name).read();
      return rows.length;
    },

    async isEmpty(name) {
      return store(name).isEmpty();
    },

    /**
     * 导入种子数据。
     * force=false 时只补齐空集合，已有数据保持不变。
     */
    async seed({ force = false } = {}) {
      const seedRows = await prepareSeedRows();
      const imported = [];

      for (const name of Object.keys(COLLECTIONS)) {
        const rows = seedRows[name];
        if (!Array.isArray(rows) || rows.length === 0) continue;

        if (!force && !(await db.isEmpty(name))) continue;

        await db.replaceAll(name, rows);
        imported.push(`${name}(${rows.length})`);
      }

      return imported;
    },
  };

  return db;
}

export default createDatabase;
