# SkillLink 后端接口设计建议

**前端版本** v1.0  
**文档目的** 帮助后端同学理解当前静态前端的数据来源、页面动作和推荐接口边界。  
**原则** 先满足首页与登录页联调，再逐步覆盖需求、项目、消息等后续页面。

---

## 1. 建议的优先级

| 优先级 | 范围 | 目标 |
| --- | --- | --- |
| P0 | 登录、当前用户、首页聚合、分类、技能列表/详情、需求列表/详情、搜索 | 让现有首页和登录页完全改用真实接口 |
| P1 | 收藏、发起合作、需求申请、需求发布、个人主页 | 支撑核心业务闭环 |
| P2 | 项目组队、会话消息、通知、评价、校园认证、文件上传 | 支撑完整平台能力 |

> 当前静态前端只需要 P0 就能联调；P1/P2 可以先设计表结构和接口占位，不必一次全部实现。

---

## 2. 通用约定

### 2.1 基础信息

- 基础路径：**/api**
- 数据格式：**application/json; charset=utf-8**
- 字段命名：camelCase
- 资源 ID：字符串，建议 UUID 或带前缀的雪花 ID，例如 **skill_01J...**
- 时间：ISO 8601 UTC，例如 **2026-12-07T12:30:00Z**
- 金额：整数分，字段名带 **Fen**，例如 **budgetFen: 30000**；前端负责显示 ¥300
- 文件：先上传得到 URL，再提交 URL，不把二进制放进业务 JSON

### 2.2 统一响应

~~~json
{
  "code": 0,
  "message": "ok",
  "data": {},
  "requestId": "req_01J..."
}
~~~

失败示例：

~~~json
{
  "code": 40101,
  "message": "账号或密码不正确",
  "data": null,
  "requestId": "req_01J..."
}
~~~

约定：

- code = 0 表示成功。
- HTTP 状态码表达协议层结果，业务 code 表达具体原因。
- 前端只依赖 code 做分支，message 可直接展示。
- 任何 5xx 都返回可读的兜底文案，不把堆栈暴露给前端。

### 2.3 分页

请求：

~~~text
?page=1&pageSize=12
~~~

响应 data：

~~~json
{
  "items": [],
  "page": 1,
  "pageSize": 12,
  "total": 0,
  "hasMore": false
}
~~~

- pageSize 默认 12，最大 50。
- 信息流也可使用 cursor，但首版建议 page/pageSize，简单稳定。

### 2.4 鉴权

- 登录成功后返回 accessToken。
- 前端请求头：**Authorization: Bearer <accessToken>**。
- 未登录访问受保护接口返回 HTTP 401 + code 40100。
- 无权限访问返回 HTTP 403 + code 40300；账号功能受限返回 HTTP 403 + code 40301，`data.details` 带受限能力与解除时间。
- 课程演示可使用 24 小时 JWT；生产建议 accessToken 短期 + refreshToken。

### 2.5 日期与时区

- 数据库统一存 UTC。
- 接口返回 ISO 8601。
- 前端负责转成“刚刚 / 2 小时前 / 昨天 18:40 / 12月7日”。
- 截止时间这类展示文案，后端返回 deadlineAt，前端格式化。

### 2.6 UI 字段与业务字段分离

当前 Mock 数据里有 tone、icon、statusTone 等 UI 字段。后端**不需要**存这些展示属性，建议返回语义枚举，由前端映射颜色和图标：

| 前端展示 | 后端字段 | 枚举 |
| --- | --- | --- |
| 可合作 / 寻找伙伴 | availabilityStatus | AVAILABLE / LOOKING / BUSY / CLOSED |
| 项目组队 / 技能交换 / 技能需求 | type | PROJECT_TEAM / SKILL_EXCHANGE / SKILL_HELP |
| 招募中 / 进行中 / 已完成 | status | 见数据模型文档 |
| 分类颜色和图标 | category.code | development、design 等，前端映射 |

---

## 3. P0：当前页面需要的接口

### 3.1 登录

**POST /api/auth/login**

请求：

~~~json
{
  "account": "student001",
  "password": "123456"
}
~~~

成功 data：

~~~json
{
  "accessToken": "eyJ...",
  "tokenType": "Bearer",
  "expiresIn": 86400,
  "user": {
    "id": "user_student001",
    "account": "student001",
    "name": "小林同学",
    "avatarUrl": null,
    "avatarKey": "lin",
    "school": "示例大学",
    "major": "计算机专业",
    "grade": "大三",
    "verificationStatus": "VERIFIED"
  }
}
~~~

说明：

- 演示账号由后端种子数据创建，数据库中只存密码哈希，不存明文。
- avatarKey 是当前前端内置 SVG 头像的兼容字段；接入上传后改用 avatarUrl。
- 错误：账号不存在或密码错误统一返回 40101，不要暴露“账号是否存在”。

### 3.2 当前用户

**GET /api/auth/me**（需要登录）

成功 data：返回与登录响应相同的 user。

用途：刷新页面后恢复登录态、校验 token 是否过期。

### 3.3 退出登录

**POST /api/auth/logout**（需要登录）

如果使用纯 JWT，可由前端删除 token；如果使用 refresh token / 黑名单，可在此撤销。

### 3.4 首页聚合

**GET /api/home**

建议一次返回首页所需的全部首屏数据，避免首屏发 5 个请求。

成功 data：

~~~json
{
  "stats": {
    "studentCount": 2800,
    "skillCount": 460,
    "projectCount": 120
  },
  "categories": [
    {
      "id": "cat_development",
      "code": "development",
      "name": "编程开发",
      "skillCount": 48
    }
  ],
  "recommendedSkills": [],
  "latestDemands": []
}
~~~

说明：

- recommendedSkills 字段结构见 3.6 的技能摘要。
- latestDemands 字段结构见 3.7 的需求摘要。
- 首页“查看全部”不单独请求，直接跳到列表页/后续页面。
- 如果后端希望拆分，也可以提供分类、技能、需求独立接口，但首屏建议保留聚合接口。

### 3.5 分类列表

**GET /api/categories**

成功 data：

~~~json
{
  "items": [
    {
      "id": "cat_development",
      "code": "development",
      "name": "编程开发",
      "skillCount": 48,
      "sortOrder": 10
    }
  ]
}
~~~

前端映射：code → 图标和颜色；skillCount → “48 个技能”。

### 3.6 技能列表

**GET /api/skills?categoryCode=development&q=&page=1&pageSize=12&sort=recommended**

参数：

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| categoryCode | string | 可选，分类 code |
| q | string | 可选，标题/描述/标签模糊搜索 |
| sort | string | recommended / latest / rating |
| page | int | 默认 1 |
| pageSize | int | 默认 12，最大 50 |

技能摘要对象：

~~~json
{
  "id": "skill_lin_unity",
  "owner": {
    "id": "user_lin",
    "name": "小林同学",
    "avatarKey": "lin",
    "avatarUrl": null,
    "school": "示例大学",
    "major": "计算机专业",
    "grade": "大三",
    "verificationStatus": "VERIFIED"
  },
  "title": "Unity 游戏开发",
  "category": {
    "code": "development",
    "name": "编程开发"
  },
  "description": "熟悉 Unity 基础开发，正在寻找志同道合的游戏开发伙伴。",
  "tags": ["Unity", "C#", "游戏开发"],
  "availabilityStatus": "AVAILABLE",
  "rating": 4.9,
  "collabCount": 12,
  "responseTime": "通常 2 小时内回复",
  "createdAt": "2026-12-01T09:00:00Z"
}
~~~

### 3.7 技能详情

**GET /api/skills/:id**

在摘要基础上增加：

~~~json
{
  "longDescription": "我主要做 2D / 3D 游戏原型开发……",
  "availability": "周三晚、周末全天",
  "works": [
    {
      "id": "work_1",
      "title": "2D 平台跳跃 Demo",
      "url": null,
      "coverUrl": null
    }
  ]
}
~~~

> 当前前端用列表对象直接渲染详情弹窗；接后端后建议改为“列表摘要 + 详情接口”。

### 3.8 需求列表

**GET /api/demands?type=PROJECT_TEAM&status=RECRUITING&page=1&pageSize=12**

需求摘要对象：

~~~json
{
  "id": "demand_unity_team",
  "type": "PROJECT_TEAM",
  "status": "RECRUITING",
  "title": "招募 Unity 游戏开发成员",
  "description": "正在开发一款独立游戏，希望找到熟悉 Unity 的伙伴共同完成项目。",
  "publisher": {
    "id": "user_chen",
    "name": "陈屿",
    "avatarKey": "chen",
    "major": "计算机专业",
    "grade": "研一"
  },
  "applicantCount": 6,
  "memberSummary": "已有 3 人",
  "deadlineAt": "2026-12-20T15:59:59Z",
  "rewardText": "项目分成 · 作品署名",
  "createdAt": "2026-12-07T10:00:00Z"
}
~~~

### 3.9 需求详情

**GET /api/demands/:id**

在摘要基础上增加：

~~~json
{
  "longDescription": "我们正在做一款以校园生活为背景的轻量解谜游戏……",
  "requirements": [
    "熟悉 Unity 与 C# 基础",
    "每周可投入 6–8 小时",
    "愿意参与线上讨论"
  ],
  "reward": {
    "text": "项目分成 · 作品署名",
    "amountFen": null
  },
  "deadlineAt": "2026-12-20T15:59:59Z"
}
~~~

### 3.10 搜索

**GET /api/search?q=Unity&type=all&limit=5**

参数：

| 参数 | 说明 |
| --- | --- |
| q | 搜索词，1–30 字 |
| type | all / skills / demands / users / projects |
| limit | 每组返回数量，默认 5，最大 20 |

成功 data：

~~~json
{
  "query": "Unity",
  "total": 2,
  "groups": {
    "skills": [],
    "demands": []
  }
}
~~~

说明：

- 当前前端只搜索技能和需求；后端可预留用户和项目分组。
- 无结果时返回空数组，不返回 404。
- 搜索接口应做防抖配合；后端可加 300ms 以内响应目标。
- 搜索词做 trim、最大长度限制，防止 SQL 注入和超长查询。

---

## 4. P1：核心业务闭环接口

### 4.1 收藏

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | /api/me/favorites?type=skill | 我的收藏，分页 |
| POST | /api/favorites | 收藏技能 / 需求 / 项目 |
| DELETE | /api/favorites/:id | 取消收藏 |

POST /api/favorites 请求：

~~~json
{
  "targetType": "SKILL",
  "targetId": "skill_lin_unity"
}
~~~

约束：同一用户对同一对象只能有一条有效收藏；重复收藏返回已有记录或 40901。

### 4.2 发起合作 / 创建会话

**POST /api/conversations**

请求：

~~~json
{
  "targetUserId": "user_lin",
  "contextType": "SKILL",
  "contextId": "skill_lin_unity",
  "firstMessage": "你好，想和你聊聊 Unity 项目的合作。"
}
~~~

返回：

~~~json
{
  "id": "conv_01J...",
  "created": true
}
~~~

- 如果双方已有针对同一上下文的会话，直接返回已有会话，不重复创建。
- 当前静态版“发起合作”只 Toast，接入后调用此接口并跳转 /messages/:id。

### 4.3 应征需求 / 申请项目

**POST /api/demands/:id/applications**

请求：

~~~json
{
  "message": "熟悉 Unity 和 C#，每周可以投入 8 小时。",
  "availableTime": "周三晚、周末"
}
~~~

返回申请对象。约束：

- 不能申请自己发布的需求。
- 同一需求同一用户只能有一个进行中的申请。
- 需求关闭、过期、满员时返回 40902。
- 申请通过后创建会话，并写入系统消息。

### 4.4 发布 / 编辑需求

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | /api/demands | 创建需求，支持草稿 |
| PATCH | /api/demands/:id | 编辑，仅发布者 |
| POST | /api/demands/:id/publish | 草稿发布 |
| POST | /api/demands/:id/close | 关闭需求 |
| POST | /api/demands/:id/complete | 发起完成确认 |
| POST | /api/demands/:id/confirm | 对方确认完成 |

字段建议：

~~~json
{
  "title": "招募 Unity 游戏开发成员",
  "type": "PROJECT_TEAM",
  "description": "正在开发一款独立游戏……",
  "longDescription": "我们正在做一款……",
  "categoryCode": "development",
  "requiredSkills": ["Unity", "C#"],
  "requirements": ["每周 6–8 小时"],
  "rewardText": "项目分成 · 作品署名",
  "budgetFen": null,
  "deadlineAt": "2026-12-20T15:59:59Z",
  "visibility": "PUBLIC",
  "contactPreference": "IN_APP"
}
~~~

### 4.5 需求申请管理

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | /api/demands/:id/applications | 发布者查看申请 |
| PATCH | /api/applications/:id | 通过 / 拒绝 |
| DELETE | /api/applications/:id | 申请人撤回 |

申请状态：PENDING、APPROVED、REJECTED、WITHDRAWN、EXPIRED。

### 4.6 个人主页

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | /api/users/:id | 公开主页 |
| PATCH | /api/me/profile | 编辑资料 |
| GET | /api/me/skills | 我的技能 |
| POST | /api/skills | 新增技能 |
| PATCH | /api/skills/:id | 编辑技能 |
| DELETE | /api/skills/:id | 下架技能 |

公开主页返回：用户摘要、简介、技能、作品、评分、完成合作数、响应率、评价列表摘要。

`stats.collabCount` 是真实完成的合作数，不再是技能卡片上的展示字段累加：统计我发布且已完成的需求、我申请通过且需求已完成的合作、我发起且已完成的项目、我作为在队成员参与并已完成的项目，以及在「合作记录」里标记为完成的会话。同一次合作若同时出现在需求/项目与会话中，按 `demand:id`、`project:id` 去重，只算一次合作。

---

## 5. P2：项目、消息、通知、评价

### 5.1 项目组队

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | /api/projects | 项目列表 / 筛选 |
| GET | /api/projects/:id | 项目详情 |
| POST | /api/projects | 创建项目 |
| PATCH | /api/projects/:id | 编辑项目 |
| POST | /api/projects/:id/applications | 申请加入 |
| GET | /api/projects/:id/applications | 发起人查看申请 |
| PATCH | /api/project-applications/:id | 通过 / 拒绝 |
| POST | /api/projects/:id/members/:userId/remove | 移除成员 |
| POST | /api/projects/:id/complete | 完成项目 |

### 5.2 消息

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | /api/conversations | 会话列表，含未读数 |
| GET | /api/conversations/:id | 会话详情 |
| GET | /api/conversations/:id/messages?before=&limit=20 | 游标分页消息 |
| POST | /api/conversations/:id/messages | 发消息 |
| POST | /api/conversations/:id/read | 标记已读 |

消息类型：TEXT、IMAGE、FILE、SYSTEM。

### 5.3 通知

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | /api/notifications?page=1&pageSize=20 | 通知列表 |
| POST | /api/notifications/:id/read | 单条已读 |
| POST | /api/notifications/read-all | 全部已读 |

通知类型：DEMAND_APPLICATION、APPLICATION_RESULT、PROJECT_INVITE、PROJECT_APPLICATION、REVIEW_RECEIVED、SYSTEM。

### 5.4 评价

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | /api/reviews | 提交评价 |
| GET | /api/reviews/:targetType/:targetId | 某次合作的评价列表 |
| GET | /api/users/:id/reviews | 用户收到的评价 |
| GET | /api/users/:id/review-summary | 总评均分与四项维度均分 |
| GET | /api/me/reviewable | 我的待评价合作清单 |

请求：

~~~json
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
~~~

- 只有完成合作的参与方可以评价，且不能评价自己。
- 评价者一律匿名（含被评价人本人）：响应里的 `reviewer` 只返回打码姓名（首字保留，其余字符替换为 `*`）与 `avatarKey`，不返回 `id`、学校、专业与认证状态，前端按该 `avatarKey` 渲染成「匿」字圆形头像。
- `/api/me/reviewable` 里的 `reviewee` 是「我要评价的伙伴」，保持真实姓名与头像，否则无法确认评价对象。
- 同一合作、同一评价人对同一被评价人只能提交一次；每位伙伴各一条。
- 四项维度各 1–5 的整数，服务端取均值（一位小数）写入 `rating` 作为总评；兼容只传 `rating` 的旧数据。
- 评价不设时间窗口，提交后长期可见；提交后向被评价人推送 `REVIEW_RECEIVED` 通知。
- `GET /api/me/reviewable` 返回「合作 × 可评价对象」清单，供个人中心与详情弹窗共用。
- `targetType` 支持 `DEMAND`（需求合作）、`PROJECT`（项目组队）、`CONVERSATION`（会话内技能合作，会话状态为 `COMPLETED` 后才可评价）。

---

## 6. 错误码建议

| code | HTTP | 含义 | 前端处理 |
| --- | --- | --- | --- |
| 0 | 200 | 成功 | 正常渲染 |
| 40000 | 400 | 参数错误 | 显示字段错误 |
| 40100 | 401 | 未登录 / token 失效 | 清除 token，跳登录 |
| 40101 | 401 | 账号或密码错误 | 显示“账号或密码不正确” |
| 40300 | 403 | 无权限 | 显示无权限说明 |
| 40301 | 403 | 账号功能受限（发言 / 合作 / 发布） | 显示当前限制项与解除时间 |
| 40400 | 404 | 资源不存在 | 显示空态 / 返回 |
| 40901 | 409 | 重复收藏 / 重复申请 | 提示已操作 |
| 40902 | 409 | 状态不允许（已关闭/满员） | 禁用按钮并说明 |
| 42200 | 422 | 业务校验失败 | 展示具体原因 |
| 42900 | 429 | 请求过于频繁 | 提示稍后再试 |
| 50000 | 500 | 服务端错误 | 通用错误提示 + requestId |

---

## 7. 前端字段映射与改造点

| 当前字段 | 建议接口字段 | 改造说明 |
| --- | --- | --- |
| skill.status | availabilityStatus | 前端把枚举映射成“可合作 / 寻找伙伴” |
| skill.statusTone | 前端映射 | 不存数据库 |
| skill.rating 字符串 | rating number | 前端保留一位小数 |
| skill.collabs | collabCount | 统一命名 |
| demand.type 中文 | type 枚举 | 前端映射文案和颜色 |
| demand.tone/icon | 前端映射 | 不存数据库 |
| demand.time 文案 | createdAt | 前端做相对时间 |
| demand.applicants | applicantCount | 数字由后端聚合 |
| demand.deadline 文案 | deadlineAt | 前端格式化 |
| category.count 文案 | skillCount | 前端拼“48 个技能” |
| user.avatar | avatarKey + avatarUrl | 先用内置头像，后续上传 |

### 推荐改造顺序

1. 先接 **POST /api/auth/login**、**GET /api/auth/me**，保留前端路由和 UI。
2. 用 **GET /api/home** 替换 mockData.js 的三个数组。
3. 搜索改为 **GET /api/search**，保留空状态。
4. 详情弹窗改为按 id 请求详情接口。
5. 再接收藏、会话、申请。
6. 最后接项目、通知、评价、上传。

---

## 8. CORS、安全与性能

### 8.1 CORS

开发环境允许：

~~~text
http://localhost:5173
http://127.0.0.1:5173
http://localhost:4173
http://127.0.0.1:4173
~~~

允许方法：GET, POST, PATCH, DELETE, OPTIONS  
允许头：Content-Type, Authorization  
如果使用 Bearer token，不需要开启 Cookie 凭据；如果后续用 Cookie，再补 credentials 和白名单。

### 8.2 安全

- 密码使用 bcrypt / argon2 哈希，不存明文。
- 登录、注册、搜索、发消息接口做限流。
- 所有 SQL 使用参数化查询。
- 上传校验 MIME、大小、扩展名；图片重命名后存对象存储。
- 富文本 / 用户简介做 XSS 过滤。
- 生产环境 JWT secret 放环境变量，不提交仓库。
- 敏感字段（手机号、微信号）默认不返回给非本人。
- 举报、屏蔽、权限判断必须在服务端做，不能只靠前端隐藏按钮；账号功能限制由 `requireCapability` 中间件在路由层统一拦截，业务服务不感知封禁状态。

### 8.3 性能

- 首页聚合接口目标 < 300ms。
- 列表页 pageSize 限制 50，避免一次拉全量。
- 技能 / 需求列表用摘要字段，详情才返回长文本和作品。
- 搜索接口加索引；标签使用关联表，不做逗号字符串查询。
- 会话消息使用游标分页，避免 page 翻页性能问题。

---

## 9. 最小联调验收

后端完成后，用下面 8 条验收：

1. student001 / 123456 登录成功，错误密码返回 40101。
2. 刷新首页后仍能通过 /auth/me 恢复登录态。
3. 首页返回 6 个分类、4 条推荐技能、3 条需求，页面无空白。
4. 点击技能卡能拿到详情，字段与卡片一致。
5. 点击需求卡能拿到详情，状态、截止时间、申请人数正确。
6. 搜索“Unity”返回 1 条技能 + 1 条需求；搜索“量子力学”返回空。
7. 未登录点“发起合作”跳登录，登录后能回到上下文。
8. 所有列表接口分页字段一致，空数据不报 500。

---

## 10. 建议的种子数据

当前前端演示数据在 **docs/api/mock-data.json**，建议后端初始化时直接导入或转换成对应表：

- 6 个分类
- 4 个技能及 4 个用户
- 3 条需求及 3 个发布者
- 1 个演示账号 student001
- 可选：为演示账号预置 1–2 条收藏、1 条进行中的需求

这样前后端联调时，页面文案、数量、状态和截图一致，便于验收。
