<#
.SYNOPSIS
    在服务器上一次性开启 WinRM，供本地电脑远程部署 SkillLink 使用。

.DESCRIPTION
    需要以管理员身份在【服务器】上运行一次。它会：
      1. 启用 PowerShell Remoting（WinRM 服务 + 监听 5985）；
      2. 为 5985 添加一条入站规则，可限制只允许你的固定公网 IP；
      3. 设置 LocalAccountTokenFilterPolicy=1，让远程管理员连接获得完整权限
         （否则远程复制文件成功，但注册 Windows 服务会被 UAC 拦截）。

    不会修改 IIS、C:\inetpub\wwwroot 或任何现有站点。

.PARAMETER AllowFromIp
    允许访问 5985 的来源 IP，默认 "*"（任意）。建议填你本地宽带的公网 IP；
    宽带 IP 变化后需要重新运行本脚本或改防火墙规则。

.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File .\enable-winrm.ps1 -AllowFromIp 1.2.3.4
#>

[CmdletBinding()]
param(
    [string]$AllowFromIp = "*",
    [switch]$SkipTokenFilterPolicy
)

$ErrorActionPreference = "Stop"

function Write-Step([string]$text) {
    Write-Host ""
    Write-Host "==> $text" -ForegroundColor Cyan
}

function Stop-Setup([string]$text) {
    Write-Host ""
    Write-Host "[失败] $text" -ForegroundColor Red
    exit 1
}

$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Stop-Setup "请以【管理员身份】运行本脚本（右键 PowerShell → 以管理员身份运行）。"
}

Write-Host ""
Write-Host "SkillLink 服务器端 WinRM 配置" -ForegroundColor White
Write-Host "  允许来源 : $AllowFromIp"
Write-Host ""

Write-Step "启用 PowerShell Remoting"
Enable-PSRemoting -Force -SkipNetworkProfileCheck | Out-Null
Set-Service -Name WinRM -StartupType Automatic
Start-Service -Name WinRM -ErrorAction SilentlyContinue
Write-Host "    [OK] WinRM 已启动并设为自动启动" -ForegroundColor Green

Write-Step "配置 5985 入站规则（限来源）"
$ruleName = "SkillLink WinRM 5985"
$existing = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
if ($existing) {
    Remove-NetFirewallRule -DisplayName $ruleName
}
New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Protocol TCP -LocalPort 5985 -RemoteAddress $AllowFromIp -Action Allow -Profile Any | Out-Null
Write-Host "    [OK] 已创建规则：$ruleName（来源 $AllowFromIp）" -ForegroundColor Green

Write-Step "允许远程管理员完整令牌"
if ($SkipTokenFilterPolicy) {
    Write-Host "    [..] 已按要求跳过（若远程部署时报权限不足，请去掉 -SkipTokenFilterPolicy 重跑）" -ForegroundColor Yellow
} else {
    $policyPath = "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System"
    New-ItemProperty -Path $policyPath -Name "LocalAccountTokenFilterPolicy" -Value 1 -PropertyType DWord -Force | Out-Null
    Write-Host "    [OK] LocalAccountTokenFilterPolicy=1（远程管理员可获得提升权限）" -ForegroundColor Green
}

Write-Step "自检"
try {
    $test = Test-WSMan -ComputerName "localhost" -ErrorAction Stop
    Write-Host "    [OK] WinRM 监听正常" -ForegroundColor Green
} catch {
    Stop-Setup "WinRM 自检失败：$($_.Exception.Message)"
}

$ipList = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike "127.*" } | Select-Object -ExpandProperty IPAddress) -join ", "

Write-Host ""
Write-Host "==================================================" -ForegroundColor Green
Write-Host " 服务器准备完成" -ForegroundColor Green
Write-Host "==================================================" -ForegroundColor Green
Write-Host "  服务器 IP   : $ipList"
Write-Host "  WinRM 端口  : 5985"
Write-Host "  允许来源    : $AllowFromIp"
Write-Host ""
Write-Host "  接下来：" -ForegroundColor White
Write-Host "   1. 云控制台安全组放行 TCP 5985（来源填你的公网 IP）"
Write-Host "   2. 回到本地电脑，双击项目根目录的「deploy.cmd」"
Write-Host ""
Write-Host "  安全提示：5985 是未加密的 HTTP 通道，务必只在安全组里对你的固定 IP 开放，"
Write-Host "            用完可把规则来源改回你当前 IP，或临时禁用。"
Write-Host ""
