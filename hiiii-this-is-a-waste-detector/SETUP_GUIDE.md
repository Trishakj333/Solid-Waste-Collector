# ESP32-CAM and YOLO Setup Guide

## Open The Website
1. Open this folder:
   `C:\Users\SHREYA\Documents\Codex\2026-05-25\hiiii-this-is-a-waste-detector`
2. Double-click `start-local-demo.bat`.
3. Open this URL:
   `http://127.0.0.1:8000/index.html`

## Connect ESP32-CAM
1. Open Arduino IDE.
2. Upload an ESP32-CAM camera web server sketch to your ESP32-CAM.
3. Connect your laptop and ESP32-CAM to the same Wi-Fi.
4. Open Serial Monitor after upload.
5. Copy the ESP32 IP address.
6. Test the stream directly in your browser:
   `http://ESP32_IP:81/stream`
7. Open the website dashboard:
   `http://127.0.0.1:8000/dashboard.html`
8. Paste the stream URL into the camera stream box:
   `http://ESP32_IP:81/stream`
9. Click `Connect`.
10. If the stream does not appear, first confirm `http://ESP32_IP:81/stream` opens directly in the browser.

## Integrate YOLO
1. Put your trained YOLO model file in this folder.
   Example: `best.pt`
2. Open `yolo_server.py`.
3. Set your model path:
   ```python
   MODEL_PATH = "best.pt"
   ```
4. Set your ESP32 stream URL:
   ```python
   ESP32_STREAM_URL = "http://ESP32_IP:81/stream"
   ```
5. Install Python dependencies:
   ```bat
   pip install -r requirements.txt
   ```
6. Start the YOLO backend:
   ```bat
   start-yolo-server.bat
   ```
7. Test the YOLO backend health URL:
   `http://127.0.0.1:5000/api/health`
8. Open the dashboard:
   `http://127.0.0.1:8000/dashboard.html`
9. Paste the same ESP32 stream URL into the live stream box and click `Connect`.
10. The dashboard sends the stream URL and selected mode to YOLO through:
    `http://127.0.0.1:5000/api/config`
11. The dashboard reads detections from:
    `http://127.0.0.1:5000/api/detection`

## Where To Put Your YOLO Python Code
Open `yolo_server.py` and edit this function:

```python
def detect_waste(model, frame, mode):
    # paste/adapt your YOLO detection logic here
```

The function should return:

```python
Detection(
    id="unique-id",
    wasteType="Plastic Bottle",
    confidence=91,
    distance=18,
    mode=mode
)
```

## What Happens After Detection
When YOLO detects a new waste object:
- Waste type updates.
- Confidence updates.
- Waste count increases automatically.
- Collection history records category, mode, time, and confidence.
- Land and Water counts stay separate.
- Charts update from saved history.
