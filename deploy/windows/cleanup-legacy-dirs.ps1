<#
.SYNOPSIS
    清理 SkillLink 服务器上重构后遗留的旧中文目录。
.DESCRIPTION
    在本地运行，通过 WinRM 连接服务器，把遗留的 6 个旧中文项移动到
    C:\SkillLink\_legacy_20261209（同盘移动、瞬时、可随时移回）。
    默认只预览；加 -Apply 才真正移动；加 -Rollback -Apply 可一键还原。
    绝不触碰 data / uploads / backend / frontend / docs / .env / 凭据文件。
.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\cleanup-legacy-dirs.ps1
.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\cleanup-legacy-dirs.ps1 -Apply
.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\cleanup-legacy-dirs.ps1 -Rollback -Apply
#>
[CmdletBinding()]
param(
    [string]$Server = "",
    [string]$TargetPath = "C:\SkillLink",
    [string]$BackupName = "_legacy_20261209",
    [switch]$Apply,
    [switch]$Rollback
)

$ErrorActionPreference = "Stop"

$deployDir = Split-Path -Parent $PSScriptRoot
$pushDir = Join-Path $deployDir "push"
$credPath = Join-Path $pushDir "credential.xml"
$configPath = Join-Path $pushDir "config.json"

if (-not (Test-Path $credPath)) { throw "找不到凭据文件：$credPath" }
if (Test-Path $configPath) {
    $cfg = Get-Content $configPath -Raw | ConvertFrom-Json
    if (-not $Server -and $cfg.Server) { $Server = $cfg.Server }
    if ($cfg.TargetPath -and -not $PSBoundParameters.ContainsKey("TargetPath")) { $TargetPath = $cfg.TargetPath }
}
if (-not $Server) { throw "缺少 -Server，且 config.json 里没有 Server" }

$credential = Import-Clixml $credPath
$mode = if ($Rollback) { "回滚还原" } elseif ($Apply) { "执行移动" } else { "仅预览（不改动）" }
Write-Output "服务器   : $Server"
Write-Output "部署目录 : $TargetPath"
Write-Output "备份目录 : $(Join-Path $TargetPath $BackupName)"
Write-Output "模式     : $mode"
Write-Output ""

$remoteScript = {
    param($target, $backupName, $apply, $rollback)

    $legacy = @(
        "01_前端源码", "03_后端对接", "05_设计与规范",
        "00_交付说明.md", "文件清单.txt", "一键部署到服务器.cmd"
    )
    $backup = Join-Path $target $backupName
    $newIndex = Join-Path $target "frontend\dist\index.html"
    $envFile = Join-Path $target "backend\.env"
    $out = @()

    # 前置校验：新结构必须在，且 .env 确实指向它
    if (-not (Test-Path $newIndex)) { throw "前置校验失败：缺少 $newIndex，服务可能仍在用旧目录，中止" }
    $envLine = Select-String -Path $envFile -Pattern "^FRONTEND_DIST=" | Select-Object -First 1
    if (-not $envLine) { throw "前置校验失败：$envFile 里没有 FRONTEND_DIST" }
    $out += "ENV  " + $envLine.Line
    if ($envLine.Line -notmatch "frontend\\dist") { throw "前置校验失败：FRONTEND_DIST 未指向 frontend\dist，中止" }
    $svc = Get-Service -Name "SkillLink" -ErrorAction SilentlyContinue
    if ($svc) { $out += "SVC  " + $svc.Status }

    if ($rollback) {
        if (-not (Test-Path $backup)) { throw "备份目录不存在：$backup" }
        $items = Get-ChildItem $backup -Force
        $out += "ROLLBACK_ITEMS=" + ($items | Measure-Object).Count
        foreach ($it in $items) {
            $dest = Join-Path $target $it.Name
            if (Test-Path $dest) { throw "目标已存在，无法移回：$dest" }
            if (-not $apply) { $out += "WOULD_RESTORE  " + $it.Name; continue }
            Move-Item -Path $it.FullName -Destination $dest -Force
            $out += "RESTORED  " + $it.Name
        }
        return $out
    }

    $present = @($legacy | Where-Object { Test-Path (Join-Path $target $_) })
    $out += "PRESENT_COUNT=" + $present.Count
    foreach ($n in $present) { $out += "PRESENT  " + $n }
    if ($present.Count -eq 0) { $out += "NOTHING_TO_DO"; return $out }

    if (-not $apply) {
        $out += "PREVIEW_ONLY  （加 -Apply 执行；目标备份目录 $backup）"
        return $out
    }

    if (Test-Path $backup) { throw "备份目录已存在：$backup。请改用 -BackupName 指定新名字，或先处理它" }
    New-Item -ItemType Directory -Path $backup -Force | Out-Null
    $out += "BACKUP_DIR  $backup"

    foreach ($n in $present) {
        $src = Join-Path $target $n
        Move-Item -Path $src -Destination (Join-Path $backup $n) -Force
        $out += "MOVED  " + $n
    }

    $out += "=== 校验 ==="
    foreach ($n in $present) { $out += "ROOT_HAS_$n=" + (Test-Path (Join-Path $target $n)) }
    $out += "BACKUP_ITEMS=" + (Get-ChildItem $backup -Force | Measure-Object).Count
    $out += "NEW_INDEX_AFTER=" + (Test-Path $newIndex)
    $out += "DATA_AFTER=" + (Test-Path (Join-Path $target "data"))
    $out += "UPLOADS_AFTER=" + (Test-Path (Join-Path $target "uploads"))
    return $out
}

$session = $null
try {
    $session = New-PSSession -ComputerName $Server -Credential $credential -Authentication Negotiate -ErrorAction Stop
    $result = Invoke-Command -Session $session -ScriptBlock $remoteScript `
        -ArgumentList $TargetPath, $BackupName, $Apply.IsPresent, $Rollback.IsPresent -ErrorAction Stop
    foreach ($line in $result) { Write-Output $line }
} finally {
    if ($session) { Remove-PSSession $session -ErrorAction SilentlyContinue }
}

if ($Apply) {
    try {
        $health = Invoke-RestMethod -Uri "http://${Server}:8080/api/health" -TimeoutSec 8
        Write-Output "HEALTH_AFTER  code=$($health.code) uptime=$($health.data.uptimeSeconds)"
    } catch {
        Write-Output "HEALTH_AFTER  ERR: $($_.Exception.Message)"
    }
}
