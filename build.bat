@echo off
rem Builds dist\T71GamingStudio.exe (single file, no console window).
rem Requires: Python 3.10+ with PyInstaller (pip install pyinstaller). Pillow is only needed to regenerate the icon.
cd /d "%~dp0"
python -m PyInstaller --noconfirm --clean --onefile --windowed --name T71GamingStudio ^
  --icon assets\icon.ico ^
  --add-data "index.html;." --add-data "js;js" --add-data "css;css" --add-data "assets;assets" ^
  --distpath dist --workpath build --specpath . ^
  server.py
if errorlevel 1 ( echo Build failed. & exit /b 1 )
echo.
echo Built: dist\T71GamingStudio.exe
