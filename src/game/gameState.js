import { GAME_CONFIG } from '../config/gameConfig.js';

export class GameState {
  constructor() {
    this.highScore = this.loadHighScore();
    
    // Callback registers (set by main.js, preserved across game resets)
    this.onSFXTrigger = null;
    this.onExplosionTrigger = null;
    this.onGameOver = null;

    this.reset();
  }

  /**
   * Resets all game parameters for a fresh start
   */
  reset() {
    this.state = 'MENU'; // MENU, COUNTDOWN, PLAYING, PAUSED, GAMEOVER
    this.countdownTime = 3.0; // Seconds for start countdown
    this.score = 0;
    this.level = 1;
    this.combo = 1;
    this.comboTimer = 0; // Remaining time for combo in seconds
    this.playTime = 0; // Total play time in seconds
    this.screenShake = 0; // Pixels of offset shake

    // Player status
    this.player = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: GAME_CONFIG.player.radius,
      health: 100,
      trail: [] // Array of {x, y} coordinates
    };

    // Tracking status
    this.trackingLost = false;
    this.lastTrackingCoordinate = { x: 0, y: 0 };

    // Active power-up timers (seconds remaining)
    this.activePowerups = {
      SHIELD: 0,
      MAGNET: 0,
      SLOWMO: 0
    };

    // Spawn timers (seconds until next spawn)
    this.obstacleSpawnTimer = 0;
    this.collectibleSpawnTimer = 0;
    this.powerupSpawnTimer = 3.0; // Delay first powerup
  }

  /**
   * Load high score from local storage safely
   */
  loadHighScore() {
    try {
      return parseInt(localStorage.getItem('neon_glide_high_score')) || 0;
    } catch {
      return 0;
    }
  }

  /**
   * Save high score to local storage
   */
  saveHighScore() {
    if (this.score > this.highScore) {
      this.highScore = this.score;
      try {
        localStorage.setItem('neon_glide_high_score', this.highScore.toString());
      } catch (e) {
        console.error('Could not save high score:', e);
      }
    }
  }

  /**
   * Begin countdown phase
   */
  startCountdown() {
    this.reset();
    this.state = 'COUNTDOWN';
    this.countdownTime = 3.0;
    if (this.onSFXTrigger) this.onSFXTrigger('click');
  }

  /**
   * Transition to active gameplay
   */
  startGame() {
    this.state = 'PLAYING';
    // Center player initially
    this.player.x = 400; // placeholder, adjusted on resize
    this.player.y = 500;
  }

  /**
   * Toggle pause menu
   */
  togglePause() {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      if (this.onSFXTrigger) this.onSFXTrigger('click');
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      if (this.onSFXTrigger) this.onSFXTrigger('click');
    }
  }

  /**
   * Enter game over state
   */
  triggerGameOver() {
    this.state = 'GAMEOVER';
    this.saveHighScore();
    if (this.onSFXTrigger) this.onSFXTrigger('gameover');
    if (this.onGameOver) this.onGameOver();
  }

  /**
   * Apply health changes, triggers damage effects
   */
  damage(amount) {
    if (this.activePowerups.SHIELD > 0) {
      if (this.onSFXTrigger) this.onSFXTrigger('shield_hit');
      return; // Immune!
    }

    this.player.health = Math.max(0, this.player.health - amount);
    this.combo = 1; // Reset combo multiplier
    this.comboTimer = 0;
    this.screenShake = 15; // Set screen shake intensity
    
    if (this.onSFXTrigger) this.onSFXTrigger('collision');

    if (this.player.health <= 0) {
      this.triggerGameOver();
    }
  }

  /**
   * Adds score and increments combo multiplier
   */
  collectScoreItem(points) {
    this.score += points * this.combo;
    
    // Increment combo
    this.combo = Math.min(GAME_CONFIG.progression.maxCombo, this.combo + 1);
    this.comboTimer = GAME_CONFIG.progression.comboExpiryMs / 1000; // reset combo timer (seconds)
    
    if (this.onSFXTrigger) this.onSFXTrigger('score');
  }

  /**
   * Triggers power-up status
   */
  activatePowerup(powerupId) {
    if (this.onSFXTrigger) this.onSFXTrigger('powerup');

    if (powerupId === 'PULSE') {
      // Nova pulse triggers instant event: hander in main.js handles screen clear
      this.screenShake = 20;
      if (this.onExplosionTrigger) this.onExplosionTrigger();
    } else if (this.activePowerups[powerupId] !== undefined) {
      const config = GAME_CONFIG.powerups.types[powerupId];
      this.activePowerups[powerupId] = config.duration / 1000; // in seconds

      if (powerupId === 'SHIELD') {
        this.player.health = Math.min(100, this.player.health + 25);
      }
    }
  }

  /**
   * Main state timer update
   * @param {number} dt - Delta time in seconds
   */
  updateTimers(dt) {
    // Decay Screen Shake in all states except paused
    if (this.state !== 'PAUSED' && this.screenShake > 0) {
      this.screenShake -= dt * 40;
      if (this.screenShake < 0) this.screenShake = 0;
    }

    if (this.state === 'COUNTDOWN') {
      const oldFloor = Math.floor(this.countdownTime);
      this.countdownTime -= dt;
      const newFloor = Math.floor(this.countdownTime);
      
      if (oldFloor !== newFloor && newFloor >= 0) {
        if (this.onSFXTrigger) this.onSFXTrigger('countdown_tick');
      }

      if (this.countdownTime <= 0) {
        this.startGame();
      }
      return;
    }

    if (this.state !== 'PLAYING') return;

    // Increment play duration
    this.playTime += dt;

    // Calculate level based on time (every 15 seconds)
    const newLevel = Math.floor(this.playTime / (GAME_CONFIG.progression.levelDuration / 1000)) + 1;
    if (newLevel !== this.level) {
      this.level = newLevel;
      if (this.onSFXTrigger) this.onSFXTrigger('levelup');
    }

    // Decay Combo Multiplier
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
        this.comboTimer = 0;
      }
    }

    // Decay active powerups
    for (const key in this.activePowerups) {
      if (this.activePowerups[key] > 0) {
        this.activePowerups[key] = Math.max(0, this.activePowerups[key] - dt);
      }
    }

    // Tick spawn timers down
    const isSlowMo = this.activePowerups.SLOWMO > 0;
    const obstacleSpawnDt = isSlowMo ? dt * 0.38 : dt;
    this.obstacleSpawnTimer = Math.max(0, this.obstacleSpawnTimer - obstacleSpawnDt);
    
    this.collectibleSpawnTimer = Math.max(0, this.collectibleSpawnTimer - dt);
    this.powerupSpawnTimer = Math.max(0, this.powerupSpawnTimer - dt);
  }

  /**
   * Append latest player position to history queue for visual trail rendering
   */
  updateTrail() {
    if (this.state !== 'PLAYING') return;
    
    const trail = this.player.trail;
    trail.push({ x: this.player.x, y: this.player.y });
    
    if (trail.length > GAME_CONFIG.player.trailLength) {
      trail.shift();
    }
  }
}
