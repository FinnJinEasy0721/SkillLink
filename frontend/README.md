# SkillLink · 校园技能互助平台

面向大学生的技能展示、需求匹配与项目组队平台。本版本完成**首页**、**登录页**与**注册页**的高保真前端，并补充了统一导航、模拟搜索、详情弹窗与基础交互。

> 技术栈：React 18 + Vite 6 + 原生 CSS + Lucide React  
> 数据来源：默认连接 `../backend` 的 Node API；后端未启动时自动回退到本地 `mockData.js`，页面仍可正常演示。

## 快速运行

需要同时运行后端与前端，两个终端分别执行：

```bash
# 终端 1：后端（端口 3000）
cd ../backend
npm install
npm start

# 终端 2：前端（端口 5173）
cd frontend
npm install
npm run dev
```

浏览器打开 `http://localhost:5173`。

如果本机没有 pnpm，也可以用 pnpm：`pnpm install` / `pnpm dev`。

生产构建：

```bash
npm run build
npm run preview
```

> 只想看页面、不启动后端也可以：前端会在 12 秒超时后自动降级到本地 mock 数据，登录页仍接受演示账号。

也可以在项目根目录双击 `start-local.cmd`，它会打开两个窗口分别启动后端与前端。

## 生产构建与部署

```bash
npm run build
```

产物在 `dist/`，接口地址由 `.env.production` 决定，默认同源 `/api`。部署时把 `dist/` 交给后端托管（`SERVE_FRONTEND=true`），或用 Nginx/Caddy 指向该目录并反代 `/api`。

- 本地开发：`.env.development` → `http://localhost:3000/api`
- 生产构建：`.env.production` → `/api`（同源，无跨域）
- 前后端分离部署时才需要在这里填完整地址

上云完整步骤见 [`../deploy/windows/README.md`](../deploy/windows/README.md)。

## 演示账号

- 账号：`student001`
- 密码：`123456`

登录页不展示演示账号提示，改为隐藏入口：连续点击标题「欢迎回来」5 次（相邻两次间隔不超过 2 秒）自动填入上述账号并提示一次。连接后端时走真实 `POST /api/auth/login`，令牌保存在 `localStorage`；后端不可用时回退到本地校验（同样只接受上述演示账号）。

管理后台是另一套账号：`admin` / `SkillLink@2026`（首次启动自动创建，上线后请立即修改）。入口 `/admin/login`，学生账号登录不进去。

## 后端接口接入

### 配置

`.env`（已提供，`.env.example` 为模板）：

```bash
VITE_API_BASE_URL=http://localhost:3000/api
```

### 分层

```
src/api/
├─ http.js           fetch 封装：Bearer token、统一解包、超时、离线判定
├─ auth.js           登录 / 当前用户 / 退出
├─ home.js           首页聚合
├─ skills.js         技能列表与详情、增删改
├─ demands.js        需求列表与详情、申请、状态流转
├─ search.js         聚合搜索
├─ favorites.js      收藏（含 toggleFavorite）
├─ conversations.js  会话与消息
├─ projects.js       项目组队
├─ notifications.js  通知
├─ reviews.js        评价
├─ reports.js        举报、我的举报记录、我的功能限制状态
├─ users.js          个人主页与我的数据
├─ uploads.js        附件上传
├─ adapters.js       接口 DTO -> 组件视图模型（枚举翻译、文案格式化）
└─ index.js          统一出口
```

`adapters.js` 是接入的关键：后端返回语义枚举（如 `AVAILABLE`），适配层把它翻译成组件一直使用的中文字段（`可合作` / `available`），因此卡片、弹窗的 UI 结构与样式不需要改动。

### 接入点

| 位置 | 当前实现 |
| --- | --- |
| `context/AuthContext.jsx` | token 持久化、`/auth/me` 恢复登录态、离线降级 |
| `pages/LoginPage.jsx` | `POST /api/auth/login`，错误直接展示后端 `message` |
| `pages/HomePage.jsx` | `GET /api/home` 取分类/技能/需求，失败回退 mock |
| `components/SearchResultsModal.jsx` | `GET /api/search` 结果；离线时保留本地过滤 |
| `components/SkillDetailModal.jsx` | 详情接口补全长描述与作品；收藏、发起合作走接口 |
| `components/DemandDetailModal.jsx` | 详情接口补全要求；收藏、响应需求走接口 |

### 离线降级行为

- 首页、搜索、详情：接口失败自动使用本地 mock 数据，控制台会打印降级原因。
- 登录：网络类错误时回退本地演示账号校验；账号密码类错误仍提示后端返回的文案。
- 收藏 / 发起合作 / 响应需求：离线演示数据会提示“启动后端后即可操作”，不会伪造成功。
- 页面底部/弹窗不会出现错误弹窗轰炸，失败信息统一走 Toast。

## 页面与路由

| 页面 | 路由 | 说明 |
| --- | --- | --- |
| 首页 | `/` | Header、Hero、分类、推荐技能、最新需求、Footer |
| 登录页 | `/login` | 560px 品牌区 + 880px 表单区，左右分栏 |
| 注册页 | `/register` | 账号 / 昵称 / 学校 / 专业 / 密码表单，注册成功即登录 |
| 个人主页 | `/me`、`/users/:id` | 资料横幅 + Tab（技能 / 需求 / 收藏 / 申请 / 评价 / 我的举报）；自己可编辑资料、管理技能与需求，他人主页只读；他人主页可举报主页资料与账号，账号受限时显示限制提示条 |
| 合作消息 | `/messages`、`/messages/:id` | 会话列表 + 聊天：文字与图片消息、未读数、进入自动已读、每 8 秒轮询；桌面双栏、手机单栏 |
| 项目组队 | `/projects`、`/projects/:id` | 项目列表 + 详情弹窗：角色招募、申请审核、成员管理、标记完成 |
| 协议页面 | `/terms`、`/privacy` | 用户协议 / 隐私政策独立整页，桌面带 sticky 目录；登录注册页另有点击即开的页内弹窗 |
| 管理后台 | `/admin/login`、`/admin`、`/admin/users`、`/admin/users/:id`、`/admin/content`、`/admin/reports`、`/admin/bans`、`/admin/logs` | 独立管理员账号与令牌；概览、用户管理、用户详情（重置密码 / 删内容 / 删评价 / 功能限制 / 删账号）、内容总览、举报管理、功能限制、操作日志 |
| 404 | 任意未知路径 | 品牌化兜底页 |

## 已实现的交互

- 顶部导航：首页 / 技能大厅 / 需求大厅平滑滚动；项目组队显示占位提示
- 首页登录 / 注册按钮跳转对应页面
- Hero 搜索框支持输入、回车或点击搜索，展示分组搜索结果
- 搜索无结果时展示空状态与推荐关键词
- 6 个技能分类支持点击选中 / 取消选中，选中后按分类筛选技能列表（接口模式走 `/skills?categoryCode=`，离线模式本地过滤）
- 4 张技能卡片点击打开技能详情弹窗
- 3 张需求卡片点击打开需求详情弹窗
- 技能 / 需求弹窗支持 Esc 关闭、遮罩关闭、焦点约束和移动端滚动
- 登录表单支持空值校验、错误账号提示、密码显示 / 隐藏、记住账号
- 登录成功写入 localStorage，首页 Header 显示登录用户，可退出登录
- 未登录点击“发布我的技能 / 发起合作 / 响应需求”会跳转登录并回跳
- 移动端菜单、底部安全区、移动端详情底部抽屉
- 个人主页：编辑资料与上传头像、新增 / 编辑 / 下架技能、发布 / 编辑 / 关闭需求、取消收藏、撤回申请、查看评分与评价；`/me` 需登录，`/users/:id` 他人主页只读
- 举报与功能限制：技能 / 需求 / 项目 / 评价 / 他人主页均可发起举报（理由多选、最多 3 项，可填补充说明），个人中心「我的举报」查看处理进度；后台按「发言 / 合作 / 发布」维度限制账号后，对应写接口返回 `40301`，个人中心顶部显示限制项与解除时间
- 合作消息：Header 账号菜单「合作消息」进入，与同学私聊（文字 / 图片、未读数、自动已读、8 秒轮询）；技能详情「发起合作」与需求详情「私聊」都会直接打开会话
- 详情弹窗的收藏按钮会读取真实收藏状态，已收藏显示实心图标与「已收藏」
- 所有主要按钮、卡片、链接具备 Hover / Focus 状态

## 设计基准

- 桌面基准：1440 × 900
- 页面容器：1280px，桌面左右留白 80px
- Header：64px
- 卡片圆角 14–16px，按钮圆角 8px
- 输入框高度 44px，登录表单宽度 420px
- 主色 `#3978F6`，悬停 `#2865DC`，辅助紫 `#8067E8`
- 页面背景 `#F7F8FC`，卡片白色，主文字 `#202A3B`，次文字 `#7A8497`，边框 `#E9ECF2`
- 分类区 6 列，技能区 4 列，需求区 3 列（桌面）

完整视觉规范见项目中的 `../docs/design/UI_DESIGN_SPEC.md`；当前页面的实际色彩以本 README 的“设计基准”为准。页面截图见 `../screenshots/`。

## 目录结构

```
skilllink-web/
├─ index.html
├─ package.json
├─ vite.config.js
├─ .env / .env.example      后端地址配置
├─ scripts/
│  └─ verify-adapters.mjs   适配层校验（需后端已启动）
├─ src/
│  ├─ App.jsx
│  ├─ main.jsx
│  ├─ api/                  接口层（见上一节）
│  ├─ utils/
│  │  ├─ enumMaps.js        后端枚举 -> 中文文案与样式键
│  │  └─ format.js          相对时间、截止日期、评分、金额格式化
│  ├─ components/
│  │  ├─ Header.jsx
│  │  ├─ Hero.jsx
│  │  ├─ CampusScene.jsx
│  │  ├─ Categories.jsx
│  │  ├─ SectionHead.jsx
│  │  ├─ SkillCard.jsx
│  │  ├─ DemandCard.jsx
│  │  ├─ SearchResultsModal.jsx
│  │  ├─ SkillDetailModal.jsx
│  │  ├─ DemandDetailModal.jsx
│  │  ├─ Footer.jsx
│  │  ├─ Logo.jsx
│  │  ├─ Avatar.jsx
│  │  └─ Modal.jsx
│  ├─ context/
│  │  ├─ AuthContext.jsx
│  │  └─ ToastContext.jsx
│  ├─ data/
│  │  └─ mockData.js        离线降级数据
│  ├─ pages/
│  │  ├─ HomePage.jsx
│  │  ├─ LoginPage.jsx
│  │  ├─ RegisterPage.jsx
│  │  └─ NotFoundPage.jsx
│  └─ styles/
│     ├─ global.css
│     ├─ home.css
│     └─ auth.css
└─ public/
```

## 验证记录

- `npm run build` 通过（Vite 6，1627 modules）
- 适配层校验 `node scripts/verify-adapters.mjs` 全部通过：分类 6 条、技能 4 条、需求 3 条，字段与卡片一致，技能顺序为 小林同学 / Mia / 阿杰 / 小周
- 后端 `npm run smoke` 81 项断言全部通过
- 1440、390 视口无横向滚动（静态样式未改动）
- 首页 6 个分类、4 张技能卡、3 张需求卡渲染正常
- 分类选中、技能 / 需求详情、搜索、登录、退出、注册跳转均可操作
- 登录空值、错误密码、密码显隐已验证

## 备注

首页 Hero 高度按内容自适应（桌面约 332px），以保证标题、搜索、双按钮与插画在同一视觉区域内完整呈现；在 Axure 还原时建议以浏览器实测和 `screenshots/` 中的截图为准。
