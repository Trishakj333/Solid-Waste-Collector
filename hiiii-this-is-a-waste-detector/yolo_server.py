from __future__ import annotations

import time
import uuid
import urllib.request
import socket
from dataclasses import dataclass, asdict
from threading import Lock, Thread
from typing import Optional

import cv2
import numpy as np
import torch
import clip
from PIL import Image
from flask import Flask, jsonify, request, Response
from flask_cors import CORS
from ultralytics import YOLO


# =============================================================
# ✏️  EDIT THESE — your file paths and ESP32 IP
# =============================================================

MODEL1_PATH = r"C:\Users\Monisha M\.gemini\antigravity\scratch\best_v2.pt"
MODEL2_PATH = r"C:\Users\Monisha M\.gemini\antigravity\scratch\best (1).pt"

USE_WEBCAM = False        # True = laptop webcam, False = ESP32-CAM
WEBCAM_INDEX = 0
ESP32_URL = "http://10.55.7.125:81/stream"

DEFAULT_MODE = "land"     # "land" or "water"

YOLO_CONFIDENCE = 0.25
FRAME_WIDTH = 800
FRAME_HEIGHT = 450
SKIP_INTERVAL = 3         # process every Nth frame (3 = good balance)
MAX_RETRIES = 10
RETRY_DELAY = 3

# =============================================================


# ── Flask app ──────────────────────────────────────────────────
app = Flask(__name__)
CORS(app)

latest_detection: Optional[dict] = None
latest_error = ""
lock = Lock()
frame_lock = Lock()
latest_frame = None
latest_detection_time = 0.0

latest_raw_frame = None
raw_frame_lock = Lock()

latest_target_box = None
target_box_lock = Lock()

# ── Data model ─────────────────────────────────────────────────
@dataclass
class Detection:
    id: str
    wasteType: str
    confidence: int
    distance: int
    direction: str
    mode: str
    status: str = "running"


# ── CLIP text descriptions (your original lists) ───────────────
waste_texts = [
    "garbage waste lying on floor",
    "trash thrown on ground",
    "broken damaged waste item",
    "dirty discarded object",
    "litter waste on ground",
    "empty plastic bottle waste",
    "crushed plastic cup or container",
    "discarded packaging or wrapper",
    "crumpled paper or cardboard waste",
    "crumpled paper ball",
    "paper ball held in hand",
    "waste paper being shown",
    "flat piece of paper",
    "white paper sheet",
    "notebook paper",
    "metal waste tin can or scrap",
    "textile waste discarded clothing or fabric",
    "glass waste broken bottle or shards",
    "rubber waste discarded tire or material",
    "styrofoam waste packaging material",
    "wood waste scrap lumber or broken piece",
]

not_waste_texts = [
    "normal household item in use",
    "clean object properly placed",
    "item attached to wall",
    "person human being",
    "human arm hand or leg",
    "part of a person's body",
    "furniture in room",
    "wooden table desk or chair",
    "cabinet shelf or drawer",
    "large wooden cupboard or wardrobe",
    "closet doors",
    "wood paneling or wall",
    "appliance mounted on wall",
    "empty floor or background wall",
]


# ── Model loading ──────────────────────────────────────────────
def load_models():
    global latest_error
    latest_error = "Loading YOLO models..."
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Using device: {device}")

    model1 = YOLO(MODEL1_PATH)
    model2 = YOLO(MODEL2_PATH)
    print("✅ YOLO models loaded")

    latest_error = "Loading CLIP model..."
    clip_model, preprocess = clip.load("ViT-B/32", device=device)
    print("✅ CLIP model loaded")

    latest_error = "Loading MiDaS depth model..."
    midas = torch.hub.load("intel-isl/MiDaS", "MiDaS_small", trust_repo=True)
    midas.to(device)
    midas.eval()
    midas_transforms = torch.hub.load("intel-isl/MiDaS", "transforms", trust_repo=True)
    midas_transform = midas_transforms.small_transform
    print("✅ MiDaS model loaded")

    all_texts = waste_texts + not_waste_texts
    text_tokens = clip.tokenize(all_texts).to(device)
    with torch.no_grad():
        text_features = clip_model.encode_text(text_tokens)

    latest_error = ""
    return {
        "device": device,
        "model1": model1,
        "model2": model2,
        "clip_model": clip_model,
        "preprocess": preprocess,
        "midas": midas,
        "midas_transform": midas_transform,
        "text_features": text_features,
    }


# ── Depth estimation (your original logic) ────────────────────
def estimate_distance(x1, y1, x2, y2, depth_map):
    box_depth = depth_map[
        max(0, y1):min(depth_map.shape[0], y2),
        max(0, x1):min(depth_map.shape[1], x2),
    ]
    if box_depth.size == 0:
        return float("inf")
    avg_intensity = np.mean(box_depth)
    return max(0.0, 255.0 - avg_intensity)


def make_depth_map(frame, bundle):
    device = bundle["device"]
    img_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    input_batch = bundle["midas_transform"](img_rgb).to(device)
    with torch.no_grad():
        prediction = bundle["midas"](input_batch)
        prediction = torch.nn.functional.interpolate(
            prediction.unsqueeze(1),
            size=img_rgb.shape[:2],
            mode="bicubic",
            align_corners=False,
        ).squeeze()
    depth_map = prediction.cpu().numpy()
    d_min, d_max = depth_map.min(), depth_map.max()
    if d_max - d_min > 0:
        depth_map = (depth_map - d_min) / (d_max - d_min) * 255.0
    else:
        depth_map = np.zeros_like(depth_map)
    return depth_map


# ── Label cleanup (your original logic) ───────────────────────
def clean_label(raw_label: str, is_plastic_clip: bool) -> str:
    label = raw_label.lower().replace("_", " ")
    if "waste" not in label:
        label = f"{label} waste"
    if label == "rubber waste" and is_plastic_clip:
        label = "plastic waste"
    # Capitalise nicely for the dashboard
    return label.title()


# ── Direction from centre X ───────────────────────────────────
def get_direction(cx: int) -> str:
    left_boundary = int(FRAME_WIDTH * 0.33)
    right_boundary = int(FRAME_WIDTH * 0.66)
    if cx < left_boundary:
        return "TURN LEFT"
    elif cx > right_boundary:
        return "TURN RIGHT"
    return "FORWARD"


# ── Stream connection (your original logic) ───────────────────
def make_offline_frame(message="CAMERA OFFLINE"):
    frame = np.zeros((720, 1280, 3), dtype=np.uint8)
    frame[:] = (30, 25, 20)  # Dark gray-blue background
    
    # Draw scanlines for a futuristic monitor effect
    for y in range(0, 720, 4):
        cv2.line(frame, (0, y), (1280, y), (20, 18, 15), 1)

    # Mission Control visual borders
    cv2.rectangle(frame, (10, 10), (1270, 710), (80, 50, 40), 2)
    cv2.line(frame, (30, 30), (120, 30), (200, 100, 50), 3)
    cv2.line(frame, (30, 30), (30, 120), (200, 100, 50), 3)
    cv2.line(frame, (1250, 690), (1160, 690), (200, 100, 50), 3)
    cv2.line(frame, (1250, 690), (1250, 600), (200, 100, 50), 3)
    
    cv2.putText(frame, message, (440, 330), cv2.FONT_HERSHEY_SIMPLEX, 1.2, (50, 100, 220), 3)
    cv2.putText(frame, "Waiting for stream connection...", (450, 380), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (120, 120, 120), 2)
    cv2.putText(frame, "AMPHIBIOUS DETECTOR SYSTEM v2.1", (25, 680), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (100, 100, 100), 1)
    return frame


def connect_to_stream(url):
    try:
        # Use 10 seconds timeout to allow slower networks/cameras to connect
        stream = urllib.request.urlopen(url, timeout=10)
        print("✅ Stream connected!")
        return stream
    except urllib.error.URLError as e:
        print(f"❌ Connection failed: {e.reason}")
    except socket.timeout:
        print("❌ Connection timed out.")
    except Exception as e:
        print(f"❌ Connection error: {e}")
    return None


def stream_reader_loop():
    global latest_raw_frame, ESP32_URL, latest_error
    
    stream = None
    bytes_buffer = bytes()
    current_connected_url = None

    if USE_WEBCAM:
        print("[Reader] Starting webcam reader thread...")
        cap = cv2.VideoCapture(WEBCAM_INDEX)
        cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
        cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)
        if not cap.isOpened():
            latest_error = "Could not open webcam"
            print("❌ Could not open webcam")
            return
        latest_error = ""
        while True:
            try:
                ret, frame = cap.read()
                if ret:
                    frame = cv2.resize(frame, (FRAME_WIDTH, FRAME_HEIGHT))
                    with raw_frame_lock:
                        latest_raw_frame = frame
                time.sleep(0.01)
            except Exception as e:
                print(f"Error in webcam reader: {e}")
                time.sleep(1)
        cap.release()
    else:
        print("[Reader] Starting ESP32-CAM stream reader thread...")
        while True:
            try:
                # Dynamic Reconnection Check
                if current_connected_url != ESP32_URL:
                    if stream is not None:
                        try:
                            stream.close()
                            print("[Reader] Closed stream for URL update")
                        except Exception:
                            pass
                        stream = None
                    current_connected_url = ESP32_URL
                    print(f"[Reader] Switching stream target to: {current_connected_url}")

                if stream is None:
                    latest_error = "Connecting to ESP32-CAM..."
                    stream = connect_to_stream(current_connected_url)
                    if stream is None:
                        latest_error = "Cannot connect to ESP32-CAM stream"
                        time.sleep(2)
                        continue
                    latest_error = ""
                    bytes_buffer = bytes()

                # Read in larger sizes to avoid stream throttling
                chunk = stream.read(8192)
                if not chunk:
                    stream = None
                    continue

                bytes_buffer += chunk
                while True:
                    a = bytes_buffer.find(b'\xff\xd8')
                    if a == -1:
                        if len(bytes_buffer) > 0 and bytes_buffer[-1] == 0xff:
                            bytes_buffer = bytes_buffer[-1:]
                        else:
                            bytes_buffer = bytes()
                        break
                    
                    if a > 0:
                        bytes_buffer = bytes_buffer[a:]
                        a = 0

                    b = bytes_buffer.find(b'\xff\xd9', a)
                    if b == -1:
                        break

                    jpg = bytes_buffer[a:b + 2]
                    bytes_buffer = bytes_buffer[b + 2:]

                    frame = cv2.imdecode(np.frombuffer(jpg, dtype=np.uint8), cv2.IMREAD_COLOR)
                    if frame is not None:
                        frame = cv2.resize(frame, (FRAME_WIDTH, FRAME_HEIGHT))
                        with raw_frame_lock:
                            latest_raw_frame = frame

            except Exception as exc:
                latest_error = str(exc)
                print(f"Error in stream reader: {exc}")
                if stream is not None:
                    try:
                        stream.close()
                    except Exception:
                        pass
                stream = None
                time.sleep(1.5)


# ── Core detection (your original CLIP + YOLO logic) ──────────
def detect_waste(bundle, frame, mode: str) -> Optional[Detection]:
    frame = cv2.resize(frame, (FRAME_WIDTH, FRAME_HEIGHT))
    depth_map = make_depth_map(frame, bundle)

    device = bundle["device"]
    clip_model = bundle["clip_model"]
    preprocess = bundle["preprocess"]
    text_features = bundle["text_features"]
    all_waste_detections = []

    for result in [bundle["model1"](frame, conf=YOLO_CONFIDENCE, imgsz=640)[0],
                   bundle["model2"](frame, conf=YOLO_CONFIDENCE, imgsz=640)[0]]:

        boxes = result.boxes
        valid_indices = []
        crops = []

        for i, box in enumerate(boxes):
            x1, y1, x2, y2 = [int(v) for v in box.xyxy[0]]
            cropped = frame[y1:y2, x1:x2]
            if cropped.size == 0 or cropped.shape[0] < 10 or cropped.shape[1] < 10:
                continue
            pil_img = Image.fromarray(cv2.cvtColor(cropped, cv2.COLOR_BGR2RGB))
            crops.append(preprocess(pil_img))
            valid_indices.append(i)

        is_waste_list = []
        if crops:
            batch = torch.stack(crops).to(device)
            with torch.no_grad():
                image_features = clip_model.encode_image(batch)
                similarity = (image_features @ text_features.T).softmax(dim=-1)
            for j in range(len(crops)):
                scores = similarity[j].cpu().numpy()
                waste_score = sum(scores[:len(waste_texts)])
                not_waste_score = sum(scores[len(waste_texts):])
                best_waste_idx = int(scores[:len(waste_texts)].argmax())
                is_plastic = "plastic" in waste_texts[best_waste_idx]
                is_waste_list.append((waste_score > not_waste_score, is_plastic))

        waste_data = {valid_indices[j]: data for j, data in enumerate(is_waste_list)}

        for i, box in enumerate(boxes):
            if i not in waste_data or not waste_data[i][0]:
                continue
            x1, y1, x2, y2 = [int(v) for v in box.xyxy[0]]
            cx = int((x1 + x2) / 2)
            class_id = int(box.cls[0])
            raw_label = result.names[class_id]
            label = clean_label(raw_label, waste_data[i][1])
            conf = float(box.conf[0])
            dist = estimate_distance(x1, y1, x2, y2, depth_map)
            direction = get_direction(cx)
            all_waste_detections.append((dist, label, conf, direction, x1, y1, x2, y2))
            print(f"Detected: {label} | Dir: {direction} | Conf: {conf:.0%} | Dist: {dist:.1f}")

    if not all_waste_detections:
        return None

    all_waste_detections.sort(key=lambda d: d[0])
    dist, label, conf, direction, tx1, ty1, tx2, ty2 = all_waste_detections[0]
    print(f"[TARGET] {label} | {direction} | {conf:.0%} | dist {dist:.1f}")

    global latest_target_box
    with target_box_lock:
        latest_target_box = {
            "label": label,
            "conf": conf,
            "dist": dist,
            "direction": direction,
            "x1": tx1, "y1": ty1, "x2": tx2, "y2": ty2,
            "mode": mode,
            "timestamp": time.time(),
            "all_boxes": [(d[1], d[2], d[0], d[4], d[5], d[6], d[7]) for d in all_waste_detections]
        }

    return Detection(
        id=str(uuid.uuid4()),
        wasteType=label,
        confidence=int(round(conf * 100)),
        distance=int(round(dist)),
        direction=direction,
        mode=mode,
    )


def draw_overlay(frame):
    global latest_target_box
    with target_box_lock:
        if latest_target_box is None:
            return frame
        
        # If the latest target detection is older than 2.0 seconds, do not draw it
        if time.time() - latest_target_box["timestamp"] > 2.0:
            return frame
            
        mode = latest_target_box["mode"]
        tx1, ty1, tx2, ty2 = latest_target_box["x1"], latest_target_box["y1"], latest_target_box["x2"], latest_target_box["y2"]
        all_boxes = latest_target_box["all_boxes"]
        label = latest_target_box["label"]
        direction = latest_target_box["direction"]
        dist = latest_target_box["dist"]
    
    # Draw all bounding boxes
    for d_label, d_conf, d_dist, dx1, dy1, dx2, dy2 in all_boxes:
        is_target = (dx1 == tx1 and dy1 == ty1 and dx2 == tx2 and dy2 == ty2)
        color = (0, 0, 255) if is_target else ((0, 255, 0) if mode == "land" else (255, 191, 0))
        thickness = 4 if is_target else 2
        cv2.rectangle(frame, (dx1, dy1), (dx2, dy2), color, thickness)
        
        text = f"{d_label} ({d_conf:.0%}) - {d_dist:.0f}cm"
        if is_target:
            text = f"[TARGET] {text}"
        cv2.putText(frame, text, (dx1, max(dy1 - 10, 25)), cv2.FONT_HERSHEY_SIMPLEX, 0.6, color, 2)

    # Draw overlay mission control text on the frame
    overlay_text = f"TARGET: {label.upper()} | {direction} | DIST: {dist:.0f}cm"
    cv2.putText(frame, overlay_text, (20, 45), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 255), 2)
    return frame


# ── YOLO worker loop (independent background processing) ─────
def yolo_worker_loop():
    global latest_detection, latest_error, DEFAULT_MODE, latest_detection_time

    bundle = None
    try:
        bundle = load_models()
    except Exception as exc:
        latest_error = f"Model load failed: {exc}"
        print(f"❌ YOLO worker error: {exc}")
        return

    while True:
        try:
            with raw_frame_lock:
                if latest_raw_frame is None:
                    frame = None
                else:
                    frame = latest_raw_frame.copy()

            if frame is None:
                time.sleep(0.1)
                continue

            # Run YOLO + CLIP + MiDaS models on the latest raw frame
            detection = detect_waste(bundle, frame, DEFAULT_MODE)
            if detection:
                with lock:
                    latest_detection = asdict(detection)
                    latest_detection_time = time.time()
                    latest_error = ""

            time.sleep(0.05)

        except Exception as exc:
            print(f"Error in YOLO worker loop: {exc}")
            time.sleep(1)


# ── Camera loop (stream publisher thread - runs at 30 FPS) ───
def camera_loop():
    global latest_frame, latest_error

    # Show a clean loading screen on startup while models load
    while latest_error in {"Loading YOLO models...", "Loading CLIP model...", "Loading MiDaS depth model..."}:
        loading = make_offline_frame("LOADING AI MODELS...")
        with frame_lock:
            latest_frame = loading
        time.sleep(0.5)

    while True:
        try:
            with raw_frame_lock:
                if latest_raw_frame is None:
                    frame = None
                else:
                    frame = latest_raw_frame.copy()

            if frame is None:
                status_msg = "CONNECTING TO CAMERA..." if "Connecting" in latest_error else "CAMERA OFFLINE"
                connecting = make_offline_frame(status_msg)
                with frame_lock:
                    latest_frame = connecting
                time.sleep(0.1)
                continue

            # Overlay bounding boxes immediately (flicker-free, <1ms overhead)
            annotated_frame = draw_overlay(frame)

            with frame_lock:
                latest_frame = annotated_frame

            time.sleep(0.033)  # Publish at ~30 FPS

        except Exception as exc:
            print(f"Error in camera loop: {exc}")
            offline = make_offline_frame("PROCESSOR ERROR")
            with frame_lock:
                latest_frame = offline
            time.sleep(1)


# ── Flask API routes ──────────────────────────────────────────
@app.get("/api/health")
def health():
    return jsonify({
        "ok": True,
        "error": latest_error,
        "streamUrl": ESP32_URL,
        "mode": DEFAULT_MODE,
    })


@app.get("/api/detection")
def detection():
    global latest_detection_time
    with lock:
        if latest_detection is None:
            return jsonify({"status": "idle", "error": latest_error})
        # If no waste is detected for more than 2 seconds, report idle to clear UI
        if time.time() - latest_detection_time > 2.0:
            return jsonify({"status": "idle", "error": latest_error})
        return jsonify(latest_detection)


@app.get("/api/stream")
def video_stream():
    def generate_mjpeg_stream():
        while True:
            with frame_lock:
                if latest_frame is None:
                    frame_to_send = None
                else:
                    frame_to_send = latest_frame.copy()

            if frame_to_send is not None:
                # Use JPEG quality 70 to reduce frame size by 3x and minimize Wi-Fi latency
                ret, jpeg = cv2.imencode('.jpg', frame_to_send, [int(cv2.IMWRITE_JPEG_QUALITY), 70])
                if ret:
                    frame_bytes = jpeg.tobytes()
                    yield (b'--frame\r\n'
                           b'Content-Type: image/jpeg\r\n\r\n' + frame_bytes + b'\r\n')
            time.sleep(0.03)  # Yield frame at ~30 FPS

    return Response(
        generate_mjpeg_stream(),
        mimetype="multipart/x-mixed-replace; boundary=frame"
    )


@app.post("/api/config")
def config():
    global ESP32_URL, DEFAULT_MODE
    data = request.get_json(silent=True) or {}
    if data.get("streamUrl"):
        ESP32_URL = data["streamUrl"]
        print(f"Stream URL updated: {ESP32_URL}")
    if data.get("mode") in {"land", "water"}:
        DEFAULT_MODE = data["mode"]
        print(f"Mode updated: {DEFAULT_MODE}")
    return jsonify({"ok": True, "streamUrl": ESP32_URL, "mode": DEFAULT_MODE})


# ── Entry point ───────────────────────────────────────────────
if __name__ == "__main__":
    print("=" * 50)
    print("  Waste Detector — YOLO + Flask Server")
    print("=" * 50)
    print(f"  Camera: {'Webcam' if USE_WEBCAM else 'ESP32-CAM'}")
    print(f"  Stream: {ESP32_URL if not USE_WEBCAM else f'Webcam index {WEBCAM_INDEX}'}")
    print(f"  API:    http://127.0.0.1:5000")
    print(f"  Health: http://127.0.0.1:5000/api/health")
    print("=" * 50)
    Thread(target=stream_reader_loop, daemon=True).start()
    Thread(target=yolo_worker_loop, daemon=True).start()
    Thread(target=camera_loop, daemon=True).start()
    app.run(host="127.0.0.1", port=5000, debug=False)