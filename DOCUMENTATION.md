# Neon Glide - Technical Architecture & Implementation Documentation

This document provides a detailed breakdown of the technical design, architectural patterns, signal processing filters, procedural audio synthesis, and design choices used to build **Neon Glide**.

---

## 🗺️ Architectural System Overview

Neon Glide is engineered around a **decoupled, multi-threaded execution model** designed to maintain 60+ FPS rendering and physics simulation, even when running heavy computer vision neural networks for hand tracking.

```mermaid
graph TD
    Webcam[Webcam Video Stream] -->|30 FPS| CameraManager[Camera Manager]
    CameraManager -->|Asynchronous Frame| HandTracker[MediaPipe Hand Tracker]
    HandTracker -->|Landmark 8 x,y| SignalFilter[Kalman / EMA Filter]
    SignalFilter -->|Smoothed Coordinates| GameState[Game State / Target Pos]
    
    subgraph Main Loop [Main Game Loop 60+ FPS via requestAnimationFrame]
        GameState -->|Target Coordinate| PhysicsEngine[Physics Engine]
        PhysicsEngine -->|Glide Ship Velocity| Ship[Player Spacecraft]
        PhysicsEngine -->|Update Positions| EntityPool[Entity Pool - Obstacles, Items]
        PhysicsEngine -->|Circle Collision Check| Collision[Collision Resolution]
        Collision -->|Update Health / Score| GameState
    end
    
    MainLoop -->|Render Call| CanvasRenderer[Canvas Renderer]
    CanvasRenderer -->|High-DPI Stamp| screen((HTML5 Canvas))
    
    GameState -->|SFX & BGM Events| AudioSynth[Web Audio API Synthesizer]
    AudioSynth -->|Audio Node Graph| Speakers((Audio Output))
```

---

## ⚡ Core Technical Components

### 1. Computer Vision & Signal Processing (`src/tracking/`, `src/physics/`)
The hand tracking is powered by **MediaPipe Hands** via a CDN integration.
* **Normalization**: The hand landmarks coordinates ($x, y$ from 0 to 1) are relative to the camera viewport. These are mirrored horizontally (if mirroring is enabled) and then scaled to match the physical canvas width and height.
* **Decoupled Processing**: The camera frame capture runs independently of the main game loop:
  ```javascript
  setTimeout(captureLoop, 1000 / idealFPS);
  ```
  This runs in a non-blocking loop, pushing frames asynchronously to MediaPipe. The rendering loop continues to draw and update physics at 60Hz or higher, preventing tracking bottlenecks from capping the game's framerate.
* **Low-Latency Signal Filtering**:
  * **2D Kalman Filter**: Models the hand's motion as a state vector containing both position and velocity:
    $$\mathbf{x} = [x, y, v_x, v_y]^T$$
    Using the time delta between consecutive frame arrivals ($trackingDt$), it predicts the state and updates it with the new camera measurement. It successfully filters out high-frequency hand tremors and noise while maintaining momentum-based predictive tracking.
  * **Dynamic Exponential Moving Average (EMA)**: Adjusts the smoothing weight ($\alpha$) dynamically based on how fast the hand moves:
    $$\alpha = \alpha_{min} + (\alpha_{max} - \alpha_{min}) \cdot t^2$$
    Where $t$ is the ratio of hand velocity to sensitivity. During fast hand swipes, $\alpha$ increases to minimize tracking lag; when the hand is stationary, $\alpha$ decays to eliminate position jitter completely.

---

### 2. Physics & Engine Loop (`src/physics/engine.js`, `src/game/`)
* **Inertial Glide Mechanics**: The player's ship doesn't snap directly to your finger's position (unless mouse mode is active). Instead, it glides towards the smoothed tracking coordinate using simulated thruster acceleration and linear friction:
  $$v_{new} = v_{old} + dx \cdot \text{speed} \cdot dt \cdot 60$$
  $$v_{final} = v_{new} \cdot \text{friction}^{dt \cdot 60}$$
  This physics scaling ensures consistent ship control speed across different screen refresh rates (e.g. 60Hz, 120Hz, or 144Hz monitors).
* **Circle-to-Circle Collision**: Bounding circle collision detection is computed rapidly using squared distances to avoid expensive square root calculations during the collision checks:
  $$dx^2 + dy^2 < (r_1 + r_2)^2$$
* **Object Pooling**: To prevent CPU spikes and frame stutters due to JavaScript Garbage Collection (GC) sweeps, the game utilizes pre-allocated object pools (`EntityPool`) for all active game elements:
  * **Obstacles** (Asteroids, Seeking Missiles, Mines)
  * **Collectibles** (Energy Crystals, Multipliers)
  * **Power-ups** (Shields, Magnets, Time Warp, Nova Pulse)
  * **Particles** (Sparks, expanding halo shockwaves)
  
  When an entity spawns or is destroyed, its status is toggled (`active = true/false`) rather than allocating new objects or deleting them.

---

### 3. Procedural Audio Synthesizer (`src/audio/audioSynth.js`)
Neon Glide contains **zero audio file assets** (.mp3, .wav, or .ogg). All sound effects and background music loops are synthesized in real-time using the **Web Audio API**:
* **Sound Effects (SFX)**:
  * **Crystals**: Synthesized using a short, high-frequency **sine oscillator** frequency sweep (laser sound).
  * **Explosions/Hits**: Generated using a custom **noise buffer** (white noise) routed through a **lowpass filter** with a decaying frequency cutoff and gain envelope.
  * **Shield Deflection**: Synthesized using a **triangle oscillator** modulated by a frequency-decaying envelope for a metallic bounce effect.
  * **Level Up**: A synthesized minor-to-major chord progression played using stacked oscillators.
* **Background Music (BGM)**:
  * An automated sequencer schedules notes dynamically using oscillators and gain envelopes to create a looping, progressive 8-bit retro background theme.

---

### 4. High-Performance Canvas Rendering (`src/render/canvasRenderer.js`)
* **Device Pixel Ratio (Retina/High-DPI)**: The renderer scales the drawing buffer to match the device's physical pixel density, preventing blurriness on modern high-resolution screens:
  ```javascript
  const dpr = window.devicePixelRatio || 1;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.scale(dpr, dpr);
  ```
* **Offscreen Sprite Caching**: Canvas shadow blur filters (like `shadowBlur` for glows) are extremely expensive to compute on every frame. To solve this, the renderer draws glowy crystals and multiplier stars once on an **offscreen canvas** and then stamps them onto the main canvas using `drawImage`, yielding a **2-3x speedup** in rendering performance.

---

## 🎨 Neumorphic Design System (CSS)

The UI layer is designed using **Dark Neumorphism (Soft UI)**, giving elements a physical, extruded appearance blending into the dark space backdrop.

### Neumorphic Styling Variables
* **Base Background**: `#0c0c16` (Deep Space Dark Slate)
* **Lighter Highlight Shadow**: `#161629` (Extruded Light Accent)
* **Darker Recess Shadow**: `#030306` (Recessed Dark Shadow)

```css
/* Raised Neumorphic Card / Panel */
.panel {
  background: #0c0c16;
  box-shadow: 12px 12px 24px #030306, 
             -12px -12px 24px #161629;
  border-radius: 24px;
}

/* Sunken / Recessed Neumorphic Input Slot */
.setting-row select {
  background: #0c0c16;
  box-shadow: inset 3px 3px 6px #030306, 
              inset -3px -3px 6px #161629;
}
```

### Tactile Press Physics
Buttons (`.btn`) feature hover transitions that simulate a physical click:
- **Default State**: Raised neumorphic card (box-shadow cast outwards).
- **Hover/Active State**: The shadows are flipped to `inset` shadows, creating a "sunken" depressed effect as if the button has been physically pushed down, accompanied by a glowing cyan outline.

---

## 🔧 Codebase File Layout

```bash
d:\AI Projects\MCP\
├── index.html                   # HTML Entry point (structure, overlays, CDN scripts)
├── index.css                    # Neumorphism UI Stylesheet & layout system
├── package.json                 # Project configuration (dependencies, build scripts)
└── src/
    ├── main.js                  # App bootstrap, game loops, & camera input handlers
    ├── config/
    │   └── gameConfig.js        # Global configuration coefficients (balance, speeds, audio)
    ├── camera/
    │   └── cameraManager.js     # Webcam stream acquisition, media constraints, & Enumeration
    ├── tracking/
    │   └── handTracker.js       # MediaPipe Hands interaction and landmark extraction
    ├── physics/
    │   ├── filters.js           # 2D Kalman and Dynamic EMA coordinate filters
    │   └── engine.js            # Inertial glide, bounds constraint, & collisions
    ├── game/
    │   ├── gameState.js         # Score, level timer, combos, shake, & BGM states
    │   └── entityPool.js        # Obstacles, Collectibles, & Spark particles pooling
    ├── render/
    │   └── canvasRenderer.js    # Canvas rendering, PIP camera feed, & sprite caching
    ├── audio/
    │   └── audioSynth.js        # Procedural synth Web Audio oscillators & sequencer
    └── utils/
        └── stats.js             # Performance diagnostics (FPS tracker, processing times)
```
