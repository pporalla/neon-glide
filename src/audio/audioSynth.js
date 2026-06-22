import { GAME_CONFIG } from '../config/gameConfig.js';

export class AudioSynth {
  constructor() {
    this.ctx = null;
    
    // Gain nodes for volume control
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;

    // Config defaults
    this.masterVolSetting = GAME_CONFIG.audio.masterVolume;
    this.bgmVolSetting = GAME_CONFIG.audio.bgmVolume;
    this.sfxVolSetting = GAME_CONFIG.audio.sfxVolume;
    this.isMuted = GAME_CONFIG.audio.muted;

    // Sequencer state
    this.bgmIntervalId = null;
    this.bgmStep = 0;
    this.bgmTempo = 116; // BPM
    // Arpeggio notes (frequencies in Hz: A1, C2, D2, E2, G2, A2...)
    this.bassScale = [55.00, 65.41, 73.42, 82.41, 98.00, 110.00, 130.81, 146.83];
    this.melodyScale = [220.0, 261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3];
    this.chordProgression = [0, 0, 1, 1, 4, 4, 3, 5]; // Steps in scale
  }

  /**
   * Initializes the AudioContext (must be called after a user interaction)
   */
  init() {
    if (this.ctx) return;

    // Create browser audio context
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      console.warn('Web Audio API not supported in this browser.');
      return;
    }

    this.ctx = new AudioContextClass();
    
    // Create gain routing tree: Source -> SFX/BGM Gain -> Master Gain -> Destination
    this.masterGain = this.ctx.createGain();
    this.bgmGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();

    this.masterGain.connect(this.ctx.destination);
    this.bgmGain.connect(this.masterGain);
    this.sfxGain.connect(this.masterGain);

    // Apply configuration volumes
    this.updateVolumes();
  }

  /**
   * Set volume multipliers and handle mute state
   */
  updateVolumes() {
    if (!this.ctx) return;
    
    const targetMaster = this.isMuted ? 0 : this.masterVolSetting;
    this.masterGain.gain.setValueAtTime(targetMaster, this.ctx.currentTime);
    this.bgmGain.gain.setValueAtTime(this.bgmVolSetting, this.ctx.currentTime);
    this.sfxGain.gain.setValueAtTime(this.sfxVolSetting, this.ctx.currentTime);
  }

  setMasterVolume(val) {
    this.masterVolSetting = val;
    this.updateVolumes();
  }

  setBGMVolume(val) {
    this.bgmVolSetting = val;
    this.updateVolumes();
  }

  setSFXVolume(val) {
    this.sfxVolSetting = val;
    this.updateVolumes();
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    this.updateVolumes();
    return this.isMuted;
  }

  /**
   * Resume audio context if suspended (common browser security policy)
   */
  async resumeContext() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  /**
   * Play simple click / tick sound
   */
  playClick() {
    if (!this.ctx) return;
    this.resumeContext();

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(150, this.ctx.currentTime + 0.05);

    gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.05);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.06);
  }

  /**
   * Play metronome tick sound for countdown
   */
  playCountdownTick() {
    if (!this.ctx) return;
    this.resumeContext();

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1000, this.ctx.currentTime);

    gain.gain.setValueAtTime(0.4, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.08);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.09);
  }

  /**
   * Play laser-like shoot sound when collecting energy crystals
   */
  playScoreLaser() {
    if (!this.ctx) return;
    
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.type = 'triangle';
    
    // Quick frequency sweep downward
    const now = this.ctx.currentTime;
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.12);

    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.start();
    osc.stop(now + 0.13);
  }

  /**
   * Synthesize explosion noise for hit collisions
   */
  playExplosion() {
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const duration = 0.4;
    
    // Create simple buffer with random noise values
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseNode = this.ctx.createBufferSource();
    noiseNode.buffer = buffer;

    // Apply low-pass filter to simulate rumble
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, now);
    filter.frequency.exponentialRampToValueAtTime(40, now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.8, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noiseNode.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    noiseNode.start(now);
    noiseNode.stop(now + duration + 0.05);
  }

  /**
   * Play high-pitched metallic ping for shields absorbing hits
   */
  playShieldDeflect() {
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.type = 'sine';
    const now = this.ctx.currentTime;
    osc.frequency.setValueAtTime(1200, now);
    osc.frequency.linearRampToValueAtTime(600, now + 0.15);

    gain.gain.setValueAtTime(0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

    osc.start();
    osc.stop(now + 0.16);
  }

  /**
   * Arpeggiating upward chord when picking up buffs
   */
  playPowerupJingle() {
    if (!this.ctx) return;

    const notes = [440, 554.37, 659.25, 880]; // Major chord arpeggio A
    const now = this.ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.connect(gain);
      gain.connect(this.sfxGain);
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.25, now + idx * 0.06 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.12);

      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.15);
    });
  }

  /**
   * Sound for reaching a new level
   */
  playLevelUpChord() {
    if (!this.ctx) return;
    
    const now = this.ctx.currentTime;
    const baseFreqs = [261.63, 329.63, 392.00, 523.25]; // C major chord

    baseFreqs.forEach((freq, index) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.connect(gain);
      gain.connect(this.sfxGain);
      
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 1.5, now + 0.45); // slight rise

      const lpFilter = this.ctx.createBiquadFilter();
      lpFilter.type = 'lowpass';
      lpFilter.frequency.setValueAtTime(1000, now);
      
      osc.disconnect(gain);
      osc.connect(lpFilter);
      lpFilter.connect(gain);

      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.15, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      osc.start(now);
      osc.stop(now + 0.5);
    });
  }

  /**
   * Descending low wave for game over screen
   */
  playGameOverSlide() {
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.type = 'sawtooth';
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, this.ctx.currentTime);
    filter.frequency.linearRampToValueAtTime(80, this.ctx.currentTime + 1.2);

    osc.frequency.setValueAtTime(330, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(55, this.ctx.currentTime + 1.2);

    gain.gain.setValueAtTime(0.6, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 1.2);

    osc.start();
    osc.stop(this.ctx.currentTime + 1.25);
  }

  /**
   * Start the chiptune background music loop
   */
  startBGM() {
    this.init();
    this.resumeContext();
    this.stopBGM();

    const noteDuration = 60 / this.bgmTempo / 2; // Eighth notes
    
    this.bgmIntervalId = setInterval(() => {
      if (!this.ctx || this.isMuted) return;

      const now = this.ctx.currentTime;
      
      // Chord index cycles every 4 measures (32 eighth notes)
      const progIdx = Math.floor(this.bgmStep / 4) % this.chordProgression.length;
      const rootOffset = this.chordProgression[progIdx];

      // Play bassline on beats 1, 3, 5, 7
      if (this.bgmStep % 2 === 0) {
        this.playBassNote(rootOffset, now, noteDuration);
      }

      // Play a light arpeggio or melody note
      if (this.bgmStep % 8 === 0 || this.bgmStep % 8 === 3 || this.bgmStep % 8 === 6) {
        this.playMelodyNote(rootOffset, now, noteDuration);
      }

      this.bgmStep++;
    }, noteDuration * 1000);
  }

  /**
   * Play a single bass oscillator note
   */
  playBassNote(rootOffset, startTime, duration) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.bgmGain);

    osc.type = 'triangle';
    
    // Choose frequency based on progression
    const noteIndex = rootOffset % this.bassScale.length;
    const freq = this.bassScale[noteIndex];
    osc.frequency.setValueAtTime(freq, startTime);

    // Warm low-pass envelope
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(300, startTime);
    filter.frequency.exponentialRampToValueAtTime(100, startTime + duration * 0.8);

    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(0.5, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration - 0.02);

    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  /**
   * Play a light high melody note
   */
  playMelodyNote(rootOffset, startTime, duration) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.connect(gain);
    gain.connect(this.bgmGain);
    
    osc.type = 'sine';

    // Form a simple chord-based arpeggio pattern
    const pattern = [0, 2, 4, 7];
    const patStep = Math.floor(this.bgmStep) % 4;
    const noteIdx = (rootOffset + pattern[patStep]) % this.melodyScale.length;
    const freq = this.melodyScale[noteIdx];

    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0, startTime);
    gain.gain.linearRampToValueAtTime(0.12, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration * 0.7);

    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  /**
   * Stop background sequencer
   */
  stopBGM() {
    if (this.bgmIntervalId) {
      clearInterval(this.bgmIntervalId);
      this.bgmIntervalId = null;
    }
    this.bgmStep = 0;
  }
}
