# SkillLink 上云部署（Windows 单进程 + NSSM）

目标：把前端与后端一起部署到 **Win10 云服务器**，通过 `http://公网IP` 直接访问，后续换域名 + HTTPS 时只需在前面加一层 Caddy。

```
浏览器 ──HTTP:80──▶  SkillLink.exe 服务（Node，NSSM 托管）
                       ├─ /            前端 dist（Express 静态托管）
                       ├─ /api/*       JSON 接口
                       └─ /uploads/*   上传文件
```

没有 Nginx、没有 systemd：Win10 上用一个 Node 进程同时提供页面与接口，再用 NSSM 注册成开机自启的 Windows 服务，这是 Windows 上组件最少、最稳的做法。

> 说明：Win10 属于客户端系统，微软不建议作为服务器长期使用（连接数与会话有许可限制）。课程演示、少量并发完全够用；如果以后要正式运营，建议换成 Windows Server 或 Ubuntu。

> 想**在自己电脑上双击就部署到服务器**（不用登录远程桌面）？见 [`../push/README.md`](../push/README.md)，它会把源码推送到服务器并自动调用本文第 0 节之后的一键脚本。

---

## 一键部署（推荐）

如果不想一步步敲命令，用 `deploy-all.cmd`：

1. 把整个项目解压到服务器任意位置（例如 `C:\Users\Administrator\Desktop\SkillLink`）。
2. 进入 `deploy\windows\`，**右键 `deploy-all.cmd` → 以管理员身份运行**（双击也会自动申请提权）。
3. 按提示回车即可：默认部署到 `C:\SkillLink`、监听 80 端口。
4. 完成后浏览器打开提示的地址；脚本会在桌面创建「SkillLink 一键更新部署」快捷方式，以后更新直接双击它。

它会自动完成：检查 Node → 复制文件（排除 `node_modules/dist/data/uploads/.env`）→ 装后端生产依赖 → 构建前端 → 生成生产 `.env`（随机 `JWT_SECRET`）→ 下载 NSSM（若缺）→ 注册/更新服务 → 放行防火墙 → 健康检查 → 打开访问地址提示。

### 关于你的 IIS 站点

- 脚本**硬性拒绝**写入 `C:\inetpub\wwwroot`、`C:\inetpub`、`C:\Windows`、`C:\Program Files`、`C:\ProgramData`，命中就直接终止并提示。
- 不修改 IIS 站点、应用程序池或 `web.config`，你的个人网站保持原样。
- 如果 80 端口已被 IIS 占用，脚本会检测到并报错提示，此时换端口即可：

  ```powershell
  deploy-all.cmd -Port 8080
  ```

  然后到云控制台安全组放行 **TCP 8080**，访问 `http://公网IP:8080`。

### 常用参数

| 参数 | 说明 |
| --- | --- |
| `-TargetPath D:\apps\SkillLink` | 部署到别的目录（默认 `C:\SkillLink`） |
| `-Port 8080` | 换端口（默认 80） |
| `-ServiceName SkillLink` | 换 Windows 服务名 |
| `-DryRun` | 试运行：只检查与打印，不写文件、不装服务 |
| `-NoPrompt` | 不询问输入，全部用参数值（适合无人值守） |
| `-NoShortcut` | 不在桌面创建快捷方式 |

### 重复运行 = 更新部署

- 会先停服务、覆盖代码、重建前端、再启动；
- 已有 `backend\.env` 的 `JWT_SECRET` 会保留（已签发的登录态不会失效）；
- `data`、`uploads` 不会被删除或覆盖；
- 只想验证流程不落地文件时先跑：`deploy-all.cmd -DryRun`。

### 部署失败怎么办

脚本失败时会打印 `backend\logs\service-error.log` 最后 20 行。最常见三类：

1. 端口被占用（IIS / 其他程序）→ 换 `-Port`；
2. 未装 Node 或版本过低 → 装 LTS 后重开终端；
3. NSSM 下载失败（服务器无外网）→ 手动把 `nssm.exe` 放到 `<部署目录>\tools\nssm.exe` 再运行。

---

## 0. 前置准备

| 项目 | 说明 |
| --- | --- |
| 服务器 | Win10 镜像，能远程桌面登录，已拿到公网 IP |
| 云安全组 | 放行入站 **TCP 80**（以后上 HTTPS 再加 443） |
| Node.js | LTS 版本（20 或 22），安装包 `.msi` |
| NSSM | 把 Node 注册成 Windows 服务的小工具 |
| 代码 | 本项目整个目录（含 `backend` 与 `frontend`） |

建议把项目放在 `C:\SkillLink`，下文以该路径为例；放别处只需把命令里的路径改掉。

### 只有一块 C 盘时

单盘部署完全可行，注意四点：

1. **不要放在 `C:\Program Files`**：该目录有 UAC 与权限限制，Node 写 `data` / `uploads` 容易被拦。用 `C:\SkillLink` 这类根目录普通文件夹。
2. **留够空间**：`node_modules` 约 200–300MB，`data` 与 `uploads` 会随使用增长。定期看剩余空间：

   ```powershell
   Get-PSDrive C | Select-Object Used,Free
   ```

   建议至少保留 10GB 余量；系统盘过满会让 Windows 更新与日志写入异常。
3. **同盘备份不防盘损**：`backup.cmd` 生成的 zip 在 `C:\SkillLink\backups`，只能防误删与升级回滚。建议每周把 zip 下载到自己电脑，或在云控制台开启系统盘快照。
4. **可选：给上传目录加杀毒排除**，避免大文件上传被实时扫描拖慢（管理员 PowerShell）：

   ```powershell
   Add-MpPreference -ExclusionPath "C:\SkillLink\uploads"
   ```

   仅在确认该目录只存放用户上传的普通文件时使用。

---

## 1. 放行端口

1. 在云厂商控制台 → 安全组 → 添加入站规则：协议 TCP，端口 80，来源 `0.0.0.0/0`。
2. 登录服务器后，用管理员身份运行 `deploy\windows\firewall.cmd`，放行 Windows 自带防火墙。

验证方式：部署完成后在**自己电脑**浏览器打开 `http://公网IP`。

---

## 2. 安装 Node.js

到 nodejs.org 下载 LTS 的 Windows 安装包，一路默认安装即可。安装后在 PowerShell 里确认：

```powershell
node -v
npm -v
```

> Windows 上如果 `npm` 报"禁止运行脚本"，改用 `npm.cmd`，或执行
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`。

---

## 3. 上传代码

任选一种：

- **远程桌面复制**：把项目 zip 拖进服务器，解压到 `C:\SkillLink`。
- **Git**（服务器装了 Git 时）：`git clone <仓库地址> C:\SkillLink`。

上传后确认这三个文件存在：

```
C:\SkillLink\backend\package.json
C:\SkillLink\frontend\package.json
C:\SkillLink\deploy\windows\install-service.cmd
```

> `data\` 与 `uploads\` 目录不需要手动创建，首次启动会自动生成。迁移旧数据时把这两个目录一起复制过来即可。

---

## 4. 安装依赖并构建前端

在服务器上打开 PowerShell：

```powershell
cd C:\SkillLink\backend
npm.cmd install --omit=dev

cd C:\SkillLink\frontend
npm.cmd install
npm.cmd run build
```

构建成功后应存在 `C:\SkillLink\frontend\dist\index.html`。

> 前端构建产物默认请求同源 `/api`（见 `.env.production`），不需要配置服务器 IP。

---

## 5. 写生产环境配置

复制模板：

```powershell
copy C:\SkillLink\deploy\windows\skilllink.env.example C:\SkillLink\backend\.env
notepad C:\SkillLink\backend\.env
```

需要改的项：

```ini
PORT=80
NODE_ENV=production

# 必须换成随机值，否则服务拒绝启动
JWT_SECRET=把这里换成随机长字符串
JWT_EXPIRES_IN=24h

CORS_ORIGINS=

DATA_DIR=C:\SkillLink\data
UPLOAD_DIR=C:\SkillLink\uploads

SEED_ON_START=true
SERVE_FRONTEND=true
FRONTEND_DIST=C:\SkillLink\frontend\dist

PUBLIC_ORIGIN=http://你的公网IP
TRUST_PROXY=0
```

生成随机 `JWT_SECRET`（PowerShell）：

```powershell
[Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }))
```

把输出整行粘贴到 `JWT_SECRET=` 后面。

> 生产模式下如果 `JWT_SECRET` 还是模板里的占位值，服务会直接退出并提示原因——这是有意的保护。

---

## 6. 安装 NSSM 并注册服务

1. 下载 NSSM（nssm.cc），解压后把 `win64` 目录加入系统 `PATH`，或在解压目录里执行脚本。
2. 以**管理员身份**运行：

```bat
C:\SkillLink\deploy\windows\install-service.cmd
```

脚本会做这些事：检查 Node / NSSM / 构建产物 → 创建 `backend\logs` → 注册服务 `SkillLink` → 设置为开机自启 → 立即启动 → 日志重定向到 `backend\logs\service-out.log`。

确认状态：

```powershell
nssm status SkillLink
# SERVICE_RUNNING
```

也可以打开「服务」管理器看到名为 **SkillLink** 的服务。

---

## 7. 验证

在服务器上：

```powershell
Invoke-WebRequest http://localhost/api/health -UseBasicParsing | Select-Object -Expand Content
```

在自己电脑上：

1. 打开 `http://公网IP`，应看到首页（6 个分类、4 张技能卡、3 条需求）。
2. 登录 `student001` / `123456`，Header 显示"小林同学"。
3. 搜索 `Unity`，应出现 1 条技能 + 1 条需求。
4. 点开技能卡 → 收藏 / 发起合作应提示成功。

如果页面打不开，按下一节的顺序排查。

---

## 8. 日志与排错

| 现象 | 检查 |
| --- | --- |
| 浏览器打不开 | 安全组 80 是否放行、`firewall.cmd` 是否执行、服务是否 `SERVICE_RUNNING` |
| 启动即退出 | 看 `backend\logs\service-error.log`，常见是 `JWT_SECRET` 占位、端口被占用、dist 不存在 |
| 页面能开但数据空白 | 浏览器 F12 → Network 看 `/api/home`；若 404 说明 `SERVE_FRONTEND` 与构建产物路径不对 |
| 登录提示无法连接后端 | 前端构建时可能带了旧的接口地址，重新 `npm.cmd run build` |
| 上传后 404 | `UPLOAD_DIR` 是否可写，服务是否以 LocalSystem 运行 |
| NSSM 自动下载失败（503） | nssm.cc 的 HTTPS 常被 Cloudflare 拦截，脚本会自动回退到 `http://`；仍失败则手动把 `nssm.exe` 放到 `<部署目录>\tools\`，或让脚本改用 Windows 原生服务 |
| 端口 80 被占用 | `netstat -ano \| findstr :80`，Windows 上常见是 IIS 或 Web 部署代理 |
| 页面白屏、静态资源 500 | 多为跨域策略误拦。确认 `backend\.env` 的 `CORS_ORIGINS` 留空（同源部署），改完必须重启服务 |

### 页面白屏怎么定位

不要靠猜，直接拿浏览器控制台错误：

```powershell
# 1. 关闭所有 Edge 窗口，然后带调试端口启动
& "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --remote-debugging-port=9222 --user-data-dir=C:\Temp\edge-cdp http://localhost/

# 2. 另开一个窗口运行诊断脚本（会打印页面标题、根节点大小、控制台与网络错误）
cd C:\SkillLink\backend
$env:TARGET_URL_PART="localhost"
node scripts/check-page.mjs
```

`rootHtmlLength` 为 0 基本就是脚本加载失败；配合 `--- errors ---` 里的具体 URL 与状态码定位是路径、MIME 还是跨域问题。

查看实时日志：

```powershell
Get-Content C:\SkillLink\backend\logs\service-out.log -Wait -Tail 50
```

手动前台启动（不注册服务，方便看报错）：

```powershell
cd C:\SkillLink\backend
$env:NODE_ENV="production"
node src/server.js
```

---

## 9. 日常运维

### 更新代码

```bat
C:\SkillLink\deploy\windows\update-service.cmd
```

流程：停服务 → `git pull`（无 git 仓库则跳过，需手动覆盖文件）→ 装后端生产依赖 → 装前端依赖并构建 → 启服务。

### 备份数据

```bat
C:\SkillLink\deploy\windows\backup.cmd
```

把 `backend\data` 与 `backend\uploads` 打包到 `backups\skilllink-时间.zip`，自动只保留最近 7 份。建议在「任务计划程序」里设置每天执行一次。

> JSON 数据库是全量文件写入，备份时最好先停服务，或至少避开写入高峰。

### 回滚

1. `nssm stop SkillLink`
2. 用上一版代码覆盖目录（或 `git checkout <上一个版本>`）
3. 从 `backups\` 解压对应的 `data` / `uploads`
4. `nssm start SkillLink`

### 修改演示账号密码

当前版本已开放注册（`POST /api/auth/register`），但没有改密接口。上线演示前建议至少改掉 `data\users.json` 里的 `passwordHash`：

```powershell
cd C:\SkillLink\backend
node -e "const b=require('bcryptjs');b.hash('你的新密码',10).then(h=>console.log(h))"
```

把输出的哈希替换到对应账号的 `passwordHash` 字段，然后重启服务。

---

## 10. 换域名 + HTTPS

拿到域名后：

1. 域名 DNS 添加 A 记录，指向服务器公网 IP。
2. 云安全组再放行 **TCP 443**。
3. 修改 `backend\.env`：

```ini
PORT=3000
PUBLIC_ORIGIN=https://你的域名
TRUST_PROXY=1
```

4. 重启服务：`nssm restart SkillLink`。
5. 安装 Caddy（Windows 单文件 exe），把 `deploy\windows\Caddyfile.example` 复制为 `C:\SkillLink\Caddyfile`，把域名改成你的域名。
6. 运行 `caddy run --config C:\SkillLink\Caddyfile`，首次会自动申请证书；确认可用后再注册成服务（`caddy start` 或 sc.exe）。
7. 浏览器访问 `https://你的域名`，确认登录、上传都正常。

> 为什么 Caddy 而不是 Nginx：Windows 上 Caddy 是单文件、自动续期证书，配置只有三行，最省心。若坚持 Nginx，参考同目录 `nginx.conf.example`（需要把 `SERVE_FRONTEND` 改为 `false`）。

---

## 11. 上线前安全检查清单

- [ ] `JWT_SECRET` 已换成随机长字符串（不是模板值）
- [ ] `NODE_ENV=production`
- [ ] `CORS_ORIGINS` 为空（同源部署）
- [ ] 演示账号密码已修改，或只在内网演示
- [ ] `data\` 与 `uploads\` 已纳入定期备份
- [ ] 云安全组只开放必要端口（80/443，不要开放 22/3389 给所有人）
- [ ] 尽快上 HTTPS：HTTP 下登录密码是明文传输
- [ ] 服务日志目录定期清理或轮转（NSSM 已按 10MB 轮转）

---

## 12. 本地开发入口（保持不变）

日常开发不需要这套服务配置，两种方式任选：

```bat
rem 方式一：一键起前后端（两个窗口）
C:\SkillLink\start-local.cmd
```

```powershell
# 方式二：手动两个窗口
cd backend;        npm.cmd start      # API  http://localhost:3000
cd frontend;    npm.cmd run dev     # 页面 http://localhost:5173
```

本地默认通过 `.env` / `.env.development` 连接 `http://localhost:3000/api`；后端不在线时前端自动回退本地 mock 数据。

回归测试仍在本地跑：

```powershell
cd backend
npm.cmd run smoke      # 81 项端到端断言
```
