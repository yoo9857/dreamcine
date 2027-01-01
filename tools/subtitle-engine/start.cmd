@echo off
chcp 65001 >nul
title Dreamfixo subtitle engine
cd /d "%~dp0"
python engine.py
pause
