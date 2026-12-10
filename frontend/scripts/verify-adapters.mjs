#!/usr/bin/env node
/**
 * 前端适配层校验脚本（需要在 backend 已启动时运行）。
 *
 * 作用：直接请求后端接口，把 DTO 交给 src/api/adapters.js 转换，
 * 打印并断言组件真正依赖的字段，避免"接口变了、页面空白"。
 *
 * 运行：node scripts/verify-adapters.mjs
 */
import { toCategoryViews, toDemandViews, toSkillViews } from "../src/api/adapters.js";

const BASE = process.env.API_BASE || "http://localhost:3000/api";

function check(name, condition, extra = "") {
  console.log(`${condition ? "PASS" : "FAIL"}  ${name}${condition ? "" : `  ${extra}`}`);
  if (!condition) process.exitCode = 1;
}

const response = await fetch(`${BASE}/home`);
const payload = await response.json();

if (payload.code !== 0) {
  console.error("首页接口返回异常：", payload);
  process.exit(1);
}

const { categories, recommendedSkills, latestDemands } = payload.data;

const categoryViews = toCategoryViews(categories);
const skillViews = toSkillViews(recommendedSkills);
const demandViews = toDemandViews(latestDemands);

check("分类视图数量为 6", categoryViews.length === 6);
check(
  "分类视图字段齐全（name/count/icon/tone）",
  categoryViews.every((item) => item.name && /个技能$/.test(item.count) && item.icon && item.tone),
  JSON.stringify(categoryViews[0])
);

check("技能视图数量为 4", skillViews.length === 4);
check(
  "技能视图字段齐全（name/major/status/rating/tags）",
  skillViews.every(
    (item) =>
      item.name &&
      item.major.includes("·") &&
      ["可合作", "寻找伙伴", "暂时忙碌", "已下架"].includes(item.status) &&
      /^\d\.\d$/.test(item.rating) &&
      Array.isArray(item.tags)
  ),
  JSON.stringify(skillViews[0])
);
check("技能卡片顺序与设计稿一致", skillViews.map((item) => item.name).join(",") === "小林同学,Mia,阿杰,小周", skillViews.map((item) => item.name).join(","));

check("需求视图数量为 3", demandViews.length === 3);
check(
  "需求视图字段齐全（type/tone/author/time/applicants/deadline/reward）",
  demandViews.every(
    (item) =>
      item.type &&
      item.tone &&
      item.author &&
      item.time &&
      typeof item.applicants === "number" &&
      item.deadline &&
      item.reward
  ),
  JSON.stringify(demandViews[0])
);
check("需求第一张为项目组队", demandViews[0].type === "项目组队" && demandViews[0].tone === "blue");

console.log("\n技能卡片示例：", JSON.stringify(skillViews[0], null, 2));
console.log("\n需求卡片示例：", JSON.stringify(demandViews[0], null, 2));

// 详情接口同样过一遍适配器
const skillDetail = await (await fetch(`${BASE}/skills/${skillViews[0].id}`)).json();
const skillDetailView = toSkillViews([skillDetail.data])[0];
check("技能详情含作品与可合作时间", skillDetailView.works.length === 3 && Boolean(skillDetailView.availability));

const demandDetail = await (await fetch(`${BASE}/demands/${demandViews[0].id}`)).json();
const demandDetailView = toDemandViews([demandDetail.data])[0];
check("需求详情含 3 条要求", demandDetailView.requirements.length === 3);
