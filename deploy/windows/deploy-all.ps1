<#
.SYNOPSIS
    一键部署 SkillLink 到本机，并注册为 Windows 服务（NSSM）。

.DESCRIPTION
    自动完成：环境检查 -> 复制文件（保留已有 data/uploads/.env）-> 安装依赖 ->
    构建前端 -> 生成生产配置 -> 注册并启动服务 -> 放行防火墙 -> 健康检查。

    安全约束：绝不写入 C:\inetpub\wwwroot（你的 IIS 个人站点）、C:\inetpub、
    C:\Windows、C:\Program Files 等受保护目录，目标路径命中直接终止。

    重复运行即为“更新部署”：会先停服务，复制代码，重建前端，再启动服务，
    不会覆盖已有的 backend\.env 中的 JWT_SECRET，也不会删除 data / uploads。

.PARAMETER TargetPath
    部署目录，默认 C:\SkillLink。

.PARAMETER Port
    HTTP 监听端口，默认 80。若 80 已被 IIS 占用，请输入其他端口（例如 8080）。

.PARAMETER ServiceName
    Windows 服务名，默认 SkillLink。

.PARAMETER DryRun
    只做检查与打印，不复制文件、不装依赖、不注册服务。

.PARAMETER NoPrompt
    不询问任何输入，全部使用参数值。

.PARAMETER NoShortcut
    不在桌面创建快捷方式。

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\deploy-all.ps1

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\deploy-all.ps1 -Port 8080 -NoPrompt
#>

[CmdletBinding()]
param(
    [string]$TargetPath = "C:\SkillLink",
    [int]$Port = 80,
    [string]$ServiceName = "SkillLink",
    [switch]$DryRun,
    [switch]$NoPrompt,
    [switch]$NoShortcut
)

$ErrorActionPreference = "Stop"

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
    exit 1
}

function Invoke-NativeQuiet {
    # nssm / sc 这类原生命令会把状态写进 stderr（例如 "SkillLink: STOP:"）。
    # PowerShell 5.1 在 $ErrorActionPreference = "Stop" 下会把原生命令的 stderr
    # 当成终止错误，直接中断整个部署——表现为
    #   [失败] 远程执行中断：nssm.exe : SkillLink: STOP:
    # 这里统一临时放宽策略、吞掉输出，只把退出码交给调用方判断。
    param(
        [Parameter(Mandatory = $true)][string]$FilePath,
        [string[]]$Arguments = @()
    )
    $previousEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        & $FilePath @Arguments *> $null
        return $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $previousEap
    }
}

function Set-EnvValue([string]$path, [string]$key, [string]$value) {
    $lines = [System.IO.File]::ReadAllLines($path, [System.Text.Encoding]::UTF8)
    $pattern = "^\s*" + [regex]::Escape($key) + "\s*="
    $found = $false
    for ($i = 0; $i -lt $lines.Length; $i++) {
        if ($lines[$i] -match $pattern) {
            $lines[$i] = "$key=$value"
            $found = $true
        }
    }
    if (-not $found) {
        $lines += "$key=$value"
    }
    [System.IO.File]::WriteAllLines($path, $lines, (New-Object System.Text.UTF8Encoding($false)))
}

function Test-PortFree([int]$port) {
    $conn = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    return (-not $conn)
}

function Get-ListenerInfo([int]$port) {
    $conn = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $conn) { return $null }
    $proc = Get-Process -Id $conn.OwningProcess -ErrorAction SilentlyContinue
    return [pscustomobject]@{
        ProcessId = $conn.OwningProcess
        ProcessName = if ($proc) { $proc.ProcessName } else { "unknown" }
    }
}

# ---------------------------------------------------------------- 0. 管理员权限
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = New-Object Security.Principal.WindowsPrincipal($identity)
$isAdmin = $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin -and -not $DryRun) {
    Write-Host "需要管理员权限，正在重新以管理员身份启动…" -ForegroundColor Yellow
    # 只把显式传进来的参数带过去；无条件带默认值会覆盖调用方（如 deploy-remote.ps1）已经定好的端口
    $argList = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "`"$PSCommandPath`"")
    if ($PSBoundParameters.ContainsKey("TargetPath") -and $TargetPath) { $argList += @("-TargetPath", "`"$TargetPath`"") }
    if ($PSBoundParameters.ContainsKey("Port") -and $Port) { $argList += @("-Port", "$Port") }
    if ($PSBoundParameters.ContainsKey("ServiceName") -and $ServiceName) { $argList += @("-ServiceName", "`"$ServiceName`"") }
    if ($NoPrompt) { $argList += "-NoPrompt" }
    if ($NoShortcut) { $argList += "-NoShortcut" }
    Start-Process -FilePath "powershell.exe" -Verb RunAs -ArgumentList $argList
    exit 0
}

# ---------------------------------------------------------------- 1. 解析路径与安全校验
$sourceRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
if (-not (Test-Path (Join-Path $sourceRoot "backend\package.json"))) {
    Stop-Deploy "未找到后端源码，脚本应位于 <项目根>\deploy\windows\ 下。当前解析到：$sourceRoot"
}

$target = [System.IO.Path]::GetFullPath($TargetPath).TrimEnd('\')

$forbiddenRoots = @(
    "C:\inetpub\wwwroot",
    "C:\inetpub",
    "C:\Windows",
    "C:\Program Files",
    "C:\Program Files (x86)",
    "C:\ProgramData"
)

foreach ($root in $forbiddenRoots) {
    $full = [System.IO.Path]::GetFullPath($root).TrimEnd('\')
    if ($target -ieq $full -or $target.StartsWith($full + "\", [System.StringComparison]::OrdinalIgnoreCase)) {
        Stop-Deploy "目标路径 '$target' 命中受保护目录 '$root'。`n此目录可能属于 IIS 个人站点或系统目录，脚本拒绝写入。请改用 C:\SkillLink 之类的独立目录。"
    }
}

if ($target -match '^[A-Za-z]:\\?$') {
    Stop-Deploy "不能直接部署到磁盘根目录：$target"
}

Write-Host ""
Write-Host "SkillLink 一键部署" -ForegroundColor White
Write-Host "  源码目录 : $sourceRoot"
Write-Host "  部署目录 : $target"
Write-Host "  监听端口 : $Port"
Write-Host "  服务名称 : $ServiceName"
if ($DryRun) { Write-Host "  模式     : 试运行（不写文件、不装服务）" -ForegroundColor Yellow }

# ---------------------------------------------------------------- 2. 交互确认
if (-not $NoPrompt -and -not $DryRun) {
    Write-Host ""
    $answer = Read-Host "部署目录（直接回车使用 $target）"
    if ($answer.Trim()) {
        $target = [System.IO.Path]::GetFullPath($answer.Trim()).TrimEnd('\')
        foreach ($root in $forbiddenRoots) {
            $full = [System.IO.Path]::GetFullPath($root).TrimEnd('\')
            if ($target -ieq $full -or $target.StartsWith($full + "\", [System.StringComparison]::OrdinalIgnoreCase)) {
                Stop-Deploy "目标路径 '$target' 命中受保护目录 '$root'，已终止。"
            }
        }
    }

    $portAnswer = Read-Host "监听端口（直接回车使用 $Port）"
    if ($portAnswer.Trim()) {
        $parsed = 0
        if (-not [int]::TryParse($portAnswer.Trim(), [ref]$parsed) -or $parsed -lt 1 -or $parsed -gt 65535) {
            Stop-Deploy "端口必须是 1-65535 的整数。"
        }
        $Port = $parsed
    }
}

# ---------------------------------------------------------------- 3. 环境检查
Write-Step "检查运行环境"

$nodeCmd = Get-Command node.exe -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
    Stop-Deploy "未找到 node.exe。请先安装 Node.js LTS（https://nodejs.org），安装后重开终端再运行本脚本。"
}
$nodeExe = $nodeCmd.Source
Write-Ok "Node: $(& $nodeExe -v)"

$npmCmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $npmCmd) {
    Stop-Deploy "未找到 npm.cmd。请确认 Node.js 安装完整。"
}
Write-Ok "npm : $(& $npmCmd.Source -v)"

$frontendDist = Join-Path $target "frontend\dist"
$backendDir = Join-Path $target "backend"
$dataDir = Join-Path $target "data"
$uploadDir = Join-Path $target "uploads"
$backendEnv = Join-Path $backendDir ".env"

# ---------------------------------------------------------------- 4. 端口检查
Write-Step "检查端口 $Port"

$existingService = $false
$nssmPath = (Get-Command nssm.exe -ErrorAction SilentlyContinue).Source
if (-not $nssmPath) {
    foreach ($candidate in @((Join-Path $target "tools\nssm.exe"), "C:\Windows\System32\nssm.exe")) {
        if (Test-Path $candidate) { $nssmPath = $candidate; break }
    }
}

if ($nssmPath) {
    # nssm 在服务不存在时会向 stderr 输出 "Can't open service!"，
    # Stop 策略下会被当成终止错误，这里临时放宽并读取退出码。
    $nssmStatus = Invoke-NativeQuiet -FilePath $nssmPath -Arguments @("status", $ServiceName)

    if ($nssmStatus -eq 0) {
        $existingService = $true
        Write-Note "检测到已存在的服务 $ServiceName（本次将按更新部署处理）"
        if (-not $DryRun) {
            # 注意：服务已经是 stopped 时 nssm 会往 stderr 抱怨一句，
            # 直接调用会被 Stop 策略当成终止错误，必须走 Invoke-NativeQuiet。
            Invoke-NativeQuiet -FilePath $nssmPath -Arguments @("stop", $ServiceName) | Out-Null
            Start-Sleep -Seconds 2
        }
    }
}

$listener = Get-ListenerInfo $Port
if ($listener) {
    $hint = ""
    if ($listener.ProcessName -match "w3wp|System") {
        $hint = "`n这通常是 IIS 占用了 80 端口（你的个人站点）。请改用其他端口，例如：-Port 8080，然后访问 http://公网IP:8080"
    }
    Stop-Deploy "端口 $Port 已被进程 $($listener.ProcessName)（PID $($listener.ProcessId)）占用。$hint"
}
Write-Ok "端口 $Port 可用"

# ---------------------------------------------------------------- 5. 复制文件
Write-Step "复制项目文件"

# 只排除真正的依赖与运行数据。
# 不能用 /XD data 这类“目录名”排除，否则会误伤 frontend\src\data（构建必需）。
$excludeDirs = @(
    (Join-Path $sourceRoot "backend\node_modules"),
    (Join-Path $sourceRoot "backend\data"),
    (Join-Path $sourceRoot "backend\uploads"),
    (Join-Path $sourceRoot "backend\logs"),
    (Join-Path $sourceRoot "backend\backups"),
    (Join-Path $sourceRoot "frontend\node_modules"),
    (Join-Path $sourceRoot "frontend\dist"),
    (Join-Path $sourceRoot ".git"),
    (Join-Path $sourceRoot ".codely-cli"),
    (Join-Path $sourceRoot ".workbuddy"),
    (Join-Path $sourceRoot "backend\data-prodtest"),
    (Join-Path $sourceRoot "backend\uploads-prodtest"),
    (Join-Path $sourceRoot "screenshots"),
    (Join-Path $sourceRoot "preview")
)
$excludeFiles = @((Join-Path $sourceRoot "backend\.env"))

if ($sourceRoot -ieq $target) {
    Write-Ok "就地部署（源码已位于目标目录），跳过复制"
} elseif ($DryRun) {
    Write-Note "将复制 $sourceRoot -> $target（排除依赖与运行数据）"
} else {
    if (-not (Test-Path $target)) {
        New-Item -ItemType Directory -Path $target -Force | Out-Null
        Write-Ok "已创建 $target"
    }

    $rcArgs = @($sourceRoot, $target, "/E", "/NFL", "/NDL", "/NJH", "/NJS", "/NP", "/R:2", "/W:2")
    # /XD 只认真实路径，通配符会让 robocopy 直接退出 16，所以枚举实际存在的临时验证目录
    $backendRoot = Join-Path $sourceRoot "backend"
    if (Test-Path $backendRoot) {
        $tmpDirs = @(Get-ChildItem -LiteralPath $backendRoot -Directory -Force -Filter ".tmp*" -ErrorAction SilentlyContinue |
            ForEach-Object { $_.FullName })
        $excludeDirs = @($excludeDirs) + $tmpDirs
    }
    foreach ($dir in $excludeDirs) { $rcArgs += "/XD"; $rcArgs += $dir }
    foreach ($file in $excludeFiles) { $rcArgs += "/XF"; $rcArgs += $file }

    & robocopy @rcArgs | Out-Null
    $rcCode = $LASTEXITCODE
    if ($rcCode -ge 8) {
        Stop-Deploy "复制文件失败（robocopy 退出码 $rcCode）。"
    }
    $global:LASTEXITCODE = 0
    Write-Ok "文件已复制到 $target"
}

# ---------------------------------------------------------------- 6. 安装依赖并构建
Write-Step "安装后端依赖"

if ($DryRun) {
    Write-Note "将在 $backendDir 执行 npm install --omit=dev"
} else {
    Push-Location $backendDir
    $previousEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        & $npmCmd.Source install --omit=dev --no-audit --no-fund
        $npmExit = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $previousEap
        Pop-Location
    }
    if ($npmExit -ne 0) { Stop-Deploy "后端依赖安装失败（npm 退出码 $npmExit）。" }
    Write-Ok "后端依赖就绪"
}

Write-Step "构建前端"

if ($DryRun) {
    Write-Note "将在 frontend 执行 npm install 与 npm run build"
} else {
    Push-Location (Join-Path $target "frontend")
    $previousEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        & $npmCmd.Source install --no-audit --no-fund
        $npmInstallExit = $LASTEXITCODE

        if ($npmInstallExit -eq 0) {
            & $npmCmd.Source run build
            $npmBuildExit = $LASTEXITCODE
        } else {
            $npmBuildExit = 1
        }
    } finally {
        $ErrorActionPreference = $previousEap
        Pop-Location
    }

    if ($npmInstallExit -ne 0) { Stop-Deploy "前端依赖安装失败（npm 退出码 $npmInstallExit）。" }
    if ($npmBuildExit -ne 0) { Stop-Deploy "前端构建失败（npm 退出码 $npmBuildExit）。" }

    if (-not (Test-Path (Join-Path $frontendDist "index.html"))) {
        Stop-Deploy "构建完成后仍未找到 $frontendDist\index.html。"
    }
    Write-Ok "前端构建完成"
}

# ---------------------------------------------------------------- 7. 生成 / 更新生产配置
Write-Step "写入生产配置"

$publicIp = ""
try {
    $publicIp = (Invoke-RestMethod -Uri "https://api.ipify.org?format=json" -TimeoutSec 5).ip
} catch {
    $publicIp = ""
}

if ($publicIp) {
    $publicOrigin = if ($Port -eq 80) { "http://$publicIp" } else { "http://$publicIp`:$Port" }
} else {
    $publicOrigin = ""
}

if ($DryRun) {
    Write-Note "将写入 $backendEnv（PORT=$Port, SERVE_FRONTEND=true, DATA_DIR=$dataDir）"
    Write-Note "公网 IP 检测结果：$(if ($publicIp) { $publicIp } else { '未获取到（不影响部署）' })"
} elseif (Test-Path $backendEnv) {
    Set-EnvValue $backendEnv "PORT" "$Port"
    Set-EnvValue $backendEnv "NODE_ENV" "production"
    Set-EnvValue $backendEnv "DATA_DIR" $dataDir
    Set-EnvValue $backendEnv "UPLOAD_DIR" $uploadDir
    Set-EnvValue $backendEnv "SERVE_FRONTEND" "true"
    Set-EnvValue $backendEnv "FRONTEND_DIST" $frontendDist
    Set-EnvValue $backendEnv "PUBLIC_ORIGIN" $publicOrigin
    Set-EnvValue $backendEnv "TRUST_PROXY" "0"
    Write-Ok "已更新已有配置（保留原 JWT_SECRET 与数据目录中的历史数据）"
} else {
    $secret = [Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }))
    $envLines = @(
        "# SkillLink production config (generated $(Get-Date -Format 'yyyy-MM-dd HH:mm'))",
        "PORT=$Port",
        "NODE_ENV=production",
        "JWT_SECRET=$secret",
        "JWT_EXPIRES_IN=24h",
        "CORS_ORIGINS=",
        "DATA_DIR=$dataDir",
        "UPLOAD_DIR=$uploadDir",
        "UPLOAD_MAX_SIZE=5242880",
        "SEED_ON_START=true",
        "SERVE_FRONTEND=true",
        "FRONTEND_DIST=$frontendDist",
        "PUBLIC_ORIGIN=$publicOrigin",
        "TRUST_PROXY=0"
    )
    [System.IO.File]::WriteAllLines($backendEnv, $envLines, (New-Object System.Text.UTF8Encoding($false)))
    Write-Ok "已生成 $backendEnv（JWT_SECRET 为随机值）"
}

if (-not $DryRun) {
    New-Item -ItemType Directory -Force -Path $dataDir, $uploadDir, (Join-Path $backendDir "logs") | Out-Null
}

# ---------------------------------------------------------------- 8. 安装 / 配置服务
Write-Step "注册 Windows 服务"

if (-not $nssmPath) {
    Write-Note "未找到 nssm.exe，尝试自动下载…"
    if ($DryRun) {
        Write-Note "将下载 NSSM 到 $(Join-Path $target 'tools\nssm.exe')"
    } else {
        $toolsDir = Join-Path $target "tools"
        New-Item -ItemType Directory -Force -Path $toolsDir | Out-Null
        $zipPath = Join-Path $env:TEMP "skilllink-nssm.zip"
        $extractDir = Join-Path $env:TEMP "skilllink-nssm"

        # nssm.cc 的 HTTPS 常被 Cloudflare 拦截（503），HTTP 通常可用，两个都试
        $downloadUrls = @(
            "https://nssm.cc/release/nssm-2.24.zip",
            "http://nssm.cc/release/nssm-2.24.zip"
        )

        $downloaded = $false
        foreach ($url in $downloadUrls) {
            try {
                [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
                Invoke-WebRequest -Uri $url -OutFile $zipPath -UseBasicParsing -TimeoutSec 60
                if ((Get-Item $zipPath).Length -gt 100KB) { $downloaded = $true; break }
            } catch {
                Write-Note "下载失败（$url）：$($_.Exception.Message)"
            }
        }

        if ($downloaded) {
            try {
                if (Test-Path $extractDir) { Remove-Item $extractDir -Recurse -Force }
                Expand-Archive -Path $zipPath -DestinationPath $extractDir -Force
                $found = Get-ChildItem -Path $extractDir -Recurse -Filter "nssm.exe" |
                    Where-Object { $_.FullName -match "win64" } |
                    Select-Object -First 1
                if ($found) {
                    Copy-Item $found.FullName (Join-Path $toolsDir "nssm.exe") -Force
                    $nssmPath = Join-Path $toolsDir "nssm.exe"
                    Write-Ok "已下载 NSSM 到 $nssmPath"
                }
            } catch {
                Write-Note "解压 NSSM 失败：$($_.Exception.Message)"
            }
        }

        if (-not $nssmPath) {
            Write-Warn2 "无法获取 NSSM，将改用 Windows 原生服务（无日志重定向）"
        }
    }
} else {
    Write-Ok "使用 NSSM: $nssmPath"
}

if ($DryRun) {
    Write-Note "将执行：$ServiceName 服务注册/更新（AppDirectory=$backendDir, 端口=$Port）"
} elseif ($nssmPath) {
    if (-not $existingService) {
        Invoke-NativeQuiet -FilePath $nssmPath -Arguments @("install", $ServiceName, $nodeExe, "src\server.js") | Out-Null
        Write-Ok "服务已创建"
    } else {
        Invoke-NativeQuiet -FilePath $nssmPath -Arguments @("set", $ServiceName, "Application", $nodeExe) | Out-Null
        Invoke-NativeQuiet -FilePath $nssmPath -Arguments @("set", $ServiceName, "AppParameters", "src\server.js") | Out-Null
        Write-Ok "服务已更新"
    }

    Invoke-NativeQuiet -FilePath $nssmPath -Arguments @("set", $ServiceName, "AppDirectory", $backendDir) | Out-Null
    Invoke-NativeQuiet -FilePath $nssmPath -Arguments @("set", $ServiceName, "DisplayName", "SkillLink") | Out-Null
    Invoke-NativeQuiet -FilePath $nssmPath -Arguments @("set", $ServiceName, "Description", "SkillLink campus skill community (Express API + static frontend)") | Out-Null
    Invoke-NativeQuiet -FilePath $nssmPath -Arguments @("set", $ServiceName, "Start", "SERVICE_AUTO_START") | Out-Null
    Invoke-NativeQuiet -FilePath $nssmPath -Arguments @("set", $ServiceName, "AppStdout", (Join-Path $backendDir "logs\service-out.log")) | Out-Null
    Invoke-NativeQuiet -FilePath $nssmPath -Arguments @("set", $ServiceName, "AppStderr", (Join-Path $backendDir "logs\service-error.log")) | Out-Null
    Invoke-NativeQuiet -FilePath $nssmPath -Arguments @("set", $ServiceName, "AppRotateFiles", "1") | Out-Null
    Invoke-NativeQuiet -FilePath $nssmPath -Arguments @("set", $ServiceName, "AppRotateOnline", "1") | Out-Null
    Invoke-NativeQuiet -FilePath $nssmPath -Arguments @("set", $ServiceName, "AppRotateBytes", "10485760") | Out-Null

    Invoke-NativeQuiet -FilePath $nssmPath -Arguments @("start", $ServiceName) | Out-Null
    Start-Sleep -Seconds 2
    Write-Ok "服务已启动"
} else {
    # 回退方案：Windows 原生服务（sc.exe 的 PowerShell 封装）
    $binaryPath = "`"$nodeExe`" `"$backendDir\src\server.js`""

    if ($existingService) {
        Stop-Service -Name $ServiceName -Force -ErrorAction SilentlyContinue
        Invoke-NativeQuiet -FilePath "sc.exe" -Arguments @("config", $ServiceName, "binPath=", $binaryPath, "start=", "auto") | Out-Null
        Write-Ok "原生服务配置已更新"
    } else {
        New-Service -Name $ServiceName `
            -BinaryPathName $binaryPath `
            -DisplayName "SkillLink" `
            -Description "SkillLink campus skill community (Express API + static frontend)" `
            -StartupType Automatic | Out-Null
        Write-Ok "原生服务已创建"
    }

    Start-Service -Name $ServiceName
    Start-Sleep -Seconds 2
    Write-Ok "服务已启动（未使用 NSSM：日志请查看 Windows 事件查看器 → Windows 日志 → 应用程序）"
}

# ---------------------------------------------------------------- 9. 防火墙
Write-Step "放行防火墙端口 $Port"

$ruleName = "SkillLink HTTP $Port"
if ($DryRun) {
    Write-Note "将创建入站规则：$ruleName"
} else {
    $existingRule = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
    if ($existingRule) {
        Write-Ok "规则已存在"
    } else {
        New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Action Allow -Protocol TCP -LocalPort $Port -Profile Any | Out-Null
        Write-Ok "已创建规则 $ruleName"
    }
}

# ---------------------------------------------------------------- 10. 健康检查
Write-Step "健康检查"

$healthUrl = if ($Port -eq 80) { "http://localhost/api/health" } else { "http://localhost:$Port/api/health" }

if ($DryRun) {
    Write-Note "将轮询 $healthUrl"
} else {
    $healthy = $false
    for ($i = 0; $i -lt 30; $i++) {
        try {
            $result = Invoke-RestMethod -Uri $healthUrl -TimeoutSec 3
            if ($result.code -eq 0) { $healthy = $true; break }
        } catch {
            Start-Sleep -Seconds 2
        }
    }

    if (-not $healthy) {
        Write-Warn2 "健康检查未通过，服务可能启动失败。"
        $errLog = Join-Path $backendDir "logs\service-error.log"
        if (Test-Path $errLog) {
            Write-Host "`n----- 错误日志（最后 20 行）-----" -ForegroundColor Yellow
            Get-Content $errLog -Tail 20
        }
        Stop-Deploy "请修复上述错误后重新运行本脚本。"
    }
    Write-Ok "服务响应正常"
}

# ---------------------------------------------------------------- 11. 桌面快捷方式
if (-not $NoShortcut -and -not $DryRun) {
    try {
        $desktop = [Environment]::GetFolderPath("Desktop")
        $lnkPath = Join-Path $desktop "SkillLink 一键更新部署.lnk"
        $shell = New-Object -ComObject WScript.Shell
        $shortcut = $shell.CreateShortcut($lnkPath)
        $shortcut.TargetPath = Join-Path $sourceRoot "deploy\windows\deploy-all.cmd"
        $shortcut.WorkingDirectory = Join-Path $sourceRoot "deploy\windows"
        $shortcut.IconLocation = "shell32.dll,21"
        $shortcut.Description = "重新部署 / 更新 SkillLink 并重启服务"
        $shortcut.Save()
        Write-Ok "已创建桌面快捷方式：$lnkPath"
    } catch {
        Write-Warn2 "创建桌面快捷方式失败（不影响部署）：$($_.Exception.Message)"
    }
}

# ---------------------------------------------------------------- 12. 汇总
$accessUrl = if ($Port -eq 80) {
    if ($publicIp) { "http://$publicIp" } else { "http://localhost" }
} else {
    if ($publicIp) { "http://$publicIp`:$Port" } else { "http://localhost:$Port" }
}

Write-Host ""
Write-Host "==================================================" -ForegroundColor Green
Write-Host " 部署完成" -ForegroundColor Green
Write-Host "==================================================" -ForegroundColor Green
Write-Host "  部署目录 : $target"
Write-Host "  访问地址 : $accessUrl"
Write-Host "  服务名称 : $ServiceName"
Write-Host "  数据目录 : $dataDir"
Write-Host "  上传目录 : $uploadDir"
Write-Host "  日志文件 : $(Join-Path $backendDir 'logs\service-out.log')"

if ($Port -ne 80) {
    Write-Host ""
    Write-Warn2 "当前使用端口 $Port，请到云控制台安全组放行 TCP $Port，否则公网访问不通。"
}
if (-not $publicIp) {
    Write-Host ""
    Write-Warn2 "未能自动识别公网 IP，请用 http://<你的公网IP>$(if ($Port -ne 80) { ":$Port" }) 访问。"
}

Write-Host ""
Write-Host "  演示数据已清空，可打开注册页创建账号后自行发布技能 / 需求"
Write-Host "  未改动 C:\inetpub\wwwroot 与 IIS 站点配置"
Write-Host ""

if ($DryRun) {
    Write-Host "  （试运行结束，未做任何改动）" -ForegroundColor Yellow
    Write-Host ""
}

exit 0
