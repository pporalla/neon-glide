/**
 * Neon Glide - Game Configuration
 */
export const GAME_CONFIG = {
  // Debug mode settings
  debug: false,

  // Camera settings
  camera: {
    targetWidth: 640,
    targetHeight: 480,
    idealFPS: 30, // 30 is standard for webcams; tracking executes at camera FPS
    mirror: true
  },

  // MediaPipe hands settings
  tracking: {
    minDetectionConfidence: 0.6,
    minTrackingConfidence: 0.6,
    modelComplexity: 1, // 0 for speed, 1 for accuracy
    lostTimeoutMs: 300,  // How long tracking can be lost before declaring lost status
    smoothingAlpha: 0.18, // Lower = smoother but slight lag; higher = responsive but jittery
    useKalman: true       // Enable secondary Kalman filtering
  },

  // Player physics
  player: {
    radius: 20,
    speed: 0.15,      // Acceleration multiplier
    friction: 0.88,    // Friction decay rate
    trailLength: 15,   // Number of history points for ship trail
    maxVelocity: 15    // Cap to avoid wild speed leaps
  },

  // Hazard / Obstacle settings
  obstacles: {
    minSpawnInterval: 600, // ms
    maxSpawnInterval: 1800, // ms
    minSpeed: 100, // pixels per second
    maxSpeed: 450, // pixels per second
    speedStep: 10, // speed increase per level
    maxActiveCount: 30
  },

  // Collectibles (Energy points)
  collectibles: {
    spawnInterval: 1200, // ms
    radius: 12,
    points: 10
  },

  // Powerups configuration
  powerups: {
    spawnInterval: 8000, // ms
    chance: 0.35,        // Spawn chance when interval triggers
    radius: 16,
    types: {
      SHIELD: {
        id: 'SHIELD',
        duration: 7000, // ms
        color: '#00f0ff',
        label: 'Shield'
      },
      MAGNET: {
        id: 'MAGNET',
        duration: 8000, // ms
        color: '#ff00ff',
        label: 'Magnet'
      },
      SLOWMO: {
        id: 'SLOWMO',
        duration: 6000, // ms
        color: '#ffff00',
        label: 'Time Warp'
      },
      PULSE: {
        id: 'PULSE',
        duration: 0, // Instant
        color: '#ff3300',
        label: 'Nova Pulse'
      }
    }
  },

  // Game progression & balancing
  progression: {
    levelDuration: 15000, // ms to increase level/difficulty
    scorePerLevel: 250,
    comboExpiryMs: 3000, // time to keep combo multiplier
    maxCombo: 10
  },

  // Visuals & Styling (HSL based colors for gradients)
  visuals: {
    glowColor: 'rgba(0, 240, 255, 0.4)',
    theme: {
      primary: '#00f0ff',    // Cyan
      secondary: '#ff00ff',  // Magenta
      accent: '#ffff00',     // Yellow
      hazard: '#ff3333',     // Neon Red
      bgDark: '#0a0a14'      // Dark Blue-Black
    },
    maxParticles: 150
  },

  // Procedural Synth Audio defaults
  audio: {
    masterVolume: 0.6,
    bgmVolume: 0.3,
    sfxVolume: 0.7,
    muted: false
  }
};
