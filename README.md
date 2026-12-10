# SkillLink

校园技能互助社区：技能展示、需求匹配与项目组队。

## 技术栈

**前端**

- React 18
- Vite 6
- React Router 6
- Lucide React（图标）
- 原生 CSS（不依赖 UI 组件库）
- @fontsource/inter（字体）

**后端**

- Node.js 18+
- Express 4
- JSON Web Token（jsonwebtoken，HS256 签名鉴权）
- bcryptjs（密码哈希）
- multer（文件上传）
- cors、dotenv

**数据存储**

- JSON 文件数据库，自实现 jsonStore：内存缓存、写队列、原子落盘

**架构**

- MVC 分层：routes → controllers → services → repositories → jsonStore
- 统一响应结构 `{ code, message, data, requestId }`

**部署**

- 阿里云 ECS + Windows Server
- NSSM 将 Node 进程注册为 Windows 服务
- Nginx / Caddy 反向代理（仓库内附示例配置）

**工程工具链**

- ES Modules
- npm / pnpm
- Vite 构建
