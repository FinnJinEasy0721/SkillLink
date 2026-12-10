# SkillLink 后端 API

Express + JSON 文件数据库实现的校园技能互助社区后端，按 MVC 分层，覆盖交付文档中的 P0 / P1 / P2 接口。

## 一、快速开始

```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
npm start                   # http://localhost:3000/api
```

开发模式（文件变更自动重启）：

```bash
npm run dev
```

首次启动会自动从种子数据创建 `data/` 目录下的 JSON 文件，控制台会提示演示账号。

### 演示账号

| 账号 | 密码 | 身份 |
| --- | --- | --- |
| `student001` | `123456` | 小林同学（Unity 技能所有者） |
| `mia` | `123456` | Mia（UI 设计） |
| `ajie` | `123456` | 阿杰（Blender 建模） |
| `zhou` | `123456` | 小周（视频剪辑） |
| `chen` | `123456` | 陈屿（需求发布者 / 项目发起人） |
| `suda` | `123456` | 苏打（技能交换需求） |
| `man` | `123456` | 林小满（PPT 需求） |

## 二、目录结构（MVC 分层）

```text
backend/
├─ src/
│  ├─ server.js              启动入口：初始化容器、监听端口、优雅退出
│  ├─ app.js                 Express 组装：中间件顺序、CORS、静态资源、路由挂载
│  ├─ container.js           依赖注入容器：仓储 -> 读模型 -> 服务
│  ├─ config/                配置与全局枚举（唯一语义来源）
│  ├─ db/                    JSON 数据层
│  │  ├─ jsonStore.js        单集合读写：内存缓存、写队列、原子落盘
│  │  ├─ database.js         集合注册、初始化、种子导入
│  │  ├─ seedData.js         演示种子（与前端 mock 对齐）
│  │  └─ seed.js             手动导种脚本
│  ├─ models/                仓储层（M）：只做集合操作，不含业务规则
│  ├─ services/              业务层：校验、状态流转、通知、关联装配
│  ├─ mappers/               DTO 映射：实体 -> 接口字段，杜绝输出敏感字段
│  ├─ controllers/           控制器（C）：解析请求、调用服务、输出统一响应
│  ├─ routes/                路由表：路径 -> 控制器，注入鉴权中间件
│  ├─ middlewares/           requestId、JWT 鉴权、限流、上传、错误处理
│  └─ utils/                 ApiError、响应、分页、时间、密码、校验工具
├─ scripts/smoke-test.mjs    端到端自测（独立端口与数据目录）
├─ data/                     JSON 数据库（首次启动生成，已在 .gitignore）
├─ uploads/                  上传文件（静态托管于 /uploads）
└─ API.md                    接口清单
```

### 低耦合约定

1. **路由不碰数据库**：只调用 controller，controller 只调用 service。
2. **service 不依赖 Express**：没有 `req` / `res`，纯函数式参数与返回值，便于单测与替换。
3. **repository 不含业务规则**：只提供集合级原子操作，跨集合规则放在 service。
4. **枚举集中管理**：`config/enums.js` 是唯一来源，数据库与接口只存英文常量。
5. **DTO 与实体分离**：`mappers/` 决定对外字段，`passwordHash` 不可能被序列化出去。
6. **依赖注入**：`container.js` 组装所有依赖，替换 JSON 存储为 MySQL 只需重写 `models/`。

## 三、JSON 数据库说明

- 每个集合一个文件：`data/users.json`、`data/skills.json` ……
- 写操作串行排队，并采用「临时文件 + rename」原子落盘，进程中断不会留下半个 JSON。
- 读取返回深拷贝，业务层修改不会污染缓存。
- 统计字段（`categories.skillCount`、`demands.applicantCount`）是缓存值，写入时增量维护。

重置数据：

```bash
npm run seed           # 只补齐空集合
node src/db/seed.js --force   # 覆盖全部业务数据
```

> 删除 `data/` 目录后重新启动，也会自动重新导种。

## 四、自测

```bash
npm run smoke
```

脚本会用独立端口（3999）和独立数据目录启动一份服务，覆盖 101 项断言：鉴权、首页、技能/需求、搜索、收藏、会话消息、需求申请与状态流转、技能增删改、项目组队、通知、评价（含四项维度、总评均值、待评价清单）、资料更新、文件上传、退出登录令牌失效、404 结构。结束时自动清理测试数据。

内容治理另有一份独立脚本，同样使用系统临时目录隔离数据、不触碰 `backend/data`：

```bash
node scripts/smoke-moderation.mjs
```

覆盖 22 项断言：提交举报、重复举报与自举报拦截、后台举报列表与状态流转、下架被举报内容、设置 / 提前解除功能限制、`40301` 写接口拦截、删除评价与评分重算、内容管理读取 `REVIEW`。

## 五、统一约定

### 响应结构

```json
{ "code": 0, "message": "ok", "data": {}, "requestId": "req_xxx" }
```

### 错误码

| code | HTTP | 含义 |
| --- | --- | --- |
| 0 | 200/201 | 成功 |
| 40000 | 400 | 参数错误 / JSON 格式错误 |
| 40100 | 401 | 未登录或 token 失效 |
| 40101 | 401 | 账号或密码错误 |
| 40300 | 403 | 无权限（非创建者、非成员等） |
| 40301 | 403 | 账号功能受限（发言 / 合作 / 发布被限制，见第七节） |
| 40400 | 404 | 资源不存在 |
| 40901 | 409 | 重复操作（重复收藏、重复申请、重复评价） |
| 40902 | 409 | 状态不允许（已关闭、已满员、已完成） |
| 42200 | 422 | 业务校验失败 |
| 42900 | 429 | 请求过于频繁 |
| 50000 | 500 | 服务端错误 |

### 其他

- 字段 camelCase；时间 ISO 8601 UTC；金额单位为分（`*Fen`）。
- 列表统一 `{ items, page, pageSize, total, hasMore }`。
- 鉴权：`Authorization: Bearer <accessToken>`，默认 24 小时有效，退出登录会撤销令牌。
- 上传：`multipart/form-data`，字段名 `file`，默认上限 5MB，允许 jpg/png/webp/gif/pdf/txt。

## 六、与前端联调

1. 启动后端：`npm start`（默认 3000）。
2. 前端 `.env` 中配置 `VITE_API_BASE_URL=http://localhost:3000/api`（已提供）。
3. 启动前端：`npm run dev`（默认 5173）。
4. CORS 已放行 `5173` / `4173`，可在 `.env` 的 `CORS_ORIGINS` 中追加。

前端在接口不可用时会自动回退到本地 mock 数据，页面仍可演示；登录页在离线时仍接受演示账号 `student001 / 123456`。

## 七、管理后台

后台与学生端是两套账号体系：管理员存在 `admins` 集合，登录后拿到的令牌带 `role=ADMIN`，学生令牌没有这个字段，互相进不去对方的接口。前端入口 `/admin/login`，与学生端共用同一份静态资源。

### 初始账号

`admins` 为空时，启动会创建一次初始管理员并打印到控制台：

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| `ADMIN_INIT_ACCOUNT` | `admin` | 初始管理员账号 |
| `ADMIN_INIT_PASSWORD` | `SkillLink@2026` | 初始密码，**上线后必须立即修改** |

账号一旦创建，再改这两个环境变量不会生效（避免误重置线上密码），改密码请走后台「改密码」。

### 接口

前缀 `/api/admin`，除登录外都需要 `Authorization: Bearer <管理员令牌>`。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/auth/login` | 管理员登录，返回 8 小时有效的令牌 |
| GET | `/auth/me` | 回验当前管理员（刷新页面时用） |
| POST | `/auth/logout` | 撤销当前令牌 |
| PATCH | `/auth/password` | 修改自己的密码（需当前密码） |
| GET | `/stats` | 概览：用户 / 技能 / 需求 / 项目计数、最近注册、最近日志 |
| GET | `/users` | 用户列表，支持 `keyword`、`status`、`page`、`pageSize` |
| GET | `/users/:id` | 用户详情：资料、密码摘要片段、名下内容清单 |
| PATCH | `/users/:id/password` | 重置用户密码（6-32 位，不记录明文） |
| DELETE | `/users/:id` | 彻底删除账号，body 需 `{ "confirmAccount": "账号名" }` |
| POST | `/users/:id/purge-content` | 清空该用户内容，保留账号 |
| GET | `/content` | 内容总览，`type` 取 `SKILL` / `DEMAND` / `PROJECT` / `REVIEW` |
| DELETE | `/content/:type/:id` | 删除单条内容及其子记录；`REVIEW` 走软删 |
| GET | `/users/:id/reviews` | 按用户查看其发出的评价记录（分页） |
| GET | `/users/:id/restrictions` | 查看该账号当前生效的功能限制 |
| GET | `/reviews` | 评价记录列表，支持 `userId`、`keyword`、分页 |
| DELETE | `/reviews/:id` | 删除某条评价（软删 + 重算评分） |
| GET | `/reports` | 举报列表，支持 `status`、`targetType`、`keyword`、分页 |
| GET | `/reports/:id` | 举报详情 |
| PATCH | `/reports/:id` | 处理举报：`REVIEWING` / `RESOLVE` / `REJECT`，可附 `note` |
| POST | `/reports/:id/remove-target` | 核实后下架被举报内容，举报自动置为已处理 |
| GET | `/bans` | 功能限制记录，`status` 取 `ACTIVE` / `EXPIRED` / `LIFTED` |
| POST | `/bans` | 设置限制：`{ userId, capabilities, expiresAt, reason }` |
| POST | `/bans/lift-user` | 按用户提前解除：`{ userId, note }` |
| POST | `/bans/:id/lift` | 提前解除某条记录：`{ note }` |
| GET | `/logs` | 后台操作日志，分页 |

学生端另有 `POST /api/reports`、`GET /api/reports/mine`、`GET /api/me/restrictions`，完整字段与约束见 `API.md` 第 13 节。

### 删除与密码的处理方式

- **密码不可逆**：库里是 bcrypt 单向哈希，后台只展示 `$2b$10$WjIr…` 这样的前 12 位片段，用来证明「确实加密了」；忘记密码只能重置，任何人（包括管理员）都拿不到明文。
- **彻底删除**：先把要删的行按集合写成 JSON 落到 `backend/backups/admin-<动作>-<时间戳>/`，备份成功后才真删；备份失败直接中止。删除账号会级联清理资料、技能、作品、需求、申请、项目、角色、成员、会话、消息、收藏、评价、通知、认证、举报、功能限制等 20 个集合。
- **二次确认**：删除账号要求请求体里的 `confirmAccount` 与账号名一致，前端则要求手动把账号名打一遍。
- **评价删除采用软删**：置 `status = HIDDEN` + `deletedAt`，不物理删除。唯一性检查不区分状态，硬删会让用户重复评价同一合作；删除后自动重算被评价人的总评与维度均分。
- **功能限制不是停用账号**：`userBans` 集合按 `SPEAK` / `COOPERATE` / `PUBLISH` 三个维度拦写接口（返回 `40301`），用户仍能登录与浏览；每条限制可单独设置 `expiresAt`，留空为永久，到期读时判定，支持提前解除。
- **操作留痕**：登录、改密码、重置用户密码、删账号、清空内容、删内容、删评价、处理举报、下架内容、设置 / 解除功能限制都会写 `adminLogs`，记录管理员、对象、IP 与时间；不记录浏览行为。

## 八、生产部署（Windows 服务器）

完整步骤见 [`../deploy/windows/README.md`](../deploy/windows/README.md)。核心是三步：

1. 前端构建一次：`cd frontend && npm run build`；
2. `backend/.env` 设置 `NODE_ENV=production`、`PORT=80`、`SERVE_FRONTEND=true`、随机 `JWT_SECRET`，数据目录用绝对路径；
3. 用 NSSM 把 `node src/server.js` 注册成 Windows 服务（`deploy/windows/install-service.cmd`）。

此时一个进程同时对外提供页面、`/api` 与 `/uploads`，不需要 Nginx。

与本机开发的差异：

| 配置 | 本地开发 | 服务器 |
| --- | --- | --- |
| `PORT` | 3000 | 80 |
| `SERVE_FRONTEND` | false | true |
| `CORS_ORIGINS` | localhost:5173 等 | 留空（同源） |
| `TRUST_PROXY` | 1 | 0（直连）；加 Caddy/Nginx 后改 1 |
| 前端接口地址 | `http://localhost:3000/api` | 同源 `/api` |

生产模式启动前会做硬性检查：`JWT_SECRET` 仍为默认值、或 `FRONTEND_DIST/index.html` 不存在时，服务直接退出并说明原因。

安全响应头（`X-Content-Type-Options`、`X-Frame-Options`、`Referrer-Policy`、`Permissions-Policy`）已默认开启；`assets/` 带 hash 的文件长缓存一年，`index.html` 不缓存。

## 九、常见问题

**端口被占用**：修改 `.env` 的 `PORT`，或关闭占用进程。

**登录返回 40101**：确认使用种子账号；`npm run seed --force` 会重置用户密码哈希。

**前端提示"无法连接后端服务"**：检查后端是否启动、`VITE_API_BASE_URL` 是否正确、浏览器控制台是否有 CORS 报错。

**修改了枚举或种子但页面没变化**：种子只在集合为空时导入，改动种子后执行 `npm run seed --force`。

**上传文件 404**：确认 `uploads/` 目录存在（启动时自动创建），访问路径为 `/uploads/<filename>`。
