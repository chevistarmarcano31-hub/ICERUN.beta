'use strict';

const Save = {
  KEY: 'iceRun_v14',

  defaults() {
    return {
      bestFloor: 0,
      totalRuns: 0,
      totalKills: 0,
      metaCoins: 0,
      metaGems: 0,
      totalWins: 0,
      totalUpgradesBought: 0,
      bestLevelReached: 1,
      bestRoleLevel: 1,
      totalGachaRolls: 0,
      bestItemsInRun: 0,
      bestSynergiesInRun: 0,
      totalObstaclesDestroyed: 0,
      totalConsumablesUsed: 0,
      charactersUnlocked: CharacterSystem.defaultUnlockedIds(),
      characterOwned: CharacterSystem.defaultUnlockedIds(),
      metaConsumables: {},
      achievements: {},
      upgrades: { atk: 0, def: 0, maxHp: 0, speed: 0, crit: 0 },
      options: {
        volume: 70,
        sfx: 80,
        music: true,
        // ===== MOD: save.js =====
        // Migración de ajustes de video y audio sin perder el guardado existente.
        video: {
          resolution: 'high',
          quality: 'high',
          fullscreen: false,
          aspect: 'fit',
          fps: '60',
          hudScale: 1,
          hudOpacity: 1,
          autoMobileHud: true,
          touchSize: 100,
        },
        audio: {
          master: 70,
          music: 100,
          musicEnabled: true,
          sfx: 80,
          sfxEnabled: true,
        },
        minimap: true,
        difficulty: 'normal',
        video: {
          resolution: 'high',
          quality: 'high',
          fullscreen: false,
          aspect: 'fit',
          fps: '60',
          hudScale: 1,
          hudOpacity: 1,
        },
        audio: {
          master: 70,
          music: 100,
          musicEnabled: true,
          sfx: 80,
          sfxEnabled: true,
        },
        hud: {
          scale: 1,
          opacity: 1,
          autoHide: true,
          autoHideDelay: 6,
          show: {
            hp: true,
            abilities: true,
            floor: true,
            rooms: true,
            coins: true,
            stats: true,
            xp: true,
            consumables: true,
            minimap: true,
          },
        },
        mobileHud: { landscape: {}, portrait: {} },
        lobbyLayouts: {
          desktop: {},
          tablet: {},
          mobileLandscape: {},
          mobilePortrait: {},
        },
      },
      customization: {
        sprite: 'default',
        p1: 'default',
        p2: 'personaje-3',
        role: 'tank',
        primary: 'vigilante',
        secondary: 'centinela',
        armors: {},
        armorLevels: {},
        weaponLevels: {},
        unlockedArmory: {},
        roleProgress: {},
        skinParts: { active: 'shirt', shirt: 0, pants: 0, helmet: 0 },
      },
      equippedWeapons: { primary: 'vigilante', secondary: 'centinela' },
      weaponSlot: 'primary',
      keybinds: {
        up: 'w',
        down: 's',
        left: 'a',
        right: 'd',
        pause: 'escape',
        basic: 'z',
        melee: 'e',
        long: 'q',
        dash: 'shift',
        block: 'f',
        interact: 'e',
        inventory: 'i',
        characterAbility: 'r',
      },
      gamepad: {
        basic: 7,
        melee: 2,
        long: 3,
        dash: 1,
        block: 0,
        pause: 9,
        inventory: 8,
        characterAbility: 4,
        confirm: 0,
        cancel: 1,
      },
    };
  },

  load(fallbackData = null) {
    const defaults = this.defaults();
    let stored;
    try {
      const raw = localStorage.getItem(this.KEY);
      stored = raw ? JSON.parse(raw) : fallbackData;
    } catch (error) {
      console.error('No se pudo leer el progreso guardado:', error);
      stored = fallbackData;
    }

    if (!stored) return defaults;
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
      console.warn('El progreso guardado no tiene un formato válido; se usarán valores iniciales.');
      return defaults;
    }

    const merged = { ...defaults, ...stored };
    merged.upgrades = { ...defaults.upgrades, ...stored.upgrades };
    merged.achievements = { ...defaults.achievements, ...stored.achievements };
    merged.keybinds = { ...defaults.keybinds, ...stored.keybinds };
    merged.gamepad = { ...defaults.gamepad, ...stored.gamepad };
    merged.equippedWeapons = { ...defaults.equippedWeapons, ...stored.equippedWeapons };
    const characterProgress = CharacterSystem.migrateProgress(stored, defaults.charactersUnlocked);
    merged.charactersUnlocked = characterProgress.unlocked;
    merged.characterOwned = characterProgress.owned;
    merged.metaConsumables = {};
    for (const [id, quantity] of Object.entries(stored.metaConsumables || {})) {
      if (CONSUMABLES_DB.some(item => item.id === id) && Number.isFinite(quantity) && quantity > 0) {
        merged.metaConsumables[id] = Math.floor(quantity);
      }
    }

    const options = stored.options || {};
    const legacyAudio = {
      master: options.volume ?? defaults.options.volume,
      music: options.audio?.music ?? 100,
      musicEnabled: options.audio?.musicEnabled ?? options.music !== false,
      sfx: options.sfx ?? defaults.options.sfx,
      sfxEnabled: options.audio?.sfxEnabled !== false,
    };
    merged.options = {
      ...defaults.options,
      ...options,
      video: { ...defaults.options.video, ...(options.video || {}) },
      audio: {
        ...defaults.options.audio,
        master: options.volume ?? defaults.options.audio.master,
        sfx: options.sfx ?? defaults.options.audio.sfx,
        musicEnabled: options.music ?? defaults.options.audio.musicEnabled,
      video: {
        ...defaults.options.video,
        ...(options.video || {}),
      },
      audio: {
        ...legacyAudio,
        ...(options.audio || {}),
      },
      hud: {
        ...defaults.options.hud,
        ...options.hud,
        show: { ...defaults.options.hud.show, ...(options.hud && options.hud.show) },
      },
      mobileHud: {
        ...defaults.options.mobileHud,
        ...options.mobileHud,
      },
      lobbyLayouts: {
        ...defaults.options.lobbyLayouts,
        ...options.lobbyLayouts,
      },
    };
    merged.options.volume = merged.options.audio.master;
    merged.options.sfx = merged.options.audio.sfx;
    merged.options.music = merged.options.audio.musicEnabled;

    const customization = stored.customization || {};
    merged.customization = {
      ...defaults.customization,
      ...customization,
      armors: { ...defaults.customization.armors, ...customization.armors },
      armorLevels: { ...defaults.customization.armorLevels, ...customization.armorLevels },
      weaponLevels: { ...defaults.customization.weaponLevels, ...customization.weaponLevels },
      unlockedArmory: { ...defaults.customization.unlockedArmory, ...customization.unlockedArmory },
      roleProgress: { ...defaults.customization.roleProgress, ...customization.roleProgress },
      skinParts: { ...defaults.customization.skinParts, ...customization.skinParts },
    };

    merged.options.volume = merged.options.audio.master;
    merged.options.sfx = merged.options.audio.sfx;
    merged.options.music = merged.options.audio.musicEnabled;

    return merged;
  },

  write() {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(save));
    } catch (error) {
      console.error('No se pudo guardar el progreso:', error);
    }
    if (typeof DatabaseSync !== 'undefined') DatabaseSync.queuePlayerSave(save);
  },

  clear() {
    try {
      localStorage.removeItem(this.KEY);
    } catch (error) {
      console.error('No se pudo borrar el progreso guardado:', error);
    }
    if (typeof DatabaseSync !== 'undefined') DatabaseSync.queuePlayerSave(this.defaults());
  },
};

let save = Save.load();
