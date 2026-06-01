@echo off
cd /d "%~dp0"
echo Starting AquaTerra local demo...
echo Open http://127.0.0.1:8000/index.html in your browser.
python -m http.server 8000 --bind 127.0.0.1
