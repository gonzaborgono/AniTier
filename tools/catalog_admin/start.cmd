@echo off
cd /d "%~dp0..\.."
uv run --python 3.13 --with-requirements tools/catalog_admin/requirements.txt python tools/catalog_admin/app.py
if errorlevel 1 pause
