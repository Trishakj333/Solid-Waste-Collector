(function () {
  const storage = {
    get(key, fallback) {
      try {
        const value = localStorage.getItem(key);
        return value === null ? fallback : JSON.parse(value);
      } catch (error) {
        return fallback;
      }
    },
    set(key, value) {
      localStorage.setItem(key, JSON.stringify(value));
    }
  };

  function initHeroScene() {
    const canvas = document.getElementById("heroScene");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    let ratio = 1;
    const particles = Array.from({ length: 70 }, (_, index) => ({
      x: (index * 83) % 1200,
      y: (index * 47) % 700,
      r: 1.4 + (index % 4),
      speed: 0.22 + (index % 5) * 0.05
    }));

    function resize() {
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    function roundedRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }

    function drawRobot(t) {
      const cx = width * 0.66 + Math.sin(t * 0.0012) * 24;
      const cy = height * 0.48 + Math.cos(t * 0.001) * 12;
      const scale = Math.max(0.72, Math.min(1.05, width / 1180));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.rotate(Math.sin(t * 0.0009) * 0.035);

      ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
      ctx.shadowBlur = 36;
      ctx.shadowOffsetY = 24;
      ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
      ctx.beginPath();
      ctx.ellipse(0, 128, 230, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = "#11191c";
      roundedRect(-170, -58, 340, 118, 22);
      ctx.fill();

      const bodyGradient = ctx.createLinearGradient(-160, -70, 160, 80);
      bodyGradient.addColorStop(0, "#314f47");
      bodyGradient.addColorStop(0.5, "#223238");
      bodyGradient.addColorStop(1, "#245063");
      ctx.fillStyle = bodyGradient;
      roundedRect(-152, -72, 304, 124, 20);
      ctx.fill();

      ctx.fillStyle = "#f3b33d";
      roundedRect(-112, -26, 224, 38, 12);
      ctx.fill();
      ctx.fillStyle = "rgba(16, 33, 42, 0.38)";
      for (let i = -92; i <= 90; i += 28) {
        roundedRect(i, -22, 14, 30, 6);
        ctx.fill();
      }

      ctx.fillStyle = "#d9ebe4";
      roundedRect(-36, -118, 72, 48, 14);
      ctx.fill();
      ctx.fillStyle = "#168fc4";
      ctx.beginPath();
      ctx.arc(0, -94, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ff6b57";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -94, 23, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#0a1012";
      [-108, 108].forEach((x) => {
        ctx.beginPath();
        ctx.arc(x, 72, 42, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#59b36f";
        ctx.beginPath();
        ctx.arc(x, 72, 22, 0, Math.PI * 2);
        ctx.fill();
      ctx.fillStyle = "#0a1012";
      });

      ctx.strokeStyle = "rgba(84, 208, 218, 0.85)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(152, -18);
      ctx.quadraticCurveTo(214, -52, 246, -12);
      ctx.stroke();

      ctx.restore();
    }

    function draw(time) {
      ctx.clearRect(0, 0, width, height);
      const horizon = height * 0.68;

      const sky = ctx.createLinearGradient(0, 0, width, height);
      sky.addColorStop(0, "#0e171a");
      sky.addColorStop(0.5, "#172226");
      sky.addColorStop(1, "#20261f");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      particles.forEach((particle, index) => {
        particle.x = (particle.x + particle.speed) % (width + 50);
        particle.y += Math.sin(time * 0.001 + index) * 0.05;
        ctx.fillStyle = index % 2 ? "rgba(115, 199, 223, 0.18)" : "rgba(139, 207, 140, 0.18)";
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = "rgba(104, 151, 96, 0.62)";
      ctx.beginPath();
      ctx.moveTo(0, horizon);
      for (let x = 0; x <= width; x += 90) {
        ctx.lineTo(x, horizon + Math.sin(x * 0.015 + time * 0.001) * 16);
      }
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      const water = ctx.createLinearGradient(0, horizon - 30, 0, height);
      water.addColorStop(0, "rgba(82, 155, 176, 0.58)");
      water.addColorStop(1, "rgba(39, 95, 117, 0.84)");
      ctx.fillStyle = water;
      ctx.beginPath();
      ctx.moveTo(width * 0.42, horizon + 20);
      for (let x = width * 0.42; x <= width; x += 42) {
        ctx.lineTo(x, horizon + 28 + Math.sin(x * 0.03 + time * 0.002) * 10);
      }
      ctx.lineTo(width, height);
      ctx.lineTo(width * 0.52, height);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(222, 247, 255, 0.34)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const y = horizon + 54 + i * 22;
        ctx.beginPath();
        for (let x = width * 0.47; x <= width; x += 32) {
          const waveY = y + Math.sin(x * 0.026 + time * 0.002 + i) * 5;
          if (x === width * 0.47) ctx.moveTo(x, waveY);
          else ctx.lineTo(x, waveY);
        }
        ctx.stroke();
      }

      drawRobot(time);
      requestAnimationFrame(draw);
    }

    resize();
    window.addEventListener("resize", resize);
    requestAnimationFrame(draw);
  }

  function drawBarChart(canvas, labels, values, options = {}) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const width = canvas.width;
    const height = canvas.height;
    const padding = { top: 22, right: 22, bottom: 46, left: 44 };
    const max = Math.max(...values, 1);
    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = "rgba(237,247,243,0.06)";
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "rgba(237,247,243,0.12)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i += 1) {
      const y = padding.top + ((height - padding.top - padding.bottom) / 4) * i;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(width - padding.right, y);
      ctx.stroke();
    }

    const plotWidth = width - padding.left - padding.right;
    const barGap = 10;
    const barWidth = Math.max(12, plotWidth / values.length - barGap);
    values.forEach((value, index) => {
      const barHeight = (value / max) * (height - padding.top - padding.bottom);
      const x = padding.left + index * (plotWidth / values.length) + barGap / 2;
      const y = height - padding.bottom - barHeight;
      const gradient = ctx.createLinearGradient(0, y, 0, height - padding.bottom);
      gradient.addColorStop(0, options.color || "#168fc4");
      gradient.addColorStop(1, options.altColor || "#59b36f");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, 8);
      ctx.fill();
      ctx.fillStyle = "#b8c9c5";
      ctx.font = "700 13px Inter, Arial";
      ctx.textAlign = "center";
      ctx.fillText(labels[index], x + barWidth / 2, height - 18);
    });
  }

  function initDashboard() {
    const page = document.querySelector(".dashboard-page");
    if (!page) return;

    const yoloStatus = document.getElementById("yoloStatus");
    const modeDetail = document.getElementById("modeDetail");
    const wasteType = document.getElementById("wasteType");
    const confidenceValue = document.getElementById("confidenceValue");
    const distanceValue = document.getElementById("distanceValue");
    const distanceGauge = document.getElementById("distanceGauge");
    const wasteCountEl = document.getElementById("wasteCount");
    const dayChart = document.getElementById("dayChart");
    const hourChart = document.getElementById("hourChart");
    const locationChart = document.getElementById("locationChart");
    const heatmapCanvas = document.getElementById("heatmapCanvas");
    const streamUrl = document.getElementById("streamUrl");
    const streamImage = document.getElementById("streamImage");
    const cameraFrame = document.getElementById("cameraFrame");
    const streamStatus = document.getElementById("streamStatus");
    const locationName = document.getElementById("locationName");
    const locationCount = document.getElementById("locationCount");
    const locationMode = document.getElementById("locationMode");
    const historyList = document.getElementById("historyList");

    let currentMode = storage.get("aquaterra-mode", "land");
    let counts = storage.get("aquaterra-counts", { land: 0, water: 0 });
    let history = storage.get("aquaterra-history", []);
    let locations = storage.get("aquaterra-locations", [
      { name: "North Bank", mode: "land", count: 18, x: 0.22, y: 0.34 },
      { name: "Lake Gate", mode: "water", count: 31, x: 0.58, y: 0.48 },
      { name: "Canal Edge", mode: "water", count: 14, x: 0.76, y: 0.28 }
    ]);
    let lastDetectionId = storage.get("aquaterra-last-detection-id", "");
    let lastDetectionAt = 0;

    const detections = [
      { wasteType: "Plastic Bottle", confidence: 91, distance: 18 },
      { wasteType: "Metal Can", confidence: 86, distance: 24 },
      { wasteType: "Paper Cup", confidence: 79, distance: 32 },
      { wasteType: "Organic Waste", confidence: 83, distance: 15 },
      { wasteType: "Food Wrapper", confidence: 88, distance: 21 }
    ];

    function setMode(mode) {
      currentMode = mode;
      page.dataset.mode = mode;
      storage.set("aquaterra-mode", mode);
      document.querySelectorAll("[data-mode-button]").forEach((button) => {
        button.classList.toggle("active", button.dataset.modeButton === mode);
      });
      modeDetail.textContent = mode === "land" ? "Land waste details" : "Water waste details";
      locationMode.value = mode;
      updateCount();
      drawCharts();
      sendYoloConfig();
    }

    function setDetection(detection) {
      const type = detection.wasteType || detection.type || "Unknown Waste";
      const confidence = Math.round(Number(detection.confidence) || 0);
      const distance = Math.round(Number(detection.distance) || 0);
      wasteType.textContent = type;
      confidenceValue.textContent = confidence;
      distanceValue.textContent = distance;
      const maxOffset = 302;
      const normalized = Math.min(distance || 60, 60) / 60;
      distanceGauge.style.strokeDashoffset = String(maxOffset * normalized);
    }

    function updateCount() {
      wasteCountEl.textContent = counts[currentMode] || 0;
      storage.set("aquaterra-counts", counts);
    }

    function labelForMode(mode) {
      return mode === "water" ? "Water" : "Land";
    }

    function normalizeDetection(raw, source = "yolo") {
      const mode = raw.mode === "water" || raw.mode === "land" ? raw.mode : currentMode;
      const type = raw.wasteType || raw.type || raw.label || "Unknown Waste";
      const confidence = Math.round(Number(raw.confidence) || 0);
      const distance = Math.round(Number(raw.distance) || 0);
      const id = raw.id || `${source}-${mode}-${type}-${Date.now()}`;
      return { id, mode, wasteType: type, confidence, distance, source };
    }

    function recordDetection(raw, options = {}) {
      const detection = normalizeDetection(raw, options.source || "yolo");
      const now = Date.now();
      const isDuplicate = detection.id === lastDetectionId || now - lastDetectionAt < 3500;
      setDetection(detection);
      if (isDuplicate && !options.force) return;

      lastDetectionId = detection.id;
      lastDetectionAt = now;
      storage.set("aquaterra-last-detection-id", lastDetectionId);
      counts[detection.mode] = (counts[detection.mode] || 0) + 1;
      history.unshift({
        id: detection.id,
        mode: detection.mode,
        wasteType: detection.wasteType,
        confidence: detection.confidence,
        distance: detection.distance,
        timestamp: new Date().toISOString()
      });
      history = history.slice(0, 80);
      storage.set("aquaterra-history", history);
      updateCount();
      renderHistory();
      drawCharts();
    }

    function drawCharts() {
      const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const dayValues = Array(7).fill(0);
      const hourLabels = ["6", "9", "12", "15", "18", "21"];
      const hourValues = Array(hourLabels.length).fill(0);

      history.forEach((entry) => {
        if (entry.mode !== currentMode) return;
        const date = new Date(entry.timestamp);
        if (Number.isNaN(date.getTime())) return;
        dayValues[date.getDay()] += 1;
        const hour = date.getHours();
        const bucket = Math.min(hourLabels.length - 1, Math.max(0, Math.floor((hour - 6) / 3)));
        hourValues[bucket] += 1;
      });

      drawBarChart(dayChart, days, dayValues, {
        color: currentMode === "water" ? "#73c7df" : "#8bcf8c",
        altColor: "#d7c17d"
      });
      drawBarChart(hourChart, hourLabels, hourValues, {
        color: currentMode === "water" ? "#73c7df" : "#8bcf8c",
        altColor: "#eaa071"
      });
    }

    function drawHeatmap() {
      if (!heatmapCanvas) return;
      const ctx = heatmapCanvas.getContext("2d");
      const width = heatmapCanvas.width;
      const height = heatmapCanvas.height;
      ctx.clearRect(0, 0, width, height);

      const bg = ctx.createLinearGradient(0, 0, width, height);
      bg.addColorStop(0, "#162422");
      bg.addColorStop(0.52, "#13252c");
      bg.addColorStop(1, "#25281f");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = "rgba(237,247,243,0.12)";
      ctx.lineWidth = 2;
      for (let x = 44; x < width; x += 82) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 46, height);
        ctx.stroke();
      }
      for (let y = 38; y < height; y += 68) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y + 28);
        ctx.stroke();
      }

      locations.forEach((point) => {
        const x = point.x * width;
        const y = point.y * height;
        const radius = 34 + Math.min(point.count, 60);
        const gradient = ctx.createRadialGradient(x, y, 4, x, y, radius);
        const core = point.mode === "water" ? "115, 199, 223" : "139, 207, 140";
        gradient.addColorStop(0, `rgba(${core}, 0.85)`);
        gradient.addColorStop(0.34, "rgba(234, 160, 113, 0.38)");
        gradient.addColorStop(1, `rgba(${core}, 0)`);
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = point.mode === "water" ? "#73c7df" : "#8bcf8c";
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = "800 13px Inter, Arial";
        ctx.fillText(`${point.name} (${labelForMode(point.mode)})`, x + 12, y - 8);
        ctx.font = "700 12px Inter, Arial";
        ctx.fillStyle = "#d9ebe4";
        ctx.fillText(`${point.count} items`, x + 12, y + 10);
      });
    }

    function drawLocationChart() {
      drawBarChart(
        locationChart,
        locations.map((point) => `${point.name.slice(0, 5)}-${point.mode === "water" ? "W" : "L"}`),
        locations.map((point) => point.count),
        { color: "#d7c17d", altColor: "#eaa071" }
      );
    }

    function updateLocations() {
      storage.set("aquaterra-locations", locations);
      drawHeatmap();
      drawLocationChart();
    }

    function connectStream(url) {
      const cleanUrl = url.trim();
      storage.set("aquaterra-stream-url", cleanUrl);
      if (!cleanUrl) {
        cameraFrame.classList.remove("connected");
        streamImage.removeAttribute("src");
        streamStatus.textContent = "Waiting for URL";
        const title = document.querySelector("#streamPlaceholder strong");
        const text = document.querySelector("#streamPlaceholder p");
        if (title) title.textContent = "ESP32-CAM Preview";
        if (text) text.textContent = "Paste your stream URL while your laptop and camera are on the same Wi-Fi.";
        return;
      }
      // Point the stream source to the YOLO python proxy stream instead of direct ESP32-CAM
      streamImage.src = "http://127.0.0.1:5000/api/stream?t=" + Date.now();
      cameraFrame.classList.remove("connected"); // Wait for actual Python connection to show stream
      streamStatus.textContent = "Connecting...";
      sendYoloConfig();
    }

    async function sendYoloConfig() {
      try {
        await fetch("http://127.0.0.1:5000/api/config", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            streamUrl: streamUrl.value.trim(),
            mode: currentMode
          })
        });
      } catch (error) {
        // The dashboard still works when the Python YOLO server is offline.
      }
    }

    function renderHistory() {
      if (!historyList) return;
      if (!history.length) {
        historyList.innerHTML = `<div class="empty-history">No waste collection history yet. Start YOLO or press AI to simulate one detection.</div>`;
        return;
      }
      historyList.innerHTML = history.map((entry) => {
        const time = new Date(entry.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        const confidence = Number(entry.confidence) || 0;
        return `
          <div class="history-row">
            <span>${time}</span>
            <strong>${entry.wasteType}</strong>
            <span>${labelForMode(entry.mode)}</span>
            <span>${confidence}%</span>
          </div>
        `;
      }).join("");
    }

    async function pollYolo() {
      const title = document.querySelector("#streamPlaceholder strong");
      const text = document.querySelector("#streamPlaceholder p");
      try {
        const response = await fetch("http://127.0.0.1:5000/api/detection", { cache: "no-store" });
        if (!response.ok) throw new Error("YOLO server offline");
        const data = await response.json();
        if (yoloStatus) {
          yoloStatus.textContent = data.status === "idle" ? "YOLO Waiting" : "YOLO Connected";
          yoloStatus.classList.add("online");
        }

        // Check if there is an active connection error from the python backend
        if (data.error) {
          cameraFrame.classList.remove("connected");
          streamStatus.textContent = "Camera Offline";
          if (title) title.textContent = "Camera Offline";
          if (text) text.textContent = data.error;
        } else if (streamUrl.value.trim()) {
          // Connected successfully! Show the stream
          cameraFrame.classList.add("connected");
          streamStatus.textContent = "Stream connected";
        }

        if (data && data.wasteType) {
          recordDetection(data);
        } else if (data && data.status === "idle") {
          // Clear current detection display when no waste is noticed
          setDetection({ wasteType: "None", confidence: 0, distance: 60 });
        }
      } catch (error) {
        if (yoloStatus) {
          yoloStatus.textContent = "YOLO Offline";
          yoloStatus.classList.remove("online");
        }
        cameraFrame.classList.remove("connected");
        streamStatus.textContent = "YOLO Offline";
        if (title) title.textContent = "YOLO Server Offline";
        if (text) text.textContent = "The Python YOLO server is not running. Please start start-yolo-server.bat.";
      }
    }

    document.querySelectorAll("[data-mode-button]").forEach((button) => {
      button.addEventListener("click", () => setMode(button.dataset.modeButton));
    });

    document.querySelectorAll("[data-panel]").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll("[data-panel]").forEach((button) => button.classList.remove("active"));
        document.querySelectorAll(".dash-panel").forEach((panel) => panel.classList.remove("active"));
        tab.classList.add("active");
        document.getElementById(tab.dataset.panel).classList.add("active");
        if (tab.dataset.panel === "chartsPanel") drawCharts();
        if (tab.dataset.panel === "locationPanel") updateLocations();
      });
    });

    document.getElementById("simulateYolo").addEventListener("click", () => {
      // Nothing happens when AI is clicked.
    });

    document.getElementById("resetWaste").addEventListener("click", () => {
      counts[currentMode] = 0;
      history = history.filter((entry) => entry.mode !== currentMode);
      updateCount();
      storage.set("aquaterra-history", history);
      renderHistory();
      drawCharts();
      setDetection({ wasteType: "None", confidence: 0, distance: 60 });
    });

    document.getElementById("shuffleCharts").addEventListener("click", drawCharts);

    document.getElementById("streamForm").addEventListener("submit", (event) => {
      event.preventDefault();
      connectStream(streamUrl.value);
    });

    document.getElementById("locationForm").addEventListener("submit", (event) => {
      event.preventDefault();
      const name = locationName.value.trim();
      const locationWasteCount = Number(locationCount.value);
      if (!name || !Number.isFinite(locationWasteCount) || locationWasteCount < 1) return;

      const seed = name.split("").reduce((total, char) => total + char.charCodeAt(0), 0);
      locations.push({
        name,
        mode: locationMode.value === "water" ? "water" : "land",
        count: locationWasteCount,
        x: 0.12 + ((seed * 37) % 76) / 100,
        y: 0.16 + ((seed * 53) % 68) / 100
      });
      locationName.value = "";
      locationCount.value = "";
      updateLocations();
    });

    document.getElementById("clearLocations").addEventListener("click", () => {
      locations = [];
      updateLocations();
    });

    document.getElementById("clearHistory").addEventListener("click", () => {
      history = [];
      counts = { land: 0, water: 0 };
      storage.set("aquaterra-history", history);
      updateCount();
      renderHistory();
      drawCharts();
      setDetection({ wasteType: "None", confidence: 0, distance: 60 });
    });

    const savedUrl = storage.get("aquaterra-stream-url", "");
    streamUrl.value = savedUrl;
    // connectStream(savedUrl); // Disabled auto-connect on load
    setMode(currentMode);
    setDetection(detections[0]);
    updateCount();
    renderHistory();
    drawCharts();
    updateLocations();
    pollYolo();
    setInterval(pollYolo, 1800);
  }

  if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const radius = Math.min(r, w / 2, h / 2);
      this.beginPath();
      this.moveTo(x + radius, y);
      this.lineTo(x + w - radius, y);
      this.quadraticCurveTo(x + w, y, x + w, y + radius);
      this.lineTo(x + w, y + h - radius);
      this.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
      this.lineTo(x + radius, y + h);
      this.quadraticCurveTo(x, y + h, x, y + h - radius);
      this.lineTo(x, y + radius);
      this.quadraticCurveTo(x, y, x + radius, y);
      this.closePath();
    };
  }

  initHeroScene();
  initDashboard();
}());
