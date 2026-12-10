@echo off
rem Open Windows Firewall ports for SkillLink (run as Administrator).
setlocal

echo Adding firewall rules for TCP 80 / 443 ...

netsh advfirewall firewall delete rule name="SkillLink HTTP 80" >nul 2>nul
netsh advfirewall firewall add rule name="SkillLink HTTP 80" dir=in action=allow protocol=TCP localport=80 profile=any

netsh advfirewall firewall delete rule name="SkillLink HTTPS 443" >nul 2>nul
netsh advfirewall firewall add rule name="SkillLink HTTPS 443" dir=in action=allow protocol=TCP localport=443 profile=any

echo.
echo Current SkillLink rules:
netsh advfirewall firewall show rule name="SkillLink HTTP 80"
netsh advfirewall firewall show rule name="SkillLink HTTPS 443"

echo.
echo Remember to allow 80/443 in your cloud provider security group as well.
pause
