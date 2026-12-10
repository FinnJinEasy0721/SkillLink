/**
 * 举报 / 功能限制 / 删除评价 冒烟测试。
 *
 * 用系统临时目录做隔离数据，不会碰 backend/data 与线上任何数据。
 * 运行：node scripts/smoke-moderation.mjs
 */
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { createContainer } from "../src/container.js";
import { createApp } from "../src/app.js";

const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), "skilllink-moderation-"));
const container = await createContainer({ dataDir, seed: true });
const app = createApp(container, { rateLimit: false });
const server = app.listen(0);
await new Promise((resolve) => server.once("listening", resolve));
const base = `http://127.0.0.1:${server.address().port}/api`;

let passed = 0;
function ok(label, condition) {
  assert.ok(condition, label);
  passed += 1;
  console.log(`  ok  ${label}`);
}

async function call(method, url, { body, token } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${base}${url}`, { method, headers, body: payload });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, ...json };
}

try {
  console.log(`隔离数据目录：${dataDir}`);

  // 1. 登录
  const student = await call("POST", "/auth/login", { body: { account: "student001", password: "123456" } });
  ok("学生登录成功", student.code === 0 && Boolean(student.data?.accessToken));
  const userToken = student.data.accessToken;
  const myId = student.data.user?.id ?? "user_student001";

  const adminPassword = container.adminInit?.created ? container.adminInit.password : "SkillLink@2026";
  const admin = await call("POST", "/admin/auth/login", {
    body: { account: "admin", password: adminPassword },
  });
  ok("管理员登录成功", admin.code === 0 && Boolean(admin.data?.accessToken));
  const adminToken = admin.data.accessToken;

  // 2. 举报账号
  const report = await call("POST", "/reports", {
    token: userToken,
    body: { targetType: "USER", targetId: "user_mia", reasons: ["FAKE_INFO", "FRAUD"], detail: "内容明显不实" },
  });
  ok("提交举报成功", report.code === 0 && report.data?.status === "PENDING");
  const reportId = report.data.id;

  const duplicate = await call("POST", "/reports", {
    token: userToken,
    body: { targetType: "USER", targetId: "user_mia", reasons: ["SPAM"] },
  });
  ok("重复举报被拦截 40901", duplicate.code === 40901);

  const selfReport = await call("POST", "/reports", {
    token: userToken,
    body: { targetType: "USER", targetId: myId, reasons: ["OTHER"] },
  });
  ok("举报自己被拦截", selfReport.code === 42200);

  const mine = await call("GET", "/reports/mine", { token: userToken });
  ok("我的举报列表可读", mine.code === 0 && mine.data?.items?.length === 1);

  // 3. 后台查看与处理
  const list = await call("GET", "/admin/reports", { token: adminToken });
  ok("后台举报列表可读", list.code === 0 && list.data?.total >= 1);
  const detail = await call("GET", `/admin/reports/${reportId}`, { token: adminToken });
  ok("举报详情含对象快照", detail.code === 0 && detail.data?.targetTitle?.length > 0);

  const reviewing = await call("PATCH", `/admin/reports/${reportId}`, {
    token: adminToken,
    body: { action: "REVIEWING", note: "已开始核查" },
  });
  ok("标记处理中", reviewing.code === 0 && reviewing.data?.status === "REVIEWING");
  const resolved = await call("PATCH", `/admin/reports/${reportId}`, {
    token: adminToken,
    body: { action: "RESOLVE", note: "已核实并处理" },
  });
  ok("举报处理完成", resolved.code === 0 && resolved.data?.status === "RESOLVED");
  const again = await call("PATCH", `/admin/reports/${reportId}`, {
    token: adminToken,
    body: { action: "RESOLVE" },
  });
  ok("重复处理被拦截 40902", again.code === 40902);

  // 4. 封禁 PUBLISH 并验证写接口被拦
  const setBan = await call("POST", "/admin/bans", {
    token: adminToken,
    body: { userId: myId, capabilities: ["PUBLISH"], reason: "冒烟测试", expiresAt: null },
  });
  ok("设置功能限制成功", setBan.code === 0 && setBan.data?.effectiveStatus === "ACTIVE");

  const restrictions = await call("GET", "/me/restrictions", { token: userToken });
  ok("用户可查自己的限制", restrictions.code === 0 && restrictions.data?.restricted === true);

  const blocked = await call("POST", "/skills", { token: userToken, body: { title: "受限测试" } });
  ok("发布接口被拦截 40301", blocked.code === 40301 && blocked.data?.details?.capability === "PUBLISH");

  const stats = await call("GET", "/admin/stats", { token: adminToken });
  ok("概览含举报与限制统计", stats.code === 0 && stats.data?.reports?.total >= 1 && stats.data?.restrictions?.active >= 1);

  const bans = await call("GET", "/admin/bans", { token: adminToken });
  ok("封禁列表可读", bans.code === 0 && bans.data?.items?.length >= 1);

  const lifted = await call("POST", "/admin/bans/lift-user", {
    token: adminToken,
    body: { userId: myId, note: "测试结束" },
  });
  ok("提前解除限制成功", lifted.code === 0 && lifted.data?.effectiveStatus === "LIFTED");

  const afterLift = await call("POST", "/skills", { token: userToken, body: { title: "受限测试" } });
  ok("解除后不再被 40301 拦截", afterLift.code !== 40301);

  // 5. 删除某账号某条评价
  const reviews = await call("GET", "/admin/users/user_chen/reviews", { token: adminToken });
  ok("按用户查评价成功", reviews.code === 0 && Array.isArray(reviews.data?.items));
  const targetReview = reviews.data.items.find((item) => item.status === "VISIBLE");
  if (targetReview) {
    const summaryBefore = await call("GET", "/users/user_chen/review-summary");
    const del = await call("DELETE", `/admin/reviews/${targetReview.id}`, { token: adminToken });
    ok("删除评价成功", del.code === 0 && del.data?.deleted === true);
    const summaryAfter = await call("GET", "/users/user_chen/review-summary");
    ok(
      "评分随软删自动重算",
      summaryAfter.data?.count === summaryBefore.data?.count - 1
    );
  } else {
    console.log("  skip 删除评价：种子数据里没有可见评价");
  }

  // 6. 内容管理支持评价类型
  const content = await call("GET", "/admin/content?type=REVIEW", { token: adminToken });
  ok("内容管理可读评价列表", content.code === 0 && Array.isArray(content.data?.items));

  console.log(`\n全部通过：${passed} 项断言`);
} finally {
  server.close();
  await fs.rm(dataDir, { recursive: true, force: true });
}
