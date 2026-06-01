@echo off
cd /d "%~dp0"
echo Starting YOLO adapter at http://127.0.0.1:5000
echo Edit MODEL_PATH and ESP32_STREAM_URL in yolo_server.py before the final demo.
python -u yolo_server.py
