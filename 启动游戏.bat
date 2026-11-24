@echo off
cd /d "%~dp0"
title 捏爆压力

where node >nul 2>nul
if %errorlevel%==0 goto usenode
if exist "D:\nodejs\node.exe" goto usenode
if exist "C:\Program Files\nodejs\node.exe" goto usenode
goto trypy

:usenode
node "%~dp0server.js"
goto end

:trypy
where python >nul 2>nul
if %errorlevel%==0 goto usepy
if exist "D:\Python\python.exe" goto usepy
goto nope

:usepy
python "%~dp0server.py"
goto end

:nope
echo.
echo   需要 Node.js 或 Python 才能启动本地服务器（摄像头识别需要它）。
echo   也可以直接双击 index.html，但那样只能用鼠标玩。
echo.
pause

:end
