export class UIController {
  constructor(gameState, audioSynth, cameraManager) {
    this.state = gameState;
    this.audio = audioSynth;
    this.camera = cameraManager;

    // Grab screen overlays
    this.screens = {
      LOADING: document.getElementById('loading-overlay'),
      MENU: document.getElementById('menu-screen'),
      SETTINGS: document.getElementById('settings-screen'),
      PAUSE: document.getElementById('pause-screen'),
      GAMEOVER: document.getElementById('gameover-screen'),
      HUD: document.getElementById('game-hud'),
      COUNTDOWN: document.getElementById('countdown-screen')
    };

    // Grab HUD elements
    this.hudScore = document.getElementById('hud-score');
    this.hudLevel = document.getElementById('hud-level');
    this.hudCombo = document.getElementById('hud-combo');
    this.hudHealthFill = document.getElementById('health-fill');
    this.buffsContainer = document.getElementById('buffs-container');

    // High Score indicators
    this.menuHighScore = document.getElementById('menu-high-score');
    this.gameOverScore = document.getElementById('go-score');
    this.gameOverHighScore = document.getElementById('go-high-score');
    this.newHighScoreTag = document.getElementById('new-high-score-tag');

    // Controls
    this.cameraSelect = document.getElementById('camera-select');
    this.filterSelect = document.getElementById('filter-select');
    this.controlSelect = document.getElementById('control-select');
    
    // Sliders
    this.sliderMaster = document.getElementById('volume-master');
    this.sliderBGM = document.getElementById('volume-bgm');
    this.sliderSFX = document.getElementById('volume-sfx');

    this.valMaster = document.getElementById('val-master');
    this.valBGM = document.getElementById('val-bgm');
    this.valSFX = document.getElementById('val-sfx');

    // Action triggers (set by main.js)
    this.onPlayRequest = null;
    this.onRestartRequest = null;
    this.onPauseToggle = null;
    this.onQuitRequest = null;
    this.onSettingsChange = null;

    this.initEventListeners();
  }

  /**
   * Shows a specific screen overlay and hides the rest
   */
  showScreen(activeScreenKey) {
    // Hide all screens
    Object.keys(this.screens).forEach(key => {
      this.screens[key].classList.add('hidden');
    });

    // Show active screen
    if (this.screens[activeScreenKey]) {
      this.screens[activeScreenKey].classList.remove('hidden');
    }

    // Toggle HUD visibility based on state
    if (activeScreenKey === 'HUD' || activeScreenKey === 'PAUSE') {
      this.screens.HUD.classList.remove('hidden');
    } else {
      this.screens.HUD.classList.add('hidden');
    }
  }

  /**
   * Hooks button clicks and slider input changes
   */
  initEventListeners() {
    // A. Button Navigation bindings
    document.getElementById('btn-play').addEventListener('click', () => {
      if (this.onPlayRequest) this.onPlayRequest();
    });

    document.getElementById('btn-settings').addEventListener('click', () => {
      this.showScreen('SETTINGS');
      this.audio.playClick();
    });

    document.getElementById('btn-close-settings').addEventListener('click', () => {
      this.showScreen('MENU');
      this.audio.playClick();
    });

    document.getElementById('btn-hud-pause').addEventListener('click', () => {
      if (this.onPauseToggle) this.onPauseToggle();
    });

    document.getElementById('btn-resume').addEventListener('click', () => {
      if (this.onPauseToggle) this.onPauseToggle();
    });

    document.getElementById('btn-pause-restart').addEventListener('click', () => {
      if (this.onRestartRequest) this.onRestartRequest();
    });

    document.getElementById('btn-go-restart').addEventListener('click', () => {
      if (this.onRestartRequest) this.onRestartRequest();
    });

    document.getElementById('btn-pause-quit').addEventListener('click', () => {
      if (this.onQuitRequest) this.onQuitRequest();
    });

    document.getElementById('btn-go-quit').addEventListener('click', () => {
      if (this.onQuitRequest) this.onQuitRequest();
    });

    // B. Sliders change listeners
    this.sliderMaster.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      this.valMaster.textContent = Math.round(val * 100) + '%';
      this.audio.setMasterVolume(val);
    });

    this.sliderBGM.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      this.valBGM.textContent = Math.round(val * 100) + '%';
      this.audio.setBGMVolume(val);
    });

    this.sliderSFX.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      this.valSFX.textContent = Math.round(val * 100) + '%';
      this.audio.setSFXVolume(val);
    });

    // C. Camera device change listeners
    this.cameraSelect.addEventListener('change', async (e) => {
      const deviceId = e.target.value;
      if (this.onSettingsChange) {
        await this.onSettingsChange('camera', deviceId);
      }
    });

    // D. Filter selection changes
    this.filterSelect.addEventListener('change', (e) => {
      if (this.onSettingsChange) {
        this.onSettingsChange('filter', e.target.value);
      }
    });

    // E. Control mode changes (Finger vs Mouse)
    this.controlSelect.addEventListener('change', (e) => {
      if (this.onSettingsChange) {
        this.onSettingsChange('controls', e.target.value);
      }
    });

    // Mirroring checkbox binding
    document.getElementById('mirror-toggle').addEventListener('change', (e) => {
      if (this.onSettingsChange) {
        this.onSettingsChange('mirror', e.target.checked);
      }
    });
  }

  /**
   * Hydrates the camera device list dropdown in settings
   */
  async populateCameraList() {
    const devices = await this.camera.enumerateCameras();
    
    // Clear list
    this.cameraSelect.innerHTML = '';

    if (devices.length === 0) {
      const opt = document.createElement('option');
      opt.text = 'No cameras detected';
      opt.disabled = true;
      this.cameraSelect.appendChild(opt);
      return;
    }

    devices.forEach((dev, idx) => {
      const opt = document.createElement('option');
      opt.value = dev.deviceId;
      opt.text = dev.label || `Camera ${idx + 1}`;
      if (dev.deviceId === this.camera.currentDeviceId) {
        opt.selected = true;
      }
      this.cameraSelect.appendChild(opt);
    });
  }

  /**
   * Initialize sliders positions from Audio settings
   */
  syncAudioSliders() {
    this.sliderMaster.value = this.audio.masterVolSetting;
    this.valMaster.textContent = Math.round(this.audio.masterVolSetting * 100) + '%';

    this.sliderBGM.value = this.audio.bgmVolSetting;
    this.valBGM.textContent = Math.round(this.audio.bgmVolSetting * 100) + '%';

    this.sliderSFX.value = this.audio.sfxVolSetting;
    this.valSFX.textContent = Math.round(this.audio.sfxVolSetting * 100) + '%';
  }

  /**
   * Refreshes the score and high scores printed in menus
   */
  updateMenuScores() {
    this.menuHighScore.textContent = this.state.highScore;
    this.gameOverScore.textContent = this.state.score;
    this.gameOverHighScore.textContent = this.state.highScore;

    if (this.state.score > 0 && this.state.score >= this.state.highScore) {
      this.newHighScoreTag.classList.remove('hidden');
    } else {
      this.newHighScoreTag.classList.add('hidden');
    }
  }

  /**
   * Core HUD updates (run every frame)
   */
  updateHUD() {
    if (this.state.state !== 'PLAYING' && this.state.state !== 'PAUSED') return;

    // A. Update numbers
    this.hudScore.textContent = this.state.score;
    this.hudLevel.textContent = this.state.level;

    // B. Update combo badges
    if (this.state.combo > 1) {
      this.hudCombo.textContent = `${this.state.combo}X COMBO`;
      this.hudCombo.classList.add('active');
    } else {
      this.hudCombo.classList.remove('active');
    }

    // C. Update health fills
    this.hudHealthFill.style.width = `${this.state.player.health}%`;
    if (this.state.player.health < 30) {
      this.hudHealthFill.style.background = 'var(--hazard)';
    } else {
      this.hudHealthFill.style.background = 'linear-gradient(90deg, var(--secondary), var(--primary))';
    }

    // D. Update Active Buff Cards
    this.updateActiveBuffs();
  }

  /**
   * Render floating timers for active power-ups
   */
  updateActiveBuffs() {
    this.buffsContainer.innerHTML = '';
    
    const activeBuffKeys = Object.keys(this.state.activePowerups).filter(
      key => this.state.activePowerups[key] > 0
    );

    activeBuffKeys.forEach(key => {
      const secondsLeft = this.state.activePowerups[key];
      const maxDuration = key === 'SHIELD' ? 7 : (key === 'MAGNET' ? 8 : 6);
      const ratio = Math.max(0, Math.min(100, (secondsLeft / maxDuration) * 100));

      const card = document.createElement('div');
      card.className = 'buff-item';
      
      let label = key === 'SLOWMO' ? 'TIME WARP' : key;
      let borderLeftColor = key === 'SHIELD' ? 'var(--primary)' : (key === 'MAGNET' ? 'var(--secondary)' : 'var(--accent)');
      card.style.borderLeftColor = borderLeftColor;

      card.innerHTML = `
        <span>${label}</span>
        <div class="buff-bar">
          <div class="buff-fill" style="background: ${borderLeftColor}; transform: scaleX(${ratio / 100})"></div>
        </div>
      `;

      this.buffsContainer.appendChild(card);
    });
  }

  /**
   * Sets countdown value card
   */
  updateCountdown() {
    if (this.state.state !== 'COUNTDOWN') {
      this.screens.COUNTDOWN.classList.remove('active');
      return;
    }

    this.screens.COUNTDOWN.classList.add('active');
    const val = Math.ceil(this.state.countdownTime);
    this.screens.COUNTDOWN.textContent = val > 0 ? val : 'GO!';
  }
}
