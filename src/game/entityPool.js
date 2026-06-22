import { GAME_CONFIG } from '../config/gameConfig.js';

class GameEntity {
  constructor() {
    this.active = false;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.radius = 0;
    this.type = ''; // ASTEROID, MISSILE, CRYSTAL, POWERUP, etc.
    this.speed = 0;
    this.color = '';
    
    // Custom properties
    this.angle = 0;
    this.rotSpeed = 0;
    this.pulse = 0;
    this.life = 0;
    this.maxLife = 0;
    this.size = 0;
    this.id = null; // Specific ID for powerup types
  }

  reset() {
    this.active = false;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.radius = 0;
    this.type = '';
    this.speed = 0;
    this.color = '';
    this.angle = 0;
    this.rotSpeed = 0;
    this.pulse = 0;
    this.life = 0;
    this.maxLife = 0;
    this.size = 0;
    this.id = null;
  }
}

export class EntityPool {
  constructor() {
    this.maxObstacles = GAME_CONFIG.obstacles.maxActiveCount;
    this.maxCollectibles = 20;
    this.maxPowerups = 5;
    this.maxParticles = GAME_CONFIG.visuals.maxParticles;

    // Pre-allocate pools
    this.obstacles = Array.from({ length: this.maxObstacles }, () => new GameEntity());
    this.collectibles = Array.from({ length: this.maxCollectibles }, () => new GameEntity());
    this.powerups = Array.from({ length: this.maxPowerups }, () => new GameEntity());
    this.particles = Array.from({ length: this.maxParticles }, () => new GameEntity());
  }

  /**
   * Reset all pools
   */
  clear() {
    this.obstacles.forEach(e => e.reset());
    this.collectibles.forEach(e => e.reset());
    this.powerups.forEach(e => e.reset());
    this.particles.forEach(e => e.reset());
  }

  /**
   * Spawns an obstacle in the first inactive slot
   */
  spawnObstacle(x, y, vx, vy, radius, type, speed) {
    const obstacle = this.obstacles.find(e => !e.active);
    if (!obstacle) return null;

    obstacle.reset();
    obstacle.active = true;
    obstacle.x = x;
    obstacle.y = y;
    obstacle.vx = vx;
    obstacle.vy = vy;
    obstacle.radius = radius;
    obstacle.type = type; // 'ASTEROID', 'MISSILE', 'MINE'
    obstacle.speed = speed;
    obstacle.angle = Math.random() * Math.PI * 2;
    obstacle.rotSpeed = (Math.random() - 0.5) * 2; // radians/sec
    obstacle.pulse = 0;
    
    // Give different colors depending on type
    if (type === 'MISSILE') {
      obstacle.color = '#ff3366'; // seeking red-pink
    } else if (type === 'MINE') {
      obstacle.color = '#ff9900'; // orange
    } else {
      obstacle.color = GAME_CONFIG.visuals.theme.hazard; // bright red
    }

    return obstacle;
  }

  /**
   * Spawns a collectible star/crystal
   */
  spawnCollectible(x, y, vx, vy, radius, type) {
    const crystal = this.collectibles.find(e => !e.active);
    if (!crystal) return null;

    crystal.reset();
    crystal.active = true;
    crystal.x = x;
    crystal.y = y;
    crystal.vx = vx;
    crystal.vy = vy;
    crystal.radius = radius;
    crystal.type = type; // 'CRYSTAL' or 'MULTIPLIER'
    crystal.color = type === 'MULTIPLIER' ? '#ffff00' : '#00ff99'; // yellow vs green
    crystal.angle = Math.random() * Math.PI * 2;
    crystal.rotSpeed = 1.5;

    return crystal;
  }

  /**
   * Spawns a powerup sphere
   */
  spawnPowerUp(x, y, vx, vy, radius, powerupType) {
    const powerup = this.powerups.find(e => !e.active);
    if (!powerup) return null;

    powerup.reset();
    powerup.active = true;
    powerup.x = x;
    powerup.y = y;
    powerup.vx = vx;
    powerup.vy = vy;
    powerup.radius = radius;
    powerup.type = 'POWERUP';
    powerup.id = powerupType.id; // SHIELD, MAGNET, SLOWMO, PULSE
    powerup.color = powerupType.color;
    powerup.angle = 0;
    powerup.rotSpeed = 2;

    return powerup;
  }

  /**
   * Spawns a single visual particle
   */
  spawnParticle(x, y, vx, vy, color, size, maxLife, type = 'SPARK') {
    const particle = this.particles.find(e => !e.active);
    if (!particle) return null;

    particle.reset();
    particle.active = true;
    particle.x = x;
    particle.y = y;
    particle.vx = vx;
    particle.vy = vy;
    particle.color = color;
    particle.size = size;
    particle.life = maxLife;
    particle.maxLife = maxLife;
    particle.type = type; // 'SPARK', 'SHOCKWAVE', 'RIPPLE', 'TRAIL'
    particle.angle = Math.random() * Math.PI * 2;
    
    return particle;
  }

  /**
   * Spawns an explosion burst of particles
   */
  spawnExplosion(x, y, color, count = 15, baseSpeed = 150) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const speed = (0.5 + Math.random() * 0.8) * baseSpeed;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      const size = 2 + Math.random() * 4;
      const life = 0.3 + Math.random() * 0.5; // seconds
      
      this.spawnParticle(x, y, vx, vy, color, size, life, 'SPARK');
    }

    // Spawn a growing ring particle (shockwave)
    this.spawnParticle(x, y, 0, 0, color, 10, 0.4, 'SHOCKWAVE');
  }

  /**
   * Clean up entities that fall out of canvas bounds (except particles which die by age)
   */
  cleanupOutOfBounds(width, height) {
    // Obstacles fall down - clean if they go past bottom + radius
    this.obstacles.forEach(e => {
      if (e.active && e.y > height + e.radius + 50) {
        e.active = false;
      }
    });

    // Collectibles fall down
    this.collectibles.forEach(e => {
      if (e.active && e.y > height + e.radius + 50) {
        e.active = false;
      }
    });

    // Powerups fall down
    this.powerups.forEach(e => {
      if (e.active && e.y > height + e.radius + 50) {
        e.active = false;
      }
    });
  }

  /**
   * Update active particles lifetimes
   * @param {number} dt - Delta time in seconds
   */
  updateParticles(dt) {
    this.particles.forEach(p => {
      if (p.active) {
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
        } else {
          // Move particle
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          
          // Apply light deceleration to sparks
          if (p.type === 'SPARK') {
            p.vx *= 0.95;
            p.vy *= 0.95;
          }
        }
      }
    });
  }
}
