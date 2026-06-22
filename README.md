# Neon Glide - Finger Tracking Arcade Game

**Neon Glide** is a production-ready, real-time arcade game controlled entirely using the player's index finger through their webcam. The application uses MediaPipe Hands to capture hand gestures, process coordinate data via low-latency noise reduction filters (Kalman/EMA), and render interactive glowing neon graphics on a HTML5 Canvas at 60+ FPS.

No external framework or asset dependencies are required. All sound effects and background music tracks are synthesized procedurally in real-time using the browser's Web Audio API.

---

## ⚡ Tech Stack & Performance Architecture

- **Frontend**: Vanilla HTML5, CSS3 (Glassmorphism + Keyframe animations), modern ES6+ Javascript.
- **Computer Vision**: MediaPipe Hands (loaded via jsDelivr CDN).
- **Rendering**: 2D HTML5 Canvas scaled dynamically for High-DPI/Retina displays, rendering offscreen sprite sheets for glows and stars.
- **Sound**: Procedural audio synthesizer (Web Audio API Oscillators, Custom Noise Buffers, and BiQuad Filters).
- **Object Pooling**: Pre-allocated structures for all hazards (asteroids, seeker missiles, mines), energy crystals, powerup tokens, and particles to achieve zero-allocation frames and prevent garbage collection spikes.
- **Non-blocking CV Threads**: Camera frame tracking is decoupled from rendering. The main game loop updates physics and ticks frames at 60-120Hz while MediaPipe analyzes webcam feeds asynchronously at 30Hz, eliminating lag.

---

## 🚀 Quick Start & Installation

Ensure you have [Node.js](https://nodejs.org/) installed, then follow these steps:

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Start Local Development Server**:
   ```bash
   npm run dev
   ```
   *Note: Vite will automatically launch a server, typically hosted on `http://localhost:5173`. The server is configured with `--host` to allow mobile/tablet devices on the same Wi-Fi network to connect via your local IP.*

3. **Build for Production**:
   ```bash
   npm run build
   ```

4. **Preview Production Build**:
   ```bash
   npm run preview
   ```

---

## 🎮 Gameplay & Power-ups

Use your **index finger** (or mouse/trackpad fallback) to glide the player spacecraft across the screen.

### Objective
Avoid collision with falling hazards while collecting energy items. Keep building your combo multiplier by picking up crystals in quick succession without taking damage!

### Power-ups
- 🛡️ **Shield (S)**: Grants absolute invincibility for 7 seconds. Outward blue bubble deflects incoming hazards.
- 🧲 **Magnet (M)**: Pulls all nearby crystals and multiplier stars toward the ship using simulated gravitational pull for 8 seconds.
- 🌀 **Time Warp (W)**: Slows all obstacle movement velocities down to 38% for 6 seconds, while the player moves at normal speeds.
- 💥 **Nova Pulse (P)**: Triggers an instant shockwave clearing all hazards currently on the screen, awarding immediate scores.

---

## 🛠️ Calibration & Optimization Guide

To achieve the targeted **<30ms tracking latency** and stable **60+ FPS**:

### 1. Optimal Physical Setup
- **Lighting**: Ensure moderate, even lighting. Strong backlighting (like sitting directly in front of a window) makes hand silhouettes hard for MediaPipe to segment.
- **Hand Placement**: Hold your hand 1.5 to 3 feet (0.5m to 1m) away from the camera. Keep your index finger pointing vertically or clearly distinguished from other folded fingers.
- **Camera Frame Rate**: Ensure your camera supports at least 30 FPS. Standard webcams usually lock exposure times in low light, dropping feed capture rates to 15 FPS. Turn on a light if you experience tracking lag.

### 2. Software Configuration Settings (`src/config/gameConfig.js`)
- **Model Complexity**: Set `modelComplexity: 0` for lower cpu/memory overhead on laptops or mobile phones, or `1` (default) for maximum accuracy on standard desktop systems.
- **Resolution**: Camera feeds are captured at a balanced `640x480` to minimize neural net processing times, while rendering happens at full display resolution.
- **Filters**: Choose between:
  - **2D Kalman Filter** (Default): Predicts physical coordinates using a state-space model. Best balance of speed and responsiveness.
  - **Dynamic Exponential Smoothing**: Scales alpha smoothing based on hand swipe velocities. Completely eliminates jitter when hand is stationary, and minimizes latency during fast movements.

---

## 🔍 Debug Mode

Toggle Debug Mode by pressing the **`D` key** during gameplay. The diagnostic overlay displays:
- Real-time **FPS** & **Frame Processing Latency** (ms).
- Active entity counts vs. Object pool capacities.
- MediaPipe **Tracking Confidence** (percentage).
- Raw unscaled camera coordinates.
- **Yellow collision boundaries** around active entities for collision bounding box verification.

---

## ❓ Troubleshooting

### 1. Camera access denied or "No camera found"
- Modern browsers require **localhost** or **HTTPS** secure contexts to request webcam permissions. Vite dev server runs on `localhost` by default which is allowed.
- Check browser privacy permission bars to ensure the webcam isn't locked.
- If using multiple cams, open **Settings** in the main menu to choose your webcam source from the dropdown.

### 2. High latency or input delay
- Ensure you aren't running heavy background processes or GPU-bound apps.
- Toggle **Control Method** in settings to **Mouse Fallback** to test if the delay is caused by MediaPipe hand processing on your system or the rendering thread.
- If using an external monitor on a laptop, ensure the browser is running on the dedicated GPU rather than integrated graphics.

### 3. Finger position jitters
- Ensure your hand is fully in the camera frame.
- Adjust the **Jitter Filter** option in settings.
- Avoid loose clothing or busy background patterns (like fans or plants) which can throw off hand landmark detection.
