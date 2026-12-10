# 后端同学先看这里

这个目录是给后端设计用的最小交接资料。建议按以下顺序阅读：

1. **API_DESIGN.md**：接口分层、P0/P1/P2、请求/响应示例、错误码、CORS。
2. **DATA_MODEL.md**：表结构、字段、关系、状态流转、索引和约束。
3. **API_LIST.csv**：可直接导入 Excel / 飞书表格做任务拆分。
4. **mock-data.json**：当前页面的真实演示数据，建议作为种子数据。

---

## 10 分钟快速结论

### 当前必须先做的 P0

- POST /api/auth/login
- GET /api/auth/me
- POST /api/auth/logout
- GET /api/home
- GET /api/categories
- GET /api/skills
- GET /api/skills/:id
- GET /api/demands
- GET /api/demands/:id
- GET /api/search

### 建议先定的 6 个约定

1. 响应统一为 code / message / data / requestId。
2. 字段 camelCase，时间 ISO 8601 UTC。
3. 登录使用 Bearer token。
4. 列表统一 page / pageSize / total / hasMore。
5. 后端返回枚举（如 AVAILABLE），前端自己映射“可合作”和颜色。
6. CORS 先允许 localhost:5173 和 localhost:4173。

### 当前前端最需要的三个接口

- 登录：让登录页从本地校验切换到真实账号。
- 首页聚合：一次返回 6 个分类、4 条技能、3 条需求。
- 搜索：替换前端对本地数组的过滤。

### 需要跟组员确认的事项

- 后端技术栈（Node / Java / Python / PHP 等）。
- 数据库选型（MySQL / PostgreSQL / SQLite）。
- 是否使用 JWT，token 有效期多久。
- 文件上传用本地磁盘还是对象存储。
- API 部署地址和端口。
- 是否统一使用 /api 前缀，是否要加版本号 /v1。

---

## 联调时最容易被忽略的点

- 前端当前的 avatar 是内置 SVG 的 avatarKey，不是图片 URL；后端可先返回 avatarKey，后续再接 avatarUrl。
- 前端的技能和需求卡片目前直接使用列表对象；接后端后详情接口可以返回更完整字段。
- 前端当前用中文 status 展示；接后端后需要在前端加一层枚举映射。
- 登录成功后的用户对象建议包含 name、major、grade、verificationStatus，首页 Header 会显示姓名。
- 需求列表的 applicantCount、deadlineAt 是后端聚合/格式化重点。
- 搜索“Unity”应同时命中技能和需求；搜索无结果要返回空数组而不是 404。

---

## 推荐联调顺序

1. 先做登录 + me，保证 Header 能显示用户、刷新不丢登录态。
2. 再做 /api/home，替换首页三块数据。
3. 再做搜索。
4. 再做技能/需求详情。
5. 最后做收藏、会话、申请。

每完成一个接口，用 `API_DESIGN.md` 第 9 节的 8 条联调验收逐项打勾。
