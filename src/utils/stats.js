export class FrameStats {
  constructor() {
    this.fps = 0;
    this.frameTime = 0;
    this.lastTime = performance.now();
    this.frameTimes = [];
    this.frameCount = 0;
    this.fpsTimer = performance.now();
  }

  /**
   * Tick frame logs
   */
  tick() {
    const now = performance.now();
    const dt = now - this.lastTime;
    this.lastTime = now;

    // Filter extreme values
    if (dt > 1000) return;

    // Track individual frame delta time
    this.frameTimes.push(dt);
    if (this.frameTimes.length > 50) {
      this.frameTimes.shift();
    }

    // Average frame rendering time
    const sum = this.frameTimes.reduce((a, b) => a + b, 0);
    this.frameTime = sum / this.frameTimes.length;

    // Calculate actual FPS every 500ms
    this.frameCount++;
    if (now - this.fpsTimer >= 500) {
      this.fps = Math.round((this.frameCount * 1000) / (now - this.fpsTimer));
      this.frameCount = 0;
      this.fpsTimer = now;
    }
  }

  /**
   * Estimate heap usage if supported by browser (e.g. Chrome/Opera)
   */
  getMemoryUsage() {
    if (performance && performance.memory) {
      const mb = 1024 * 1024;
      return {
        used: (performance.memory.usedJSHeapSize / mb).toFixed(1) + ' MB',
        total: (performance.memory.totalJSHeapSize / mb).toFixed(1) + ' MB',
        limit: (performance.memory.jsHeapSizeLimit / mb).toFixed(1) + ' MB'
      };
    }
    return null;
  }
}
