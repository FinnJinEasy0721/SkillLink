#!/usr/bin/env node
/**
 * 迁移脚本：需求大厅「项目组队」-> 独立项目表。
 *
 * 背景：项目组队原先复用 demands 集合（type=PROJECT_TEAM），
 * 现在拆成独立的 projects / projectRoles / projectMembers。
 * 本脚本把历史 PROJECT_TEAM 需求转成项目记录，并软删除原需求。
 *
 * 用法：
 *   node scripts/migrate-project-demands.mjs            # 预演，只打印计划
 *   node scripts/migrate-project-demands.mjs --apply    # 真正写入（先自动备份）
 *   node scripts/migrate-project-demands.mjs --apply --data-dir D:\SkillLink\data
 *
 * 特性：
 *   - 幂等：项目上记录 migratedFromDemandId，重复执行不会重复生成
 *   - 安全：--apply 前把涉及集合备份到 backend/backups/
 *   - 原子写：先写 .tmp 再 rename，避免半截文件
 */

import fs from "node:fs/promises";
import path from "node:path";
import config from "../src/config/index.js";
import { createId } from "../src/utils/ids.js";
import { nowIso } from "../src/utils/time.js";

const argv = process.argv.slice(2);
const APPLY = argv.includes("--apply");

function readOption(name, fallback = null) {
  const index = argv.indexOf(name);
  if (index === -1) return fallback;
  return argv[index + 1] ?? fallback;
}

const dataDir = path.resolve(readOption("--data-dir", config.dataDir));

const FILES = {
  demands: "demands.json",
  demandRequirements: "demandRequirements.json",
  projects: "projects.json",
  projectMembers: "projectMembers.json",
};

/** 需求状态 -> 项目状态。 */
const STATUS_MAP = {
  DRAFT: "DRAFT",
  RECRUITING: "RECRUITING",
  IN_PROGRESS: "IN_PROGRESS",
  PENDING_CONFIRM: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  CANCELLED: "DISSOLVED",
  EXPIRED: "DISSOLVED",
};

async function readCollection(fileName) {
  const filePath = path.join(dataDir, fileName);
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw new Error(`读取 ${filePath} 失败：${error.message}`);
  }
}

async function writeCollection(fileName, rows) {
  const filePath = path.join(dataDir, fileName);
  const tempPath = `${filePath}.tmp`;
  await fs.writeFile(tempPath, `${JSON.stringify(rows, null, 2)}\n`, "utf8");
  await fs.rename(tempPath, filePath);
}

async function backupCollections() {
  const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
  const backupDir = path.join(config.backendRoot, "backups", `projects-migrate-${stamp}`);
  await fs.mkdir(backupDir, { recursive: true });

  const copied = [];
  for (const fileName of Object.values(FILES)) {
    const source = path.join(dataDir, fileName);
    try {
      await fs.copyFile(source, path.join(backupDir, fileName));
      copied.push(fileName);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  return { backupDir, copied };
}

function clampText(value, maxLength) {
  const text = String(value ?? "").trim();
  return text.length > maxLength ? text.slice(0, maxLength) : text;
}

/** 把「希望你是」清单和队伍情况并入项目补充说明，避免信息丢失。 */
function buildLongDescription(demand, requirements) {
  const chunks = [];
  const longText = String(demand.longDescription ?? "").trim();
  if (longText) chunks.push(longText);

  const memberSummary = String(demand.memberSummary ?? "").trim();
  if (memberSummary) chunks.push(`【原队伍情况】${memberSummary}`);

  const requirementTexts = requirements
    .map((item) => String(item.content ?? "").trim())
    .filter(Boolean);
  if (requirementTexts.length > 0) {
    chunks.push(`【原需求要求】\n${requirementTexts.map((text) => `· ${text}`).join("\n")}`);
  }

  const reward = String(demand.rewardText ?? "").trim();
  if (reward) chunks.push(`【原合作回报】${reward}`);

  const text = chunks.join("\n\n").trim();
  return text || null;
}

async function main() {
  console.log(`数据目录：${dataDir}`);
  console.log(`模式：${APPLY ? "写入（--apply）" : "预演（不写入）"}`);

  const [demands, demandRequirements, projects, projectMembers] = await Promise.all([
    readCollection(FILES.demands),
    readCollection(FILES.demandRequirements),
    readCollection(FILES.projects),
    readCollection(FILES.projectMembers),
  ]);

  const requirementsByDemand = new Map();
  for (const requirement of demandRequirements) {
    const bucket = requirementsByDemand.get(requirement.demandId);
    if (bucket) bucket.push(requirement);
    else requirementsByDemand.set(requirement.demandId, [requirement]);
  }

  const migratedDemandIds = new Set(
    projects.map((project) => project.migratedFromDemandId).filter(Boolean)
  );

  const targets = demands.filter(
    (demand) => demand.type === "PROJECT_TEAM" && !demand.deletedAt
  );
  const pending = targets.filter((demand) => !migratedDemandIds.has(demand.id));

  console.log(`需求总数：${demands.length}`);
  console.log(`PROJECT_TEAM 且未删除：${targets.length}`);
  console.log(`待迁移：${pending.length}（已迁移过 ${targets.length - pending.length}）`);

  if (pending.length === 0) {
    console.log("没有需要迁移的记录，退出。");
    return;
  }

  const now = nowIso();
  const newProjects = [];
  const newMembers = [];
  const touchedDemandIds = [];
  const skipped = [];

  for (const demand of pending) {
    const title = clampText(demand.title, 80);
    const description = clampText(demand.description, 300);
    if (title.length < 2 || description.length < 5) {
      skipped.push({ id: demand.id, title: demand.title, reason: "标题或简介长度不满足项目校验" });
      continue;
    }

    const projectId = createId("project");
    newProjects.push({
      id: projectId,
      ownerId: demand.publisherId,
      categoryId: demand.categoryId ?? null,
      title,
      description,
      longDescription: buildLongDescription(demand, requirementsByDemand.get(demand.id) ?? []),
      coverUrl: null,
      status: STATUS_MAP[demand.status] ?? "DISSOLVED",
      memberLimit: null,
      startAt: null,
      endAt: demand.deadlineAt ?? null,
      deletedAt: null,
      migratedFromDemandId: demand.id,
      migratedAt: now,
      createdAt: demand.createdAt ?? now,
    });

    newMembers.push({
      projectId,
      userId: demand.publisherId,
      roleId: null,
      status: "ACTIVE",
      joinedAt: demand.createdAt ?? now,
    });

    touchedDemandIds.push(demand.id);

    console.log(
      `  · ${title} -> ${projectId}（${demand.status} -> ${STATUS_MAP[demand.status] ?? "DISSOLVED"}）`
    );
  }

  if (skipped.length > 0) {
    console.log("\n跳过（数据不满足项目校验，保留原需求）：");
    for (const item of skipped) console.log(`  ! ${item.id} ${item.title}：${item.reason}`);
  }

  if (newProjects.length === 0) {
    console.log("没有可写入的项目，退出。");
    return;
  }

  console.log(`\n将新增项目 ${newProjects.length} 条、成员 ${newMembers.length} 条，并软删除对应需求。`);

  if (!APPLY) {
    console.log("预演结束。确认无误后加 --apply 执行。");
    return;
  }

  const { backupDir, copied } = await backupCollections();
  console.log(`已备份 ${copied.length} 个集合到 ${backupDir}`);

  const nextProjects = [...projects, ...newProjects];
  const nextMembers = [...projectMembers, ...newMembers];
  const touched = new Set(touchedDemandIds);
  const nextDemands = demands.map((demand) => {
    if (!touched.has(demand.id)) return demand;
    const project = newProjects.find((item) => item.migratedFromDemandId === demand.id);
    return {
      ...demand,
      deletedAt: now,
      migratedToProjectId: project?.id ?? null,
      migratedAt: now,
      updatedAt: now,
    };
  });

  await writeCollection(FILES.projects, nextProjects);
  await writeCollection(FILES.projectMembers, nextMembers);
  await writeCollection(FILES.demands, nextDemands);

  console.log("写入完成。原需求已软删除，可在需求大厅重新发布技能需求。");
}

main().catch((error) => {
  console.error(`迁移失败：${error.message}`);
  process.exitCode = 1;
});
