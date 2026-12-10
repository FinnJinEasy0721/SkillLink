# SkillLink API 接口文档

- 基础路径：`/api`
- 数据格式：`application/json; charset=utf-8`
- 鉴权：`Authorization: Bearer <accessToken>`（标注 🔒 的接口需要登录）
- 时间：ISO 8601 UTC；金额：整数分，字段名以 `Fen` 结尾

## 通用响应

```json
{ "code": 0, "message": "ok", "data": {}, "requestId": "req_xxx" }
```

失败：

```json
{ "code": 40101, "message": "账号或密码不正确，请检查后重试。", "data": null, "requestId": "req_xxx" }
```

分页响应 `data`：

```json
{ "items": [], "page": 1, "pageSize": 12, "total": 0, "hasMore": false }
```

错误码见 `README.md` 第五节。

---

## 1. 健康检查

### GET /api/health

```json
{ "code": 0, "message": "ok", "data": { "status": "ok", "time": "2026-12-07T13:00:00.000Z", "uptimeSeconds": 12 } }
```

---

## 2. 鉴权

### POST /api/auth/register

注册成功即登录，直接返回 JWT（与 `POST /api/auth/login` 同构）。注册必须写库，因此后端不可用时前端不会降级到本地演示态。

请求：

```json
{
  "account": "student888",
  "name": "新同学",
  "password": "123456",
  "school": "示例大学",
  "major": "软件工程"
}
```

| 字段 | 必填 | 规则 |
| --- | --- | --- |
| account | 是 | 学号或用户名，4-20 位字母、数字或下划线 |
| name | 是 | 昵称，2-20 个字符 |
| password | 是 | 6-32 个字符，允许符号，不能全是空格 |
| school | 否 | 不超过 40 个字符 |
| major | 否 | 不超过 40 个字符 |

响应：HTTP 201，`data` 与登录接口一致（`accessToken` / `tokenType` / `expiresIn` / `user`），可直接用于 `Authorization: Bearer <accessToken>`。

错误：

- `42200` 参数不合法，`data.details` 为字段级原因（如 `{ "account": "账号需为 4-20 位字母、数字或下划线" }`）
- `40901` 账号已被注册
- `42900` 同一 IP 注册过于频繁（默认 5 分钟内最多 10 次）

### POST /api/auth/login

请求：

```json
{ "account": "student001", "password": "123456" }
```

响应 `data`：

```json
{
  "accessToken": "eyJhbGciOi...",
  "tokenType": "Bearer",
  "expiresIn": 86400,
  "user": {
    "id": "user_student001",
    "account": "student001",
    "name": "小林同学",
    "avatarKey": "lin",
    "avatarUrl": null,
    "school": "示例大学",
    "major": "计算机专业",
    "grade": "大三",
    "bio": "喜欢做游戏原型，正在寻找可以长期组队的伙伴。",
    "verificationStatus": "VERIFIED",
    "status": "ACTIVE"
  }
}
```

错误：`40101` 账号或密码不正确（不区分账号是否存在）。

### GET /api/auth/me 🔒

返回与登录相同的 `user`，用于刷新页面后恢复登录态。

### POST /api/auth/logout 🔒

撤销当前 token，之后同一 token 访问受保护接口返回 `40100`。

---

## 3. 首页与分类

### GET /api/home

```json
{
  "stats": { "studentCount": 2800, "skillCount": 460, "projectCount": 120 },
  "categories": [
    { "id": "cat_development", "code": "development", "name": "编程开发", "skillCount": 48, "sortOrder": 10 }
  ],
  "recommendedSkills": [ /* 技能摘要，4 条 */ ],
  "latestDemands": [ /* 需求摘要，最多 3 条，不含 PROJECT_TEAM */ ],
  "latestProjects": [ /* 项目摘要，最多 3 条，招募中优先，不含草稿 */ ]
}
```

### GET /api/categories

```json
{ "code": 0, "data": { "items": [ { "id": "cat_development", "code": "development", "name": "编程开发", "skillCount": 48, "sortOrder": 10 } ], "total": 6 } }
```

---

## 4. 技能

### 技能摘要字段

```json
{
  "id": "skill_lin_unity",
  "owner": { "id": "user_student001", "name": "小林同学", "avatarKey": "lin", "avatarUrl": null, "school": "示例大学", "major": "计算机专业", "grade": "大三", "verificationStatus": "VERIFIED" },
  "title": "Unity 游戏开发",
  "category": { "id": "cat_development", "code": "development", "name": "编程开发" },
  "description": "熟悉 Unity 基础开发，正在寻找志同道合的游戏开发伙伴。",
  "tags": ["Unity", "C#", "游戏开发"],
  "availabilityStatus": "AVAILABLE",
  "rating": 4.9,
  "ratingCount": 23,
  "collabCount": 12,
  "responseTime": "通常 2 小时内回复",
  "createdAt": "2026-11-07T13:00:00.000Z"
}
```

### GET /api/skills

| 参数 | 说明 |
| --- | --- |
| categoryCode | 分类 code，可选 |
| q | 标题/描述/标签模糊搜索 |
| sort | `recommended`（默认）/ `latest` / `rating` |
| page / pageSize | 默认 1 / 12，最大 50 |
| ownerId | 只看某个用户的技能 |

响应：分页结构，`items` 为技能摘要。

### GET /api/skills/:id

技能摘要 + 详情字段：

```json
{
  "longDescription": "我主要做 2D / 3D 游戏原型开发……",
  "availability": "周三晚、周末全天",
  "works": [ { "id": "work_1", "title": "2D 平台跳跃 Demo", "description": null, "url": null, "coverUrl": null } ]
}
```

不存在或已下架：`40400`。

### POST /api/skills 🔒

```json
{
  "title": "Unity 2D 像素关卡编辑",
  "description": "可以协助搭建 2D 像素风关卡与 Tilemap。",
  "longDescription": "……",
  "categoryCode": "development",
  "availabilityStatus": "LOOKING",
  "availabilityNote": "周末全天",
  "responseTime": "通常半天内回复",
  "tags": ["Unity", "Tilemap"],
  "works": [ { "title": "像素关卡 Demo", "url": null } ]
}
```

### PATCH /api/skills/:id 🔒

只允许所有者；支持修改 `title`、`description`、`longDescription`、`availabilityStatus`、`availabilityNote`、`responseTime`、`categoryCode`、`tags`、`works`。

### DELETE /api/skills/:id 🔒

下架（软删除），同时分类技能数减 1。

---

## 5. 需求

### 需求摘要字段

```json
{
  "id": "demand_unity_team",
  "type": "PROJECT_TEAM",
  "status": "RECRUITING",
  "title": "招募 Unity 游戏开发成员",
  "description": "正在开发一款独立游戏，希望找到熟悉 Unity 的伙伴共同完成项目。",
  "category": { "id": "cat_development", "code": "development", "name": "编程开发" },
  "publisher": { "id": "user_chen", "name": "陈屿", "avatarKey": "chen", "major": "计算机专业", "grade": "研一", "verificationStatus": "VERIFIED" },
  "applicantCount": 6,
  "memberSummary": "已有 3 人",
  "deadlineAt": "2026-12-20T13:00:00.000Z",
  "rewardText": "项目分成 · 作品署名",
  "budgetFen": null,
  "createdAt": "2026-12-07T11:00:00.000Z"
}
```

### GET /api/demands

参数：`type`、`status`、`categoryCode`、`q`、`publisherId`、`page`、`pageSize`。

### GET /api/demands/:id

摘要 + `longDescription`、`requirements`（字符串数组）、`reward`、`visibility`、`contactPreference`、`viewCount`、`publishedAt`、`closedAt`、`completedAt`。

### POST /api/demands 🔒

```json
{
  "title": "寻找 C# 代码审查伙伴",
  "description": "希望有人帮我看看 Unity 项目里的 C# 代码结构是否合理。",
  "type": "SKILL_HELP",
  "categoryCode": "development",
  "longDescription": "……",
  "requirements": ["熟悉 C# 与设计模式", "愿意线上沟通"],
  "rewardText": "请喝奶茶",
  "budgetFen": null,
  "deadlineAt": "2026-12-20T00:00:00.000Z",
  "visibility": "PUBLIC",
  "contactPreference": "IN_APP",
  "publish": true
}
```

`publish: false` 创建草稿（`DRAFT`），否则直接 `RECRUITING`。

### PATCH /api/demands/:id 🔒

仅发布者可编辑；已关闭 / 已过期需求返回 `40902`。

### 状态流转接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | /api/demands/:id/publish | DRAFT → RECRUITING |
| POST | /api/demands/:id/close | → CANCELLED，同时撤回进行中的申请并通知申请人 |
| POST | /api/demands/:id/complete | RECRUITING/IN_PROGRESS → PENDING_CONFIRM（发布者） |
| POST | /api/demands/:id/confirm | PENDING_CONFIRM → COMPLETED（合作双方） |

### POST /api/demands/:id/applications 🔒

```json
{ "message": "我有 PS 基础，想换 Blender 入门指导。", "availableTime": "周三晚" }
```

约束：不能申请自己发布的需求（`40300`）；需求必须 `RECRUITING`（否则 `40902`）；同一需求只能有一条进行中申请（`40901`）。

### GET /api/demands/:id/applications 🔒

发布者看到全部申请，其他用户只看到自己的。

### PATCH /api/applications/:id 🔒

```json
{ "action": "APPROVE" }
```

`APPROVE` / `REJECT`。通过后需求进入 `IN_PROGRESS`，并自动创建会话 + 系统消息 + 通知。

### DELETE /api/applications/:id 🔒

申请人撤回待处理申请。

### GET /api/me/demands 🔒

我发布的需求列表（分页）。

---

## 6. 搜索

### GET /api/search?q=Unity&type=all&limit=5

| 参数 | 说明 |
| --- | --- |
| q | 必填，1–30 字 |
| type | `all`（默认）/ `skills` / `demands` / `users` / `projects` |
| limit | 每组返回数量，默认 5，最大 20 |

```json
{
  "query": "Unity",
  "type": "all",
  "total": 2,
  "groups": { "skills": [ /* 1 条 */ ], "demands": [ /* 1 条 */ ], "users": [], "projects": [] }
}
```

无结果返回空数组，不返回 404。空关键词返回 `42200`。

---

## 7. 收藏

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | /api/me/favorites?type=SKILL&page=1 | 我的收藏（分页，`items[].target` 为对象摘要） |
| POST | /api/favorites 🔒 | 收藏 |
| DELETE | /api/favorites/:id 🔒 | 按收藏记录 ID 取消 |
| DELETE | /api/favorites?targetType=SKILL&targetId=xxx 🔒 | 按目标取消 |
| GET | /api/favorites/check?targetType=SKILL&targetId=xxx | 是否已收藏 |

POST 请求：

```json
{ "targetType": "SKILL", "targetId": "skill_mia_ui" }
```

`targetType`：`SKILL` / `DEMAND` / `PROJECT` / `USER`。重复收藏返回 `40901`，目标不存在返回 `40400`。

---

## 8. 会话与消息

### POST /api/conversations 🔒

```json
{
  "targetUserId": "user_chen",
  "contextType": "DEMAND",
  "contextId": "demand_unity_team",
  "firstMessage": "你好，想聊聊项目的分工。"
}
```

`contextType`：`SKILL` / `DEMAND` / `PROJECT` / `DIRECT`。同一上下文 + 相同成员会复用已有会话，返回 `created: false`。

响应：

```json
{ "id": "conversation_xxx", "created": true, "conversation": { /* 会话详情 */ } }
```

### 会话相关

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | /api/conversations 🔒 | 会话列表，含未读数与最后一条消息 |
| GET | /api/conversations/:id 🔒 | 会话详情 |
| GET | /api/conversations/:id/messages?before=&limit=20 🔒 | 消息（时间倒序游标分页） |
| POST | /api/conversations/:id/messages 🔒 | 发送消息 |
| POST | /api/conversations/:id/read 🔒 | 标记已读 |
| PATCH | /api/conversations/:id/cooperation 🔒 | 合作状态流转：确认 / 取消 / 完成 / 终止请求 / 撤回 / 确认终止 / 驳回 |

### 会话内的合作状态

`conversation.cooperation` 字段：

```json
{
  "status": "CONFIRMED",
  "initiatorId": "user_student001",
  "myRole": "INITIATOR",
  "confirmedAt": "2026-12-08T13:00:00.000Z",
  "cancelledAt": null,
  "completedAt": null,
  "completedBy": null,
  "terminatedAt": null,
  "termination": null,
  "updatedAt": "2026-12-08T13:00:00.000Z",
  "updatedBy": "user_student001"
}
```

| 字段 | 说明 |
| --- | --- |
| status | `PENDING` 等待对方接受 / `CONFIRMED` 进行中 / `COMPLETED` 已完成 / `TERMINATED` 已终止 / `CANCELLED` 待确认阶段已取消 |
| initiatorId | 咨询人（发起合作的一方）用户 ID，新建会话时写入 |
| myRole | 当前登录者视角：`INITIATOR`（咨询人）/ `RECEIVER`（被咨询方）；历史会话可能为 `null` |
| termination | 待对方确认的终止请求 `{requestedBy, requestedAt}`；无请求时为 `null`，此时 `status` 仍为 `CONFIRMED` |
| completedAt / terminatedAt | 完成 / 终止时间；终态记录长期保留，用于「SkillLink记录」与评价 |

`PATCH /api/conversations/:id/cooperation`：

```json
{ "action": "REQUEST_TERMINATE" }
```

| action | 可操作方 | 效果 |
| --- | --- | --- |
| `CONFIRM` | 仅接收方 | `PENDING → CONFIRMED`；发起方调用返回 `40300` |
| `CANCEL` | 待确认阶段双方 | `→ CANCELLED`；进行中的合作不可直接取消，需走终止流程 |
| `COMPLETE` | 仅咨询人（`INITIATOR`） | `CONFIRMED → COMPLETED`，完成后双方可互评 |
| `REQUEST_TERMINATE` | 进行中的双方 | 写入 `termination`，状态仍为 `CONFIRMED`，须对方确认才生效 |
| `WITHDRAW_TERMINATE` | 仅终止请求发起方 | 清除 `termination`，恢复继续合作 |
| `CONFIRM_TERMINATE` | 仅终止请求的对方 | `→ TERMINATED` |
| `REJECT_TERMINATE` | 仅终止请求的对方 | 清除 `termination`，恢复继续合作 |

- 非法 `action` 返回 `42200`；状态或角色不符返回 `40902` / `40300`；终态的重复操作返回 `40902`。
- 每次状态变更都写一条 `SYSTEM` 消息留痕，并给对方发站内通知（`linkUrl` 指向 `/messages/:id`）。
- `COMPLETED` / `TERMINATED` 是终态历史记录，重新发起合作时不会被复用，而是新建会话，保证记录不被覆盖。
- 历史会话没有 `cooperationStatus` 时按 `CONFIRMED` 处理，避免老数据被要求二次确认。
- 通知类型：`COOPERATION_CONFIRMED` / `COOPERATION_COMPLETED` / `TERMINATION_REQUESTED` / `TERMINATION_CONFIRMED` / `TERMINATION_REJECTED` / `TERMINATION_WITHDRAWN`。

发送消息：

```json
{ "type": "TEXT", "content": "周末的时间我都可以。" }
```

`type`：`TEXT` / `IMAGE` / `FILE` / `SYSTEM`。图片与文件消息需要先上传并传 `attachmentId`。非会话成员访问返回 `40300`。

---

## 9. 项目组队

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | /api/projects?status=&q=&page= | 项目列表 |
| POST | /api/projects 🔒 | 创建项目（创建者自动成为成员） |
| GET | /api/projects/:id | 项目详情（含角色与成员） |
| PATCH | /api/projects/:id 🔒 | 编辑（仅发起人） |
| POST | /api/projects/:id/applications 🔒 | 申请加入 |
| GET | /api/projects/:id/applications 🔒 | 查看申请（发起人看全部） |
| PATCH | /api/project-applications/:id 🔒 | 通过 / 拒绝 |
| POST | /api/projects/:id/members/:userId/remove 🔒 | 移除成员 |
| POST | /api/projects/:id/complete 🔒 | 标记完成 |

创建请求：

```json
{
  "title": "校园解谜游戏《回声走廊》",
  "description": "以校园生活为背景的轻量解谜游戏。",
  "longDescription": "……",
  "categoryCode": "development",
  "memberLimit": 5,
  "status": "RECRUITING",
  "roles": [ { "name": "Unity 程序", "description": "负责交互与关卡逻辑", "headcount": 1 } ]
}
```

`ProjectStatus`：`DRAFT` / `RECRUITING` / `TEAM_FORMED` / `IN_PROGRESS` / `COMPLETED` / `DISSOLVED`。

约束：不能申请自己发起的项目；已是成员或已有进行中申请返回 `40901`；角色招满返回 `40902`；人数达到上限自动置为 `TEAM_FORMED`。

---

## 10. 通知

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | /api/notifications?isRead=&page=&pageSize= 🔒 | 通知列表（含 `unreadCount`） |
| GET | /api/notifications/unread-count 🔒 | 未读数 |
| POST | /api/notifications/:id/read 🔒 | 单条已读 |
| POST | /api/notifications/read-all 🔒 | 全部已读 |

通知类型：`DEMAND_APPLICATION` / `APPLICATION_RESULT` / `PROJECT_INVITE` / `PROJECT_APPLICATION` / `REVIEW_RECEIVED` / `COOPERATION_CONFIRMED` / `COOPERATION_COMPLETED` / `TERMINATION_*` / `REPORT_SUBMITTED` / `REPORT_RESOLVED` / `ACCOUNT_RESTRICTED` / `ACCOUNT_RESTRICTION_LIFTED` / `REVIEW_REMOVED` / `SYSTEM`。

---

## 11. 用户与评价

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | /api/users/:id | 公开主页（含技能数、合作数、评分） |
| GET | /api/users/:id/skills | 该用户的技能 |
| GET | /api/users/:id/reviews | 收到的评价 |
| GET | /api/users/:id/review-summary | 评分汇总 `{ average, count, dimensions }` |
| GET | /api/me/profile 🔒 | 我的资料（含统计与未读通知数） |
| PATCH | /api/me/profile 🔒 | 编辑资料 |
| GET | /api/me/skills 🔒 | 我的技能 |
| GET | /api/me/applications 🔒 | 我的需求申请 |
| GET | /api/me/reviewable 🔒 | 我参与的已完成合作里每位伙伴的评价状态 |

### POST /api/reviews 🔒

```json
{
  "targetType": "DEMAND",
  "targetId": "demand_unity_team",
  "revieweeId": "user_chen",
  "dimensions": {
    "punctuality": 5,
    "communication": 5,
    "quality": 4,
    "professionalism": 5
  },
  "content": "沟通顺畅，交付及时。"
}
```

四项维度（守时履约 / 沟通协作 / 交付质量 / 专业能力）各为 1–5 的整数，服务端取均值（保留一位小数）写入 `rating` 作为总评。兼容只传 `rating` 的旧客户端与冒烟脚本（四项按该分值同分处理）。

约束：合作必须 `COMPLETED`（否则 `40902`）；只有参与方可评价（`40300`）；同一合作同一被评价人只能评价一次（`40901`）；不可评价自己；文字最多 500 字。**评价不设时间窗口**：合作完成后随时可提交，提交后长期可见。提交成功后向被评价人推送 `REVIEW_RECEIVED` 通知。

### GET /api/reviews/:targetType/:targetId?page=1

`targetType`：`DEMAND` / `PROJECT`。返回该合作的评价列表，每条含 `dimensions`（旧评价无分项数据时为 `null`）与 `rating` 总评。

### GET /api/me/reviewable 🔒

```json
{
  "items": [
    {
      "targetType": "PROJECT",
      "targetId": "project_campus_puzzle",
      "title": "校园解谜小程序",
      "completedAt": "2026-12-09T12:00:00.000Z",
      "reviewee": { "id": "user_chen", "name": "陈同学", "avatarKey": "chen", "verificationStatus": "VERIFIED" },
      "reviewed": false,
      "reviewId": null
    }
  ]
}
```

一条记录对应「一个已完成合作 × 一位可评价伙伴」，按完成时间倒序。需求侧参与方为发布者与获批申请者，项目侧为发起人与有效成员。`reviewed` 为 `true` 时前端展示已评价状态，不再重复提交。详情弹窗按 `targetId` 过滤复用这份数据。

---

## 12. 文件上传

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | /api/uploads 🔒 | `multipart/form-data`，字段名 `file` |
| GET | /api/uploads/mine 🔒 | 我上传的附件 |
| DELETE | /api/uploads/:id 🔒 | 删除附件（同时删除磁盘文件） |

响应：

```json
{
  "id": "attachment_xxx",
  "url": "http://localhost:3000/uploads/1733580000000_ab12cd34ef56.png",
  "path": "/uploads/1733580000000_ab12cd34ef56.png",
  "mimeType": "image/png",
  "sizeBytes": 1234,
  "createdAt": "2026-12-07T13:00:00.000Z"
}
```

限制：单文件 5MB（`UPLOAD_MAX_SIZE`）；允许 `image/jpeg`、`image/png`、`image/webp`、`image/gif`、`application/pdf`、`text/plain`；非法类型返回 `42200`，超限返回 `42200` 并提示大小上限。

---

## 13. 举报、账号功能限制与评价管理

### 13.1 用户端举报

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | /api/reports 🔒 | 提交举报 |
| GET | /api/reports/mine?page=1&pageSize=12 🔒 | 我的举报记录（含处理结果与备注） |
| GET | /api/me/restrictions 🔒 | 查询本人账号的功能限制状态 |

POST 请求：

```json
{
  "targetType": "SKILL",
  "targetId": "skill_lin_unity",
  "targetTitle": "Unity 游戏开发",
  "reasons": ["FAKE_INFO", "FRAUD"],
  "detail": "描述里写的获奖经历查不到。"
}
```

| 字段 | 必填 | 规则 |
| --- | --- | --- |
| targetType | 是 | `USER` / `PROFILE` / `SKILL` / `DEMAND` / `PROJECT` / `REVIEW` / `MESSAGE` |
| targetId | 是 | 对象 ID，服务端校验存在性 |
| targetTitle | 否 | 前端展示用；服务端会重新解析并保存快照 |
| reasons | 是 | 1–3 项，见下方理由枚举；兼容单值 `reason` |
| detail | 否 | 补充说明，最多 500 字 |

`ReportReason`：`FAKE_INFO`（发布虚假消息）/ `FRAUD`（诈骗）/ `INACCURATE`（信息有误）/ `IDENTITY_FAKE`（冒充他人）/ `INAPPROPRIATE`（不良或违规内容）/ `HARASSMENT`（骚扰辱骂）/ `SPAM`（垃圾广告）/ `INFRINGEMENT`（盗用作品）/ `OFF_TOPIC`（内容与分类不符）/ `OTHER`（其他问题）。

约束：不能举报自己或自己发布的内容（`42200`）；同一用户对同一对象存在未处理（`PENDING` / `REVIEWING`）举报时重复提交返回 `40901`；对象不存在返回 `40400`。落库时保存目标标题、链接与归属账号快照，目标被删除后后台仍可追溯。提交成功向举报人推送 `REPORT_SUBMITTED` 通知。

`ReportStatus`：`PENDING` → `REVIEWING` → `RESOLVED` / `REJECTED`。用户端「我的举报」只返回自身记录，不暴露处理人等后台内部信息。

### 13.2 后台举报管理

前缀 `/api/admin`，全部需要管理员令牌。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/admin/reports?status=&targetType=&keyword=&page=` | 举报列表，含举报人 / 归属账号 / 目标是否已删除 |
| GET | `/admin/reports/:id` | 举报详情 |
| PATCH | `/admin/reports/:id` | 处理举报，body `{ "action": "RESOLVE", "note": "已核实" }` |
| POST | `/admin/reports/:id/remove-target` | 核实后一并下架被举报内容，举报自动置为 `RESOLVED` |

`action`：`REVIEWING`（标记处理中）/ `RESOLVE`（核实并处理）/ `REJECT`（驳回）。已 `RESOLVED` / `REJECTED` 的举报不能重复处理（`40902`）；`note` 最多 300 字。`remove-target` 对 `SKILL` / `DEMAND` / `PROJECT` / `REVIEW` / `MESSAGE` 做软删或置为 `HIDDEN`；`USER` / `PROFILE` 不提供删除，返回 `42200` 并引导改用功能限制。处理结果会通知举报人，并写 `adminLogs`（`REPORT_RESOLVE` / `REPORT_TARGET_REMOVE`）。

### 13.3 账号功能限制（按功能封禁）

与 `users.status` 完全解耦：被限制账号仍能登录与浏览，只是对应写接口返回 `40301`。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/admin/bans?status=&keyword=&page=` | 限制记录列表，`status` 取 `ACTIVE` / `EXPIRED` / `LIFTED` |
| POST | `/admin/bans` | 设置限制，body 见下 |
| POST | `/admin/bans/lift-user` | 按用户提前解除，body `{ "userId", "note" }` |
| POST | `/admin/bans/:id/lift` | 提前解除某条记录，body `{ "note" }` |
| GET | `/admin/users/:id/restrictions` | 查看某账号当前限制 |

设置请求：

```json
{
  "userId": "user_chen",
  "capabilities": ["SPEAK", "PUBLISH"],
  "expiresAt": "2026-12-20T12:00:00.000Z",
  "reason": "多次发布不实信息"
}
```

`capabilities` 至少 1 项，取 `SPEAK`（发起会话 / 发送私信）/ `COOPERATE`（申请、审核、完成合作、提交评价）/ `PUBLISH`（发布或编辑技能、需求、项目、上传附件）。`expiresAt` 为 ISO 8601 且必须晚于当前时间；留空或 `null` 表示永久。到期是**读时惰性判定**，不依赖定时任务。

新设置会覆盖同用户旧的 `ACTIVE` 记录（旧记录标记为 `LIFTED` 保留审计），因此同一时刻每个用户只有一条生效记录。被拦截的写接口统一返回 `40301`（`ApiError.restricted`），与普通 `40300` 无权限区分，前端可据此弹出限制说明。设置 / 解除都会写 `adminLogs`（`USER_BAN_SET` / `USER_BAN_LIFT`），并向用户推送 `ACCOUNT_RESTRICTED` / `ACCOUNT_RESTRICTION_LIFTED` 通知。

### 13.4 后台删除某条评价

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/admin/users/:id/reviews?page=` | 按用户查看其发出的评价记录 |
| GET | `/admin/reviews?userId=&keyword=&page=` | 评价记录列表 |
| DELETE | `/admin/reviews/:id` | 删除单条评价 |
| GET | `/admin/content?type=REVIEW` | 内容管理中也能按评价类型查看 |

删除采用软删（`status = HIDDEN` + `deletedAt`），不做物理删除：`ReviewRepository.findByUniqueKey` 不检查状态，硬删会让用户重复评价同一合作。删除后自动重算被评价人的总评与维度均分，并推送 `REVIEW_REMOVED` 通知、写 `adminLogs`（`REVIEW_DELETE`）。

## 14. 未实现 / 预留

以下能力在数据模型与分层中已预留，但当前版本未开放接口：

- 找回密码（注册已开放，见 `POST /api/auth/register`）
- 校园认证审核（数据表与枚举已就绪）
- 附件清理任务、refreshToken
