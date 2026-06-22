import { GAME_CONFIG } from '../config/gameConfig.js';

export class CameraManager {
  constructor(videoElement) {
    this.video = videoElement;
    this.stream = null;
    this.devices = [];
    this.currentDeviceId = null;
    this.isFacingUser = true;

    // Event listener for hardware changes (USB camera plugged in/out)
    navigator.mediaDevices?.addEventListener('devicechange', () => {
      this.handleDeviceChange();
    });
  }

  /**
   * Enumerates available video input devices (webcams)
   */
  async enumerateCameras() {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
        throw new Error('MediaDevices API not supported in this browser.');
      }
      
      const allDevices = await navigator.mediaDevices.enumerateDevices();
      this.devices = allDevices.filter(device => device.kind === 'videoinput');
      return this.devices;
    } catch (error) {
      console.error('Error enumerating cameras:', error);
      this.devices = [];
      return [];
    }
  }

  /**
   * Request webcam access and start playing the stream in the hidden video element
   * @param {string} deviceId - Specific device ID to use (optional)
   */
  async start(deviceId = null) {
    this.stop(); // Stop any existing stream before starting a new one

    this.currentDeviceId = deviceId || (this.devices.length > 0 ? this.devices[0].deviceId : null);

    const constraints = {
      video: {
        width: { ideal: GAME_CONFIG.camera.targetWidth },
        height: { ideal: GAME_CONFIG.camera.targetHeight },
        frameRate: { ideal: GAME_CONFIG.camera.idealFPS }
      },
      audio: false // No mic input needed for tracking
    };

    if (this.currentDeviceId) {
      constraints.video.deviceId = { exact: this.currentDeviceId };
    } else {
      // Fallback: request default user-facing camera
      constraints.video.facingMode = this.isFacingUser ? 'user' : 'environment';
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.video.srcObject = this.stream;
      
      // Return a promise that resolves when the video metadata loads and playback starts
      return new Promise((resolve, reject) => {
        this.video.onloadedmetadata = () => {
          this.video.play()
            .then(() => {
              // Update current device ID if we didn't specify one
              const track = this.stream.getVideoTracks()[0];
              const settings = track ? track.getSettings() : {};
              
              if (settings.deviceId) {
                this.currentDeviceId = settings.deviceId;
              }
              // Check if camera is user-facing to determine mirroring
              if (settings.facingMode) {
                this.isFacingUser = (settings.facingMode === 'user');
              }
              resolve({
                width: this.video.videoWidth,
                height: this.video.videoHeight,
                facingMode: settings.facingMode || (this.isFacingUser ? 'user' : 'environment')
              });
            })
            .catch(reject);
        };
        this.video.onerror = (err) => reject(err);
      });
    } catch (error) {
      console.error('Error opening camera stream:', error);
      throw error;
    }
  }

  /**
   * Stop the current video stream and release webcam lock
   */
  stop() {
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
    this.video.srcObject = null;
  }

  /**
   * Switch to a different camera device by ID
   * @param {string} deviceId 
   */
  async switchCamera(deviceId) {
    if (deviceId === this.currentDeviceId) return;
    return this.start(deviceId);
  }

  /**
   * Handle camera disconnects/connects dynamically
   */
  async handleDeviceChange() {
    console.log('Webcam devices changed. Re-enumerating...');
    const oldDevicesCount = this.devices.length;
    await this.enumerateCameras();
    
    // Check if the current device was unplugged
    const currentDeviceStillExists = this.devices.some(d => d.deviceId === this.currentDeviceId);
    
    if (!currentDeviceStillExists && this.stream) {
      console.warn('Active camera was unplugged! Attempting to switch to first available.');
      if (this.devices.length > 0) {
        try {
          await this.start(this.devices[0].deviceId);
          // Dispatch a custom event to notify game to update UI and recover
          window.dispatchEvent(new CustomEvent('camerarecovered', { detail: { deviceId: this.currentDeviceId } }));
        } catch (e) {
          window.dispatchEvent(new CustomEvent('cameraerror', { detail: e }));
        }
      } else {
        window.dispatchEvent(new CustomEvent('cameraerror', { detail: new Error('No camera found.') }));
      }
    }
  }
}
