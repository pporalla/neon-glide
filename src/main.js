import { GAME_CONFIG } from './config/gameConfig.js';
import { CameraManager } from './camera/cameraManager.js';
import { HandTracker } from './tracking/handTracker.js';
import { DynamicEMAFilter, KalmanFilter2D } from './physics/filters.js';
import { PhysicsEngine } from './physics/engine.js';
import { EntityPool } from './game/entityPool.js';
import { GameState } from './game/gameState.js';
import { CanvasRenderer } from './render/canvasRenderer.js';
import { AudioSynth } from './audio/audioSynth.js';
import { UIController } from './ui/uiController.js';
import { FrameStats } from './utils/stats.js';

// Setup global state references
let camera, tracker, physics, pool, state, renderer, audio, ui, stats;
let emaFilter, kalmanFilter, activeFilter;

let lastFrameTime = performance.now();
let isProcessingFrame = false;
let controlMode = 'FINGER'; // FINGER or MOUSE

let lastTrackingTime = performance.now();
let smoothedTargetX = 400; // Initialized to default center
let smoothedTargetY = 500;

// Track raw mouse coordinate for fallback controls
const mouseCoord = { x: 0.5, y: 0.5, active: false };

/**
 * Initializes the entire application
 */
async function init() {
  const videoEl = document.getElementById('webcam-feed');
  const canvasEl = document.getElementById('game-canvas');

  // 1. Instantiate modules
  camera = new CameraManager(videoEl);
  tracker = new HandTracker(videoEl);
  physics = new PhysicsEngine();
  pool = new EntityPool();
  state = new GameState();
  renderer = new CanvasRenderer(canvasEl, videoEl);
  audio = new AudioSynth();
  ui = new UIController(state, audio, camera);
  stats = new FrameStats();

  // 2. Initialize smoothing filters
  emaFilter = new DynamicEMAFilter(
    GAME_CONFIG.tracking.smoothingAlpha,
    0.50,
    180
  );
  kalmanFilter = new KalmanFilter2D(0.08, 2.5);
  activeFilter = kalmanFilter; // Default to Kalman

  // 3. Setup event callbacks on the GameState
  state.onSFXTrigger = (type) => {
    switch (type) {
      case 'click': audio.playClick(); break;
      case 'countdown_tick': audio.playCountdownTick(); break;
      case 'score': audio.playScoreLaser(); break;
      case 'collision': audio.playExplosion(); break;
      case 'shield_hit': audio.playShieldDeflect(); break;
      case 'powerup': audio.playPowerupJingle(); break;
      case 'levelup': audio.playLevelUpChord(); break;
      case 'gameover': audio.playGameOverSlide(); break;
    }
  };

  state.onExplosionTrigger = () => {
    // Nova Pulse shockwave effect: clear all active hazards
    let hazardsCleared = 0;
    pool.obstacles.forEach(obs => {
      if (obs.active) {
        hazardsCleared++;
        pool.spawnExplosion(obs.x, obs.y, obs.color, 12, 180);
        obs.active = false;
      }
    });

    if (hazardsCleared > 0) {
      // Award score bonus for cleared elements
      state.collectScoreItem(15 * hazardsCleared);
    }
  };

  // 4. Hook UI Controller callbacks
  ui.onPlayRequest = () => {
    audio.resumeContext();
    state.startCountdown();
    ui.showScreen('HUD');
  };

  ui.onRestartRequest = () => {
    audio.resumeContext();
    state.startCountdown();
    pool.clear();
    ui.showScreen('HUD');
    audio.startBGM();
  };

  ui.onPauseToggle = () => {
    state.togglePause();
    if (state.state === 'PAUSED') {
      ui.showScreen('PAUSE');
    } else {
      ui.showScreen('HUD');
    }
  };

  ui.onQuitRequest = () => {
    state.reset();
    pool.clear();
    audio.stopBGM();
    ui.updateMenuScores();
    ui.showScreen('MENU');
  };

  ui.onSettingsChange = async (key, value) => {
    audio.resumeContext();
    
    if (key === 'camera') {
      try {
        ui.showScreen('LOADING');
        await camera.switchCamera(value);
        ui.showScreen('MENU');
      } catch (err) {
        console.error(err);
        alert('Could not switch to that camera device.');
        ui.showScreen('SETTINGS');
      }
    } else if (key === 'filter') {
      activeFilter = (value === 'EMA') ? emaFilter : kalmanFilter;
      activeFilter.reset();
    } else if (key === 'controls') {
      controlMode = value;
      if (controlMode === 'MOUSE') {
        state.trackingLost = false;
      }
    } else if (key === 'mirror') {
      GAME_CONFIG.camera.mirror = value;
    }
  };

  // 5. Connect mouse and touch fallback listeners
  setupFallbackControls(canvasEl);

  // 6. Listen to global window resize and pause hotkeys
  window.addEventListener('resize', () => {
    renderer.resize();
    if (state.state === 'PLAYING') {
      // Keep ship on screen
      physics.constrainToBounds(state.player, renderer.width, renderer.height);
    }
  });

  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (key === 'p' || e.key === 'Escape') {
      if (state.state === 'PLAYING' || state.state === 'PAUSED') {
        ui.onPauseToggle();
      }
    } else if (key === 'd') {
      // Toggle debug mode
      GAME_CONFIG.debug = !GAME_CONFIG.debug;
      console.log(`Debug Mode: ${GAME_CONFIG.debug ? 'ENABLED' : 'DISABLED'}`);
    }
  });

  // 7. Initialize camera and Hand tracker models
  try {
    await camera.enumerateCameras();
    await camera.start();
    await tracker.initialize();
    
    // Sync initial settings state into UI
    await ui.populateCameraList();
    ui.syncAudioSliders();
    ui.updateMenuScores();

    // Hook tracking callbacks
    tracker.onResults(handleTrackingResults);
    tracker.onTrackingLost(() => {
      if (controlMode === 'FINGER') {
        state.trackingLost = true;
      }
    });
    tracker.onTrackingFound(() => {
      state.trackingLost = false;
      activeFilter.reset();
      smoothedTargetX = state.player.x;
      smoothedTargetY = state.player.y;
      lastTrackingTime = performance.now();
    });

    state.onGameOver = () => {
      audio.stopBGM();
      ui.updateMenuScores();
      ui.showScreen('GAMEOVER');
    };

    // Hide loader, open main menu
    ui.showScreen('MENU');

    // Trigger asynchronous camera frame processing loop
    startCameraProcessing();

    // Fire BGM sequencer initially, but muted until play
    audio.startBGM();

    // Start main 60fps game loop
    requestAnimationFrame(gameLoop);

  } catch (error) {
    console.error('Core startup error:', error);
    alert('Webcam permission is required to play. Make sure your browser has camera access enabled.');
    // Keep loading screen or show error panel
    const loaderText = document.querySelector('#loading-overlay p');
    if (loaderText) {
      loaderText.innerHTML = `<span style="color:var(--hazard); font-weight:bold;">WEBCOM CONNECTION FAILED:</span><br>${error.message}<br><br>Please check browser permissions and reload.`;
      document.querySelector('#loading-overlay .loader-spinner').style.display = 'none';
    }
  }
}

/**
 * Handle coordinates returned from MediaPipe Hands (Index finger landmark)
 */
function handleTrackingResults(data) {
  if (data) {
    state.lastTrackingCoordinate = {
      x: data.x,
      y: data.y,
      confidence: data.confidence
    };

    if (!state.trackingLost) {
      const now = performance.now();
      const trackingDt = Math.min(0.1, (now - lastTrackingTime) / 1000);
      lastTrackingTime = now;

      let inputNormX = data.x;
      let inputNormY = data.y;

      // Mirror X axis if required
      if (GAME_CONFIG.camera.mirror) {
        inputNormX = 1.0 - inputNormX;
      }

      const targetPixelX = inputNormX * renderer.width;
      const targetPixelY = inputNormY * renderer.height;

      // Apply smoothing filter to coordinates
      const smoothed = activeFilter.filter(targetPixelX, targetPixelY, trackingDt);
      smoothedTargetX = smoothed.x;
      smoothedTargetY = smoothed.y;
    }
  }
}

/**
 * Separate, non-blocking camera frame push cycle.
 * This runs independently of the render loop to prevent blocking rendering FPS.
 */
async function startCameraProcessing() {
  const captureLoop = async () => {
    if (camera.stream && !isProcessingFrame) {
      isProcessingFrame = true;
      try {
        await tracker.sendFrame();
      } catch (err) {
        console.error('Frame processing failed:', err);
      } finally {
        isProcessingFrame = false;
      }
    }
    // Match capture interval close to webcam frame times
    setTimeout(captureLoop, 1000 / GAME_CONFIG.camera.idealFPS);
  };
  captureLoop();
}

/**
 * Setup Mouse and touch listeners to allow seamless control fallback
 */
function setupFallbackControls(canvas) {
  const updateCoord = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) / rect.width;
    const y = (clientY - rect.top) / rect.height;
    mouseCoord.x = Math.max(0, Math.min(1, x));
    mouseCoord.y = Math.max(0, Math.min(1, y));
  };

  canvas.addEventListener('mousemove', (e) => {
    updateCoord(e.clientX, e.clientY);
    mouseCoord.active = true;
  });

  canvas.addEventListener('touchmove', (e) => {
    if (e.touches && e.touches.length > 0) {
      updateCoord(e.touches[0].clientX, e.touches[0].clientY);
      mouseCoord.active = true;
    }
  }, { passive: true });

  canvas.addEventListener('mouseleave', () => {
    mouseCoord.active = false;
  });
}

/**
 * Main game loop running via requestAnimationFrame
 */
function gameLoop(now) {
  requestAnimationFrame(gameLoop);

  // A. Calculate Delta Time (capping at 0.1s to avoid large physics steps when backgrounded)
  let dt = (now - lastFrameTime) / 1000;
  lastFrameTime = now;
  if (dt > 0.1) dt = 0.1;

  // Tick statistics
  stats.tick();

  // B. Tick game state clocks and timers
  state.updateTimers(dt);

  // C. Physics updating
  if (state.state === 'PLAYING') {
    let targetX = smoothedTargetX;
    let targetY = smoothedTargetY;

    if (controlMode === 'MOUSE') {
      targetX = mouseCoord.x * renderer.width;
      targetY = mouseCoord.y * renderer.height;
    } else if (state.trackingLost) {
      // Fallback: stay where player was when tracking lost
      targetX = state.player.x;
      targetY = state.player.y;
    }

    const smoothedTarget = { x: targetX, y: targetY };

    // Apply ship glide mechanics towards smoothed target coordinate
    // If mouse control mode is active, make it feel snappier by setting direct control toggle
    const isMouse = (controlMode === 'MOUSE');
    physics.updatePlayer(state.player, smoothedTarget, dt, isMouse, renderer.width, renderer.height);

    // Log player movement trace
    state.updateTrail();

    // 2. Spawn entities
    spawnEntities(dt);

    // 3. Move and update active entities
    updateEntityPhysics(dt);

    // 4. Resolve collisions
    resolveCollisions();
  }

  // D. Render frame
  // Retrieve raw tracked coordinates to draw indicator inside PIP box
  const rawCoord = (controlMode === 'FINGER') ? state.lastTrackingCoordinate : null;
  renderer.render(state, pool, rawCoord, stats.fps, stats.frameTime);

  // E. Update overlay screens and timers
  ui.updateCountdown();
  ui.updateHUD();
}

/**
 * Handle scheduling of crystals, asteroids, and powerup cards
 */
function spawnEntities(dt) {
  // A. Obstacle Spawning (difficulty scales speed and interval frequencies)
  if (state.obstacleSpawnTimer <= 0) {
    const levelModifier = Math.min(3.0, 1 + (state.level - 1) * 0.15);
    const minTime = GAME_CONFIG.obstacles.minSpawnInterval / levelModifier;
    const maxTime = GAME_CONFIG.obstacles.maxSpawnInterval / levelModifier;
    
    state.obstacleSpawnTimer = (minTime + Math.random() * (maxTime - minTime)) / 1000;

    // Determine type: Asteroid (65%), Missile (25% on level >= 2), Mine (10% on level >= 3)
    let type = 'ASTEROID';
    let size = 20 + Math.random() * 25;
    
    const rand = Math.random();
    if (rand > 0.75 && state.level >= 2) {
      type = 'MISSILE';
      size = 15; // smaller, faster
    } else if (rand < 0.1 && state.level >= 3) {
      type = 'MINE';
      size = 28;
    }

    const startX = size + Math.random() * (renderer.width - size * 2);
    const startY = -size - 10;

    // Set horizontal/vertical speeds
    const baseSpeed = GAME_CONFIG.obstacles.minSpeed + (state.level - 1) * GAME_CONFIG.obstacles.speedStep;
    const speed = Math.min(GAME_CONFIG.obstacles.maxSpeed, baseSpeed * (0.85 + Math.random() * 0.3));
    
    let vx = (Math.random() - 0.5) * (speed * 0.4);
    let vy = speed;

    if (type === 'MISSILE') {
      // Missiles start slightly faster
      vy = speed * 1.25;
      vx = (state.player.x - startX) * 0.3; // point roughly towards player
    } else if (type === 'MINE') {
      vy = speed * 0.45; // float slow
      vx = 0;
    }

    pool.spawnObstacle(startX, startY, vx, vy, size, type, speed);
  }

  // B. Collectibles Spawning
  if (state.collectibleSpawnTimer <= 0) {
    state.collectibleSpawnTimer = GAME_CONFIG.collectibles.spawnInterval / 1000;

    const r = GAME_CONFIG.collectibles.radius;
    const x = r + Math.random() * (renderer.width - r * 2);
    const y = -r - 10;
    
    // 15% chance to spawn multiplier, 85% normal crystal
    const type = (Math.random() > 0.85) ? 'MULTIPLIER' : 'CRYSTAL';
    const vy = 120 + Math.random() * 80;

    pool.spawnCollectible(x, y, 0, vy, r, type);
  }

  // C. Power-ups Spawning
  if (state.powerupSpawnTimer <= 0) {
    state.powerupSpawnTimer = GAME_CONFIG.powerups.spawnInterval / 1000;

    if (Math.random() <= GAME_CONFIG.powerups.chance) {
      const keys = Object.keys(GAME_CONFIG.powerups.types);
      const randomKey = keys[Math.floor(Math.random() * keys.length)];
      const config = GAME_CONFIG.powerups.types[randomKey];

      const r = GAME_CONFIG.powerups.radius;
      const x = r + Math.random() * (renderer.width - r * 2);
      const y = -r - 10;
      const vy = 100 + Math.random() * 50;

      pool.spawnPowerUp(x, y, 0, vy, r, config);
    }
  }
}

/**
 * Move hazards, items, particles, and compute seeking missiles steer vectors
 */
function updateEntityPhysics(dt) {
  // Check if Slow Motion Warp is active: scales obstacle physics steps
  const isSlowMo = state.activePowerups.SLOWMO > 0;
  const obstacleDt = isSlowMo ? dt * 0.38 : dt;

  // 1. Update Obstacles (missiles steer)
  pool.obstacles.forEach(obs => {
    if (!obs.active) return;

    if (obs.type === 'MISSILE') {
      // Seek Player position: calculate vector steering only if above the player
      const isAbovePlayer = obs.y < state.player.y;
      if (isAbovePlayer) {
        const dx = state.player.x - obs.x;
        const dy = state.player.y - obs.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > 10) {
          const targetVx = (dx / dist) * obs.speed;
          const targetVy = (dy / dist) * obs.speed;

          // Smooth steering factor (interpolation)
          const steerForce = 0.048; // lower = sluggish, higher = intense homing
          obs.vx += (targetVx - obs.vx) * steerForce;
          obs.vy += (targetVy - obs.vy) * steerForce;
        }
      } else {
        // Once it passes the player, decay its horizontal velocity so it flies straight down
        obs.vx *= 0.95;
      }
    }

    physics.updateEntity(obs, obstacleDt);
  });

  // 2. Update Collectibles (magnet pulls)
  const isMagnet = state.activePowerups.MAGNET > 0;
  pool.collectibles.forEach(col => {
    if (!col.active) return;

    if (isMagnet) {
      // Gravity pull collectibles if within range (280px)
      const dist = physics.getDistance(state.player.x, state.player.y, col.x, col.y);
      if (dist < 280) {
        const dx = state.player.x - col.x;
        const dy = state.player.y - col.y;
        const speedMultiplier = 14.0 * (1 - dist / 280); // pulls faster as it gets closer
        col.vx += (dx / dist) * speedMultiplier * dt * 60;
        col.vy += (dy / dist) * speedMultiplier * dt * 60;
      }
    }

    physics.updateEntity(col, dt);
  });

  // 3. Update Powerups
  pool.powerups.forEach(p => {
    if (p.active) {
      physics.updateEntity(p, dt);
    }
  });

  // 4. Update Particle systems
  pool.updateParticles(dt);

  // 5. Clean up out of bounds objects
  pool.cleanupOutOfBounds(renderer.width, renderer.height);
}

/**
 * Bounding circle collision checking and callbacks triggers
 */
function resolveCollisions() {
  const p = state.player;

  // A. Player vs Hazards (Obstacles)
  pool.obstacles.forEach(obs => {
    if (!obs.active) return;

    if (physics.checkCircleCollision(p, obs)) {
      obs.active = false;
      
      const isShielded = state.activePowerups.SHIELD > 0;
      
      if (isShielded) {
        // Shield absorbs and breaks obstacle with dynamic spark cascade
        pool.spawnExplosion(obs.x, obs.y, '#00f0ff', 12, 160);
        state.damage(0); // triggers shield deflect sound
      } else {
        // Hull takes damage based on size
        const dmg = Math.round(obs.radius * 0.8);
        pool.spawnExplosion(obs.x, obs.y, obs.color, 20, 200);
        state.damage(dmg);
      }
    }
  });

  // B. Player vs Collectibles
  pool.collectibles.forEach(col => {
    if (!col.active) return;

    if (physics.checkCircleCollision(p, col)) {
      col.active = false;

      if (col.type === 'MULTIPLIER') {
        state.combo = Math.min(GAME_CONFIG.progression.maxCombo, state.combo + 1);
        state.comboTimer = GAME_CONFIG.progression.comboExpiryMs / 1000;
        // Award double points bonus on multiplier collection (collectScoreItem triggers score sound effect)
        state.collectScoreItem(GAME_CONFIG.collectibles.points * 2);
        pool.spawnExplosion(col.x, col.y, col.color, 15, 120);
      } else {
        // Normal crystal
        state.collectScoreItem(GAME_CONFIG.collectibles.points);
        pool.spawnExplosion(col.x, col.y, col.color, 8, 90);
      }
    }
  });

  // C. Player vs Powerups
  pool.powerups.forEach(power => {
    if (!power.active) return;

    if (physics.checkCircleCollision(p, power)) {
      power.active = false;
      state.activatePowerup(power.id);
      
      // Giant neon explosion particle ring
      pool.spawnExplosion(power.x, power.y, power.color, 25, 220);
    }
  });
}

// Kickstart booting process on content load
window.addEventListener('DOMContentLoaded', init);
