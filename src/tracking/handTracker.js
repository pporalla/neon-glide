import { GAME_CONFIG } from '../config/gameConfig.js';

export class HandTracker {
  constructor(videoElement) {
    this.video = videoElement;
    this.hands = null;
    this.onResultsCallback = null;
    this.onTrackingLostCallback = null;
    this.onTrackingFoundCallback = null;
    
    this.isTracking = false;
    this.lastDetectionTime = 0;
    this.lostTimeoutId = null;
    
    // Performance metrics
    this.lastFrameLatency = 0; // ms
  }

  /**
   * Initializes MediaPipe Hands and loads WASM files from CDN
   */
  async initialize() {
    return new Promise((resolve, reject) => {
      try {
        // Ensure MediaPipe Hands is available globally from CDM scripts
        if (typeof window.Hands === 'undefined') {
          throw new Error('MediaPipe Hands library is not loaded. Ensure CDN scripts are in index.html.');
        }

        this.hands = new window.Hands({
          locateFile: (file) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
          }
        });

        this.hands.setOptions({
          maxNumHands: 1,
          modelComplexity: GAME_CONFIG.tracking.modelComplexity,
          minDetectionConfidence: GAME_CONFIG.tracking.minDetectionConfidence,
          minTrackingConfidence: GAME_CONFIG.tracking.minTrackingConfidence
        });

        this.hands.onResults((results) => {
          this.processResults(results);
        });

        // Resolve immediately once instance is configured. The model itself loads on the first frame.
        resolve();
      } catch (error) {
        console.error('Failed to initialize HandTracker:', error);
        reject(error);
      }
    });
  }

  /**
   * Process results from MediaPipe Hands
   */
  processResults(results) {
    const startTime = performance.now();
    const hasHand = results.multiHandLandmarks && results.multiHandLandmarks.length > 0;

    if (hasHand) {
      // Hand found - reset loss state
      if (!this.isTracking) {
        this.isTracking = true;
        if (this.onTrackingFoundCallback) this.onTrackingFoundCallback();
      }
      this.lastDetectionTime = startTime;
      if (this.lostTimeoutId) {
        clearTimeout(this.lostTimeoutId);
        this.lostTimeoutId = null;
      }

      // Track index fingertip (Landmark index 8)
      // landmarks are normalized: x [0..1] (left to right), y [0..1] (top to bottom)
      const landmarks = results.multiHandLandmarks[0];
      const indexFingertip = landmarks[8];
      
      // Calculate tracking confidence
      const confidence = results.multiHandedness[0] ? results.multiHandedness[0].score : 0.8;

      if (this.onResultsCallback) {
        this.onResultsCallback({
          x: indexFingertip.x,
          y: indexFingertip.y,
          z: indexFingertip.z, // relative depth
          confidence: confidence,
          rawLandmarks: landmarks
        });
      }
    } else {
      // No hand found in this frame - handle tracking loss with grace period
      if (this.isTracking && !this.lostTimeoutId) {
        this.lostTimeoutId = setTimeout(() => {
          this.isTracking = false;
          if (this.onTrackingLostCallback) this.onTrackingLostCallback();
        }, GAME_CONFIG.tracking.lostTimeoutMs);
      }

      if (this.onResultsCallback) {
        this.onResultsCallback(null);
      }
    }

    this.lastFrameLatency = performance.now() - startTime;
  }

  /**
   * Send current video frame to MediaPipe for detection
   */
  async sendFrame() {
    if (!this.hands || !this.video) return false;

    // MediaPipe's send() is an async function
    if (this.video.readyState === this.video.HAVE_ENOUGH_DATA) {
      try {
        await this.hands.send({ image: this.video });
        return true;
      } catch (error) {
        console.error('MediaPipe send frame error:', error);
        return false;
      }
    }
    return false;
  }

  /**
   * Set callback for tracking results
   */
  onResults(callback) {
    this.onResultsCallback = callback;
  }

  /**
   * Set callback for tracking lost
   */
  onTrackingLost(callback) {
    this.onTrackingLostCallback = callback;
  }

  /**
   * Set callback for tracking found
   */
  onTrackingFound(callback) {
    this.onTrackingFoundCallback = callback;
  }

  /**
   * Clean up MediaPipe instances
   */
  close() {
    if (this.hands) {
      this.hands.close();
      this.hands = null;
    }
    if (this.lostTimeoutId) {
      clearTimeout(this.lostTimeoutId);
    }
  }
}
