'use strict';

// ===== NUEVO: video-audio.js =====
// Opciones de video, audio, responsive y FPS con aplicación inmediata.
const VideoSettings = {
  _lastFrame: 0,
  _lastOrientation: '',
  init() {
    this.ensureDefaults();
    this.bindUI();
    this.applyAll();
    this.installResponsiveEvents();
  },
  ensureDefaults() {
    if (!save.options.video) save.options.video = Save.defaults().options.video;
    if (!save.options.audio) save.options.audio = Save.defaults().options.audio;
    save.options.video = { ...Save.defaults().options.video, ...save.options.video };
    save.options.audio = { ...Save.defaults().options.audio, ...save.options.audio };
  },
  bindUI() {
    const bindSelect = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.value = save.options.video[key];
      el.addEventListener('change', () => {
        save.options.video[key] = el.value;
        this.applyAll();
        Save.write();
      });
    };

    bindSelect('optResolution', 'resolution');
    bindSelect('optAspect', 'aspect');
    bindSelect('optFps', 'fps');

    document.querySelectorAll('[data-video-quality]').forEach(button => {
      button.addEventListener('click', () => {
        save.options.video.quality = button.dataset.videoQuality;
        this.applyAll();
        Save.write();
      });
    });
    document.querySelectorAll('[data-video-fullscreen]').forEach(button => {
      button.addEventListener('click', () => this.setFullscreen(button.dataset.videoFullscreen === 'on'));
    });

    const hudScale = document.getElementById('optHudScale');
    if (hudScale) {
      hudScale.value = Math.round(save.options.video.hudScale * 100);
      hudScale.addEventListener('input', () => {
        save.options.video.hudScale = Number(hudScale.value) / 100;
        document.getElementById('videoHudScaleVal').textContent = hudScale.value;
        this.applyHud();
        Save.write();
      });
    }
    const hudOpacity = document.getElementById('optHudOpacity');
    if (hudOpacity) {
      hudOpacity.value = Math.round(save.options.video.hudOpacity * 100);
      hudOpacity.addEventListener('input', () => {
        save.options.video.hudOpacity = Number(hudOpacity.value) / 100;
        document.getElementById('videoHudOpacityVal').textContent = hudOpacity.value;
        this.applyHud();
        Save.write();
      });
    }

    const master = document.getElementById('optVolume');
    if (master) {
      master.value = save.options.audio.master;
      master.addEventListener('input', () => {
        save.options.audio.master = Number(master.value);
        save.options.volume = save.options.audio.master;
        document.getElementById('volVal').textContent = master.value;
        Audio2.updateMusicVolume();
        Save.write();
      });
    }
    const musicVolume = document.getElementById('optMusicVolume');
    if (musicVolume) {
      musicVolume.value = save.options.audio.music;
      musicVolume.addEventListener('input', () => {
        save.options.audio.music = Number(musicVolume.value);
        document.getElementById('musicVal').textContent = musicVolume.value;
        Audio2.updateMusicVolume();
        Save.write();
      });
    }
    const sfx = document.getElementById('optSfx');
    if (sfx) {
      sfx.value = save.options.audio.sfx;
      sfx.addEventListener('input', () => {
        save.options.audio.sfx = Number(sfx.value);
        save.options.sfx = save.options.audio.sfx;
        document.getElementById('sfxVal').textContent = sfx.value;
        Save.write();
      });
    }
    document.querySelectorAll('[data-toggle="music"]').forEach(button => {
      button.addEventListener('click', () => {
        save.options.audio.musicEnabled = button.dataset.value === 'on';
        save.options.music = save.options.audio.musicEnabled;
        Audio2.setMusicEnabled(save.options.audio.musicEnabled);
        this.refreshSelectedState();
        Save.write();
      });
    });
    document.querySelectorAll('[data-toggle="sfx"]').forEach(button => {
      button.addEventListener('click', () => {
        save.options.audio.sfxEnabled = button.dataset.value === 'on';
        Audio2.setSfxEnabled(save.options.audio.sfxEnabled);
        this.refreshSelectedState();
        Save.write();
      });
    });
    document.getElementById('btn-test-sound')?.addEventListener('click', () => {
      Audio2.init();
      Audio2.beep(880, 0.12, 0.25);
    });
  },
  applyAll() {
    this.applyResolution();
    this.applyHud();
    this.applyAudio();
    this.applyQuality();
    this.applyResponsive();
    this.refreshSelectedState();
  },
  applyResolution() {
    let size;
    const preset = save.options.video.resolution;
    if (preset === 'low') size = [480, 320];
    else if (preset === 'medium') size = [720, 480];
    else if (preset === 'high') size = [960, 640];
    else if (preset === 'native') size = [window.screen.width * Math.min(window.devicePixelRatio || 1, 2), window.screen.height * Math.min(window.devicePixelRatio || 1, 2)];
    else size = window.matchMedia('(max-width: 720px)').matches ? [720, 480] : [960, 640];

    const maxWidth = 3840;
    const maxHeight = 2160;
    CFG.W = Math.max(320, Math.min(maxWidth, Math.round(size[0])));
    CFG.H = Math.max(240, Math.min(maxHeight, Math.round(size[1])));
    if (Game?.canvas) Game.syncCanvasResolution();
    const app = document.getElementById('app');
    if (app) {
      app.dataset.aspect = save.options.video.aspect;
      if (save.options.video.aspect === 'stretch') {
        app.style.width = '100vw';
        app.style.height = '100dvh';
      }
    }
  },
  applyHud() {
    const scale = save.options.video.hudScale;
    const opacity = save.options.video.hudOpacity;
    const hud = document.getElementById('hud');
    if (hud) {
      hud.style.setProperty('--hud-scale', scale);
      hud.style.opacity = String(opacity);
    }
  },
  applyAudio() {
    const audio = save.options.audio;
    save.options.volume = audio.master;
    save.options.sfx = audio.sfx;
    save.options.music = audio.musicEnabled;
    Audio2.musicEnabled = audio.musicEnabled;
    Audio2.setSfxEnabled(audio.sfxEnabled);
    Audio2.updateMusicVolume();
  },
  applyQuality() {
    const quality = save.options.video.quality;
    document.documentElement.dataset.quality = quality;
    const reduceEffects = quality === 'low';
    document.documentElement.classList.toggle('quality-low', reduceEffects);
  },
  shouldRender(now) {
    const fps = save.options.video.fps;
    const target = fps === '30' ? 30 : fps === '60' ? 60 : (navigator.hardwareConcurrency && navigator.hardwareConcurrency >= 6 ? 60 : 30);
    const interval = 1000 / target;
    if (now - this._lastFrame < interval - 1) return false;
    this._lastFrame = now;
    return true;
  },
  setFullscreen(enabled) {
    const enter = async () => {
      try {
        if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
        save.options.video.fullscreen = true;
      } catch (error) {
        console.warn('No se pudo activar pantalla completa:', error);
      }
      this.refreshSelectedState();
      Save.write();
    };
    const exit = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        save.options.video.fullscreen = false;
      } catch (error) {
        console.warn('No se pudo salir de pantalla completa:', error);
      }
      this.refreshSelectedState();
      Save.write();
    };
    if (enabled) enter(); else exit();
  },
  isCoarsePointer() {
    return window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(any-pointer: coarse)').matches ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  },
  lobbyProfile() {
    if (!this.isCoarsePointer()) return 'desktop';
    const width = window.innerWidth;
    const height = window.innerHeight;
    if (width >= 900) return 'mobileLandscape';
    if (width > height) return 'mobileLandscape';
    if (width >= 600) return 'tablet';
    return 'mobilePortrait';
  },
  applyResponsive() {
    const coarse = this.isCoarsePointer();
    const app = document.getElementById('app');
    const mobileControls = document.getElementById('touchControls');
    const autoMobileHud = save.options.video.autoMobileHud;
    if (app) app.dataset.deviceProfile = this.lobbyProfile();
    if (mobileControls) mobileControls.classList.toggle('is-hidden', !(coarse && autoMobileHud));
    const portrait = window.innerHeight > window.innerWidth;
    document.documentElement.classList.toggle('is-mobile', coarse);
    document.documentElement.classList.toggle('is-portrait', portrait);
    document.documentElement.style.setProperty('--touch-scale', String((save.options.video.touchSize || 100) / 100));
  },
  installResponsiveEvents() {
    window.addEventListener('resize', () => {
      this.applyResolution();
      this.applyResponsive();
      this.showOrientationHint();
    });
    window.addEventListener('orientationchange', () => {
      this.applyResponsive();
      this.showOrientationHint();
    });
    document.addEventListener('fullscreenchange', () => {
      save.options.video.fullscreen = !!document.fullscreenElement;
      this.refreshSelectedState();
      Save.write();
    });
    window.addEventListener('blur', () => {
      if (typeof Game !== 'undefined' && Game.running && Game.battleActive && !Game.paused) Game.togglePause();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (typeof Game !== 'undefined' && Game.running && Game.battleActive && !Game.paused) Game.togglePause();
        if (typeof Audio2 !== 'undefined' && Audio2.music) Audio2.music.pause();
      } else if (typeof Audio2 !== 'undefined') {
        Audio2.startMusic();
      }
    });
    if (window.Capacitor?.Plugins?.App) {
      window.Capacitor.Plugins.App.addListener('backButton', () => {
        if (typeof UI !== 'undefined' && UI.current && UI.current !== 'menu') {
          if (UI.current === 'pause') UI.show('pause');
          else if (typeof UI.closeInventoryModal === 'function' && UI._invModalOpen) UI.closeInventoryModal();
          else if (typeof UI.showOptions === 'function') UI.show('menu');
        }
      });
    }
    this.showOrientationHint();
  },
  showOrientationHint() {
    if (!this.isCoarsePointer() || window.innerWidth > window.innerHeight) {
      document.getElementById('orientationNotice')?.remove();
      return;
    }
    let notice = document.getElementById('orientationNotice');
    if (!notice) {
      notice = document.createElement('div');
      notice.id = 'orientationNotice';
      notice.className = 'orientation-notice';
      notice.setAttribute('role', 'status');
      notice.innerHTML = '↻ Gira el dispositivo a horizontal para una mejor experiencia';
      document.body.appendChild(notice);
    }
  },
  refreshSelectedState() {
    document.querySelectorAll('[data-video-quality]').forEach(button => {
      const active = button.dataset.videoQuality === save.options.video.quality;
      button.classList.toggle('active', active);
      button.classList.toggle('seleccionado', active);
    });
    document.querySelectorAll('[data-video-fullscreen]').forEach(button => {
      const active = (button.dataset.videoFullscreen === 'on') === !!save.options.video.fullscreen;
      button.classList.toggle('active', active);
      button.classList.toggle('seleccionado', active);
    });
    document.querySelectorAll('[data-toggle="music"]').forEach(button => {
      const active = (button.dataset.value === 'on') === !!save.options.audio.musicEnabled;
      button.classList.toggle('active', active);
    });
    document.querySelectorAll('[data-toggle="sfx"]').forEach(button => {
      const active = (button.dataset.value === 'on') === !!save.options.audio.sfxEnabled;
      button.classList.toggle('active', active);
    });
  },
};

document.addEventListener('DOMContentLoaded', () => VideoSettings.init());
