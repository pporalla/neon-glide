import { GAME_CONFIG } from '../config/gameConfig.js';

export class PhysicsEngine {
  constructor() {
    this.playerConfig = GAME_CONFIG.player;
  }

  /**
   * Updates the player position using inertia-based glide towards target finger coordinate
   * @param {Object} player - The player state (x, y, vx, vy, radius)
   * @param {Object} target - The target smoothed finger coordinate (x, y)
   * @param {number} dt - Delta time in seconds
   * @param {boolean} directControl - If true, snap directly to target with no glide
   * @param {number} width - Screen width limit
   * @param {number} height - Screen height limit
   */
  updatePlayer(player, target, dt, directControl = false, width = 800, height = 600) {
    if (directControl) {
      player.x = target.x;
      player.y = target.y;
      player.vx = 0;
      player.vy = 0;
      this.constrainToBounds(player, width, height);
      return;
    }

    // Calculate displacement vector from player to target
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance > 2) {
      // Accelerate towards target proportional to distance
      const force = this.playerConfig.speed;
      player.vx += dx * force * dt * 60; // normalized to 60fps scaling
      player.vy += dy * force * dt * 60;
    }

    // Apply friction/drag
    // Friction operates on delta time to keep behavior identical across varying frame rates
    const frictionFactor = Math.pow(this.playerConfig.friction, dt * 60);
    player.vx *= frictionFactor;
    player.vy *= frictionFactor;

    // Cap maximum velocity
    const speed = Math.sqrt(player.vx * player.vx + player.vy * player.vy);
    if (speed > this.playerConfig.maxVelocity) {
      player.vx = (player.vx / speed) * this.playerConfig.maxVelocity;
      player.vy = (player.vy / speed) * this.playerConfig.maxVelocity;
    }

    // Update position
    player.x += player.vx * (dt * 60);
    player.y += player.vy * (dt * 60);

    // Keep player inside play area
    this.constrainToBounds(player, width, height);
  }

  /**
   * Move game entities (hazards, items) down or towards target with delta time
   * @param {Object} entity - The moving entity (x, y, vx, vy, speed)
   * @param {number} dt - Delta time in seconds
   */
  updateEntity(entity, dt) {
    entity.x += entity.vx * dt;
    entity.y += entity.vy * dt;
  }

  /**
   * Keep entity within canvas boundaries (accounting for radius)
   */
  constrainToBounds(entity, width, height) {
    const r = entity.radius || 0;
    if (entity.x < r) {
      entity.x = r;
      if (entity.vx && entity.vx < 0) entity.vx *= -0.5; // bounce slightly
    }
    if (entity.x > width - r) {
      entity.x = width - r;
      if (entity.vx && entity.vx > 0) entity.vx *= -0.5;
    }
    if (entity.y < r) {
      entity.y = r;
      if (entity.vy && entity.vy < 0) entity.vy *= -0.5;
    }
    if (entity.y > height - r) {
      entity.y = height - r;
      if (entity.vy && entity.vy > 0) entity.vy *= -0.5;
    }
  }

  /**
   * Circle-to-Circle Collision detection
   * @param {Object} c1 - Entity 1 with x, y, radius
   * @param {Object} c2 - Entity 2 with x, y, radius
   * @returns {boolean} True if intersecting
   */
  checkCircleCollision(c1, c2) {
    const dx = c1.x - c2.x;
    const dy = c1.y - c2.y;
    const distSq = dx * dx + dy * dy;
    const radSum = c1.radius + c2.radius;
    return distSq < radSum * radSum;
  }

  /**
   * Calculate distance between two points
   */
  getDistance(x1, y1, x2, y2) {
    const dx = x1 - x2;
    const dy = y1 - y2;
    return Math.sqrt(dx * dx + dy * dy);
  }
}
