#!/usr/bin/env node
/**
 * 端到端冒烟测试。
 *
 * 会以独立端口、独立数据目录启动一份服务，测试结束后自动清理，
 * 不会污染开发时的 data/ 与 uploads/。
 *
 * 运行：npm run smoke
 */
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BACKEND_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.SMOKE_PORT ?? 3999);
const BASE = `http://127.0.0.1:${PORT}/api`;
const DATA_DIR = "data-smoke";
const UPLOAD_DIR = "uploads-smoke";

const results = [];
let token = null;
let secondaryToken = null;

function check(name, condition, extra = "") {
  results.push({ name, ok: Boolean(condition), extra });
  const icon = condition ? "PASS" : "FAIL";
  console.log(`  [${icon}] ${name}${condition ? "" : `  ${extra}`}`);
  if (!condition) {
    process.exitCode = 1;
  }
}

function section(title) {
  console.log(`\n${title}`);
}

async function request(method, endpoint, { body, authToken, raw = false, headers = {} } = {}) {
  const options = { method, headers: { ...headers } };
  if (authToken) options.headers.Authorization = `Bearer ${authToken}`;
  if (body instanceof FormData) {
    options.body = body;
  } else if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${BASE}${endpoint}`, options);
  if (raw) return response;

  const text = await response.text();
  let payload = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = { raw: text };
  }
  return { status: response.status, ...payload };
}

async function waitForHealth(attempts = 60) {
  for (let index = 0; index < attempts; index += 1) {
    try {
      const response = await fetch(`${BASE}/health`);
      if (response.ok) return true;
    } catch {
      // 服务还没起来，继续等
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return false;
}

async function cleanup() {
  await fs.rm(path.join(BACKEND_ROOT, DATA_DIR), { recursive: true, force: true });
  await fs.rm(path.join(BACKEND_ROOT, UPLOAD_DIR), { recursive: true, force: true });
}

async function main() {
  await cleanup();

  const server = spawn(process.execPath, ["src/server.js"], {
    cwd: BACKEND_ROOT,
    env: {
      ...process.env,
      PORT: String(PORT),
      NODE_ENV: "test",
      DATA_DIR,
      UPLOAD_DIR,
      SEED_ON_START: "true",
      RATE_LIMIT_MAX: "100000",
      AUTH_RATE_LIMIT_MAX: "100000",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  let serverLog = "";
  server.stdout.on("data", (chunk) => {
    serverLog += chunk.toString();
  });
  server.stderr.on("data", (chunk) => {
    serverLog += chunk.toString();
  });

  const healthy = await waitForHealth();
  if (!healthy) {
    console.error("服务未能在预期时间内启动，日志如下：\n", serverLog);
    server.kill();
    await cleanup();
    process.exit(1);
  }

  try {
    section("1. 健康检查与鉴权");
    const health = await request("GET", "/health");
    check("GET /health 返回 code=0", health.code === 0 && health.data.status === "ok");

    const badLogin = await request("POST", "/auth/login", {
      body: { account: "student001", password: "wrong-password" },
    });
    check("错误密码返回 401 + 40101", badLogin.status === 401 && badLogin.code === 40101, JSON.stringify(badLogin));

    const login = await request("POST", "/auth/login", {
      body: { account: "student001", password: "123456" },
    });
    check("student001 / 123456 登录成功", login.code === 0 && Boolean(login.data?.accessToken));
    token = login.data?.accessToken;
    check("登录返回用户姓名", login.data?.user?.name === "小林同学", JSON.stringify(login.data?.user));
    check("登录返回校园认证状态", login.data?.user?.verificationStatus === "VERIFIED");

    const unauthorized = await request("GET", "/auth/me");
    check("未登录访问 /auth/me 返回 401", unauthorized.status === 401 && unauthorized.code === 40100);

    const me = await request("GET", "/auth/me", { authToken: token });
    check("GET /auth/me 恢复登录态", me.code === 0 && me.data.id === "user_student001");

    const secondary = await request("POST", "/auth/login", {
      body: { account: "mia", password: "123456" },
    });
    secondaryToken = secondary.data?.accessToken;
    check("第二个账号 mia 登录成功", Boolean(secondaryToken));

    section("2. 首页聚合与分类");
    const home = await request("GET", "/home");
    check("首页返回 6 个分类", home.data?.categories?.length === 6, String(home.data?.categories?.length));
    check("首页返回 4 张推荐技能卡", home.data?.recommendedSkills?.length === 4);
    check("首页返回 2 条最新需求", home.data?.latestDemands?.length === 2, String(home.data?.latestDemands?.length));
    check("首页最新需求不含项目组队", home.data?.latestDemands?.every((item) => item.type !== "PROJECT_TEAM") !== false);
    check("首页返回 2 条最新项目", home.data?.latestProjects?.length === 2, String(home.data?.latestProjects?.length));
    check(
      "首页项目区不含草稿",
      home.data?.latestProjects?.every((item) => item.status !== "DRAFT") !== false
    );
    check(
      "推荐卡片顺序与设计稿一致",
      home.data?.recommendedSkills?.map((item) => item.title).join(",") ===
        "Unity 游戏开发,UI 界面设计,Blender 3D 建模,视频剪辑",
      home.data?.recommendedSkills?.map((item) => item.title).join(",")
    );
    check(
      "社区统计返回三项",
      ["studentCount", "skillCount", "projectCount"].every(
        (key) => typeof home.data?.stats?.[key] === "number"
      )
    );

    const categories = await request("GET", "/categories");
    check("GET /categories 返回 6 条", categories.data?.items?.length === 6);

    section("3. 技能与需求");
    const skills = await request("GET", "/skills");
    check("技能列表返回 4 条", skills.data?.items?.length === 4);
    check("技能列表分页字段完整", skills.data?.page === 1 && skills.data?.pageSize === 12 && skills.data?.hasMore === false);

    const devSkills = await request("GET", "/skills?categoryCode=development");
    check("按分类筛选命中 1 条技能", devSkills.data?.items?.length === 1);

    const skillDetail = await request("GET", "/skills/skill_lin_unity");
    check("技能详情返回长描述", Boolean(skillDetail.data?.longDescription));
    check("技能详情含 3 个标签", skillDetail.data?.tags?.length === 3);
    check("技能详情含 3 个作品", skillDetail.data?.works?.length === 3);
    check("技能详情 owner 正确", skillDetail.data?.owner?.name === "小林同学");

    const missingSkill = await request("GET", "/skills/skill_not_exist");
    check("不存在的技能返回 404 + 40400", missingSkill.status === 404 && missingSkill.code === 40400);

    const demands = await request("GET", "/demands");
    check("需求列表返回 2 条", demands.data?.items?.length === 2, String(demands.data?.items?.length));

    const demandDetail = await request("GET", "/demands/demand_blender_exchange");
    check("需求详情含 3 条要求", demandDetail.data?.requirements?.length === 3);
    check("需求详情状态为 RECRUITING", demandDetail.data?.status === "RECRUITING");
    check("需求详情含发布者", demandDetail.data?.publisher?.name === "苏打");

    const projectTeamDemand = await request("POST", "/demands", {
      authToken: token,
      body: {
        type: "PROJECT_TEAM",
        title: "想组队做个小游戏",
        description: "项目组队应该去项目板块发布，这里必须被拒绝。",
      },
    });
    check(
      "需求大厅拒绝发布项目组队",
      projectTeamDemand.status === 422 && String(projectTeamDemand.message ?? "").includes("项目组队"),
      `${projectTeamDemand.status} ${projectTeamDemand.message ?? ""}`
    );

    section("4. 搜索");
    const unitySearch = await request("GET", "/search?q=Unity");
    check(
      "搜索 Unity 命中 1 技能 + 0 需求",
      unitySearch.data?.groups?.skills?.length === 1 && unitySearch.data?.groups?.demands?.length === 0,
      JSON.stringify(unitySearch.data?.total)
    );
    const emptySearch = await request("GET", "/search?q=%E9%87%8F%E5%AD%90%E5%8A%9B%E5%AD%A6");
    check("搜索量子力学返回空数组", emptySearch.data?.total === 0 && emptySearch.data?.groups?.skills?.length === 0);
    const emptyKeyword = await request("GET", "/search?q=");
    check("空关键词返回 422", emptyKeyword.status === 422 && emptyKeyword.code === 42200);

    section("5. 收藏");
    const duplicateFavorite = await request("POST", "/favorites", {
      authToken: token,
      body: { targetType: "SKILL", targetId: "skill_mia_ui" },
    });
    check("重复收藏返回 409 + 40901", duplicateFavorite.status === 409 && duplicateFavorite.code === 40901);

    const removeFavorite = await request("DELETE", "/favorites?targetType=SKILL&targetId=skill_mia_ui", {
      authToken: token,
    });
    check("按目标取消收藏成功", removeFavorite.code === 0);

    const addFavorite = await request("POST", "/favorites", {
      authToken: token,
      body: { targetType: "SKILL", targetId: "skill_mia_ui" },
    });
    check("重新收藏成功且返回目标摘要", addFavorite.code === 0 && addFavorite.data?.target?.title === "UI 界面设计");

    const favoriteList = await request("GET", "/me/favorites", { authToken: token });
    check("我的收藏返回 2 条", favoriteList.data?.items?.length === 2, String(favoriteList.data?.items?.length));

    const badFavorite = await request("POST", "/favorites", {
      authToken: token,
      body: { targetType: "SKILL", targetId: "skill_not_exist" },
    });
    check("收藏不存在的目标返回 404", badFavorite.status === 404);

    section("6. 会话与消息");
    const reuseConversation = await request("POST", "/conversations", {
      authToken: token,
      body: {
        targetUserId: "user_chen",
        contextType: "PROJECT",
        contextId: "project_campus_puzzle",
        firstMessage: "你好，我想了解一下项目的分工。",
      },
    });
    check("同上下文会话被复用而不是新建", reuseConversation.code === 0 && reuseConversation.data?.created === false);

    const conversationId = reuseConversation.data?.id;
    const messages = await request("GET", `/conversations/${conversationId}/messages?limit=20`, { authToken: token });
    check("会话消息可读，至少 3 条", (messages.data?.items?.length ?? 0) >= 3, String(messages.data?.items?.length));

    // 复用会话时不应再补一条开场白，否则反复点「发起合作」会刷屏
    const reuseAgain = await request("POST", "/conversations", {
      authToken: token,
      body: {
        targetUserId: "user_chen",
        contextType: "PROJECT",
        contextId: "project_campus_puzzle",
        firstMessage: "再次点发起合作不应重复发送。",
      },
    });
    const afterReuse = await request("GET", `/conversations/${conversationId}/messages?limit=20`, { authToken: token });
    check(
      "复用会话不会重复追加开场白",
      reuseAgain.data?.created === false &&
        (afterReuse.data?.items?.length ?? 0) === (messages.data?.items?.length ?? 0),
      `${messages.data?.items?.length} -> ${afterReuse.data?.items?.length}`
    );

    const sendMessage = await request("POST", `/conversations/${conversationId}/messages`, {
      authToken: token,
      body: { type: "TEXT", content: "周末的时间我都可以。" },
    });
    check("发送文本消息成功", sendMessage.code === 0 && sendMessage.data?.content === "周末的时间我都可以。");

    const emptyMessage = await request("POST", `/conversations/${conversationId}/messages`, {
      authToken: token,
      body: { type: "TEXT", content: "" },
    });
    check("空消息内容返回 422", emptyMessage.status === 422);

    const outsider = await request("GET", `/conversations/${conversationId}/messages`, { authToken: secondaryToken });
    check("非会话成员读取消息返回 403", outsider.status === 403 && outsider.code === 40300);

    const markRead = await request("POST", `/conversations/${conversationId}/read`, { authToken: token });
    check("标记会话已读", markRead.code === 0 && markRead.data?.unreadCount === 0);

    const conversationList = await request("GET", "/conversations", { authToken: token });
    check("会话列表返回 1 条", conversationList.data?.items?.length === 1);

    section("7. 需求申请与状态流转");
    const apply = await request("POST", "/demands/demand_blender_exchange/applications", {
      authToken: token,
      body: { message: "我有 PS 基础，想换 Blender 入门指导。", availableTime: "周三晚" },
    });
    check("提交需求申请成功", apply.code === 0 && apply.data?.status === "PENDING");

    const duplicateApply = await request("POST", "/demands/demand_blender_exchange/applications", {
      authToken: token,
      body: { message: "再申请一次" },
    });
    check("重复申请返回 409", duplicateApply.status === 409);

    const selfApply = await request("POST", "/demands/demand_ppt_design/applications", {
      authToken: token,
      body: { message: "我可以帮忙统一 PPT 版式和图表配色，三天内能交付。" },
    });
    check("申请他人需求成功", selfApply.code === 0 && selfApply.data?.status === "PENDING");

    const withdraw = await request("DELETE", `/applications/${apply.data?.id}`, { authToken: token });
    check("撤回申请成功", withdraw.code === 0 && withdraw.data?.status === "WITHDRAWN");

    const createDemand = await request("POST", "/demands", {
      authToken: token,
      body: {
        title: "寻找 C# 代码审查伙伴",
        description: "希望有人帮我看看 Unity 项目里的 C# 代码结构是否合理。",
        type: "SKILL_HELP",
        categoryCode: "development",
        requirements: ["熟悉 C# 与设计模式", "愿意线上沟通"],
        rewardText: "请喝奶茶",
        publish: false,
      },
    });
    check("创建需求草稿成功", createDemand.code === 0 && createDemand.data?.status === "DRAFT");

    const createdDemandId = createDemand.data?.id;
    const publishDemand = await request("POST", `/demands/${createdDemandId}/publish`, { authToken: token });
    check("草稿发布后进入 RECRUITING", publishDemand.data?.status === "RECRUITING");

    const applyOwnDemand = await request("POST", `/demands/${createdDemandId}/applications`, {
      authToken: token,
      body: { message: "申请自己发布的需求" },
    });
    check("不能申请自己发布的需求（403）", applyOwnDemand.status === 403 && applyOwnDemand.code === 40300);

    const updateDemand = await request("PATCH", `/demands/${createdDemandId}`, {
      authToken: token,
      body: { rewardText: "请喝一周奶茶" },
    });
    check("编辑自己的需求成功", updateDemand.data?.rewardText === "请喝一周奶茶");

    const foreignUpdate = await request("PATCH", `/demands/${createdDemandId}`, {
      authToken: secondaryToken,
      body: { rewardText: "被别人改了" },
    });
    check("编辑他人需求返回 403", foreignUpdate.status === 403);

    const closeDemand = await request("POST", `/demands/${createdDemandId}/close`, { authToken: token });
    check("关闭需求后状态为 CANCELLED", closeDemand.data?.status === "CANCELLED");

    const applyClosed = await request("POST", `/demands/${createdDemandId}/applications`, {
      authToken: secondaryToken,
      body: { message: "我来试试" },
    });
    check("已关闭需求不接受申请", applyClosed.status === 409 || applyClosed.status === 422);

    section("8. 技能增删改");
    const createSkill = await request("POST", "/skills", {
      authToken: token,
      body: {
        title: "Unity 2D 像素关卡编辑",
        description: "可以协助搭建 2D 像素风关卡与 Tilemap。",
        categoryCode: "development",
        tags: ["Unity", "Tilemap"],
        availabilityStatus: "LOOKING",
        works: [{ title: "像素关卡 Demo" }],
      },
    });
    check("创建技能成功", createSkill.code === 0 && createSkill.data?.id);

    const createdSkillId = createSkill.data?.id;
    const patchSkill = await request("PATCH", `/skills/${createdSkillId}`, {
      authToken: token,
      body: { availabilityStatus: "AVAILABLE" },
    });
    check("编辑技能状态成功", patchSkill.data?.availabilityStatus === "AVAILABLE");

    const foreignSkillPatch = await request("PATCH", `/skills/${createdSkillId}`, {
      authToken: secondaryToken,
      body: { title: "被别人改" },
    });
    check("编辑他人技能返回 403", foreignSkillPatch.status === 403);

    const removeSkill = await request("DELETE", `/skills/${createdSkillId}`, { authToken: token });
    check("下架技能成功", removeSkill.code === 0 && removeSkill.data?.removed === true);

    const removedSkillDetail = await request("GET", `/skills/${createdSkillId}`);
    check("下架后的技能详情返回 404", removedSkillDetail.status === 404);

    section("9. 项目组队");
    const projects = await request("GET", "/projects");
    check("项目列表返回 2 条", projects.data?.items?.length === 2);

    const projectDetail = await request("GET", "/projects/project_campus_puzzle");
    check("项目详情含角色与成员", projectDetail.data?.roles?.length === 2 && projectDetail.data?.members?.length === 3);

    const projectApply = await request("POST", "/projects/project_campus_puzzle/applications", {
      authToken: token,
      body: { roleId: "role_campus_unity", message: "我可以负责 Unity 程序部分。" },
    });
    check("申请加入项目成功", projectApply.code === 0 && projectApply.data?.status === "PENDING");

    const ownProjectApply = await request("POST", "/projects/project_skill_exchange_week/applications", {
      authToken: token,
      body: { message: "申请自己发起的项目" },
    });
    check("不能申请自己发起的项目", ownProjectApply.status === 403);

    const projectApplications = await request("GET", "/projects/project_campus_puzzle/applications", {
      authToken: token,
    });
    check("申请人只能看到自己的申请", projectApplications.data?.items?.length === 1);

    section("10. 通知");
    const notifications = await request("GET", "/notifications", { authToken: token });
    check("通知列表可读", notifications.code === 0 && (notifications.data?.items?.length ?? 0) >= 1);

    const unread = await request("GET", "/notifications/unread-count", { authToken: token });
    check("未读数接口返回数字", typeof unread.data?.unreadCount === "number");

    const firstNotification = notifications.data?.items?.[0];
    if (firstNotification) {
      const readOne = await request("POST", `/notifications/${firstNotification.id}/read`, { authToken: token });
      check("单条通知标记已读", readOne.code === 0 && readOne.data?.isRead === true);
    }

    const readAll = await request("POST", "/notifications/read-all", { authToken: token });
    check("全部通知标记已读", readAll.code === 0);

    section("11. 评价");
    const earlyReview = await request("POST", "/reviews", {
      authToken: token,
      body: {
        targetType: "PROJECT",
        targetId: "project_campus_puzzle",
        revieweeId: "user_chen",
        rating: 5,
        content: "还没完成就评价",
      },
    });
    check("未完成的项目不能评价（409）", earlyReview.status === 409, `${earlyReview.status} ${earlyReview.message}`);

    const invalidRating = await request("POST", "/reviews", {
      authToken: token,
      body: { targetType: "PROJECT", targetId: "project_campus_puzzle", revieweeId: "user_chen", rating: 9 },
    });
    check("评分超出 1-5 被拒绝", invalidRating.status === 422);

    const reviewList = await request("GET", "/reviews/PROJECT/project_campus_puzzle");
    check("项目评价列表可读", reviewList.code === 0 && reviewList.data?.items?.length === 2);

    const userReviews = await request("GET", "/users/user_mia/reviews");
    check("用户收到的评价可读", userReviews.code === 0 && userReviews.data?.items?.length === 1);

    const publicProfile = await request("GET", "/users/user_mia");
    check("公开主页返回技能统计", publicProfile.data?.stats?.skillCount === 1, JSON.stringify(publicProfile.data?.stats));

    // 四项维度评价 + 待评价清单（新增能力）
    const completed = await request("POST", "/projects/project_skill_exchange_week/complete", {
      authToken: token,
      body: {},
    });
    check("发起人可完成项目", completed.code === 0, `${completed.status} ${completed.message}`);

    const dimensionBody = {
      targetType: "PROJECT",
      targetId: "project_skill_exchange_week",
      revieweeId: "user_suda",
      dimensions: { punctuality: 5, communication: 4, quality: 5, professionalism: 4 },
      content: "四项维度评价",
    };
    const dimensionReview = await request("POST", "/reviews", {
      authToken: token,
      body: dimensionBody,
    });
    check(
      "四项维度评价可提交",
      dimensionReview.code === 0 && dimensionReview.data?.dimensions?.quality === 5,
      JSON.stringify(dimensionReview.data)
    );
    check("总评取四项均值", dimensionReview.data?.rating === 4.5, `rating=${dimensionReview.data?.rating}`);

    const duplicateReview = await request("POST", "/reviews", {
      authToken: token,
      body: dimensionBody,
    });
    check("同一合作同一对象不能重复评价", duplicateReview.status === 409, `${duplicateReview.status}`);

    const reviewable = await request("GET", "/me/reviewable", { authToken: token });
    const sudaEntry = reviewable.data?.items?.find(
      (item) => item.targetId === "project_skill_exchange_week" && item.reviewee?.id === "user_suda"
    );
    check("待评价清单包含已完成合作", reviewable.code === 0 && Boolean(sudaEntry), JSON.stringify(reviewable.data?.items?.length));
    check("清单标记已评价状态", sudaEntry?.reviewed === true, JSON.stringify(sudaEntry));

    const dimensionSummary = await request("GET", "/users/user_suda/review-summary");
    check(
      "评分汇总返回四项均分",
      dimensionSummary.code === 0 && dimensionSummary.data?.dimensions?.punctuality === 5,
      JSON.stringify(dimensionSummary.data)
    );

    // 需求类合作：新建 → 他人申请 → 通过 → 完成确认 → 评价
    const reviewDemand = await request("POST", "/demands", {
      authToken: token,
      body: {
        title: "评价流程验证需求",
        description: "用于验证需求完成后的评价流程。",
        type: "SKILL_HELP",
        categoryCode: "development",
        requirements: ["按时沟通"],
        rewardText: "请喝奶茶",
        publish: false,
      },
    });
    const reviewDemandId = reviewDemand.data?.id;
    await request("POST", `/demands/${reviewDemandId}/publish`, { authToken: token });
    const demandApply = await request("POST", `/demands/${reviewDemandId}/applications`, {
      authToken: secondaryToken,
      body: { message: "我来帮忙" },
    });
    const approveDemand = await request("PATCH", `/applications/${demandApply.data?.id}`, {
      authToken: token,
      body: { action: "APPROVE" },
    });
    check("需求申请可通过", approveDemand.code === 0, `${approveDemand.status} ${approveDemand.message}`);

    await request("POST", `/demands/${reviewDemandId}/complete`, { authToken: token, body: {} });
    const demandConfirm = await request("POST", `/demands/${reviewDemandId}/confirm`, {
      authToken: secondaryToken,
      body: {},
    });
    check(
      "需求完成确认后状态为 COMPLETED",
      demandConfirm.data?.status === "COMPLETED",
      `${demandConfirm.status} ${demandConfirm.message}`
    );

    const demandReview = await request("POST", "/reviews", {
      authToken: secondaryToken,
      body: {
        targetType: "DEMAND",
        targetId: reviewDemandId,
        revieweeId: "user_student001",
        dimensions: { punctuality: 4, communication: 5, quality: 4, professionalism: 5 },
      },
    });
    check("需求类评价可提交", demandReview.code === 0, JSON.stringify(demandReview.data));

    const demandReviewable = await request("GET", "/me/reviewable", { authToken: secondaryToken });
    check(
      "待评价清单包含需求类合作",
      (demandReviewable.data?.items ?? []).some(
        (item) => item.targetType === "DEMAND" && item.targetId === reviewDemandId
      ),
      JSON.stringify(demandReviewable.data?.items?.length)
    );

    section("12. 资料与我的数据");
    const updateProfile = await request("PATCH", "/me/profile", {
      authToken: token,
      body: { bio: "正在做校园解谜游戏的程序。" },
    });
    check("更新个人资料成功", updateProfile.data?.bio === "正在做校园解谜游戏的程序。");

    const mySkills = await request("GET", "/me/skills", { authToken: token });
    check("我的技能可读", mySkills.code === 0 && mySkills.data.items.length >= 1);

    const myApplications = await request("GET", "/me/applications", { authToken: token });
    check("我的申请可读", myApplications.code === 0);

    const myDemands = await request("GET", "/me/demands", { authToken: token });
    check("我发布的需求可读", myDemands.code === 0 && myDemands.data.items.length >= 1);

    section("13. 文件上传");
    const pngBytes = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64"
    );
    const form = new FormData();
    form.append("file", new Blob([pngBytes], { type: "image/png" }), "avatar.png");
    const upload = await request("POST", "/uploads", { authToken: token, body: form });
    check("上传 PNG 成功并返回 URL", upload.code === 0 && String(upload.data?.url).includes("/uploads/"));

    if (upload.data?.url) {
      const fileResponse = await fetch(upload.data.url, { method: "GET" });
      check("上传后的文件可通过静态地址访问", fileResponse.status === 200);
    }

    const badForm = new FormData();
    badForm.append("file", new Blob([Buffer.from("not allowed")], { type: "application/x-msdownload" }), "virus.exe");
    const badUpload = await request("POST", "/uploads", { authToken: token, body: badForm });
    check("非法文件类型被拒绝", badUpload.status === 422, String(badUpload.status));

    section("14. 退出登录与令牌失效");
    const logout = await request("POST", "/auth/logout", { authToken: token });
    check("退出登录成功", logout.code === 0);

    const afterLogout = await request("GET", "/auth/me", { authToken: token });
    check("退出后旧令牌失效", afterLogout.status === 401);

    section("15. 未知路由与错误结构");
    const notFound = await request("GET", "/not-exist");
    check("未知接口返回 404 + requestId", notFound.status === 404 && Boolean(notFound.requestId));

    section("16. 用户注册");
    const weakRegister = await request("POST", "/auth/register", {
      body: { account: "ab", name: "x", password: "123" },
    });
    check(
      "弱参数注册返回 422 + 字段级错误",
      weakRegister.status === 422
        && weakRegister.code === 42200
        && Boolean(weakRegister.data?.details?.account)
        && Boolean(weakRegister.data?.details?.password),
      JSON.stringify(weakRegister)
    );

    const newAccount = `smoke_${Date.now().toString(36)}`;
    const registered = await request("POST", "/auth/register", {
      body: {
        account: newAccount,
        name: "冒烟新同学",
        password: "smoke123456",
        school: "示例大学",
        major: "软件工程",
      },
    });
    check(
      "注册成功返回 accessToken 与资料",
      registered.status === 201
        && registered.code === 0
        && Boolean(registered.data?.accessToken)
        && registered.data?.user?.name === "冒烟新同学",
      JSON.stringify(registered)
    );

    const registeredMe = await request("GET", "/auth/me", {
      authToken: registered.data?.accessToken,
    });
    check(
      "注册后可立即用 /auth/me 恢复登录态",
      registeredMe.code === 0
        && registeredMe.data?.account === newAccount
        && registeredMe.data?.verificationStatus === "UNVERIFIED",
      JSON.stringify(registeredMe)
    );

    const duplicateRegister = await request("POST", "/auth/register", {
      body: { account: newAccount, name: "重复账号", password: "smoke123456" },
    });
    check(
      "重复账号注册返回 409 + 40901",
      duplicateRegister.status === 409 && duplicateRegister.code === 40901,
      JSON.stringify(duplicateRegister)
    );
  } finally {
    server.kill();
    await new Promise((resolve) => setTimeout(resolve, 300));
    await cleanup();
  }

  const passed = results.filter((item) => item.ok).length;
  const failed = results.length - passed;

  console.log("\n" + "-".repeat(52));
  console.log(`总计 ${results.length} 项，通过 ${passed} 项，失败 ${failed} 项`);
  if (failed > 0) {
    console.log("失败项：");
    for (const item of results.filter((entry) => !entry.ok)) {
      console.log(`  - ${item.name} ${item.extra}`);
    }
    process.exitCode = 1;
  } else {
    console.log("全部通过 ✅");
  }
}

main().catch(async (error) => {
  console.error("冒烟测试执行失败：", error);
  await cleanup();
  process.exit(1);
});
