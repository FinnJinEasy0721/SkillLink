# 本地一键部署（deploy.cmd / WinRM）

在你的电脑上双击一下，就把源码推到服务器、在服务器上构建并重启服务，全程不用登录远程桌面。

```
本地电脑                                   云服务器（Win10）
┌────────────────────────┐   WinRM 5985   ┌──────────────────────────┐
│ deploy.cmd                │ ────────────▶ │ 解压到临时目录            │
│ 打包源码（排除依赖/数据）│               │ 调 deploy-all.ps1         │
│ 上传 zip                │               │ 装依赖→构建→写配置→重启服务│
└────────────────────────┘                └──────────────────────────┘
                                                     │
                                             http://公网IP(:端口)
```

---

## 一、服务器上做一次准备（只做一次）

1. 远程桌面登录服务器，把项目里的 `deploy\windows\enable-winrm.ps1` 复制过去。
2. 管理员 PowerShell 执行：

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\enable-winrm.ps1 -AllowFromIp 你的本地公网IP
   ```

   它会启用 WinRM、创建只允许该 IP 的 5985 防火墙规则、设置 `LocalAccountTokenFilterPolicy=1`（远程管理员才能注册服务），并自检。**不会碰 IIS 与 `C:\inetpub\wwwroot`。**

3. 云控制台安全组放行 **TCP 5985**，来源同样填你的本地公网 IP。

> 不想限制 IP 就省略 `-AllowFromIp`（等于任意来源），但不建议长期这样。

## 二、本地首次运行

双击项目根目录的 **`deploy.cmd`**（或在 `deploy\push` 下运行 `deploy-remote.cmd`）。

需要填写：

| 提示 | 说明 |
| --- | --- |
| 服务器公网 IP 或域名 | 例如 `1.2.3.4` |
| 服务器部署目录 | 回车用默认 `C:\SkillLink` |
| 服务端口 | 回车用默认 `80`；被 IIS 占用就填 `8080` |
| 服务器密码 | 服务器管理员账号密码 |
| 是否保存凭据 | 选 `y` 会用 Windows DPAPI 加密保存在本机 |

保存后，下次双击就直接跑，不再问密码。删除凭据：

```powershell
deploy-remote.cmd -Forget
```

## 三、之后每次更新

双击桌面上的 **「deploy.cmd」** 快捷方式即可（脚本首次成功后会创建）。

它等价于：

```powershell
deploy\push\deploy-remote.cmd
```

流程：打包 → 上传 → 服务器端 `deploy-all.ps1` 停服务、覆盖代码、装依赖、构建前端、启动服务 → 本地做公网健康检查。

**保留项**：服务器上已有的 `backend\.env`（含 `JWT_SECRET`）、`data`、`uploads` 不会被覆盖。

## 四、参数

| 参数 | 说明 |
| --- | --- |
| `-Server 1.2.3.4` | 服务器地址 |
| `-User Administrator` | 登录账号 |
| `-TargetPath C:\SkillLink` | 服务器部署目录 |
| `-Port 8080` | 服务端口 |
| `-ServiceName SkillLink` | Windows 服务名 |
| `-InstallNode` | 服务器没装 Node 时自动下载安装 LTS |
| `-DryRun` | 只打印步骤，不连接、不上传 |
| `-NoPrompt` | 不询问，全用参数（配合 `-Server` 适合脚本化） |
| `-RememberCredential` | 本次输入的密码保存到本机 |
| `-Forget` | 删除本机保存的凭据 |
| `-NoShortcut` | 不创建桌面快捷方式 |

示例（服务器没装 Node、80 被占用）：

```powershell
deploy\push\deploy-remote.cmd -Server 1.2.3.4 -Port 8080 -InstallNode
```

## 五、安全说明

- **5985 是未加密通道**，登录密码在传输中不是 HTTPS 级保护。务必在安全组里限定来源 IP，并在用完时把规则收紧。
- 密码只保存在本机，用 Windows DPAPI 加密（`credential.xml`），只有当前 Windows 用户能解密；该文件已在 `.gitignore` 排除范围之外的目录中，不要提交或外发。
- 脚本以管理员身份运行本地部分（配置 WinRM 受信主机需要）。
- 部署包排除 `node_modules`、`dist`、`data`、`uploads`、`.env`、截图与旧构建预览，正常约 **0.3 MB**。
- 服务器端仍会二次校验目标路径，`C:\inetpub\wwwroot` 等目录直接拒绝，IIS 站点不受影响。

## 六、排错

| 现象 | 原因与处理 |
| --- | --- |
| 无法连接 WinRM（5985） | 服务器没跑 `enable-winrm.ps1`；安全组未放行；来源 IP 变了 |
| WinRM 认证失败 | 账号密码错误，或账号不在管理员组 |
| `远程账号没有管理员权限` | 服务器未设置 `LocalAccountTokenFilterPolicy=1`，重跑 `enable-winrm.ps1` |
| `目标路径命中受保护目录` | 部署目录写成了 `C:\inetpub\wwwroot...`，换成 `C:\SkillLink` |
| 服务器未安装 Node.js | 加 `-InstallNode`，或手动装 LTS |
| NSSM 下载失败 | 服务器无外网：手动把 `nssm.exe` 放到 `C:\SkillLink\tools\nssm.exe` 后重试 |
| 部署成功但公网打不开 | 云安全组未放行服务端口（80/8080）；或 IIS 占用了 80 |
| 想看服务器日志 | `C:\SkillLink\backend\logs\service-out.log` / `service-error.log` |

失败时脚本会保留服务器临时目录并打印路径，方便直接登录服务器排查。

## 七、与“服务器本机部署”的关系

两条路径共用同一份 `deploy\windows\deploy-all.ps1`：

- 本地推送：本脚本把源码传上去后，远程调用它；
- 服务器本机：直接双击 `deploy\windows\deploy-all.cmd`。

所以无论用哪种方式，最终部署结果、配置、服务行为完全一致。
