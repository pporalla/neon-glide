# 📘 Neon Glide - Technical Design & Architecture Documentation

This document explains the inner workings of **Neon Glide** in simple, plain English. If you are a fresher, beginner, or curious developer, this guide will help you understand the core systems, physics, math filters, and audio synthesis used in the game without getting lost in complex academic jargon!

---

## 🗺️ System Blueprint (How the parts talk)

Neon Glide is divided into distinct systems that run independently. Here is a simple layout of how data flows from your webcam to your speakers and screen:

```mermaid
graph TD
    Webcam[1. Webcam Video] -->|Sends 30 pictures per second| HandTracker[2. Hand Tracker]
    HandTracker -->|Finds Index Finger x,y| SignalFilter[3. Jitter Filter]
    SignalFilter -->|Smoothes shaky coordinates| GameState[4. Game State Center]
    
    subgraph Main Loop [Main Game Loop: Runs 60+ times per second]
        GameState -->|Tells ship target position| PhysicsEngine[5. Physics Engine]
        PhysicsEngine -->|Calculates ship speed & slides| Ship[Player Spacecraft]
        PhysicsEngine -->|Moves Asteroids & items| EntityPool[6. Entity Pool manager]
        PhysicsEngine -->|Checks if ship hit an obstacle| Collision[7. Collision Resolver]
        Collision -->|Updates health / score| GameState
    end
    
    MainLoop -->|Tells what to draw| CanvasRenderer[8. Canvas Renderer]
    CanvasRenderer -->|Stamps shapes onto screen| screen((HTML5 Canvas Screen))
    
    GameState -->|Triggers sounds| AudioSynth[9. Audio Synthesizer]
    AudioSynth -->|Sends sound waves| Speakers((Your Speakers))
```

---

## 🧠 Key Systems Explained (with Simple Analogies)

### 1. Decoupled Frame Processing (The Conveyor Belt)
* **The Problem**: Analyzing a webcam frame with Artificial Intelligence (MediaPipe) is heavy work for your computer. If we did this directly inside the game loop, the game would stutter and drop to 15-20 frames per second.
* **The Solution**: We split them up. 
  * The camera frames are processed on a **separate loop** at 30 FPS.
  * The main game loop (physics, animations, and inputs) runs at **60 to 120+ FPS**.
* **Analogy**: Think of a pizza kitchen. The delivery driver brings raw ingredients (camera frames) to the kitchen table 30 times an hour. The chef cooks the pizzas (game frames) 60 times an hour. The chef doesn't stop cooking to wait for the driver; they just cook whatever ingredients are currently on the table.

---

### 2. The Jitter Filters (Smoothing Your Movements)
When you hold your hand in front of a camera, your finger coordinates will jitter slightly due to camera static and small hand tremors. If the spaceship followed the raw data, it would vibrate constantly. We use two filters to solve this:

#### A. The Kalman Filter (The Expert Navigator)
* **What it does**: It doesn't just look at where your finger *is*—it estimates where your finger is *going* based on its speed and direction.
* **Analogy**: Imagine a ship sailing in a thick fog. An expert navigator tracks the ship's speed and heading. If the lighthouse beacon briefly flashes (a camera measurement), the navigator updates their calculations but doesn't throw them away. Even if the beacon flickers or jumps (camera noise), the navigator keeps the steering wheel steady, predicting the ship's true path.

#### B. The Dynamic EMA Filter (The Rubber Band)
* **What it does**: It adjusts its smoothing strength based on how fast you swipe.
* **Analogy**: Imagine a toy car tied to your hand with a rubber band:
  * **When you move slowly**: The rubber band is relaxed. Small hand shakes are absorbed by the rubber, and the toy car stays completely still and stable.
  * **When you swipe fast**: The rubber band stretches tight. The toy car instantly snaps to catch up with your hand, eliminating input lag.

---

### 3. Object Pooling (The Library Cards)
* **The Problem**: In JavaScript, creating new objects (like spawning a laser spark or an asteroid) and deleting them constantly creates "garbage" memory. Every few seconds, the browser will pause the game to clean up this memory (Garbage Collection), causing annoying stutters.
* **The Solution**: We pre-allocate all objects before the game starts. We create a fixed list (pool) of 150 particles, 30 obstacles, and 20 crystals.
* **Analogy**: Imagine a library that has 50 physical library cards. When a reader borrows a book, they are handed an active card. When they return the book, the card goes back into the desk drawer. The library never prints new cards or throws old ones in the trash; they just recycle the same 50 cards forever.

---

### 4. Procedural Audio Synthesizer (The Virtual Whistle)
* **The Problem**: Normal games load heavy audio files (.wav or .mp3) over the network. This makes the game slow to load and uses bandwidth.
* **The Solution**: Neon Glide has **zero audio files**. All sounds are generated in real-time using the browser's built-in sound card chip (Web Audio API).
* **Analogy**: Instead of playing a pre-recorded tape of a whistle, the game has a virtual whistle (an **Oscillator**). When a crystal is collected, the game blows the whistle, slides the pitch up rapidly (frequency sweep), and lets go of the button (gain envelope). For explosions, the game blows white noise through a muffler (lowpass filter) to create a rumbling sound.

---

### 5. High-DPI Scaling & Sprite Caching (The Rubber Stamp)
* **The Problem**: High-resolution screens (like Retina displays) have 2-4x more pixels. Drawing complex shapes with neon glows (shadow blurs) on millions of pixels is extremely slow for your graphics card.
* **The Solution**: We draw the crystals and stars once on a tiny, hidden canvas (offscreen sprite sheet) when the game loads. During the game, we just stamp copies of those cached images onto the screen.
* **Analogy**: Instead of drawing a detailed logo by hand on every single letter, you carve the logo into a rubber stamp once, dip it in ink, and stamp it on the pages. This is 10 times faster!

---

## 🎨 Neumorphic UI Design (How the visual depth is created)

The game UI was redesigned from glassmorphism to **Neumorphism (Soft UI)**. It creates a physical, tactile look where panels and buttons appear to merge into or pop out of the screen.

Neumorphism does not use borders. Instead, it relies on **two contrasting shadows** cast on a background of the *exact same color* (`#0c0c16`):
1. **Light Shadow (Top-Left)**: Casts a soft white highlight (`#161629`) simulating a light source shining from the top-left.
2. **Dark Shadow (Bottom-Right)**: Casts a soft dark shadow (`#030306`) simulating depth.

### Interactive Button Tactile Press
To make buttons feel physical when you hover or click them:
* **Raised State (Default)**: Shadows are cast *outward*, making the button look like it is popping out of the screen.
* **Sunken State (Hovered/Clicked)**: The CSS changes the shadow property to `inset` (casting shadows *inside* the button). This makes the button look like it has been physically pressed down into the control panel!
