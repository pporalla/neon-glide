/**
 * Coordinate Smoothing Filters for Camera Tracking
 */

/**
 * Dynamic Exponential Moving Average Filter
 * Adjusts smoothing alpha based on velocity (distance traveled)
 * Higher velocity -> higher alpha (lower lag, less smooth)
 * Lower velocity -> lower alpha (higher lag, very smooth/no jitter)
 */
export class DynamicEMAFilter {
  constructor(minAlpha = 0.08, maxAlpha = 0.45, sensitivity = 150) {
    this.minAlpha = minAlpha;
    this.maxAlpha = maxAlpha;
    this.sensitivity = sensitivity; // Threshold distance (in pixels) for maximum responsiveness
    this.smoothedX = null;
    this.smoothedY = null;
  }

  /**
   * Reset filter history
   */
  reset() {
    this.smoothedX = null;
    this.smoothedY = null;
  }

  /**
   * Apply filter to a 2D coordinate
   * @param {number} x - Raw input X (screen space coordinates)
   * @param {number} y - Raw input Y (screen space coordinates)
   * @returns {Object} Filtered X and Y
   */
  filter(x, y) {
    if (this.smoothedX === null || this.smoothedY === null) {
      this.smoothedX = x;
      this.smoothedY = y;
      return { x, y };
    }

    // Calculate distance (speed indicator)
    const dx = x - this.smoothedX;
    const dy = y - this.smoothedY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // Dynamic alpha: scale interpolation based on distance
    const t = Math.min(distance / this.sensitivity, 1.0);
    // Quadratic easing for alpha transition: t^2 gives a smoother transition at low speeds
    const alpha = this.minAlpha + (this.maxAlpha - this.minAlpha) * (t * t);

    this.smoothedX = this.smoothedX + alpha * dx;
    this.smoothedY = this.smoothedY + alpha * dy;

    return { x: this.smoothedX, y: this.smoothedY };
  }
}

/**
 * 2D Kalman Filter
 * Establishes a state vector [x, y, vx, vy] and estimates true position
 * under observation and process noise.
 */
export class KalmanFilter2D {
  constructor(processNoise = 0.05, measurementNoise = 1.8) {
    this.q = processNoise; // Process noise covariance
    this.r = measurementNoise; // Measurement noise covariance

    // State variables
    this.x = 0; // estimated x
    this.y = 0; // estimated y
    this.vx = 0; // estimated velocity x
    this.vy = 0; // estimated velocity y

    // Covariance matrix P initialized to identity
    this.p00 = 10; this.p01 = 0;  this.p02 = 0; this.p03 = 0;
    this.p10 = 0;  this.p11 = 10; this.p12 = 0; this.p13 = 0;
    this.p20 = 0;  this.p21 = 0;  this.p22 = 10; this.p23 = 0;
    this.p30 = 0;  this.p31 = 0;  this.p32 = 0;  this.p33 = 10;

    this.initialized = false;
  }

  reset() {
    this.initialized = false;
  }

  /**
   * Run predict and update step with a measurement and delta time
   * @param {number} mx - Measured x
   * @param {number} my - Measured y
   * @param {number} dt - Time delta in seconds
   */
  filter(mx, my, dt = 0.016) {
    if (!this.initialized) {
      this.x = mx;
      this.y = my;
      this.vx = 0;
      this.vy = 0;
      this.initialized = true;
      return { x: this.x, y: this.y };
    }

    // 1. Predict Step
    // State extrapolation: X_pred = F * X
    const xPred = this.x + this.vx * dt;
    const yPred = this.y + this.vy * dt;
    const vxPred = this.vx;
    const vyPred = this.vy;

    // Process covariance extrapolation: P_pred = F * P * F^T + Q
    // F = [1, 0, dt, 0]
    //     [0, 1, 0, dt]
    //     [0, 0, 1,  0]
    //     [0, 0, 0,  1]
    const dt2 = dt * dt;
    
    // Q diagonal approximation
    const q00 = this.q * dt2;
    const q11 = this.q * dt2;
    const q22 = this.q;
    const q33 = this.q;

    // F * P * F^T derivation
    const p00_pred = this.p00 + dt * (this.p20 + this.p02) + dt2 * this.p22 + q00;
    const p01_pred = this.p01 + dt * (this.p21 + this.p03) + dt2 * this.p23;
    const p02_pred = this.p02 + dt * this.p22;
    const p03_pred = this.p03 + dt * this.p23;

    const p10_pred = this.p10 + dt * (this.p30 + this.p12) + dt2 * this.p32;
    const p11_pred = this.p11 + dt * (this.p31 + this.p13) + dt2 * this.p33 + q11;
    const p12_pred = this.p12 + dt * this.p32;
    const p13_pred = this.p13 + dt * this.p33;

    const p20_pred = this.p20 + dt * this.p22;
    const p21_pred = this.p21 + dt * this.p23;
    const p22_pred = this.p22 + q22;
    const p23_pred = this.p23;

    const p30_pred = this.p30 + dt * this.p32;
    const p31_pred = this.p31 + dt * this.p33;
    const p32_pred = this.p32;
    const p33_pred = this.p33 + q33;

    // 2. Update Step (Measurement: H = [1 0 0 0; 0 1 0 0])
    // Innovation: y = z - H * X_pred
    const innX = mx - xPred;
    const innY = my - yPred;

    // Innovation covariance: S = H * P_pred * H^T + R
    const s00 = p00_pred + this.r;
    const s01 = p01_pred;
    const s10 = p10_pred;
    const s11 = p11_pred + this.r;

    // Matrix inversion of 2x2 S
    const detS = s00 * s11 - s01 * s10;
    const invS00 = s11 / detS;
    const invS01 = -s01 / detS;
    const invS10 = -s10 / detS;
    const invS11 = s00 / detS;

    // Kalman Gain: K = P_pred * H^T * S^-1
    // P_pred * H^T = [p00, p01; p10, p11; p20, p21; p30, p31]
    const k00 = p00_pred * invS00 + p01_pred * invS10;
    const k01 = p00_pred * invS01 + p01_pred * invS11;
    
    const k10 = p10_pred * invS00 + p11_pred * invS10;
    const k11 = p10_pred * invS01 + p11_pred * invS11;

    const k20 = p20_pred * invS00 + p21_pred * invS10;
    const k21 = p20_pred * invS01 + p21_pred * invS11;

    const k30 = p30_pred * invS00 + p31_pred * invS10;
    const k31 = p30_pred * invS01 + p31_pred * invS11;

    // State update: X = X_pred + K * inn
    this.x = xPred + k00 * innX + k01 * innY;
    this.y = yPred + k10 * innX + k11 * innY;
    this.vx = vxPred + k20 * innX + k21 * innY;
    this.vy = vyPred + k30 * innX + k31 * innY;

    // Covariance update: P = (I - K * H) * P_pred
    // I - K * H = [1-k00, -k01, 0, 0]
    //             [-k10, 1-k11, 0, 0]
    //             [-k20,  -k21, 1, 0]
    //             [-k30,  -k31, 0, 1]
    const m00 = 1 - k00; const m01 = -k01;
    const m10 = -k10;    const m11 = 1 - k11;
    const m20 = -k20;    const m21 = -k21;
    const m30 = -k30;    const m31 = -k31;

    this.p00 = m00 * p00_pred + m01 * p10_pred;
    this.p01 = m00 * p01_pred + m01 * p11_pred;
    this.p02 = m00 * p02_pred + m01 * p12_pred;
    this.p03 = m00 * p03_pred + m01 * p13_pred;

    this.p10 = m10 * p00_pred + m11 * p10_pred;
    this.p11 = m10 * p01_pred + m11 * p11_pred;
    this.p12 = m10 * p02_pred + m11 * p12_pred;
    this.p13 = m10 * p03_pred + m11 * p13_pred;

    this.p20 = m20 * p00_pred + m21 * p10_pred + p20_pred;
    this.p21 = m20 * p01_pred + m21 * p11_pred + p21_pred;
    this.p22 = m20 * p02_pred + m21 * p12_pred + p22_pred;
    this.p23 = m20 * p03_pred + m21 * p13_pred + p23_pred;

    this.p30 = m30 * p00_pred + m31 * p10_pred + p30_pred;
    this.p31 = m30 * p01_pred + m31 * p11_pred + p31_pred;
    this.p32 = m30 * p02_pred + m31 * p12_pred + p32_pred;
    this.p33 = m30 * p03_pred + m31 * p13_pred + p33_pred;

    return { x: this.x, y: this.y };
  }
}
