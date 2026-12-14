@echo off
set PORT=%1
if "%PORT%"=="" set PORT=5174
echo Dang mo Cloudflare Tunnel toi http://localhost:%PORT% ...
npx -y cloudflared tunnel --url http://localhost:%PORT%
