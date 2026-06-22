import { GAME_CONFIG } from '../config/gameConfig.js';

export class CanvasRenderer {
  constructor(canvasElement, videoElement) {
    this.canvas = canvasElement;
    this.video = videoElement;
    this.ctx = canvasElement.getContext('2d');

    this.width = 0;
    this.height = 0;
    this.dpr = 1;

    // Sprite caching canvas (to draw glowy items once and stamp them, saving draw calls)
    this.spriteCanvas = document.createElement('canvas');
    this.spriteCtx = this.spriteCanvas.getContext('2d');
    this.spritesCached = false;
    this.spriteOffsets = {};

    this.resize();
  }

  /**
   * Scale canvas based on screen size and device pixel ratio (for Retina displays)
   */
  resize() {
    const dpr = window.devicePixelRatio || 1;
    this.dpr = dpr;

    // Get display bounds
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;

    this.width = width;
    this.height = height;

    // Set drawing buffer dimensions
    this.canvas.width = width * dpr;
    this.canvas.height = height * dpr;

    // Reset scaling matrix
    this.ctx.resetTransform();
    this.ctx.scale(dpr, dpr);

    this.spritesCached = false; // re-cache sprites if resolution alters
  }

  /**
   * Clears screen with semi-transparent black for motion trails
   */
  clear() {
    this.ctx.fillStyle = 'rgba(10, 10, 20, 0.22)'; // creates beautiful fading trail trails
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  /**
   * Cache glows and icons into an offscreen canvas to avoid expensive canvas shadow filter operations
   */
  cacheSprites() {
    if (this.spritesCached) return;

    // Set sprite canvas size
    this.spriteCanvas.width = 256;
    this.spriteCanvas.height = 256;
    const sCtx = this.spriteCtx;
    sCtx.clearRect(0, 0, 256, 256);

    // Cache Star/Crystal shape
    this.spriteOffsets.CRYSTAL = { x: 0, y: 0, size: 40 };
    sCtx.save();
    sCtx.shadowBlur = 12;
    sCtx.shadowColor = '#00ff99';
    sCtx.fillStyle = '#00ff99';
    sCtx.translate(20, 20);
    this.drawStarPath(sCtx, 0, 0, 4, 12, 6);
    sCtx.fill();
    sCtx.restore();

    // Cache Multiplier item
    this.spriteOffsets.MULTIPLIER = { x: 50, y: 0, size: 40 };
    sCtx.save();
    sCtx.shadowBlur = 12;
    sCtx.shadowColor = '#ffff00';
    sCtx.fillStyle = '#ffff00';
    sCtx.translate(70, 20);
    this.drawStarPath(sCtx, 0, 0, 6, 12, 6);
    sCtx.fill();
    // '+' sign
    sCtx.strokeStyle = '#0a0a14';
    sCtx.lineWidth = 2.5;
    sCtx.beginPath();
    sCtx.moveTo(-4, 0); sCtx.lineTo(4, 0);
    sCtx.moveTo(0, -4); sCtx.lineTo(0, 4);
    sCtx.stroke();
    sCtx.restore();

    this.spritesCached = true;
  }

  /**
   * Drawing path helper for star polygon shapes
   */
  drawStarPath(ctx, cx, cy, spikes, outerRadius, innerRadius) {
    let rot = Math.PI / 2 * 3;
    let x = cx;
    let y = cy;
    const step = Math.PI / spikes;

    ctx.beginPath();
    ctx.moveTo(cx, cy - outerRadius);
    for (let i = 0; i < spikes; i++) {
      x = cx + Math.cos(rot) * outerRadius;
      y = cy + Math.sin(rot) * outerRadius;
      ctx.lineTo(x, y);
      rot += step;

      x = cx + Math.cos(rot) * innerRadius;
      y = cy + Math.sin(rot) * innerRadius;
      ctx.lineTo(x, y);
      rot += step;
    }
    ctx.lineTo(cx, cy - outerRadius);
    ctx.closePath();
  }

  /**
   * Main render command
   * @param {GameState} state - Game state object
   * @param {EntityPool} pool - Pool containing active entities
   * @param {Object} rawFinger - Untransformed current finger pos (x, y, confidence)
   * @param {number} fps - Measured FPS
   * @param {number} frameTime - Measured frame processing duration in ms
   */
  render(state, pool, rawFinger, fps, frameTime) {
    this.cacheSprites();
    this.clear();

    const shakeOffset = state.screenShake > 0 
      ? (Math.random() - 0.5) * state.screenShake 
      : 0;

    // Apply global screen shake translation
    this.ctx.save();
    if (shakeOffset !== 0) {
      this.ctx.translate(shakeOffset, shakeOffset);
    }

    // 1. Draw grid backdrop (retro grid effect)
    this.drawGrid(state.playTime);

    // 2. Draw active game entities
    this.drawParticles(pool.particles);
    this.drawCollectibles(pool.collectibles);
    this.drawPowerups(pool.powerups);
    this.drawObstacles(pool.obstacles);

    // 3. Draw Player
    if (state.state === 'PLAYING' || state.state === 'PAUSED') {
      this.drawPlayer(state.player, state.activePowerups);
    }

    // 4. Draw Webcam Picture-in-Picture
    this.drawWebcamPip(rawFinger, state.trackingLost);

    // 5. Draw HUD warning cues
    if (state.trackingLost && state.state === 'PLAYING') {
      this.drawWarningOverlay('TRACKING LOST - HOLD FINGER IN VIEW');
    }

    // 6. Draw Debug mode information
    if (GAME_CONFIG.debug) {
      this.drawDebugOverlay(state, pool, rawFinger, fps, frameTime);
    }

    this.ctx.restore();
  }

  /**
   * Drawing grid backdrop that scrolls downward based on elapsed play time
   */
  drawGrid(time) {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.04)';
    ctx.lineWidth = 1.0;

    const gridSize = 45;
    const offset = (time * 65) % gridSize; // scroll speed

    // Vertical lines
    for (let x = 0; x < this.width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }

    // Horizontal lines scrolling down
    for (let y = offset; y < this.height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * Draw Player Spacecraft and trails
   */
  drawPlayer(player, powerups) {
    const ctx = this.ctx;
    const isShielded = powerups.SHIELD > 0;
    const isMagnet = powerups.MAGNET > 0;

    // A. Draw trail
    if (player.trail.length > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(player.trail[0].x, player.trail[0].y);
      for (let i = 1; i < player.trail.length; i++) {
        ctx.lineTo(player.trail[i].x, player.trail[i].y);
      }
      ctx.strokeStyle = isShielded ? 'rgba(0, 240, 255, 0.35)' : 'rgba(255, 0, 255, 0.35)';
      ctx.lineWidth = player.radius * 0.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // B. Draw propulsion flare (engine fire)
    ctx.save();
    const speed = Math.sqrt(player.vx * player.vx + player.vy * player.vy);
    const flareLen = player.radius * (1.1 + (speed / GAME_CONFIG.player.maxVelocity) * 1.5 + Math.random() * 0.3);
    const grad = ctx.createLinearGradient(player.x, player.y, player.x, player.y + flareLen);
    grad.addColorStop(0, '#ff00ff');
    grad.addColorStop(0.5, '#ff7700');
    grad.addColorStop(1, 'rgba(255, 0, 0, 0)');
    ctx.fillStyle = grad;
    
    ctx.beginPath();
    ctx.moveTo(player.x - player.radius * 0.5, player.y + player.radius * 0.3);
    ctx.lineTo(player.x + player.radius * 0.5, player.y + player.radius * 0.3);
    ctx.lineTo(player.x, player.y + flareLen);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // C. Draw glowing ship body
    ctx.save();
    ctx.shadowBlur = 15;
    ctx.shadowColor = isShielded ? '#00f0ff' : '#ff00ff';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = isShielded ? '#00f0ff' : '#ff00ff';
    ctx.lineWidth = 3;

    // Draw ship outline (sleek delta wing fighter)
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - player.radius); // nose
    ctx.lineTo(player.x + player.radius * 0.9, player.y + player.radius * 0.7); // wing right
    ctx.lineTo(player.x, player.y + player.radius * 0.3); // back center indent
    ctx.lineTo(player.x - player.radius * 0.9, player.y + player.radius * 0.7); // wing left
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // D. Draw Shield Bubble
    if (isShielded) {
      ctx.save();
      const pulseFactor = 1 + Math.sin(performance.now() * 0.015) * 0.06;
      const shRad = player.radius * 1.8 * pulseFactor;
      
      const grad = ctx.createRadialGradient(player.x, player.y, player.radius, player.x, player.y, shRad);
      grad.addColorStop(0, 'rgba(0, 240, 255, 0.03)');
      grad.addColorStop(0.85, 'rgba(0, 240, 255, 0.15)');
      grad.addColorStop(1, 'rgba(0, 240, 255, 0.75)');
      
      ctx.fillStyle = grad;
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.9)';
      ctx.lineWidth = 2 + Math.sin(performance.now() * 0.03) * 0.5;

      ctx.beginPath();
      ctx.arc(player.x, player.y, shRad, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // E. Draw Magnet Field rings
    if (isMagnet && !isShielded) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 0, 255, 0.35)';
      ctx.lineWidth = 1.5;
      const pulseRadius = (player.radius * 1.5 + (performance.now() * 0.08) % (player.radius * 3.5));
      ctx.beginPath();
      ctx.arc(player.x, player.y, pulseRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * Draw active collectibles
   */
  drawCollectibles(collectibles) {
    const ctx = this.ctx;
    ctx.save();
    
    collectibles.forEach(item => {
      if (!item.active) return;
      
      // Use offscreen cached sprites where possible for 2x rendering speed
      if (item.type === 'CRYSTAL' && this.spritesCached) {
        ctx.save();
        ctx.translate(item.x, item.y);
        ctx.rotate(performance.now() * 0.002);
        // Stamp from sprite atlas
        const spr = this.spriteOffsets.CRYSTAL;
        ctx.drawImage(this.spriteCanvas, spr.x, spr.y, spr.size, spr.size, -20, -20, 40, 40);
        ctx.restore();
      } else if (item.type === 'MULTIPLIER' && this.spritesCached) {
        ctx.save();
        ctx.translate(item.x, item.y);
        ctx.rotate(performance.now() * 0.003);
        const spr = this.spriteOffsets.MULTIPLIER;
        ctx.drawImage(this.spriteCanvas, spr.x, spr.y, spr.size, spr.size, -20, -20, 40, 40);
        ctx.restore();
      } else {
        // Fallback drawing if sprites aren't cached yet
        ctx.save();
        ctx.shadowBlur = 10;
        ctx.shadowColor = item.color;
        ctx.fillStyle = item.color;
        ctx.beginPath();
        ctx.arc(item.x, item.y, item.radius, 0, Math.PI*2);
        ctx.fill();
        ctx.restore();
      }
    });

    ctx.restore();
  }

  /**
   * Draw active Powerups
   */
  drawPowerups(powerups) {
    const ctx = this.ctx;
    powerups.forEach(p => {
      if (!p.active) return;

      ctx.save();
      // Glow circle
      ctx.shadowBlur = 15;
      ctx.shadowColor = p.color;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      
      // Pulsing effect
      const radius = p.radius + Math.sin(performance.now() * 0.01) * 2;

      // Dark semitransparent center
      ctx.fillStyle = 'rgba(10, 10, 20, 0.85)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Write powerup initial letter inside sphere
      ctx.fillStyle = p.color;
      ctx.font = 'bold 13px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      let letter = p.id.charAt(0);
      if (p.id === 'SLOWMO') letter = 'W'; // 'W' for Warp
      ctx.fillText(letter, p.x, p.y);
      ctx.restore();
    });
  }

  /**
   * Draw active obstacles
   */
  drawObstacles(obstacles) {
    const ctx = this.ctx;

    obstacles.forEach(o => {
      if (!o.active) return;

      ctx.save();
      ctx.shadowBlur = 12;
      ctx.shadowColor = o.color;
      ctx.strokeStyle = o.color;
      ctx.lineWidth = 2.5;

      if (o.type === 'MISSILE') {
        // Missile: sleeker pointed triangle steering down
        ctx.fillStyle = 'rgba(255, 51, 102, 0.1)';
        ctx.translate(o.x, o.y);
        
        // Face movement heading vector
        const angle = Math.atan2(o.vy, o.vx);
        ctx.rotate(angle);

        ctx.beginPath();
        ctx.moveTo(o.radius, 0); // nose
        ctx.lineTo(-o.radius, o.radius * 0.6); // wing left
        ctx.lineTo(-o.radius * 0.5, 0); // center tail
        ctx.lineTo(-o.radius, -o.radius * 0.6); // wing right
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Draw thruster fire for missiles
        ctx.fillStyle = '#ff7700';
        ctx.beginPath();
        ctx.arc(-o.radius * 0.8, 0, 4 + Math.random()*3, 0, Math.PI*2);
        ctx.fill();
        
      } else if (o.type === 'MINE') {
        // Floating Mine: spike circle pulsing danger
        ctx.fillStyle = 'rgba(255, 153, 0, 0.1)';
        ctx.translate(o.x, o.y);
        ctx.rotate(performance.now() * 0.001);

        const spikes = 8;
        const outR = o.radius;
        const inR = o.radius * 0.7;

        ctx.beginPath();
        for (let i = 0; i < spikes; i++) {
          const angle = (i / spikes) * Math.PI * 2;
          ctx.lineTo(Math.cos(angle) * outR, Math.sin(angle) * outR);
          const nextAngle = ((i + 0.5) / spikes) * Math.PI * 2;
          ctx.lineTo(Math.cos(nextAngle) * inR, Math.sin(nextAngle) * inR);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Core pulsing blip
        ctx.fillStyle = (performance.now() % 400 < 200) ? '#ff3300' : '#ff9900';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();

      } else {
        // Normal Asteroid: Jagged rotating polygon
        ctx.fillStyle = 'rgba(255, 51, 51, 0.06)';
        ctx.translate(o.x, o.y);
        ctx.rotate(o.angle);

        ctx.beginPath();
        const pts = 7;
        for (let i = 0; i < pts; i++) {
          const a = (i / pts) * Math.PI * 2;
          // Apply fixed jagged offsets using sine/cosine hash
          const jagged = 0.82 + Math.sin(i * 1.7) * 0.15;
          const r = o.radius * jagged;
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    });
  }

  /**
   * Draw particles (sparks, shockwaves)
   */
  drawParticles(particles) {
    const ctx = this.ctx;
    ctx.save();

    particles.forEach(p => {
      if (!p.active) return;

      const alpha = p.life / p.maxLife;

      if (p.type === 'SHOCKWAVE') {
        // Expanding halo
        const currentRadius = p.size + (1 - alpha) * 110;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.5 * alpha;
        ctx.globalAlpha = alpha * 0.8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, currentRadius, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Spark particles
        ctx.fillStyle = p.color;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    ctx.restore();
  }

  /**
   * Draws a small inset display of the camera feed in the top right corner
   * complete with tracking indicator overlays
   */
  drawWebcamPip(rawFinger, trackingLost) {
    const ctx = this.ctx;
    
    // Inset dimensions
    const pipW = 125;
    const pipH = 94;
    const pipX = this.width - pipW - 15;
    const pipY = this.height - pipH - 15;

    ctx.save();
    
    // Draw inset card background
    ctx.strokeStyle = trackingLost ? 'rgba(255, 51, 51, 0.4)' : 'rgba(0, 240, 255, 0.4)';
    ctx.lineWidth = 2.0;
    ctx.fillStyle = '#0a0a14';
    ctx.beginPath();
    ctx.roundRect(pipX, pipY, pipW, pipH, 8);
    ctx.fill();
    ctx.stroke();

    // Clip next operations inside rounded corners
    ctx.beginPath();
    ctx.roundRect(pipX, pipY, pipW, pipH, 8);
    ctx.clip();

    // Draw webcam stream mirrored
    if (this.video && this.video.readyState >= 2) {
      ctx.translate(pipX + pipW, pipY);
      ctx.scale(-1, 1);
      ctx.drawImage(this.video, 0, 0, pipW, pipH);
      ctx.scale(-1, 1); // restore scale
      ctx.translate(-(pipX + pipW), -pipY);
    } else {
      // Loading message
      ctx.fillStyle = '#888';
      ctx.font = '9px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CAMERA BOOTING...', pipX + pipW / 2, pipY + pipH / 2);
    }

    // Overlay index finger reticle on the PIP box
    if (!trackingLost && rawFinger && rawFinger.confidence > 0.4) {
      // Raw finger coordinates are 0..1 from top-left (before mirror check)
      // Mirror x coordinate: camera is mirrored in user view
      const fx = pipX + (1 - rawFinger.x) * pipW;
      const fy = pipY + rawFinger.y * pipH;

      ctx.strokeStyle = '#00ff99';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(fx, fy, 6, 0, Math.PI * 2);
      ctx.stroke();

      // Crosshairs
      ctx.beginPath();
      ctx.moveTo(fx - 10, fy); ctx.lineTo(fx + 10, fy);
      ctx.moveTo(fx, fy - 10); ctx.lineTo(fx, fy + 10);
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * Draw screen-wide warning text
   */
  drawWarningOverlay(msg) {
    const ctx = this.ctx;
    ctx.save();
    // Glowing warning bars at top/bottom
    const pulse = 0.5 + Math.sin(performance.now() * 0.01) * 0.3;
    ctx.fillStyle = `rgba(255, 51, 51, ${0.1 * pulse})`;
    ctx.fillRect(0, 0, this.width, 60);

    ctx.fillStyle = '#ff3333';
    ctx.font = 'bold 15px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(msg, this.width / 2, 30);
    ctx.restore();
  }

  /**
   * Render diagnostic overlays with FPS counters, confidence rates, coordinates
   */
  drawDebugOverlay(state, pool, rawFinger, fps, frameTime) {
    const ctx = this.ctx;
    ctx.save();
    
    // Draw box background
    ctx.fillStyle = 'rgba(10, 10, 20, 0.85)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1;
    ctx.fillRect(15, 15, 220, 230);
    ctx.strokeRect(15, 15, 220, 230);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';

    const actObs = pool.obstacles.filter(e => e.active).length;
    const actCol = pool.collectibles.filter(e => e.active).length;
    const actPart = pool.particles.filter(e => e.active).length;

    let y = 35;
    ctx.fillText(`DEBUG CONSOLE`, 25, y); y += 18;
    ctx.fillStyle = '#00ff99';
    ctx.fillText(`FPS: ${fps}`, 25, y); y += 14;
    ctx.fillText(`Frame Time: ${frameTime.toFixed(1)} ms`, 25, y); y += 14;
    
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`Game State: ${state.state}`, 25, y); y += 14;
    ctx.fillText(`Play Time: ${state.playTime.toFixed(1)}s`, 25, y); y += 14;
    ctx.fillText(`Level: ${state.level}`, 25, y); y += 14;
    ctx.fillText(`Active Hazards: ${actObs}/${GAME_CONFIG.obstacles.maxActiveCount}`, 25, y); y += 14;
    ctx.fillText(`Active Items: ${actCol}/${pool.maxCollectibles}`, 25, y); y += 14;
    ctx.fillText(`Active Particles: ${actPart}/${GAME_CONFIG.visuals.maxParticles}`, 25, y); y += 14;

    const conf = rawFinger ? (rawFinger.confidence * 100).toFixed(0) + '%' : '0%';
    const trackingColor = state.trackingLost ? '#ff3333' : '#00ff99';
    ctx.fillStyle = trackingColor;
    ctx.fillText(`Tracking: ${state.trackingLost ? 'LOST' : 'ACTIVE'} (${conf})`, 25, y); y += 14;

    const fx = rawFinger ? (rawFinger.x * this.width).toFixed(0) : '0';
    const fy = rawFinger ? (rawFinger.y * this.height).toFixed(0) : '0';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`Raw Finger: [${fx}, ${fy}]`, 25, y); y += 14;

    // Draw active collision circles on entities
    this.drawCollisionBoundaries(pool, state.player);

    ctx.restore();
  }

  /**
   * Draw red collision hulls for testing
   */
  drawCollisionBoundaries(pool, player) {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 0, 0.4)';
    ctx.lineWidth = 1;

    // Player hull
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Hazards hulls
    pool.obstacles.forEach(e => {
      if (e.active) {
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    });

    // Items hulls
    pool.collectibles.forEach(e => {
      if (e.active) {
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    });

    // Powerup hulls
    pool.powerups.forEach(e => {
      if (e.active) {
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    });

    ctx.restore();
  }
}
