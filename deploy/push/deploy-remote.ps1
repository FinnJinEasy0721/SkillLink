<#
.SYNOPSIS
    在本地电脑一键把 SkillLink 源码部署到 Windows 云服务器（通过 WinRM）。

.DESCRIPTION
    流程：
      1. 打包本地源码（排除 node_modules / dist / data / uploads / .env / 凭据）；
      2. 用 WinRM 上传压缩包到服务器临时目录；
      3. 在服务器上解压并调用项目自带的 deploy-all.ps1 完成：
         安装依赖 -> 构建前端 -> 写生产配置 -> 注册/重启服务 -> 防火墙 -> 健康检查；
      4. 回到本地做一次公网健康检查，并告诉你访问地址。

    安全约束（在服务器端再次校验）：绝不写入 C:\inetpub\wwwroot、C:\inetpub、
    C:\Windows、C:\Program Files 等目录，不修改 IIS 站点配置。

    首次运行会询问服务器 IP、账号与密码；密码可选择用 Windows DPAPI 加密保存在
    本机（只有当前 Windows 用户能解密），之后即可真正“一键”。

.PARAMETER Server
    服务器公网 IP 或域名。

.PARAMETER User
    服务器登录账号，默认 Administrator。

.PARAMETER TargetPath
    服务器上的部署目录，默认 C:\SkillLink。

.PARAMETER Port
    服务监听端口，默认 80。若被 IIS 占用请换端口（如 8080）。

.PARAMETER InstallNode
    服务器未安装 Node.js 时自动下载并静默安装 LTS。

.PARAMETER DryRun
    只打印将要执行的内容，不连接、不上传、不改动任何东西。

.PARAMETER Forget
    删除本机保存的服务器凭据。

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\deploy-remote.ps1 -Server 1.2.3.4

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\deploy-remote.ps1 -Server 1.2.3.4 -Port 8080 -InstallNode
#>

[CmdletBinding()]
param(
    [string]$Server = "",
    [string]$User = "Administrator",
    [string]$TargetPath = "C:\SkillLink",
    [int]$Port = 80,
    [string]$ServiceName = "SkillLink",
    [switch]$InstallNode,
    [switch]$DryRun,
    [switch]$NoPrompt,
    [switch]$RememberCredential,
    [switch]$NoShortcut,
    [switch]$Forget
)

$ErrorActionPreference = "Stop"

$pushDir = $PSScriptRoot
$projectRoot = Split-Path -Parent (Split-Path -Parent $pushDir)
$configPath = Join-Path $pushDir "config.json"
$credPath = Join-Path $pushDir "credential.xml"
$logPath = Join-Path $pushDir "last-deploy.log"

function Write-Step([string]$text) {
    Write-Host ""
    Write-Host "==> $text" -ForegroundColor Cyan
}

function Write-Ok([string]$text) {
    Write-Host "    [OK] $text" -ForegroundColor Green
}

function Write-Note([string]$text) {
    Write-Host "    [..] $text" -ForegroundColor Gray
}

function Write-Warn2([string]$text) {
    Write-Host "    [!]  $text" -ForegroundColor Yellow
}

function Stop-Deploy([string]$text) {
    Write-Host ""
    Write-Host "[失败] $text" -ForegroundColor Red
    Stop-DeployLog
    exit 1
}

function Stop-DeployLog {
    if ($script:transcriptOn) {
        try { Stop-Transcript | Out-Null } catch { }
        $script:transcriptOn = $false
    }
}

# ---------------------------------------------------------------- 0. 凭据清理
if ($Forget) {
    if (Test-Path $credPath) {
        Remove-Item $credPath -Force
        Write-Host "已删除本机保存的服务器凭据。" -ForegroundColor Green
    } else {
        Write-Host "本机没有保存过凭据。" -ForegroundColor Yellow
    }
    exit 0
}

# ---------------------------------------------------------------- 1. 读取本地配置
# 先把 config.json 读进来，后面判断「要不要提权」才有 Server 可用
$saved = $null
if (Test-Path $configPath) {
    try { $saved = Get-Content $configPath -Raw | ConvertFrom-Json } catch { $saved = $null }
}

if ($saved) {
    if (-not $PSBoundParameters.ContainsKey("Server") -and $saved.Server) { $Server = $saved.Server }
    if (-not $PSBoundParameters.ContainsKey("User") -and $saved.User) { $User = $saved.User }
    if (-not $PSBoundParameters.ContainsKey("TargetPath") -and $saved.TargetPath) { $TargetPath = $saved.TargetPath }
    if (-not $PSBoundParameters.ContainsKey("Port") -and $saved.Port) { $Port = [int]$saved.Port }
    if (-not $PSBoundParameters.ContainsKey("ServiceName") -and $saved.ServiceName) { $ServiceName = $saved.ServiceName }
}

# ---------------------------------------------------------------- 2. 管理员权限（仅当需要写 TrustedHosts）
# 提权只为配置 WinRM 受信主机；本机已经信任这台服务器时完全不需要 UAC，
# 否则每次更新都要点一次管理员确认，双击运行还容易因为弹窗被忽略而“看起来没反应”。
$isAdmin = (New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin -and -not $DryRun) {
    $needAdmin = $false
    if (-not $Server) {
        $needAdmin = $true
    } else {
        try {
            $trustedValue = (Get-Item WSMan:\localhost\Client\TrustedHosts -ErrorAction Stop).Value
            $trustedList = @($trustedValue -split "," | ForEach-Object { $_.Trim() } | Where-Object { $_ })
            if ($trustedList -notcontains $Server -and $trustedList -notcontains "*") { $needAdmin = $true }
        } catch {
            $needAdmin = $true
        }
    }

    if (-not $needAdmin) {
        Write-Host "本机已信任 $Server，无需管理员权限，直接部署。" -ForegroundColor Green
    } else {
        Write-Host "需要管理员权限（用于配置 WinRM 受信主机），正在提权…" -ForegroundColor Yellow

        # 只把「本次显式传进来的」参数带给提权后的实例。
        # 以前这里把默认值（如 -Port 80）也无条件塞过去，会覆盖 config.json 里的 Port=8080，
        # 提权后实例就拿着 80 去部署，被 IIS 占用后直接失败。
        $argList = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "`"$PSCommandPath`"")
        if ($PSBoundParameters.ContainsKey("Server") -and $Server) { $argList += @("-Server", "`"$Server`"") }
        if ($PSBoundParameters.ContainsKey("User") -and $User) { $argList += @("-User", "`"$User`"") }
        if ($PSBoundParameters.ContainsKey("TargetPath") -and $TargetPath) { $argList += @("-TargetPath", "`"$TargetPath`"") }
        if ($PSBoundParameters.ContainsKey("Port") -and $Port) { $argList += @("-Port", "$Port") }
        if ($PSBoundParameters.ContainsKey("ServiceName") -and $ServiceName) { $argList += @("-ServiceName", "`"$ServiceName`"") }
        if ($InstallNode) { $argList += "-InstallNode" }
        if ($NoPrompt) { $argList += "-NoPrompt" }
        if ($RememberCredential) { $argList += "-RememberCredential" }
        if ($NoShortcut) { $argList += "-NoShortcut" }

        try {
            $elevated = Start-Process -FilePath "powershell.exe" -Verb RunAs -ArgumentList $argList -PassThru -ErrorAction Stop
            # 留在本窗口等它跑完，这样失败时不会只剩一个闪过去的黑框
            $elevated.WaitForExit()
            Write-Host ""
            Write-Host "部署进程已结束（退出码 $($elevated.ExitCode)）。" -ForegroundColor Gray
            if ($elevated.ExitCode -ne 0) {
                Write-Host "这次没成功，完整过程见日志：" -ForegroundColor Yellow
            } else {
                Write-Host "完整过程见日志：" -ForegroundColor Gray
            }
            Write-Host "  $logPath" -ForegroundColor Gray
        } catch {
            Write-Host ""
            Write-Host "[失败] 提权没有完成：$($_.Exception.Message)" -ForegroundColor Red
            Write-Host "如果弹窗被关掉或没出现，请右键「以管理员身份运行」deploy.cmd 再试一次。" -ForegroundColor Yellow
        }
        exit 0
    }
}

# 真正开始干活：全过程落一份日志，窗口关掉也能回看
$script:transcriptOn = $false
try {
    Start-Transcript -Path $logPath -Force | Out-Null
    $script:transcriptOn = $true
} catch {
    Write-Host "（无法写入部署日志：$($_.Exception.Message)）" -ForegroundColor Yellow
}

trap {
    Write-Host ""
    Write-Host "[异常] $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "出错位置：$($_.InvocationInfo.PositionMessage)" -ForegroundColor DarkGray
    Stop-DeployLog
    exit 1
}

# ---------------------------------------------------------------- 3. 交互补充必要信息
if (-not $DryRun) {
    if (-not $Server) {
        if ($NoPrompt) { Stop-Deploy "缺少 -Server 参数（服务器公网 IP 或域名）。" }
        $Server = Read-Host "服务器公网 IP 或域名"
        if (-not $Server.Trim()) { Stop-Deploy "服务器地址不能为空。" }
        $Server = $Server.Trim()
    }

    if (-not $NoPrompt) {
        $inputTarget = Read-Host "服务器部署目录（直接回车使用 $TargetPath）"
        if ($inputTarget.Trim()) { $TargetPath = $inputTarget.Trim() }

        $inputPort = Read-Host "服务端口（直接回车使用 $Port；80 被 IIS 占用就填 8080）"
        if ($inputPort.Trim()) {
            $parsedPort = 0
            if (-not [int]::TryParse($inputPort.Trim(), [ref]$parsedPort) -or $parsedPort -lt 1 -or $parsedPort -gt 65535) {
                Stop-Deploy "端口必须是 1-65535 的整数。"
            }
            $Port = $parsedPort
        }
    }
}

Write-Host ""
Write-Host "SkillLink 本地一键部署" -ForegroundColor White
Write-Host "  服务器   : $(if ($Server) { $Server } else { '<未指定>' })"
Write-Host "  账号     : $User"
Write-Host "  部署目录 : $TargetPath"
Write-Host "  端口     : $Port"
Write-Host "  服务名   : $ServiceName"
if ($DryRun) { Write-Host "  模式     : 试运行（不连接服务器）" -ForegroundColor Yellow }

if ($DryRun) {
    Write-Step "试运行说明"
    Write-Note "1. 打包 $projectRoot（排除 node_modules/dist/data/uploads/.env/deploy/push/config.json）"
    Write-Note "2. 通过 WinRM（5985）上传到服务器 C:\Windows\Temp"
    Write-Note "3. 远程执行 deploy\windows\deploy-all.ps1 -TargetPath $TargetPath -Port $Port"
    Write-Note "4. 远程脚本会拒绝写入 C:\inetpub\wwwroot 等受保护目录"
    Write-Note "5. 完成后本机访问 http://$Server$(if ($Port -ne 80) { ":$Port" })/ 验证"
    Write-Host ""
    Write-Host "  （试运行结束，未连接服务器、未做任何改动）" -ForegroundColor Yellow
    Write-Host ""
    exit 0
}

# ---------------------------------------------------------------- 4. 凭据
$credential = $null
if (Test-Path $credPath) {
    try {
        $stored = Import-Clixml $credPath
        if ($stored -is [System.Management.Automation.PSCredential] -and $stored.UserName -eq $User) {
            $credential = $stored
            Write-Ok "已使用本机保存的凭据（$User）"
        }
    } catch {
        $credential = $null
    }
}

if (-not $credential) {
    $secure = Read-Host "服务器密码（$User@$Server）" -AsSecureString
    $plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
        [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    )
    if (-not $plain) { Stop-Deploy "密码不能为空。" }
    $credential = New-Object System.Management.Automation.PSCredential($User, $secure)

    $shouldSave = $RememberCredential
    if (-not $shouldSave -and -not $NoPrompt) {
        $answer = Read-Host "是否在本机加密保存凭据（仅当前 Windows 用户可解密）？(y/N)"
        if ($answer -match '^[Yy]') { $shouldSave = $true }
    }
    if ($shouldSave) {
        $credential | Export-Clixml $credPath
        Write-Ok "凭据已加密保存到 $credPath"
    }
}

# ---------------------------------------------------------------- 5. 可信主机与连通性
Write-Step "检查 WinRM 连接"

$trustedValue = (Get-Item WSMan:\localhost\Client\TrustedHosts -ErrorAction SilentlyContinue).Value
$trustedList = @()
if ($trustedValue) { $trustedList = $trustedValue -split "," | ForEach-Object { $_.Trim() } | Where-Object { $_ } }

if ($trustedList -notcontains $Server -and $trustedList -notcontains "*") {
    $newValue = (@($trustedList) + $Server | Where-Object { $_ }) -join ","
    Set-Item WSMan:\localhost\Client\TrustedHosts -Value $newValue -Force
    Write-Ok "已将 $Server 加入本机 WinRM TrustedHosts"
} else {
    Write-Ok "WinRM TrustedHosts 已包含 $Server"
}

try {
    Test-WSMan -ComputerName $Server -ErrorAction Stop | Out-Null
} catch {
    Stop-Deploy @"
无法连接 $Server 的 WinRM（5985）。请按顺序检查：
  1. 服务器上是否运行过 deploy\windows\enable-winrm.ps1（管理员）；
  2. 云安全组是否放行 TCP 5985，且来源包含你当前的公网 IP；
  3. 服务器防火墙是否有 5985 入站规则（enable-winrm.ps1 已创建）；
  4. 服务器是否开机、IP 是否变化。
原始错误：$($_.Exception.Message)
"@
}
Write-Ok "WinRM 服务可达"

$session = $null
try {
    $session = New-PSSession -ComputerName $Server -Credential $credential -Authentication Negotiate -ErrorAction Stop
} catch {
    Stop-Deploy "WinRM 认证失败：$($_.Exception.Message)`n请确认账号密码正确，且该账号属于服务器管理员组。"
}
Write-Ok "已建立远程会话"

# ---------------------------------------------------------------- 6. 远程前置检查
Write-Step "远程环境检查"

$precheck = Invoke-Command -Session $session -ScriptBlock {
    param($target)

    $result = [ordered]@{ Elevated = $false; TargetOk = $false; TargetMessage = ""; NodeVersion = ""; FreeGB = 0 }

    $principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
    $result.Elevated = $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

    $forbidden = @(
        "C:\inetpub\wwwroot",
        "C:\inetpub",
        "C:\Windows",
        "C:\Program Files",
        "C:\Program Files (x86)",
        "C:\ProgramData"
    )
    $full = [System.IO.Path]::GetFullPath($target).TrimEnd("\")
    $blockedBy = $null
    foreach ($item in $forbidden) {
        $itemFull = [System.IO.Path]::GetFullPath($item).TrimEnd("\")
        if ($full -ieq $itemFull -or $full.StartsWith($itemFull + "\", [System.StringComparison]::OrdinalIgnoreCase)) {
            $blockedBy = $item
            break
        }
    }
    if ($blockedBy) {
        $result.TargetOk = $false
        $result.TargetMessage = "目标路径命中受保护目录 $blockedBy（IIS 站点 / 系统目录），已拒绝。"
    } elseif ($full -match '^[A-Za-z]:\\?$') {
        $result.TargetOk = $false
        $result.TargetMessage = "不能直接部署到磁盘根目录。"
    } else {
        $result.TargetOk = $true
        $result.TargetMessage = "路径可用"
    }

    $node = Get-Command node.exe -ErrorAction SilentlyContinue
    if ($node) { $result.NodeVersion = (& $node.Source -v) }

    try {
        $drive = [System.IO.Path]::GetPathRoot($full)
        $result.FreeGB = [math]::Round((Get-PSDrive -Name $drive.TrimEnd(":\") -ErrorAction SilentlyContinue).Free / 1GB, 1)
    } catch { }

    return [pscustomobject]$result
} -ArgumentList $TargetPath

if (-not $precheck.TargetOk) {
    Remove-PSSession $session
    Stop-Deploy $precheck.TargetMessage
}
Write-Ok "远程路径校验通过：$TargetPath"

if (-not $precheck.Elevated) {
    Remove-PSSession $session
    Stop-Deploy @"
远程账号没有管理员权限，无法注册 Windows 服务。
请在服务器上以管理员身份运行：
    powershell -NoProfile -ExecutionPolicy Bypass -File deploy\windows\enable-winrm.ps1
它会设置 LocalAccountTokenFilterPolicy=1，然后重试。
"@
}
Write-Ok "远程会话具备管理员权限"

if ($precheck.NodeVersion) {
    Write-Ok "服务器 Node 版本：$($precheck.NodeVersion)"
} elseif ($InstallNode) {
    Write-Warn2 "服务器未安装 Node.js，将在部署时自动安装 LTS（需要服务器能访问外网）"
} else {
    Remove-PSSession $session
    Stop-Deploy @"
服务器未安装 Node.js。
请选择其一：
  A. 重跑本脚本并加 -InstallNode（自动下载安装 LTS，需服务器可访问外网）；
  B. 在服务器上手动安装 Node.js LTS 后再运行。
"@
}

if ($precheck.FreeGB -gt 0 -and $precheck.FreeGB -lt 3) {
    Write-Warn2 "服务器剩余空间仅 $($precheck.FreeGB) GB，node_modules 与构建产物可能占用 1GB 左右，请注意。"
}

# ---------------------------------------------------------------- 7. 打包
Write-Step "打包本地源码"

$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$staging = Join-Path $env:TEMP "skilllink-pack-$stamp"
$zipPath = Join-Path $env:TEMP "skilllink-deploy-$stamp.zip"

# 用完整路径排除，避免把 frontend\src\data（构建必需）误排除掉
$excludeDirs = @(
    (Join-Path $projectRoot "backend\node_modules"),
    (Join-Path $projectRoot "backend\data"),
    (Join-Path $projectRoot "backend\uploads"),
    (Join-Path $projectRoot "backend\logs"),
    (Join-Path $projectRoot "backend\backups"),
    (Join-Path $projectRoot "frontend\node_modules"),
    (Join-Path $projectRoot "frontend\dist"),
    (Join-Path $projectRoot ".git"),
    (Join-Path $projectRoot ".codely-cli"),
    (Join-Path $projectRoot ".workbuddy"),
    (Join-Path $projectRoot "backend\data-prodtest"),
    (Join-Path $projectRoot "backend\uploads-prodtest"),
    (Join-Path $projectRoot "screenshots"),
    (Join-Path $projectRoot "preview")
)
$excludeFiles = @(
    (Join-Path $projectRoot "backend\.env"),
    (Join-Path $pushDir "credential.xml"),
    (Join-Path $pushDir "config.json"),
    (Join-Path $pushDir "last-deploy.log")
)

# robocopy 的 /XD 只认真实路径，带通配符（如 backend\.tmp*）会以退出码 16 直接失败，
# 所以这里把当前实际存在的临时验证目录逐个枚举出来再排除。
$tmpDirs = @()
$backendRoot = Join-Path $projectRoot "backend"
if (Test-Path $backendRoot) {
    $tmpDirs = @(Get-ChildItem -LiteralPath $backendRoot -Directory -Force -Filter ".tmp*" -ErrorAction SilentlyContinue |
        ForEach-Object { $_.FullName })
}
$excludeDirs = @($excludeDirs) + $tmpDirs

$rcArgs = @($projectRoot, $staging, "/E", "/NFL", "/NDL", "/NJH", "/NJS", "/NP", "/R:1", "/W:1")
foreach ($dir in $excludeDirs) { $rcArgs += "/XD"; $rcArgs += $dir }
foreach ($file in $excludeFiles) { $rcArgs += "/XF"; $rcArgs += $file }

& robocopy @rcArgs | Out-Null
if ($LASTEXITCODE -ge 8) {
    Remove-PSSession $session
    Stop-Deploy "本地打包复制失败（robocopy 退出码 $LASTEXITCODE）。"
}
$global:LASTEXITCODE = 0

Compress-Archive -Path (Join-Path $staging "*") -DestinationPath $zipPath -Force
Remove-Item $staging -Recurse -Force -ErrorAction SilentlyContinue

$sizeMB = [math]::Round((Get-Item $zipPath).Length / 1MB, 2)
Write-Ok "打包完成：$sizeMB MB"

# ---------------------------------------------------------------- 8. 上传并远程部署
Write-Step "上传到服务器"

$remoteZip = "C:\Windows\Temp\skilllink-deploy-$stamp.zip"
Copy-Item -Path $zipPath -Destination $remoteZip -ToSession $session -Force
Write-Ok "已上传到 $remoteZip"

Write-Step "在服务器上执行部署（安装依赖 / 构建前端 / 重启服务）"
Write-Note "首次部署需要几分钟，请勿关闭窗口…"

try {
$remoteResult = Invoke-Command -Session $session -ScriptBlock {
    param($zipFile, $target, $port, $serviceName, $autoInstallNode, $stampTag)

    $ErrorActionPreference = "Stop"
    $stagingDir = "C:\Windows\Temp\skilllink-src"

    # 解压
    if (Test-Path $stagingDir) { Remove-Item $stagingDir -Recurse -Force }
    Expand-Archive -Path $zipFile -DestinationPath $stagingDir -Force

    # Node.js 检查 / 安装
    $nodeCmd = Get-Command node.exe -ErrorAction SilentlyContinue
    if (-not $nodeCmd) {
        if (-not $autoInstallNode) {
            return [pscustomobject]@{ ExitCode = 90; Message = "服务器未安装 Node.js 且未开启自动安装"; Output = @() }
        }
        $msiPath = "C:\Windows\Temp\node-lts-x64.msi"
        try {
            [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
            Invoke-WebRequest -Uri "https://nodejs.org/dist/v20.18.1/node-v20.18.1-x64.msi" -OutFile $msiPath -UseBasicParsing -TimeoutSec 300
            $install = Start-Process msiexec.exe -Wait -PassThru -ArgumentList "/i", "`"$msiPath`"", "/qn", "/norestart"
            if ($install.ExitCode -ne 0) {
                return [pscustomobject]@{ ExitCode = 91; Message = "Node.js 安装失败（msiexec 退出码 $($install.ExitCode)）"; Output = @() }
            }
            $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
        } catch {
            return [pscustomobject]@{ ExitCode = 92; Message = "下载 / 安装 Node.js 失败：$($_.Exception.Message)"; Output = @() }
        }
    }

    $deployScript = Join-Path $stagingDir "deploy\windows\deploy-all.ps1"
    if (-not (Test-Path $deployScript)) {
        return [pscustomobject]@{ ExitCode = 93; Message = "压缩包内缺少 deploy\windows\deploy-all.ps1"; Output = @() }
    }

    $psArgs = @(
        "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", $deployScript,
        "-TargetPath", $target, "-Port", "$port", "-ServiceName", $serviceName,
        "-NoPrompt", "-NoShortcut"
    )

    # 子进程里的 nssm 等原生命令会把状态写到 stderr，在 Stop 策略下会被
    # 当成本会话的终止错误，直接把整次远程执行打断（历史故障：
    # "[失败] 远程执行中断：nssm.exe : SkillLink: STOP:"）。
    # 这里临时放宽策略，成败只看子进程退出码。
    $previousEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        $output = & powershell.exe @psArgs 2>&1 | ForEach-Object { $_.ToString() }
        $exitCode = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $previousEap
    }

    if ($exitCode -eq 0) {
        Remove-Item $stagingDir -Recurse -Force -ErrorAction SilentlyContinue
        Remove-Item $zipFile -Force -ErrorAction SilentlyContinue
    }

    return [pscustomobject]@{
        ExitCode = $exitCode
        Message = ""
        Output = $output
        StagingDir = $stagingDir
        Stamp = $stampTag
    }
} -ArgumentList $remoteZip, $TargetPath, $Port, $ServiceName, $InstallNode.IsPresent, $stamp
} catch {
    Remove-PSSession $session -ErrorAction SilentlyContinue
    Stop-Deploy "远程执行中断：$($_.Exception.Message)"
}

# 输出远程日志（只显示最后 60 行，避免刷屏）
if ($remoteResult.Output) {
    $lines = @($remoteResult.Output)
    $tail = $lines | Select-Object -Last 60
    Write-Host ""
    Write-Host "----- 服务器部署日志（最后 $($tail.Count) 行 / 共 $($lines.Count) 行）-----" -ForegroundColor DarkGray
    foreach ($line in $tail) { Write-Host "  $line" -ForegroundColor DarkGray }
    Write-Host "----- 日志结束 -----" -ForegroundColor DarkGray
}

Remove-PSSession $session
Remove-Item $zipPath -Force -ErrorAction SilentlyContinue

if ($remoteResult.ExitCode -ne 0) {
    $hint = ""
    if ($remoteResult.StagingDir) {
        $hint = "`n远程临时目录已保留：$($remoteResult.StagingDir)`n服务器错误日志：$TargetPath\backend\logs\service-error.log"
    }
    Stop-Deploy "服务器端部署失败（退出码 $($remoteResult.ExitCode)）。$($remoteResult.Message)$hint"
}

# ---------------------------------------------------------------- 9. 保存配置
try {
    $config = [ordered]@{
        Server = $Server
        User = $User
        TargetPath = $TargetPath
        Port = $Port
        ServiceName = $ServiceName
        LastDeployAt = (Get-Date -Format "yyyy-MM-dd HH:mm:ss")
    }
    $config | ConvertTo-Json | Set-Content -Path $configPath -Encoding UTF8
} catch {
    Write-Warn2 "保存本地配置失败（不影响部署）：$($_.Exception.Message)"
}

# ---------------------------------------------------------------- 10. 公网健康检查
Write-Step "公网访问检查"

$accessUrl = if ($Port -eq 80) { "http://$Server" } else { "http://$Server`:$Port" }
$healthUrl = "$accessUrl/api/health"

try {
    $health = Invoke-RestMethod -Uri $healthUrl -TimeoutSec 10
    if ($health.code -eq 0) {
        Write-Ok "公网访问正常：$healthUrl"
    } else {
        Write-Warn2 "健康检查返回异常 code=$($health.code)"
    }
} catch {
    Write-Warn2 "公网访问不通：$($_.Exception.Message)"
    Write-Warn2 "多为云安全组未放行 TCP $Port。服务器本机已部署成功，放行后即可访问。"
}

# ---------------------------------------------------------------- 11. 桌面快捷方式
if (-not $NoShortcut) {
    try {
        $desktop = [Environment]::GetFolderPath("Desktop")
        $lnkPath = Join-Path $desktop "deploy.lnk"
        $launcher = Join-Path $projectRoot "deploy.cmd"
        if (Test-Path $launcher) {
            $shell = New-Object -ComObject WScript.Shell
            $shortcut = $shell.CreateShortcut($lnkPath)
            $shortcut.TargetPath = $launcher
            $shortcut.WorkingDirectory = $projectRoot
            $shortcut.IconLocation = "shell32.dll,13"
            $shortcut.Description = "把 SkillLink 源码一键部署 / 更新到服务器"
            $shortcut.Save()
            Write-Ok "桌面快捷方式已就绪：$lnkPath"
        }
    } catch {
        Write-Warn2 "创建桌面快捷方式失败（不影响部署）：$($_.Exception.Message)"
    }
}

# ---------------------------------------------------------------- 12. 汇总
Write-Host ""
Write-Host "==================================================" -ForegroundColor Green
Write-Host " 部署完成" -ForegroundColor Green
Write-Host "==================================================" -ForegroundColor Green
Write-Host "  访问地址 : $accessUrl"
Write-Host "  服务器   : $Server"
Write-Host "  部署目录 : $TargetPath"
Write-Host "  服务名称 : $ServiceName"
Write-Host "  远程日志 : $TargetPath\backend\logs\service-out.log"
Write-Host ""
Write-Host "  下次更新：双击桌面的「deploy.cmd」，或运行本目录的 deploy-remote.cmd"
Write-Host "  未改动   : C:\inetpub\wwwroot 与 IIS 站点配置"
Write-Host "  本次日志 : $logPath"
Write-Host ""

Stop-DeployLog
