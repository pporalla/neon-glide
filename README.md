# 🎮 Neon Glide - Finger Tracking Arcade Game

### 🚀 Play the Game Live: [neonglidegame.netlify.app](https://neonglidegame.netlify.app)

---

## 🌟 What is Neon Glide?

**Neon Glide** is a fast-paced, retro-neon arcade game that runs directly in your web browser. But here is the catch: **you don't need a keyboard, mouse, or controller to play it!** 

Instead, it uses your device's webcam to track your **index finger** in real-time. By moving your finger in front of the camera, you guide your spacecraft through a dangerous cosmic field, dodging red hazards, collecting energy crystals, and harnessing powerful upgrades.

Under the hood, the game uses advanced machine learning (computer vision) to track hand coordinates, math filters to smooth out hand jitters, and a real-time sound synthesizer to generate retro 8-bit sound effects dynamically.

---

## 🎮 How to Play

### 1. 🎥 Calibration Setup
To get the best tracking experience:
* **Position yourself**: Sit about **1.5 to 3 feet** away from your webcam.
* **Good Lighting**: Ensure your room is moderately lit. If the background is too bright (like a window behind you), the camera might only see your silhouette.
* **Show your index finger**: Hold your hand up and point your index finger vertically. Fold your other fingers down so the system can lock onto your fingertip easily.

### 2. 🕹️ Controls
* **Move**: Glide your index finger left, right, up, and down. The ship will smoothly slide and follow your finger.
* **Fallback Mode**: If you don't have a webcam or want to test controls, open **Settings** in the main menu and switch the control method to **Mouse / Touch**. The ship will snap directly to your cursor.
* **Pause**: Click the **PAUSE** button in the HUD or press the **`Esc`** or **`P`** key on your keyboard.
* **Debug Console**: Press the **`D`** key on your keyboard to toggle a developer diagnostics screen.

---

## 💎 Game Elements & Scoring

Avoid collision with red hazards. Collect crystals to score and build multipliers!

| Item | Name | Color | What It Does | Points / Effect |
| :--- | :--- | :--- | :--- | :--- |
| 🟢 | **Energy Crystal** | Green/Mint | Standard score item. | **+10 points** (multiplied by your current combo) |
| 🛡️ | **Shield (S)** | Neon Cyan | Wraps your ship in a forcefield. | **Invincibility for 7 seconds** + restores **+25% Health** |
| 🧲 | **Magnet (M)** | Neon Magenta | Magnetizes items toward you. | Pulls all crystals and multipliers automatically for **8 seconds** |
| 🌀 | **Time Warp (W)** | Neon Yellow | Slows down time. | Obstacle movements and spawning rates slow down to **38% speed for 6 seconds** |
| 💥 | **Nova Pulse (P)** | Neon Red | Instant screen shockwave. | **Clears all obstacles** on screen and awards bonus points |
| 🌟 | **Multiplier (+)** | Gold/Yellow | Increases score multiplier. | Increments **Combo Multiplier** (up to 10X) + **+20 points** bonus |
| 🔴 | **Asteroid** | Bright Red | Falling hazard. | Decreases your Core Integrity (Health) based on its size |
| 🚀 | **Seeker Missile** | Red/Pink | Homing hazard. | Actively steers and chases your ship. Stops homing once dodged |
| 💥 | **Floating Mine** | Orange | Slow-floating hazard. | Large hazard area; causes high damage upon collision |

---

## 🛠️ Step-by-Step Installation for Beginners

If you want to run this project locally on your computer, follow this step-by-step guide.

### Prerequisites (Things you need installed first)
1. **Node.js**: Node.js is a runtime environment that allows you to run Javascript on your computer. Download and install it from [nodejs.org](https://nodejs.org/). (Choose the LTS version).
2. **A Code Editor**: We recommend [Visual Studio Code](https://code.visualstudio.com/), which is free and beginner-friendly.

### Steps to Run the Project

#### Step 1: Clone or download the code
Download the project files to a folder on your computer.

#### Step 2: Open terminal in the project folder
* **On Windows**: Open VS Code, select **File -> Open Folder...** and choose the `MCP` project folder. Then, open the built-in terminal by pressing ``Ctrl + ` `` (control + backtick) or selecting **Terminal -> New Terminal** from the top menu.
* **On Mac**: Open Terminal, type `cd ` and drag the project folder from Finder into the terminal window, then press Enter.

#### Step 3: Install project packages
Type the following command in your terminal and press Enter:
```bash
npm install
```
*This reads the `package.json` file and downloads the necessary developer tools (like Vite) into a folder named `node_modules`.*

#### Step 4: Run the development server
Start the game server by running:
```bash
npm run dev
```
You will see output similar to this:
```
  VITE v5.4.21  ready in 534 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: http://192.168.31.171:5173/
```
Ctrl+Click the **Local** link (`http://localhost:5173`) to open the game in your browser and start playing!

---

## 🧠 How it Works (Under the Hood)

For beginners interested in the technology stack, here is how the core systems work:

### 1. The Rendering Engine (HTML5 Canvas)
Everything you see—the grid background scrolling, the spaceship, the particles, and the asteroids—is drawn frame-by-frame on a `<canvas>` element at 60 frames per second. It uses high-performance offscreen buffering to draw glows and complex shapes once and "stamp" them, preventing game lag.

### 2. Hand Tracking (MediaPipe Hands)
MediaPipe is a pre-trained machine learning model created by Google. It analyzes your webcam frames, locates your hand, and extracts 21 coordinates (landmarks). Landmark **8** is the tip of your index finger. The game reads this coordinate and translates it into canvas pixels.

### 3. Jitter Filtering (Kalman Filter)
Webcams and neural network detections can be noisy, making your finger position jump around slightly even if you hold it still. To fix this, the game runs your finger coordinates through a **2D Kalman Filter**. It estimates where your finger is moving based on its velocity and filters out the shaky noise, making the spaceship fly smoothly.

### 4. Audio Synthesizer (Web Audio API)
Instead of loading large audio files (.mp3) over the internet, all sounds are synthesized from scratch in real-time. The game creates electronic wave sounds (sine, triangle, square waves) and modulates their pitch, volume, and filter cutoff frequencies dynamically (e.g., sweeping pitch up for crystals, generating white noise for explosions).

---

## ❓ Frequently Asked Questions & Troubleshooting

#### Q: The game says "Webcam connection failed" or doesn't request camera permission.
* **Answer**: Web browsers only allow webcam access in secure contexts. When running locally, this is `http://localhost:5173/`. If you deploy it, it **must** use HTTPS (which Netlify provides automatically). Check your browser's address bar to make sure camera access isn't blocked.

#### Q: The game feels laggy or the ship reacts slowly to my movement.
* **Answer 1**: Make sure your room is bright enough. In dark rooms, webcams slow down their capture rate to let in light, which drops the tracking refresh rate.
* **Answer 2**: Go into **Settings** in the game menu and try changing the **Jitter Filter** or lower the **Webcam Resolution** options.

#### Q: My hand is in view, but the ship is not moving.
* **Answer**: Ensure your index finger is held upright and clearly visible. Hold your hand about 2 feet away from the lens. If your webcam is picking up busy patterns behind you (like a fan, curtains, or plants), it can confuse the tracking model.
