/* ================================================================
   ICE RUN — js/admin.js
   Panel de Administración separado del juego por URL y protegido por PIN.
   Permite personalizar reglas, armas (por categoría con imagen),
   enemigos y jefes (con imagen y vista previa), logros, pisos,
   retos, tienda, economía y códigos de canje con persistencia en
   localStorage.
   RESTRICCIONES:
   - La configuración se guarda en localStorage del navegador.
   - Usuarios y personajes se administran como módulos separados.
   ================================================================ */
'use strict';

const AdminSystem = (() => {
  const STORAGE_KEY = 'iceRun_admin_v1';
  const REDEEMED_KEY = 'iceRun_redeemed_v1';
  const DEFAULT_PIN = '1234';
  const MAX_FAILED_ATTEMPTS = 5;
  const LOCKOUT_MS = 5000;

  const DEFAULT_MODIFIERS = {
    playerDmgMul: 1,
    enemyHpMul: 1,
    enemySpeedMul: 1,
    enemyDmgMul: 1,
    goldMul: 1,
    xpMul: 1,
    shopPriceMul: 1,
    godMode: false,
  };

  const DEFAULT_REDEEM_CODES = [
    {
      code: 'ICE-REGALO',
      label: 'Bono de bienvenida',
      rewardCoins: 150,
      rewardGems: 5,
      visibleInMenu: true,
    },
  ];

  const DEFAULT_TEXTS = {
    pageTitle: '',
    lobbyTitle: '',
    playButton: '',
  };

  const ACHIEVEMENT_STATS = [
    ['totalKills', 'Enemigos derrotados (totalKills)'],
    ['bestFloor', 'Mejor piso alcanzado (bestFloor)'],
    ['totalRuns', 'Runs jugadas (totalRuns)'],
    ['totalWins', 'Victorias totales (totalWins)'],
    ['metaCoins', 'Monedas meta acumuladas (metaCoins)'],
    ['totalUpgradesBought', 'Mejoras permanentes compradas (totalUpgradesBought)'],
    ['bestLevelReached', 'Mejor nivel en una run (bestLevelReached)'],
    ['bestRoleLevel', 'Mejor nivel de rol (bestRoleLevel)'],
    ['totalGachaRolls', 'Tiradas de gacha (totalGachaRolls)'],
    ['bestItemsInRun', 'Máximo de ítems en una run (bestItemsInRun)'],
    ['bestSynergiesInRun', 'Sinergias activas en una run (bestSynergiesInRun)'],
    ['totalObstaclesDestroyed', 'Obstáculos destruidos (totalObstaclesDestroyed)'],
    ['totalConsumablesUsed', 'Consumibles usados (totalConsumablesUsed)'],
    ['bestWeaponLevel', 'Mejor nivel de arma (bestWeaponLevel)'],
    ['unlockedArmorCount', 'Armaduras desbloqueadas (unlockedArmorCount)'],
  ];

  const WEAPON_CATEGORIES = [
    'PISTOLAS',
    'RIFLES',
    'FRANCOTIRADORES',
    'ESCOPETAS',
    'CUERPO A CUERPO',
  ];

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function hashPin(pin) {
    const input = `iceRun_admin_salt_2026::${String(pin || '')}`;
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < input.length; i++) {
      const ch = input.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= ch + i;
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
  }

  function mergeInto(target, source) {
    if (!target || !source || typeof source !== 'object') return;
    for (const [key, value] of Object.entries(source)) {
      if (value && typeof value === 'object' && !Array.isArray(value) &&
          target[key] && typeof target[key] === 'object' && !Array.isArray(target[key])) {
        mergeInto(target[key], value);
      } else {
        target[key] = clone(value);
      }
    }
  }

  function replaceObjectContents(target, source) {
    if (!target || !source) return;
    for (const key of Object.keys(target)) {
      if (!(key in source)) delete target[key];
    }
    for (const [key, value] of Object.entries(source)) {
      target[key] = clone(value);
    }
  }

  function replaceArrayById(targetArr, overridesMap, defaultsArr, { custom = [], deleted = [] } = {}) {
    if (!Array.isArray(targetArr) || !Array.isArray(defaultsArr)) return;
    const deletedSet = new Set(deleted || []);
    targetArr.length = 0;
    for (const defItem of defaultsArr) {
      if (deletedSet.has(defItem.id)) continue;
      const next = clone(defItem);
      const override = overridesMap && typeof overridesMap === 'object' ? overridesMap[defItem.id] : null;
      if (override) mergeInto(next, override);
      targetArr.push(next);
    }
    for (const extra of custom || []) {
      if (!extra || !extra.id || deletedSet.has(extra.id)) continue;
      const next = clone(extra);
      const override = overridesMap && typeof overridesMap === 'object' ? overridesMap[extra.id] : null;
      if (override) mergeInto(next, override);
      targetArr.push(next);
    }
  }

  function escapeHtml(text) {
    return String(text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const state = {
    unlocked: false,
    failedAttempts: 0,
    lockUntil: 0,
    defaults: null,
    data: null,
    redeemed: [],
  };

  function captureDefaults() {
    if (state.defaults) return;
    state.defaults = {
      CFG: typeof CFG !== 'undefined' ? clone(CFG) : {},
      CHARACTERS_DB: typeof CHARACTERS_DB !== 'undefined' ? clone(CHARACTERS_DB) : [],
      WEAPONS_DB: typeof WEAPONS_DB !== 'undefined' ? clone(WEAPONS_DB) : {},
      ARMORY_WEAPONS: typeof UI !== 'undefined' && UI.ARMORY_WEAPONS ? clone(UI.ARMORY_WEAPONS) : {},
      ENEMY_TYPES: typeof ENEMY_TYPES !== 'undefined' ? clone(ENEMY_TYPES) : {},
      BOSS_TYPES: typeof BOSS_TYPES !== 'undefined' ? clone(BOSS_TYPES) : [],
      ITEMS_DB: typeof ITEMS_DB !== 'undefined' ? clone(ITEMS_DB) : [],
      CONSUMABLES_DB: typeof CONSUMABLES_DB !== 'undefined' ? clone(CONSUMABLES_DB) : [],
      RARITY: typeof RARITY !== 'undefined' ? clone(RARITY) : {},
      FLOOR_CHALLENGES: typeof FLOOR_CHALLENGES !== 'undefined' ? clone(FLOOR_CHALLENGES) : [],
      CHALLENGE_ROOMS: typeof CHALLENGE_ROOMS !== 'undefined' ? clone(CHALLENGE_ROOMS) : [],
      ACHIEVEMENTS_DB: typeof ACHIEVEMENTS_DB !== 'undefined' ? clone(ACHIEVEMENTS_DB) : [],
      LEVELUP_POOL: typeof LEVELUP_POOL !== 'undefined' ? clone(LEVELUP_POOL) : [],
      GACHA_POOL: typeof GACHA_POOL !== 'undefined' ? clone(GACHA_POOL) : [],
      SYNERGIES: typeof SYNERGIES !== 'undefined' ? clone(SYNERGIES) : [],
      TEXTS: {
        pageTitle: typeof document !== 'undefined' ? document.title : 'ICE RUN ❄️',
        lobbyTitle: typeof document !== 'undefined' ? (document.getElementById('lobby-title')?.textContent || 'LOBBY') : 'LOBBY',
        playButton: typeof document !== 'undefined' ? (document.getElementById('btn-play')?.textContent || '▶ Jugar') : '▶ Jugar',
      },
    };
  }

  function defaultData() {
    return {
      pinHash: hashPin(DEFAULT_PIN),
      redeemCodes: clone(DEFAULT_REDEEM_CODES),
      texts: { ...DEFAULT_TEXTS },
      config: {},
      characters: {},
      modifiers: { ...DEFAULT_MODIFIERS },
      weapons: {},
      enemies: {},
      bosses: {},
      items: {},
      consumables: {},
      rarity: {},
      challenges: {},
      challengeRooms: {},
      achievements: {},
      customAchievements: [],
      deletedAchievements: [],
      levelup: {},
      gacha: {},
      synergies: {},
    };
  }

  function sanitizeData(raw) {
    const base = defaultData();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
    if (typeof raw.pinHash === 'string' && raw.pinHash.length >= 8) base.pinHash = raw.pinHash;
    if (Array.isArray(raw.redeemCodes)) {
      base.redeemCodes = raw.redeemCodes
        .filter(c => c && typeof c.code === 'string' && c.code.trim())
        .map(c => ({
          code: c.code.trim().toUpperCase(),
          label: String(c.label || 'Recompensa'),
          rewardCoins: Math.max(0, Math.round(Number(c.rewardCoins) || 0)),
          rewardGems: Math.max(0, Math.round(Number(c.rewardGems) || 0)),
          visibleInMenu: c.visibleInMenu !== false,
        }));
    }
    if (raw.texts && typeof raw.texts === 'object') {
      base.texts = {
        pageTitle: String(raw.texts.pageTitle || ''),
        lobbyTitle: String(raw.texts.lobbyTitle || ''),
        playButton: String(raw.texts.playButton || ''),
      };
    }
    if (raw.config && typeof raw.config === 'object') base.config = clone(raw.config);
    if (raw.modifiers && typeof raw.modifiers === 'object') {
      base.modifiers = { ...DEFAULT_MODIFIERS, ...clone(raw.modifiers) };
    }
    if (Array.isArray(raw.customAchievements)) {
      base.customAchievements = clone(raw.customAchievements.filter(a => a && a.id && a.name));
    }
    if (Array.isArray(raw.deletedAchievements)) {
      base.deletedAchievements = raw.deletedAchievements.filter(id => typeof id === 'string');
    }
    const mapSections = [
      'weapons', 'enemies', 'bosses', 'items', 'consumables',
      'rarity', 'challenges', 'challengeRooms', 'achievements',
      'levelup', 'gacha', 'synergies',
    ];
    for (const section of mapSections) {
      if (raw[section] && typeof raw[section] === 'object' && !Array.isArray(raw[section])) {
        base[section] = clone(raw[section]);
      }
    }
    if (raw.characters && typeof raw.characters === 'object' && !Array.isArray(raw.characters)) {
      const knownIds = new Set((state.defaults?.CHARACTERS_DB || []).map(character => character.id));
      const rarityKeys = new Set(Object.keys(state.defaults?.RARITY || {}));
      for (const [id, override] of Object.entries(raw.characters)) {
        if (!knownIds.has(id) || !override || typeof override !== 'object' || Array.isArray(override)) continue;
        const next = {};
        if (typeof override.name === 'string') next.name = override.name;
        if (override.src === null || typeof override.src === 'string') next.src = override.src;
        if (typeof override.unlocked === 'boolean') next.unlocked = override.unlocked;
        if (typeof override.unlockCondition === 'string') next.unlockCondition = override.unlockCondition;
        if (override.rarity === null || (typeof override.rarity === 'string' && rarityKeys.has(override.rarity))) {
          next.rarity = override.rarity;
        }
        for (const field of ['passive', 'active']) {
          const value = override[field];
          if (value === null || (value && typeof value === 'object' && !Array.isArray(value))) {
            next[field] = clone(value);
          }
        }
        if (override.price === null) {
          next.price = null;
        } else if (override.price && typeof override.price === 'object' && !Array.isArray(override.price) &&
          ['metaCoins', 'metaGems'].includes(override.price.currency) &&
          Number.isFinite(Number(override.price.amount)) && Number(override.price.amount) >= 0) {
          next.price = {
            currency: override.price.currency,
            amount: Math.round(Number(override.price.amount)),
          };
        }
        base.characters[id] = next;
      }
    }
    return base;
  }

  function loadStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultData();
      return sanitizeData(JSON.parse(raw));
    } catch (error) {
      console.warn('[Admin] No se pudo leer configuración guardada:', error);
      return defaultData();
    }
  }

  function saveStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
    } catch (error) {
      console.error('[Admin] No se pudo guardar configuración:', error);
      if (typeof UI !== 'undefined' && UI.toast) {
        UI.toast('No se pudo guardar en localStorage (espacio lleno)', 'danger');
      }
    }
    if (typeof DatabaseSync !== 'undefined') DatabaseSync.queueAdminConfig(state.data);
  }

  function loadRedeemed() {
    try {
      const parsed = JSON.parse(localStorage.getItem(REDEEMED_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveRedeemed() {
    try {
      localStorage.setItem(REDEEMED_KEY, JSON.stringify(state.redeemed));
    } catch {}
  }

  function applyWeaponsToArmory() {
    if (typeof UI === 'undefined' || !UI.ARMORY_WEAPONS || !state.defaults) return;
    if (!Object.keys(state.defaults.ARMORY_WEAPONS).length && Object.keys(UI.ARMORY_WEAPONS).length) {
      state.defaults.ARMORY_WEAPONS = clone(UI.ARMORY_WEAPONS);
    }
    replaceObjectContents(UI.ARMORY_WEAPONS, state.defaults.ARMORY_WEAPONS);
    for (const [id, override] of Object.entries(state.data.weapons || {})) {
      const arm = UI.ARMORY_WEAPONS[id];
      if (!arm) continue;
      if (override.name) arm.name = override.name;
      if (override.desc) arm.desc = override.desc;
      if (override.unlockLevel !== undefined) arm.unlockLevel = override.unlockLevel;
      if (override.imageSrc !== undefined) arm.imageSrc = override.imageSrc;
    }
  }

  function applyTexts() {
    if (typeof document === 'undefined' || !state.defaults) return;
    const t = state.data.texts || {};
    const dt = state.defaults.TEXTS || {};
    document.title = t.pageTitle || dt.pageTitle || 'ICE RUN ❄️';
    const lobbyTitle = document.getElementById('lobby-title');
    if (lobbyTitle) lobbyTitle.textContent = t.lobbyTitle || dt.lobbyTitle || 'LOBBY';
    const playBtn = document.getElementById('btn-play');
    if (playBtn && t.playButton) playBtn.textContent = t.playButton;
  }

  function syncCharacterSprites() {
    if (typeof CHARACTERS_DB === 'undefined' || typeof PLAYER_SPRITES === 'undefined') return;
    const nextSprites = CHARACTERS_DB.map(character => ({
      id: character.spriteId,
      characterId: character.id,
      name: character.name,
      src: character.src,
    }));
    const assetsChanged = PLAYER_SPRITES.length !== nextSprites.length ||
      nextSprites.some((sprite, index) => {
        const current = PLAYER_SPRITES[index];
        return !current || current.id !== sprite.id ||
          current.characterId !== sprite.characterId || current.src !== sprite.src;
      });
    const changed = assetsChanged || nextSprites.some((sprite, index) =>
      PLAYER_SPRITES[index]?.name !== sprite.name
    );
    if (!changed) return;
    PLAYER_SPRITES.splice(0, PLAYER_SPRITES.length, ...nextSprites);
    if (assetsChanged && typeof PlayerCustomization !== 'undefined') {
      PlayerCustomization.images.clear();
      PlayerCustomization.init();
    }
  }

  function applyAll({ rebuildActive = true } = {}) {
    captureDefaults();
    const d = state.defaults;
    const data = state.data;

    if (typeof CFG !== 'undefined') {
      replaceObjectContents(CFG, d.CFG);
      mergeInto(CFG, data.config);
      CFG.W = Math.max(320, Math.min(3840, Math.round(Number(CFG.W) || d.CFG.W)));
      CFG.H = Math.max(240, Math.min(2160, Math.round(Number(CFG.H) || d.CFG.H)));
    }

    if (typeof CHARACTERS_DB !== 'undefined') {
      replaceArrayById(CHARACTERS_DB, data.characters, d.CHARACTERS_DB);
      syncCharacterSprites();
    }

    if (typeof WEAPONS_DB !== 'undefined') {
      replaceObjectContents(WEAPONS_DB, d.WEAPONS_DB);
      for (const [id, override] of Object.entries(data.weapons || {})) {
        if (WEAPONS_DB[id]) mergeInto(WEAPONS_DB[id], override);
      }
    }
    applyWeaponsToArmory();

    if (typeof ENEMY_TYPES !== 'undefined') {
      replaceObjectContents(ENEMY_TYPES, d.ENEMY_TYPES);
      for (const [key, override] of Object.entries(data.enemies || {})) {
        if (ENEMY_TYPES[key]) mergeInto(ENEMY_TYPES[key], override);
      }
    }

    if (typeof BOSS_TYPES !== 'undefined') {
      BOSS_TYPES.length = 0;
      d.BOSS_TYPES.forEach((def, idx) => {
        const next = clone(def);
        if (data.bosses && data.bosses[idx]) mergeInto(next, data.bosses[idx]);
        BOSS_TYPES.push(next);
      });
    }

    if (typeof RARITY !== 'undefined') {
      replaceObjectContents(RARITY, d.RARITY);
      for (const [key, override] of Object.entries(data.rarity || {})) {
        if (RARITY[key]) mergeInto(RARITY[key], override);
      }
    }

    if (typeof ITEMS_DB !== 'undefined') {
      replaceArrayById(ITEMS_DB, data.items, d.ITEMS_DB);
    }

    if (typeof CONSUMABLES_DB !== 'undefined') {
      replaceArrayById(CONSUMABLES_DB, data.consumables, d.CONSUMABLES_DB);
    }

    if (typeof FLOOR_CHALLENGES !== 'undefined') {
      replaceArrayById(FLOOR_CHALLENGES, data.challenges, d.FLOOR_CHALLENGES);
    }

    if (typeof CHALLENGE_ROOMS !== 'undefined') {
      replaceArrayById(CHALLENGE_ROOMS, data.challengeRooms, d.CHALLENGE_ROOMS);
    }

    if (typeof ACHIEVEMENTS_DB !== 'undefined') {
      replaceArrayById(ACHIEVEMENTS_DB, data.achievements, d.ACHIEVEMENTS_DB, {
        custom: data.customAchievements,
        deleted: data.deletedAchievements,
      });
    }

    if (typeof LEVELUP_POOL !== 'undefined') {
      replaceArrayById(LEVELUP_POOL, data.levelup, d.LEVELUP_POOL);
    }

    if (typeof GACHA_POOL !== 'undefined') {
      replaceArrayById(GACHA_POOL, data.gacha, d.GACHA_POOL);
    }

    if (typeof SYNERGIES !== 'undefined') {
      SYNERGIES.length = 0;
      d.SYNERGIES.forEach((def, idx) => {
        const next = clone(def);
        if (data.synergies && data.synergies[idx]) mergeInto(next, data.synergies[idx]);
        SYNERGIES.push(next);
      });
    }

    applyTexts();
    if (rebuildActive) syncLiveGame();
  }

  function syncLiveGame() {
    if (typeof Game !== 'undefined' && typeof Game.syncCanvasResolution === 'function') {
      Game.syncCanvasResolution();
    }
    if (typeof Game !== 'undefined' && Game.battleActive && Game.run) {
      if (typeof Game.rebuildPlayers === 'function') Game.rebuildPlayers(true);
      if (typeof WeaponSystem !== 'undefined' && WeaponSystem.applyToPlayer) WeaponSystem.applyToPlayer();
      if (Game.currentRoom && Game.currentRoom.type === 'shop' && typeof Game.currentRoom.spawnStalls === 'function') {
        Game.currentRoom.spawnStalls(Game.floor);
      }
      if (typeof UI !== 'undefined') {
        if (UI.updateHud) UI.updateHud();
        if (UI.updateXpBar) UI.updateXpBar();
        if (UI.updateConsumableBar) UI.updateConsumableBar();
        if (UI.updateChallengeBadge) UI.updateChallengeBadge();
      }
    }
    if (typeof UI !== 'undefined') {
      if (UI.refreshAchievements) UI.refreshAchievements();
      if (UI.checkAchievements) UI.checkAchievements();
      if (UI.current === 'armory' && UI.refreshArmory) UI.refreshArmory();
      if (UI.current === 'shopPerm' && UI.refreshPermShop) UI.refreshPermShop();
      if (UI.current === 'lobby' && UI.refreshLobby) UI.refreshLobby();
      if (UI.current === 'customize' && UI.refreshCustomization) UI.refreshCustomization();
    }
  }

  function init() {
    captureDefaults();
    state.data = loadStorage();
    state.redeemed = loadRedeemed();
    applyAll({ rebuildActive: false });
  }

  init();

  return {
    DEFAULT_PIN,
    DEFAULT_MODIFIERS,
    ACHIEVEMENT_STATS,
    WEAPON_CATEGORIES,
    escapeHtml,
    clone,

    syncAfterUIInit() {
      captureDefaults();
      if (typeof UI !== 'undefined' && UI.ARMORY_WEAPONS) {
        state.defaults.ARMORY_WEAPONS = clone(UI.ARMORY_WEAPONS);
      }
      applyAll({ rebuildActive: false });
    },

    isUnlocked() {
      return state.unlocked;
    },

    lock() {
      state.unlocked = false;
    },

    verifyPin(pin) {
      const now = Date.now();
      if (now < state.lockUntil) {
        const secs = Math.ceil((state.lockUntil - now) / 1000);
        return { ok: false, reason: `Demasiados intentos. Espera ${secs}s.` };
      }
      if (hashPin(String(pin || '').trim()) === state.data.pinHash) {
        state.unlocked = true;
        state.failedAttempts = 0;
        state.lockUntil = 0;
        return { ok: true };
      }
      state.failedAttempts += 1;
      if (state.failedAttempts >= MAX_FAILED_ATTEMPTS) {
        state.failedAttempts = 0;
        state.lockUntil = now + LOCKOUT_MS;
        return { ok: false, reason: 'PIN incorrecto. Bloqueado 5s por seguridad.' };
      }
      return {
        ok: false,
        reason: `PIN incorrecto (${state.failedAttempts}/${MAX_FAILED_ATTEMPTS}).`,
      };
    },

    changePin(currentPin, newPin) {
      if (hashPin(String(currentPin || '').trim()) !== state.data.pinHash) {
        return { ok: false, reason: 'El PIN actual no coincide.' };
      }
      const clean = String(newPin || '').trim();
      if (clean.length < 4 || clean.length > 24) {
        return { ok: false, reason: 'El nuevo PIN debe tener entre 4 y 24 caracteres.' };
      }
      state.data.pinHash = hashPin(clean);
      saveStorage();
      return { ok: true };
    },

    getVisibleMenuCodes() {
      return (state.data.redeemCodes || [])
        .filter(c => c.visibleInMenu)
        .map(c => ({
          code: c.code,
          label: `${c.label} (+${c.rewardCoins} ◆${c.rewardGems ? `, +${c.rewardGems} ✦` : ''})`,
          used: state.redeemed.includes(c.code),
        }));
    },

    async redeemCode(rawCode) {
      const code = String(rawCode || '').trim().toUpperCase();
      if (!code) return { ok: false, reason: 'Ingresa un código de canje.' };

      if (typeof DatabaseSync !== 'undefined' && DatabaseSync.client && !DatabaseSync.isAuthenticated()) {
        return { ok: false, reason: 'Inicia sesión con Google para canjear códigos compartidos.' };
      }

      if (typeof DatabaseSync !== 'undefined' && DatabaseSync.isAuthenticated()) {
        let result;
        try {
          result = await DatabaseSync.redeemCode(code);
        } catch (error) {
          console.error('[Admin] No se pudo canjear el código en la nube:', error);
          return { ok: false, reason: 'No se pudo contactar la base de datos. Inténtalo de nuevo.' };
        }
        if (!result.ok) return result;
        const entry = {
          code,
          label: result.data.label,
          rewardCoins: result.data.reward_coins,
          rewardGems: result.data.reward_gems,
        };
        state.redeemed.push(code);
        saveRedeemed();
        if (typeof save !== 'undefined') {
          save.metaCoins = result.data.meta_coins;
          save.metaGems = result.data.meta_gems;
          if (typeof Save !== 'undefined') Save.write();
        }
        if (typeof UI !== 'undefined') {
          UI.refreshLobby?.();
          UI.refreshPermShop?.();
        }
        return { ok: true, entry };
      }

      const entry = (state.data.redeemCodes || []).find(c => c.code.toUpperCase() === code);
      if (!entry) return { ok: false, reason: 'Código de canje inválido.' };

      if (state.redeemed.includes(entry.code)) {
        return { ok: false, reason: 'Este código ya fue canjeado.' };
      }

      state.redeemed.push(entry.code);
      saveRedeemed();
      if (typeof save !== 'undefined') {
        save.metaCoins = (save.metaCoins || 0) + (entry.rewardCoins || 0);
        save.metaGems = (save.metaGems || 0) + (entry.rewardGems || 0);
        if (typeof Save !== 'undefined') Save.write();
      }
      if (typeof UI !== 'undefined') {
        if (UI.refreshLobby) UI.refreshLobby();
        if (UI.refreshPermShop) UI.refreshPermShop();
      }
      return {
        ok: true,
        entry,
      };
    },

    addRedeemCode(entry) {
      const code = String(entry.code || '').trim().toUpperCase();
      if (!code) return { ok: false, reason: 'El código no puede estar vacío.' };
      const existing = state.data.redeemCodes.findIndex(c => c.code === code);
      const next = {
        code,
        label: String(entry.label || 'Recompensa').trim() || 'Recompensa',
        rewardCoins: Math.max(0, Math.round(Number(entry.rewardCoins) || 0)),
        rewardGems: Math.max(0, Math.round(Number(entry.rewardGems) || 0)),
        visibleInMenu: entry.visibleInMenu !== false,
      };
      if (existing >= 0) state.data.redeemCodes[existing] = next;
      else state.data.redeemCodes.push(next);
      saveStorage();
      return { ok: true };
    },

    deleteRedeemCode(code) {
      state.data.redeemCodes = (state.data.redeemCodes || []).filter(c => c.code !== code);
      saveStorage();
    },

    clearRedeemedHistory() {
      state.redeemed = [];
      saveRedeemed();
    },

    getDefaults() {
      captureDefaults();
      return state.defaults;
    },

    getData() {
      return state.data;
    },

    getMod(key, fallback = 1) {
      if (!state.data || !state.data.modifiers) return fallback;
      const val = state.data.modifiers[key];
      return val === undefined ? fallback : val;
    },

    isGodMode() {
      return Boolean(state.data && state.data.modifiers && state.data.modifiers.godMode);
    },

    setModifier(key, value) {
      state.data.modifiers[key] = value;
      saveStorage();
      syncLiveGame();
    },

    setText(key, value) {
      state.data.texts[key] = value;
      saveStorage();
      applyTexts();
    },

    setConfigPath(pathParts, value) {
      let cur = state.data.config;
      for (let i = 0; i < pathParts.length - 1; i++) {
        const part = pathParts[i];
        if (!cur[part] || typeof cur[part] !== 'object') cur[part] = {};
        cur = cur[part];
      }
      cur[pathParts[pathParts.length - 1]] = value;
      saveStorage();
      applyAll();
    },

    setEntryOverride(section, id, patch) {
      const allowed = [
        'weapons', 'enemies', 'bosses', 'items', 'consumables',
        'rarity', 'challenges', 'challengeRooms', 'achievements',
        'levelup', 'gacha', 'synergies', 'characters',
      ];
      if (!allowed.includes(section)) return;
      state.data[section][id] = state.data[section][id] || {};
      mergeInto(state.data[section][id], patch);
      saveStorage();
      applyAll();
    },

    addAchievement(ach) {
      const rawId = String(ach.id || '').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '_');
      const id = rawId || `custom_ach_${Date.now()}`;
      if (typeof ACHIEVEMENTS_DB !== 'undefined' && ACHIEVEMENTS_DB.some(a => a.id === id)) {
        return { ok: false, reason: 'Ya existe un logro con ese ID.' };
      }
      const next = {
        id,
        icon: String(ach.icon || '🏆').trim() || '🏆',
        name: String(ach.name || 'Nuevo Logro').trim() || 'Nuevo Logro',
        desc: String(ach.desc || 'Logro personalizado.').trim() || 'Logro personalizado.',
        goal: Math.max(1, Math.round(Number(ach.goal) || 1)),
        stat: String(ach.stat || 'totalKills'),
        reward: Math.max(0, Math.round(Number(ach.reward) || 100)),
        rewardExp: Math.max(0, Math.round(Number(ach.rewardExp) || 100)),
        _custom: true,
      };
      state.data.deletedAchievements = (state.data.deletedAchievements || []).filter(d => d !== id);
      state.data.customAchievements.push(next);
      saveStorage();
      applyAll();
      return { ok: true, achievement: next };
    },

    deleteAchievement(id) {
      const customIdx = (state.data.customAchievements || []).findIndex(a => a.id === id);
      if (customIdx >= 0) {
        state.data.customAchievements.splice(customIdx, 1);
      } else if (!state.data.deletedAchievements.includes(id)) {
        state.data.deletedAchievements.push(id);
      }
      delete state.data.achievements[id];
      saveStorage();
      applyAll();
    },

    isCustomAchievement(id) {
      return (state.data.customAchievements || []).some(a => a.id === id);
    },

    resetEntry(section, id) {
      if (state.data[section] && id in state.data[section]) {
        delete state.data[section][id];
        saveStorage();
        applyAll();
      }
    },

    resetSection(section) {
      if (section === 'config') {
        state.data.config = {};
        state.data.modifiers = { ...DEFAULT_MODIFIERS };
        state.data.texts = { ...DEFAULT_TEXTS };
      } else if (section === 'achievements') {
        state.data.achievements = {};
        state.data.customAchievements = [];
        state.data.deletedAchievements = [];
      } else if (section in state.data && typeof state.data[section] === 'object') {
        state.data[section] = {};
      }
      saveStorage();
      applyAll();
    },

    resetAll() {
      const pinHash = state.data.pinHash;
      state.data = defaultData();
      state.data.pinHash = pinHash;
      saveStorage();
      applyAll();
    },

    exportJson() {
      const payload = clone(state.data);
      delete payload.pinHash;
      return JSON.stringify(payload, null, 2);
    },

    importJson(jsonText) {
      let parsed;
      try {
        parsed = JSON.parse(jsonText);
      } catch {
        return { ok: false, reason: 'JSON inválido.' };
      }
      const pinHash = state.data.pinHash;
      state.data = sanitizeData(parsed);
      state.data.pinHash = pinHash;
      saveStorage();
      applyAll();
      return { ok: true };
    },

    applyCloudConfig(data) {
      if (!data || typeof data !== 'object' || Array.isArray(data)) return;
      const currentPin = state.data.pinHash;
      const currentCodes = state.data.redeemCodes;
      state.data = sanitizeData({ ...state.data, ...data, pinHash: currentPin, redeemCodes: currentCodes });
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
      } catch (error) {
        console.error('[Admin] No se pudo guardar la configuración sincronizada:', error);
      }
      applyAll();
    },

    applyCloudRedeemCodes(codes) {
      if (!Array.isArray(codes)) return;
      state.data.redeemCodes = codes
        .filter(code => code && typeof code.code === 'string')
        .map(code => ({
          code: code.code.toUpperCase(),
          label: String(code.label || 'Recompensa'),
          rewardCoins: Math.max(0, Math.round(Number(code.reward_coins ?? code.rewardCoins) || 0)),
          rewardGems: Math.max(0, Math.round(Number(code.reward_gems ?? code.rewardGems) || 0)),
          visibleInMenu: code.visible_in_menu !== false && code.visibleInMenu !== false,
        }));
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
      } catch (error) {
        console.error('[Admin] No se pudieron guardar los códigos sincronizados:', error);
      }
    },

    applyCloudRedemptions(codes) {
      if (!Array.isArray(codes)) return;
      state.redeemed = codes.filter(code => typeof code === 'string');
      saveRedeemed();
    },

    readImageAsDataUrl(file, maxSide = 256) {
      return new Promise((resolve, reject) => {
        if (!file) { reject(new Error('Sin archivo')); return; }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error('Formato de imagen inválido'));
          img.onload = () => {
            const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
            const w = Math.max(1, Math.round(img.width * scale));
            const h = Math.max(1, Math.round(img.height * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/png'));
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    },
  };
})();

const AdminPanel = {
  activeTab: 'config',
  selectedCharacterId: 'mago-glacial',
  selectedWeaponId: 'avispon',
  weaponSearch: '',
  weaponCategory: 'ALL',
  selectedEnemyKey: 'melee_basic',
  selectedBossIndex: 0,
  selectedAchievementId: null,
  selectedItemId: null,
  selectedConsumableId: null,
  selectedLevelupId: null,
  selectedGachaId: null,
  selectedSynergyIdx: 0,
  selectedChallengeId: null,
  _returnPauseState: null,

  isOpen() {
    const auth = document.getElementById('screen-admin-auth');
    const panel = document.getElementById('screen-admin');
    return Boolean(
      (auth && auth.classList.contains('active')) ||
      (panel && panel.classList.contains('active'))
    );
  },

  init() {
    AdminSystem.syncAfterUIInit();

    this.selectedAchievementId = (typeof ACHIEVEMENTS_DB !== 'undefined' && ACHIEVEMENTS_DB[0]?.id) || null;
    this.selectedItemId = (typeof ITEMS_DB !== 'undefined' && ITEMS_DB[0]?.id) || null;
    this.selectedConsumableId = (typeof CONSUMABLES_DB !== 'undefined' && CONSUMABLES_DB[0]?.id) || null;
    this.selectedLevelupId = (typeof LEVELUP_POOL !== 'undefined' && LEVELUP_POOL[0]?.id) || null;
    this.selectedGachaId = (typeof GACHA_POOL !== 'undefined' && GACHA_POOL[0]?.id) || null;
    this.selectedChallengeId = (typeof FLOOR_CHALLENGES !== 'undefined' && FLOOR_CHALLENGES[0]?.id) || null;

    this.initMenuUtilityBar();
    this.selectedCharacterId = (typeof CHARACTERS_DB !== 'undefined' && CHARACTERS_DB[0]?.id) || null;

    document.getElementById('btn-admin-auth-submit')?.addEventListener('click', () => this.submitAuth());
    document.getElementById('btn-admin-auth-cancel')?.addEventListener('click', () => this.closeAuth());
    document.getElementById('adminPinInput')?.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.submitAuth();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.closeAuth();
      }
    });

    document.getElementById('btn-admin-close')?.addEventListener('click', () => this.close());
    document.getElementById('btn-admin-lock')?.addEventListener('click', () => {
      AdminSystem.lock();
      this.close();
      if (typeof UI !== 'undefined') UI.toast('🔒 Sesión Admin bloqueada', 'gold');
    });
    document.getElementById('btn-admin-reset-all')?.addEventListener('click', () => {
      if (!confirm('¿Restaurar toda la configuración del juego? El PIN actual se conservará.')) return;
      AdminSystem.resetAll();
      this.render();
      this.refreshMenuRedeemViewer();
      if (typeof UI !== 'undefined') UI.toast('↺ Configuración Admin restaurada', 'gold');
    });

    document.getElementById('adminTabs')?.addEventListener('click', e => {
      const tab = e.target.closest('[data-admin-tab]')?.dataset.adminTab;
      if (!tab) return;
      this.activeTab = tab;
      this.render();
    });

    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && this.isOpen()) {
        e.preventDefault();
        e.stopPropagation();
        if (document.getElementById('screen-admin-auth')?.classList.contains('active')) this.closeAuth();
        else this.close();
      }
    }, true);

    if (new URLSearchParams(window.location.search).get('admin') === '1') {
      this.requestOpen();
    }
  },

  initMenuUtilityBar() {
    const viewerBtn = document.getElementById('btn-view-redeem-code');
    const viewer = document.getElementById('menuRedeemViewer');
    if (viewerBtn && viewer) {
      viewerBtn.addEventListener('click', () => {
        viewer.classList.toggle('is-hidden');
        this.refreshMenuRedeemViewer();
      });
    }

    const redeemInput = document.getElementById('menuRedeemInput');
    const redeemBtn = document.getElementById('btn-redeem-code');
    const handleRedeem = async () => {
      const code = redeemInput ? redeemInput.value : '';
      const res = await AdminSystem.redeemCode(code);
      if (!res.ok) {
        if (typeof UI !== 'undefined') UI.toast(res.reason, 'danger');
        return;
      }
      if (redeemInput) redeemInput.value = '';
      this.refreshMenuRedeemViewer();
      const rewards = [];
      if (res.entry.rewardCoins) rewards.push(`+${res.entry.rewardCoins} ◆`);
      if (res.entry.rewardGems) rewards.push(`+${res.entry.rewardGems} ✦`);
      if (typeof UI !== 'undefined') {
        UI.toast(`🎟️ ${res.entry.code}: ${rewards.join(' ') || 'Canjeado'}`, 'gold');
      }
    };
    redeemBtn?.addEventListener('click', handleRedeem);
    redeemInput?.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleRedeem();
      }
    });
  },

  refreshMenuRedeemViewer() {
    const viewer = document.getElementById('menuRedeemViewer');
    if (!viewer) return;
    const codes = AdminSystem.getVisibleMenuCodes();
    if (!codes.length) {
      viewer.innerHTML = '<span>No hay códigos públicos activos.</span>';
      return;
    }
    viewer.innerHTML = '<span>Códigos:</span>';
    codes.forEach(item => {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'menu-redeem-pill';
      pill.title = 'Clic para copiar al campo de canje';
      pill.innerHTML = `<strong>${AdminSystem.escapeHtml(item.code)}</strong> · <small>${AdminSystem.escapeHtml(item.label)}${item.used ? ' (Canjeado)' : ''}</small>`;
      pill.addEventListener('click', () => {
        const input = document.getElementById('menuRedeemInput');
        if (input) {
          input.value = item.code;
          input.focus();
        }
      });
      viewer.appendChild(pill);
    });
  },

  requestOpen() {
    if (typeof DatabaseSync !== 'undefined' && DatabaseSync.client &&
        (!DatabaseSync.isAuthenticated() || !DatabaseSync.isAdmin)) {
      UI.toast('Acceso admin: inicia sesión con una cuenta autorizada.', 'danger');
      return;
    }
    if (typeof Game !== 'undefined' && Game.battleActive && !Game.paused) {
      this._returnPauseState = false;
      Game.paused = true;
    } else {
      this._returnPauseState = null;
    }

    if (AdminSystem.isUnlocked()) {
      this.open();
      return;
    }
    const auth = document.getElementById('screen-admin-auth');
    const input = document.getElementById('adminPinInput');
    const err = document.getElementById('adminPinError');
    if (err) err.textContent = '';
    if (input) input.value = '';
    auth?.classList.add('active');
    setTimeout(() => input?.focus(), 40);
  },

  closeAuth() {
    document.getElementById('screen-admin-auth')?.classList.remove('active');
    if (this._returnPauseState === false && typeof Game !== 'undefined' && Game.battleActive) {
      Game.paused = false;
      this._returnPauseState = null;
    }
  },

  submitAuth() {
    const input = document.getElementById('adminPinInput');
    const err = document.getElementById('adminPinError');
    const res = AdminSystem.verifyPin(input ? input.value : '');
    if (!res.ok) {
      if (err) err.textContent = res.reason;
      input?.select();
      return;
    }
    document.getElementById('screen-admin-auth')?.classList.remove('active');
    this.open();
    if (typeof UI !== 'undefined') UI.toast('🛡️ Acceso Admin concedido', 'gold');
  },

  open() {
    const panel = document.getElementById('screen-admin');
    if (!panel) return;
    panel.classList.add('active');
    this.render();
  },

  close() {
    document.getElementById('screen-admin')?.classList.remove('active');
    document.getElementById('screen-admin-auth')?.classList.remove('active');
    this.refreshMenuRedeemViewer();
    if (this._returnPauseState === false && typeof Game !== 'undefined' && Game.battleActive) {
      Game.paused = false;
      this._returnPauseState = null;
    }
  },

  render() {
    document.querySelectorAll('[data-admin-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.adminTab === this.activeTab);
    });
    const body = document.getElementById('adminBody');
    if (!body) return;

    const renderers = {
      config: () => this.renderConfig(body),
      weapons: () => this.renderWeapons(body),
      enemies: () => this.renderEnemies(body),
      bosses: () => this.renderBosses(body),
      characters: () => this.renderCharacters(body),
      achievements: () => this.renderAchievements(body),
      floors: () => this.renderFloors(body),
      economy: () => this.renderEconomy(body),
      users: () => this.renderUsers(body),
      codes: () => this.renderCodesAndSecurity(body),
    };
    (renderers[this.activeTab] || renderers.config)();
  },

  numRow(label, value, onChange, { step = 1, min = -99999, max = 999999 } = {}) {
    const row = document.createElement('div');
    row.className = 'admin-field-row';
    const lbl = document.createElement('label');
    lbl.textContent = label;
    const input = document.createElement('input');
    input.type = 'number';
    input.step = String(step);
    if (min !== null) input.min = String(min);
    if (max !== null) input.max = String(max);
    input.value = Number.isFinite(Number(value)) ? String(value) : '0';
    input.addEventListener('change', () => {
      const parsed = parseFloat(input.value);
      if (Number.isFinite(parsed)) onChange(parsed);
    });
    row.append(lbl, input);
    return row;
  },

  textRow(label, value, onChange) {
    const row = document.createElement('div');
    row.className = 'admin-field-row';
    const lbl = document.createElement('label');
    lbl.textContent = label;
    const input = document.createElement('input');
    input.type = 'text';
    input.value = value ?? '';
    input.addEventListener('change', () => onChange(input.value));
    row.append(lbl, input);
    return row;
  },

  colorRow(label, value, onChange) {
    const row = document.createElement('div');
    row.className = 'admin-field-row';
    const lbl = document.createElement('label');
    lbl.textContent = label;
    const input = document.createElement('input');
    input.type = 'color';
    input.value = /^#[0-9a-fA-F]{6}$/.test(String(value || '')) ? value : '#00e5ff';
    input.addEventListener('change', () => onChange(input.value));
    row.append(lbl, input);
    return row;
  },

  checkRow(label, checked, onChange) {
    const row = document.createElement('div');
    row.className = 'admin-field-row';
    const lbl = document.createElement('label');
    lbl.textContent = label;
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = Boolean(checked);
    input.addEventListener('change', () => onChange(input.checked));
    row.append(lbl, input);
    return row;
  },

  selectRow(label, value, options, onChange) {
    const row = document.createElement('div');
    row.className = 'admin-field-row';
    const lbl = document.createElement('label');
    lbl.textContent = label;
    const select = document.createElement('select');
    options.forEach(([val, text]) => {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = text;
      if (val === value) opt.selected = true;
      select.appendChild(opt);
    });
    select.addEventListener('change', () => onChange(select.value));
    row.append(lbl, select);
    return row;
  },

  card(title) {
    const el = document.createElement('section');
    el.className = 'admin-card';
    const h = document.createElement('h3');
    h.textContent = title;
    el.appendChild(h);
    return el;
  },

  createImageEditor({ currentSrc, drawFallbackCanvas, fallbackIcon, onSetSrc }) {
    const box = document.createElement('div');
    box.className = 'admin-media-box';

    const preview = document.createElement('div');
    preview.className = 'admin-media-preview';
    if (currentSrc) {
      const img = document.createElement('img');
      img.src = currentSrc;
      img.alt = 'Vista previa';
      preview.appendChild(img);
    } else if (typeof drawFallbackCanvas === 'function') {
      const cvs = document.createElement('canvas');
      cvs.width = 76;
      cvs.height = 76;
      drawFallbackCanvas(cvs.getContext('2d'), 76);
      preview.appendChild(cvs);
    } else {
      preview.textContent = fallbackIcon || '🖼️';
      preview.style.fontSize = '30px';
    }

    const controls = document.createElement('div');
    controls.className = 'admin-media-controls';

    const urlInput = document.createElement('input');
    urlInput.type = 'text';
    urlInput.className = 'admin-input';
    urlInput.placeholder = 'URL o ruta de imagen (ej. player.customize/...)';
    urlInput.value = currentSrc || '';
    urlInput.addEventListener('change', () => onSetSrc(urlInput.value.trim()));

    const btnRow = document.createElement('div');
    btnRow.className = 'admin-btn-row';

    const fileLabel = document.createElement('label');
    fileLabel.className = 'admin-file-label';
    fileLabel.textContent = '📁 Subir imagen';
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      try {
        const dataUrl = await AdminSystem.readImageAsDataUrl(file, 256);
        onSetSrc(dataUrl);
      } catch (err) {
        if (typeof UI !== 'undefined') UI.toast(err.message || 'Error al cargar imagen', 'danger');
      }
    });
    fileLabel.appendChild(fileInput);

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn small danger';
    clearBtn.textContent = 'Quitar imagen';
    clearBtn.disabled = !currentSrc;
    clearBtn.addEventListener('click', () => onSetSrc(''));

    btnRow.append(fileLabel, clearBtn);
    controls.append(urlInput, btnRow);
    box.append(preview, controls);
    return box;
  },

  renderConfig(body) {
    body.innerHTML = '';
    const mods = AdminSystem.getData().modifiers;
    const texts = AdminSystem.getData().texts || {};
    const dt = AdminSystem.getDefaults().TEXTS || {};
    const grid = document.createElement('div');
    grid.className = 'admin-grid-2';

    const modCard = this.card('⚡ Multiplicadores Globales en Vivo');
    modCard.append(
      this.checkRow('Modo Invencible (God Mode)', mods.godMode, v => AdminSystem.setModifier('godMode', v)),
      this.numRow('Daño jugador (×)', mods.playerDmgMul, v => AdminSystem.setModifier('playerDmgMul', Math.max(0.1, v)), { step: 0.1, min: 0.1, max: 50 }),
      this.numRow('HP enemigos/jefes (×)', mods.enemyHpMul, v => AdminSystem.setModifier('enemyHpMul', Math.max(0.1, v)), { step: 0.1, min: 0.1, max: 50 }),
      this.numRow('Velocidad enemigos (×)', mods.enemySpeedMul, v => AdminSystem.setModifier('enemySpeedMul', Math.max(0.1, v)), { step: 0.1, min: 0.1, max: 10 }),
      this.numRow('Daño enemigos/jefes (×)', mods.enemyDmgMul, v => AdminSystem.setModifier('enemyDmgMul', Math.max(0.1, v)), { step: 0.1, min: 0.1, max: 50 }),
      this.numRow('Recompensa monedas (×)', mods.goldMul, v => AdminSystem.setModifier('goldMul', Math.max(0, v)), { step: 0.1, min: 0, max: 100 }),
      this.numRow('Experiencia XP (×)', mods.xpMul, v => AdminSystem.setModifier('xpMul', Math.max(0.1, v)), { step: 0.1, min: 0.1, max: 100 }),
      this.numRow('Precios de tienda (×)', mods.shopPriceMul, v => AdminSystem.setModifier('shopPriceMul', Math.max(0, v)), { step: 0.1, min: 0, max: 10 }),
    );

    const floorCfg = this.card('⚙️ Configuración general');
    floorCfg.append(
      this.numRow('Ancho lógico (CFG.W)', CFG.W, v => AdminSystem.setConfigPath(['W'], Math.max(320, Math.min(3840, Math.round(v)))), { step: 1, min: 320, max: 3840 }),
      this.numRow('Alto lógico (CFG.H)', CFG.H, v => AdminSystem.setConfigPath(['H'], Math.max(240, Math.min(2160, Math.round(v)))), { step: 1, min: 240, max: 2160 }),
      this.numRow('Pisos máx. (Solo)', CFG.MAX_FLOORS, v => AdminSystem.setConfigPath(['MAX_FLOORS'], Math.max(1, Math.round(v))), { step: 1, min: 1, max: 99 }),
      this.numRow('Pisos máx. (Coop)', CFG.COOP_MAX_FLOORS, v => AdminSystem.setConfigPath(['COOP_MAX_FLOORS'], Math.max(1, Math.round(v))), { step: 1, min: 1, max: 99 }),
      this.numRow('Piso desbloqueo Endless', CFG.ENDLESS_UNLOCK, v => AdminSystem.setConfigPath(['ENDLESS_UNLOCK'], Math.max(1, Math.round(v))), { step: 1, min: 1, max: 99 }),
      this.textRow('Título pestaña del juego', texts.pageTitle || dt.pageTitle, v => AdminSystem.setText('pageTitle', v)),
      this.textRow('Título del Lobby', texts.lobbyTitle || dt.lobbyTitle, v => AdminSystem.setText('lobbyTitle', v)),
      this.textRow('Texto botón Jugar', texts.playButton || dt.playButton, v => AdminSystem.setText('playButton', v)),
    );

    const playerCfg = this.card('❄️ Estadísticas Base del Jugador (CFG.PLAYER)');
    playerCfg.append(
      this.numRow('HP base', CFG.PLAYER.hp, v => AdminSystem.setConfigPath(['PLAYER', 'hp'], Math.max(1, Math.round(v))), { min: 1 }),
      this.numRow('Velocidad base', CFG.PLAYER.speed, v => AdminSystem.setConfigPath(['PLAYER', 'speed'], Math.max(0.5, v)), { step: 0.1, min: 0.5 }),
      this.numRow('ATK base', CFG.PLAYER.atk, v => AdminSystem.setConfigPath(['PLAYER', 'atk'], Math.max(1, v)), { step: 1, min: 1 }),
      this.numRow('DEF base', CFG.PLAYER.def, v => AdminSystem.setConfigPath(['PLAYER', 'def'], Math.max(0, v)), { step: 1, min: 0 }),
      this.numRow('Prob. Crítico (0-1)', CFG.PLAYER.crit, v => AdminSystem.setConfigPath(['PLAYER', 'crit'], Math.max(0, Math.min(1, v))), { step: 0.01, min: 0, max: 1 }),
      this.numRow('Rango auto-apuntado', CFG.PLAYER.range, v => AdminSystem.setConfigPath(['PLAYER', 'range'], Math.max(50, v)), { step: 10, min: 50 }),
      this.numRow('Distancia Dash', CFG.PLAYER.dashDistance, v => AdminSystem.setConfigPath(['PLAYER', 'dashDistance'], Math.max(20, v)), { step: 10, min: 20 }),
      this.numRow('Cooldown Dash (ms)', CFG.PLAYER.dashCooldown, v => AdminSystem.setConfigPath(['PLAYER', 'dashCooldown'], Math.max(100, v)), { step: 50, min: 100 }),
      this.numRow('Invulnerabilidad golpe (ms)', CFG.PLAYER.invulnTime, v => AdminSystem.setConfigPath(['PLAYER', 'invulnTime'], Math.max(0, v)), { step: 50, min: 0 }),
    );

    const combatCfg = this.card('⚔️ Habilidades Base (BASIC / MELEE / BLOCK / LONG)');
    combatCfg.append(
      this.numRow('Básico daño (×)', CFG.BASIC.damageMul, v => AdminSystem.setConfigPath(['BASIC', 'damageMul'], Math.max(0.1, v)), { step: 0.1, min: 0.1 }),
      this.numRow('Melee rango', CFG.MELEE.range, v => AdminSystem.setConfigPath(['MELEE', 'range'], Math.max(20, v)), { step: 5, min: 20 }),
      this.numRow('Melee daño (×)', CFG.MELEE.damageMul, v => AdminSystem.setConfigPath(['MELEE', 'damageMul'], Math.max(0.1, v)), { step: 0.1, min: 0.1 }),
      this.numRow('Melee cooldown (ms)', CFG.MELEE.cooldown, v => AdminSystem.setConfigPath(['MELEE', 'cooldown'], Math.max(50, v)), { step: 25, min: 50 }),
      this.numRow('Bloqueo reducción (0-1)', CFG.BLOCK.damageReduction, v => AdminSystem.setConfigPath(['BLOCK', 'damageReduction'], Math.max(0, Math.min(1, v))), { step: 0.05, min: 0, max: 1 }),
      this.numRow('Ráfaga pesada daño (×)', CFG.LONG.damageMul, v => AdminSystem.setConfigPath(['LONG', 'damageMul'], Math.max(0.1, v)), { step: 0.2, min: 0.1 }),
      this.numRow('Ráfaga radio explosión', CFG.LONG.explodeRadius, v => AdminSystem.setConfigPath(['LONG', 'explodeRadius'], Math.max(20, v)), { step: 10, min: 20 }),
      this.numRow('Ráfaga cooldown (ms)', CFG.LONG.cooldown, v => AdminSystem.setConfigPath(['LONG', 'cooldown'], Math.max(200, v)), { step: 100, min: 200 }),
    );

    grid.append(modCard, floorCfg, playerCfg, combatCfg);
    body.appendChild(grid);

    const actions = document.createElement('div');
    actions.className = 'admin-btn-row';
    const resetBtn = document.createElement('button');
    resetBtn.className = 'btn danger small';
    resetBtn.textContent = '↺ Restaurar reglas globales';
    resetBtn.addEventListener('click', () => {
      AdminSystem.resetSection('config');
      this.render();
      if (typeof UI !== 'undefined') UI.toast('Reglas globales restauradas', 'gold');
    });
    actions.appendChild(resetBtn);
    body.appendChild(actions);

    const backupCard = this.card('🧩 Configuración completa del juego');
    const backupHint = document.createElement('p');
    backupHint.className = 'admin-config-hint';
    backupHint.textContent = 'Exporta o importa reglas y datos editables. Los cambios se guardan en este navegador; no modifican archivos del servidor.';
    const jsonBox = document.createElement('textarea');
    jsonBox.className = 'admin-input admin-json-editor';
    jsonBox.rows = 14;
    jsonBox.spellcheck = false;
    jsonBox.value = AdminSystem.exportJson();
    const jsonButtons = document.createElement('div');
    jsonButtons.className = 'admin-btn-row';
    const refreshExport = document.createElement('button');
    refreshExport.type = 'button';
    refreshExport.className = 'btn small';
    refreshExport.textContent = '↻ Exportar cambios actuales';
    refreshExport.addEventListener('click', () => { jsonBox.value = AdminSystem.exportJson(); });
    const importButton = document.createElement('button');
    importButton.type = 'button';
    importButton.className = 'btn small gold';
    importButton.textContent = '📥 Importar JSON';
    importButton.addEventListener('click', () => {
      const result = AdminSystem.importJson(jsonBox.value);
      if (!result.ok) {
        if (typeof UI !== 'undefined') UI.toast(result.reason, 'danger');
        return;
      }
      this.render();
      this.refreshMenuRedeemViewer();
      if (typeof UI !== 'undefined') UI.toast('Configuración del juego importada', 'gold');
    });
    jsonButtons.append(refreshExport, importButton);
    backupCard.append(backupHint, jsonBox, jsonButtons);
    body.appendChild(backupCard);
  },

  renderWeapons(body) {
    body.innerHTML = '';
    const entries = Object.entries(WEAPONS_DB);
    const categories = [...new Set([...AdminSystem.WEAPON_CATEGORIES, ...entries.map(([, w]) => w.category)])];

    const toolbar = document.createElement('div');
    toolbar.className = 'admin-toolbar';
    const search = document.createElement('input');
    search.className = 'admin-input';
    search.placeholder = 'Buscar arma por nombre o ID...';
    search.value = this.weaponSearch;
    search.addEventListener('input', () => {
      this.weaponSearch = search.value;
      this.renderWeapons(body);
    });
    toolbar.appendChild(search);
    body.appendChild(toolbar);

    const pills = document.createElement('div');
    pills.className = 'admin-cat-pills';
    const catList = [['ALL', `TODAS SEPARADAS (${entries.length})`], ...categories.map(c => {
      const count = entries.filter(([, w]) => w.category === c).length;
      return [c, `${c} (${count})`];
    })];
    catList.forEach(([catKey, label]) => {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = `admin-cat-pill ${this.weaponCategory === catKey ? 'active' : ''}`;
      pill.textContent = label;
      pill.addEventListener('click', () => {
        this.weaponCategory = catKey;
        this.renderWeapons(body);
      });
      pills.appendChild(pill);
    });
    body.appendChild(pills);

    const q = this.weaponSearch.trim().toLowerCase();
    const visibleCategories = this.weaponCategory === 'ALL' ? categories : [this.weaponCategory];
    const visibleEntries = entries.filter(([id, w]) => {
      if (!visibleCategories.includes(w.category)) return false;
      if (!q) return true;
      return id.toLowerCase().includes(q) || (w.name || '').toLowerCase().includes(q);
    });

    if (visibleEntries.length && !visibleEntries.some(([id]) => id === this.selectedWeaponId)) {
      this.selectedWeaponId = visibleEntries[0][0];
    }

    visibleCategories.forEach(cat => {
      const catWeapons = visibleEntries.filter(([, w]) => w.category === cat);
      if (!catWeapons.length) return;
      const section = document.createElement('div');
      section.className = 'admin-cat-section';
      section.innerHTML = `<div class="admin-cat-header"><span>${AdminSystem.escapeHtml(cat)}</span><span>${catWeapons.length} armas</span></div>`;

      const list = document.createElement('div');
      list.className = 'admin-list';
      catWeapons.forEach(([id, w]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `admin-list-item ${id === this.selectedWeaponId ? 'active' : ''}`;
        const thumbHtml = w.imageSrc
          ? `<img src="${AdminSystem.escapeHtml(w.imageSrc)}" alt="">`
          : AdminSystem.escapeHtml(w.icon || '🔫');
        btn.innerHTML = `
          <div class="admin-list-thumb">${thumbHtml}</div>
          <div class="admin-list-meta">
            <strong>${AdminSystem.escapeHtml(w.name)}</strong>
            <small>${AdminSystem.escapeHtml(w.rarity)} · ${AdminSystem.escapeHtml(id)}</small>
          </div>
        `;
        btn.addEventListener('click', () => {
          this.selectedWeaponId = id;
          this.renderWeapons(body);
        });
        list.appendChild(btn);
      });
      section.appendChild(list);
      body.appendChild(section);
    });

    const w = WEAPONS_DB[this.selectedWeaponId];
    if (!w) return;

    const card = this.card(`🔫 Personalizando: ${w.name} [${w.category}]`);
    card.appendChild(this.createImageEditor({
      currentSrc: w.imageSrc || '',
      fallbackIcon: w.icon || '🔫',
      onSetSrc: src => {
        AdminSystem.setEntryOverride('weapons', w.id, { imageSrc: src });
        this.renderWeapons(body);
      },
    }));

    const rarityOpts = Object.entries(RARITY).map(([k, r]) => [k, r.label]);
    const catOpts = AdminSystem.WEAPON_CATEGORIES.map(c => [c, c]);
    card.append(
      this.textRow('Nombre del arma', w.name, v => { AdminSystem.setEntryOverride('weapons', w.id, { name: v }); this.renderWeapons(body); }),
      this.selectRow('Categoría', w.category, catOpts, v => { AdminSystem.setEntryOverride('weapons', w.id, { category: v }); this.renderWeapons(body); }),
      this.textRow('Descripción', w.desc, v => AdminSystem.setEntryOverride('weapons', w.id, { desc: v })),
      this.textRow('Icono / Emoji', w.icon || '🔫', v => { AdminSystem.setEntryOverride('weapons', w.id, { icon: v }); this.renderWeapons(body); }),
      this.textRow('Arte ASCII', w.art || '', v => AdminSystem.setEntryOverride('weapons', w.id, { art: v })),
      this.selectRow('Rareza', w.rarity, rarityOpts, v => AdminSystem.setEntryOverride('weapons', w.id, { rarity: v })),
      this.numRow('Costo', w.cost || 0, v => AdminSystem.setEntryOverride('weapons', w.id, { cost: Math.max(0, Math.round(v)) }), { min: 0 }),
      this.numRow('Nivel desbloqueo rol', w.unlockLevel || 1, v => AdminSystem.setEntryOverride('weapons', w.id, { unlockLevel: Math.max(1, Math.round(v)) }), { min: 1, max: 50 }),
    );

    if (w.stats) {
      card.append(
        this.numRow('Multiplicador daño', w.stats.damageMul, v => AdminSystem.setEntryOverride('weapons', w.id, { stats: { damageMul: Math.max(0.1, v) } }), { step: 0.1, min: 0.1 }),
        this.numRow('Cadencia fireRate (ms)', w.stats.fireRate, v => AdminSystem.setEntryOverride('weapons', w.id, { stats: { fireRate: Math.max(40, Math.round(v)) } }), { step: 10, min: 40 }),
        this.numRow('Velocidad proyectil', w.stats.projectileSpeed, v => AdminSystem.setEntryOverride('weapons', w.id, { stats: { projectileSpeed: Math.max(1, v) } }), { step: 0.5, min: 1 }),
        this.numRow('Tamaño proyectil', w.stats.projectileSize, v => AdminSystem.setEntryOverride('weapons', w.id, { stats: { projectileSize: Math.max(1, v) } }), { step: 1, min: 1 }),
        this.numRow('Proyectiles por disparo', w.stats.projectileCount, v => AdminSystem.setEntryOverride('weapons', w.id, { stats: { projectileCount: Math.max(1, Math.round(v)) } }), { step: 1, min: 1, max: 20 }),
        this.numRow('Dispersión (spread)', w.stats.spread || 0, v => AdminSystem.setEntryOverride('weapons', w.id, { stats: { spread: Math.max(0, v) } }), { step: 0.02, min: 0, max: 2 }),
        this.numRow('Alcance (range)', w.stats.range || 300, v => AdminSystem.setEntryOverride('weapons', w.id, { stats: { range: Math.max(50, Math.round(v)) } }), { step: 20, min: 50 }),
        this.numRow('Slow duración (ms)', w.stats.slowDuration || 0, v => AdminSystem.setEntryOverride('weapons', w.id, { stats: { slowDuration: Math.max(0, Math.round(v)) } }), { step: 100, min: 0 }),
        this.colorRow('Color proyectil', w.stats.projectileColor, v => AdminSystem.setEntryOverride('weapons', w.id, { stats: { projectileColor: v } })),
        this.checkRow('Perforante (piercing)', w.stats.piercing, v => AdminSystem.setEntryOverride('weapons', w.id, { stats: { piercing: v } })),
      );
    }

    if (w.meleeStats) {
      card.append(
        this.numRow('Melee daño (×)', w.meleeStats.damageMul, v => AdminSystem.setEntryOverride('weapons', w.id, { meleeStats: { damageMul: Math.max(0.1, v) } }), { step: 0.1, min: 0.1 }),
        this.numRow('Melee rango (×)', w.meleeStats.rangeMul, v => AdminSystem.setEntryOverride('weapons', w.id, { meleeStats: { rangeMul: Math.max(0.2, v) } }), { step: 0.05, min: 0.2 }),
        this.numRow('Melee arco (×)', w.meleeStats.arcMul, v => AdminSystem.setEntryOverride('weapons', w.id, { meleeStats: { arcMul: Math.max(0.2, v) } }), { step: 0.1, min: 0.2 }),
        this.numRow('Melee cooldown (×)', w.meleeStats.cooldownMul, v => AdminSystem.setEntryOverride('weapons', w.id, { meleeStats: { cooldownMul: Math.max(0.2, v) } }), { step: 0.05, min: 0.2 }),
        this.numRow('Melee empuje (×)', w.meleeStats.knockbackMul, v => AdminSystem.setEntryOverride('weapons', w.id, { meleeStats: { knockbackMul: Math.max(0, v) } }), { step: 0.1, min: 0 }),
      );
    }

    const rowBtns = document.createElement('div');
    rowBtns.className = 'admin-btn-row';
    const equipPrimary = document.createElement('button');
    equipPrimary.className = 'btn small gold';
    equipPrimary.textContent = 'Equipar en Slot Principal';
    equipPrimary.addEventListener('click', () => {
      if (typeof WeaponSystem !== 'undefined') WeaponSystem.equip('primary', w.id);
      if (typeof UI !== 'undefined') UI.toast(`🔫 ${w.name} equipada en Principal`, 'gold');
    });
    const resetOne = document.createElement('button');
    resetOne.className = 'btn small danger';
    resetOne.textContent = '↺ Restaurar esta arma';
    resetOne.addEventListener('click', () => {
      AdminSystem.resetEntry('weapons', w.id);
      this.renderWeapons(body);
    });
    rowBtns.append(equipPrimary, resetOne);
    card.appendChild(rowBtns);
    body.appendChild(card);
  },

  renderEnemies(body) {
    body.innerHTML = '';
    const entries = Object.entries(ENEMY_TYPES);
    const list = document.createElement('div');
    list.className = 'admin-list';
    entries.forEach(([key, def]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `admin-list-item ${key === this.selectedEnemyKey ? 'active' : ''}`;
      const thumbHtml = def.spriteSrc
        ? `<img src="${AdminSystem.escapeHtml(def.spriteSrc)}" alt="">`
        : AdminSystem.escapeHtml(def.icon || '👹');
      btn.innerHTML = `
        <div class="admin-list-thumb">${thumbHtml}</div>
        <div class="admin-list-meta">
          <strong>${AdminSystem.escapeHtml(def.name || key)}</strong>
          <small>${AdminSystem.escapeHtml(key)} · HP ${def.baseHp}</small>
        </div>
      `;
      btn.addEventListener('click', () => {
        this.selectedEnemyKey = key;
        this.renderEnemies(body);
      });
      list.appendChild(btn);
    });
    body.appendChild(list);

    const def = ENEMY_TYPES[this.selectedEnemyKey];
    if (!def) return;

    const card = this.card(`👹 Editando enemigo: ${def.name || this.selectedEnemyKey}`);
    card.appendChild(this.createImageEditor({
      currentSrc: def.spriteSrc || '',
      fallbackIcon: def.icon || '👹',
      drawFallbackCanvas: typeof drawCreature === 'function'
        ? (ctx, size) => {
            ctx.clearRect(0, 0, size, size);
            drawCreature(ctx, { x: size / 2, y: size / 2 + 2, size: Math.min(24, Math.max(12, def.size)), typeKey: this.selectedEnemyKey }, def.color || '#ff5577', 0);
          }
        : null,
      onSetSrc: src => {
        AdminSystem.setEntryOverride('enemies', this.selectedEnemyKey, { spriteSrc: src });
        this.renderEnemies(body);
      },
    }));

    card.append(
      this.textRow('Nombre visible', def.name || this.selectedEnemyKey, v => { AdminSystem.setEntryOverride('enemies', this.selectedEnemyKey, { name: v }); this.renderEnemies(body); }),
      this.numRow('HP base', def.baseHp, v => AdminSystem.setEntryOverride('enemies', this.selectedEnemyKey, { baseHp: Math.max(1, Math.round(v)) }), { min: 1 }),
      this.numRow('Velocidad base', def.speed, v => AdminSystem.setEntryOverride('enemies', this.selectedEnemyKey, { speed: Math.max(0.1, v) }), { step: 0.1, min: 0.1 }),
      this.numRow('Daño contacto/melee', def.damage, v => AdminSystem.setEntryOverride('enemies', this.selectedEnemyKey, { damage: Math.max(0, v) }), { step: 0.5, min: 0 }),
      this.numRow('Tamaño (radio)', def.size, v => { AdminSystem.setEntryOverride('enemies', this.selectedEnemyKey, { size: Math.max(6, Math.round(v)) }); this.renderEnemies(body); }, { min: 6, max: 80 }),
      this.colorRow('Color', def.color, v => { AdminSystem.setEntryOverride('enemies', this.selectedEnemyKey, { color: v }); this.renderEnemies(body); }),
      this.checkRow('Es Élite', def.elite, v => AdminSystem.setEntryOverride('enemies', this.selectedEnemyKey, { elite: v })),
    );

    if (def.attackRate !== undefined) {
      card.append(
        this.numRow('Cadencia ataque (ms)', def.attackRate, v => AdminSystem.setEntryOverride('enemies', this.selectedEnemyKey, { attackRate: Math.max(200, Math.round(v)) }), { step: 100, min: 200 }),
        this.numRow('Radio ataque melee', def.attackRadius || 72, v => AdminSystem.setEntryOverride('enemies', this.selectedEnemyKey, { attackRadius: Math.max(20, Math.round(v)) }), { step: 4, min: 20 }),
      );
    }
    if (def.shootRate !== undefined) {
      card.append(
        this.numRow('Cadencia disparo (ms)', def.shootRate, v => AdminSystem.setEntryOverride('enemies', this.selectedEnemyKey, { shootRate: Math.max(200, Math.round(v)) }), { step: 100, min: 200 }),
        this.numRow('Velocidad proyectil', def.shootSpeed || 3.5, v => AdminSystem.setEntryOverride('enemies', this.selectedEnemyKey, { shootSpeed: Math.max(0.5, v) }), { step: 0.2, min: 0.5 }),
        this.numRow('Daño proyectil', def.shootDamage || 5, v => AdminSystem.setEntryOverride('enemies', this.selectedEnemyKey, { shootDamage: Math.max(0, v) }), { step: 0.5, min: 0 }),
        this.numRow('Distancia ideal', def.keepDist || 220, v => AdminSystem.setEntryOverride('enemies', this.selectedEnemyKey, { keepDist: Math.max(40, Math.round(v)) }), { step: 10, min: 40 }),
      );
    }

    const rowBtns = document.createElement('div');
    rowBtns.className = 'admin-btn-row';
    const spawnBtn = document.createElement('button');
    spawnBtn.className = 'btn small gold';
    spawnBtn.textContent = '➕ Invocar en sala actual';
    spawnBtn.disabled = !(typeof Game !== 'undefined' && Game.battleActive && Game.currentRoom);
    spawnBtn.addEventListener('click', () => {
      if (!Game.battleActive || !Game.currentRoom) return;
      const x = Util.clamp(CFG.W / 2 + Util.rand(-120, 120), CFG.WALL + 40, CFG.W - CFG.WALL - 40);
      const y = Util.clamp(CFG.H / 2 + Util.rand(-80, 80), CFG.WALL + 40, CFG.H - CFG.WALL - 40);
      const e = new Enemy(x, y, this.selectedEnemyKey, Game.floor, Game.diffMul());
      Game.enemies.push(e);
      Game.currentRoom.enemies.push(e);
      Game.currentRoom.cleared = false;
      UI.toast(`👹 Invocado: ${def.name || this.selectedEnemyKey}`, 'gold');
    });

    const clearRoomBtn = document.createElement('button');
    clearRoomBtn.className = 'btn small';
    clearRoomBtn.textContent = '💥 Eliminar enemigos de la sala';
    clearRoomBtn.disabled = !(typeof Game !== 'undefined' && Game.battleActive);
    clearRoomBtn.addEventListener('click', () => {
      if (!Game.battleActive) return;
      for (const e of Game.enemies) e.takeDamage(999999, false);
      UI.toast('Enemigos de la sala eliminados', 'gold');
    });

    const resetBtn = document.createElement('button');
    resetBtn.className = 'btn small danger';
    resetBtn.textContent = '↺ Restaurar este enemigo';
    resetBtn.addEventListener('click', () => {
      AdminSystem.resetEntry('enemies', this.selectedEnemyKey);
      this.renderEnemies(body);
    });

    rowBtns.append(spawnBtn, clearRoomBtn, resetBtn);
    card.appendChild(rowBtns);
    body.appendChild(card);
  },

  renderBosses(body) {
    body.innerHTML = '';
    const list = document.createElement('div');
    list.className = 'admin-list';
    BOSS_TYPES.forEach((b, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `admin-list-item ${idx === this.selectedBossIndex ? 'active' : ''}`;
      const thumbHtml = b.spriteSrc
        ? `<img src="${AdminSystem.escapeHtml(b.spriteSrc)}" alt="">`
        : AdminSystem.escapeHtml(b.icon || '👑');
      btn.innerHTML = `
        <div class="admin-list-thumb">${thumbHtml}</div>
        <div class="admin-list-meta">
          <strong>${AdminSystem.escapeHtml(b.name)}</strong>
          <small>Piso ${idx + 1} · HP ${b.hp}</small>
        </div>
      `;
      btn.addEventListener('click', () => {
        this.selectedBossIndex = idx;
        this.renderBosses(body);
      });
      list.appendChild(btn);
    });
    body.appendChild(list);

    const boss = BOSS_TYPES[this.selectedBossIndex];
    if (!boss) return;

    const card = this.card(`👑 Jefe #${this.selectedBossIndex + 1}: ${boss.name}`);
    card.appendChild(this.createImageEditor({
      currentSrc: boss.spriteSrc || '',
      fallbackIcon: boss.icon || '👑',
      drawFallbackCanvas: (ctx, size) => {
        ctx.clearRect(0, 0, size, size);
        ctx.save();
        ctx.translate(size / 2, size / 2);
        ctx.strokeStyle = '#ff3d71';
        ctx.fillStyle = 'rgba(255,61,113,0.22)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const px = Math.cos(a) * 26;
          const py = Math.sin(a) * 26;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#e8fbff';
        ctx.fillText(boss.icon || '👑', 0, 1);
        ctx.restore();
      },
      onSetSrc: src => {
        AdminSystem.setEntryOverride('bosses', this.selectedBossIndex, { spriteSrc: src });
        this.renderBosses(body);
      },
    }));

    card.append(
      this.textRow('Nombre', boss.name, v => { AdminSystem.setEntryOverride('bosses', this.selectedBossIndex, { name: v }); this.renderBosses(body); }),
      this.textRow('Icono', boss.icon, v => { AdminSystem.setEntryOverride('bosses', this.selectedBossIndex, { icon: v }); this.renderBosses(body); }),
      this.numRow('HP base', boss.hp, v => AdminSystem.setEntryOverride('bosses', this.selectedBossIndex, { hp: Math.max(50, Math.round(v)) }), { step: 50, min: 50 }),
      this.numRow('Velocidad', boss.speed, v => AdminSystem.setEntryOverride('bosses', this.selectedBossIndex, { speed: Math.max(0.2, v) }), { step: 0.1, min: 0.2 }),
      this.numRow('Cadencia ataque (ms)', boss.atkRate, v => AdminSystem.setEntryOverride('bosses', this.selectedBossIndex, { atkRate: Math.max(150, Math.round(v)) }), { step: 50, min: 150 }),
      this.numRow('Cantidad de minions', boss.minionCount, v => AdminSystem.setEntryOverride('bosses', this.selectedBossIndex, { minionCount: Math.max(0, Math.round(v)) }), { step: 1, min: 0, max: 20 }),
    );

    const patternsTitle = document.createElement('div');
    patternsTitle.style.cssText = 'font-size:11px;color:var(--ice-frost);margin-top:4px;';
    patternsTitle.textContent = 'Patrones de ataque habilitados:';
    card.appendChild(patternsTitle);

    const patGrid = document.createElement('div');
    patGrid.className = 'admin-pattern-grid';
    ['fan', 'spiral', 'charge', 'ring', 'wall', 'homing', 'slam', 'circle'].forEach(pat => {
      const label = document.createElement('label');
      label.className = 'admin-pattern-chip';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = (boss.patterns || []).includes(pat);
      cb.addEventListener('change', () => {
        const next = new Set(boss.patterns || []);
        if (cb.checked) next.add(pat);
        else if (next.size > 1) next.delete(pat);
        else { cb.checked = true; return; }
        AdminSystem.setEntryOverride('bosses', this.selectedBossIndex, { patterns: [...next] });
      });
      label.append(cb, document.createTextNode(pat));
      patGrid.appendChild(label);
    });
    card.appendChild(patGrid);

    const rowBtns = document.createElement('div');
    rowBtns.className = 'admin-btn-row';
    const killBossBtn = document.createElement('button');
    killBossBtn.className = 'btn small gold';
    killBossBtn.textContent = '⚔️ Derrotar jefe activo';
    killBossBtn.disabled = !(typeof Game !== 'undefined' && Game.boss && !Game.boss.dead);
    killBossBtn.addEventListener('click', () => {
      if (Game.boss && !Game.boss.dead) Game.boss.takeDamage(9999999, false);
    });

    const resetBtn = document.createElement('button');
    resetBtn.className = 'btn small danger';
    resetBtn.textContent = '↺ Restaurar este jefe';
    resetBtn.addEventListener('click', () => {
      AdminSystem.resetEntry('bosses', this.selectedBossIndex);
      this.renderBosses(body);
    });
    rowBtns.append(killBossBtn, resetBtn);
    card.appendChild(rowBtns);
    body.appendChild(card);
  },

  renderAchievements(body) {
    body.innerHTML = '';

    const createCard = this.card('➕ Agregar Nuevo Logro');
    const draft = { icon: '🏆', name: '', desc: '', stat: 'totalKills', goal: 10, reward: 150, rewardExp: 200 };
    const nameInput = document.createElement('input');
    nameInput.className = 'admin-input';
    nameInput.placeholder = 'Nombre del logro (ej. Cazador Supremo)';
    const descInput = document.createElement('input');
    descInput.className = 'admin-input';
    descInput.placeholder = 'Descripción del logro...';

    const gridRow = document.createElement('div');
    gridRow.className = 'admin-grid-2';
    gridRow.append(
      this.textRow('Icono / Emoji', draft.icon, v => { draft.icon = v; }),
      this.selectRow('Estadística', draft.stat, AdminSystem.ACHIEVEMENT_STATS, v => { draft.stat = v; }),
      this.numRow('Meta (goal)', draft.goal, v => { draft.goal = Math.max(1, Math.round(v)); }, { min: 1 }),
      this.numRow('Recompensa monedas', draft.reward, v => { draft.reward = Math.max(0, Math.round(v)); }, { step: 25, min: 0 }),
      this.numRow('Recompensa EXP', draft.rewardExp, v => { draft.rewardExp = Math.max(0, Math.round(v)); }, { step: 25, min: 0 }),
    );

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'btn small gold';
    addBtn.textContent = '➕ Crear Logro';
    addBtn.addEventListener('click', () => {
      if (!nameInput.value.trim()) {
        if (typeof UI !== 'undefined') UI.toast('Escribe un nombre para el logro', 'danger');
        return;
      }
      const res = AdminSystem.addAchievement({
        ...draft,
        name: nameInput.value,
        desc: descInput.value || `Alcanza ${draft.goal} en ${draft.stat}.`,
      });
      if (!res.ok) {
        if (typeof UI !== 'undefined') UI.toast(res.reason, 'danger');
        return;
      }
      this.selectedAchievementId = res.achievement.id;
      this.renderAchievements(body);
      if (typeof UI !== 'undefined') UI.toast(`🏆 Logro creado: ${res.achievement.name}`, 'gold');
    });

    createCard.append(nameInput, descInput, gridRow, addBtn);
    body.appendChild(createCard);

    if (ACHIEVEMENTS_DB.length && !ACHIEVEMENTS_DB.some(a => a.id === this.selectedAchievementId)) {
      this.selectedAchievementId = ACHIEVEMENTS_DB[0].id;
    }

    const list = document.createElement('div');
    list.className = 'admin-list';
    ACHIEVEMENTS_DB.forEach(ach => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `admin-list-item ${ach.id === this.selectedAchievementId ? 'active' : ''}`;
      btn.innerHTML = `
        <div class="admin-list-thumb">${AdminSystem.escapeHtml(ach.icon || '🏆')}</div>
        <div class="admin-list-meta">
          <strong>${AdminSystem.escapeHtml(ach.name)}</strong>
          <small>${AdminSystem.escapeHtml(ach.stat)} ≥ ${ach.goal}</small>
        </div>
      `;
      btn.addEventListener('click', () => {
        this.selectedAchievementId = ach.id;
        this.renderAchievements(body);
      });
      list.appendChild(btn);
    });
    body.appendChild(list);

    const selected = ACHIEVEMENTS_DB.find(a => a.id === this.selectedAchievementId);
    if (selected) {
      const editCard = this.card(`🏆 Editando Logro: ${selected.name} (${selected.id})`);
      editCard.append(
        this.textRow('Icono', selected.icon, v => { AdminSystem.setEntryOverride('achievements', selected.id, { icon: v }); this.renderAchievements(body); }),
        this.textRow('Nombre', selected.name, v => { AdminSystem.setEntryOverride('achievements', selected.id, { name: v }); this.renderAchievements(body); }),
        this.textRow('Descripción', selected.desc, v => AdminSystem.setEntryOverride('achievements', selected.id, { desc: v })),
        this.selectRow('Estadística', selected.stat, AdminSystem.ACHIEVEMENT_STATS, v => AdminSystem.setEntryOverride('achievements', selected.id, { stat: v })),
        this.numRow('Meta (goal)', selected.goal, v => AdminSystem.setEntryOverride('achievements', selected.id, { goal: Math.max(1, Math.round(v)) }), { min: 1 }),
        this.numRow('Recompensa monedas', selected.reward ?? 100, v => AdminSystem.setEntryOverride('achievements', selected.id, { reward: Math.max(0, Math.round(v)) }), { step: 25, min: 0 }),
        this.numRow('Recompensa EXP', selected.rewardExp ?? Math.max(100, selected.goal * 25), v => AdminSystem.setEntryOverride('achievements', selected.id, { rewardExp: Math.max(0, Math.round(v)) }), { step: 25, min: 0 }),
      );

      const btns = document.createElement('div');
      btns.className = 'admin-btn-row';
      const delBtn = document.createElement('button');
      delBtn.className = 'btn small danger';
      delBtn.textContent = AdminSystem.isCustomAchievement(selected.id) ? '🗑️ Eliminar logro' : '🗑️ Ocultar logro';
      delBtn.addEventListener('click', () => {
        AdminSystem.deleteAchievement(selected.id);
        this.renderAchievements(body);
        if (typeof UI !== 'undefined') UI.toast('Logro eliminado de la lista', 'gold');
      });
      const resetAllAch = document.createElement('button');
      resetAllAch.className = 'btn small';
      resetAllAch.textContent = '↺ Restaurar todos los logros';
      resetAllAch.addEventListener('click', () => {
        AdminSystem.resetSection('achievements');
        this.renderAchievements(body);
        if (typeof UI !== 'undefined') UI.toast('Logros restaurados por defecto', 'gold');
      });
      btns.append(delBtn, resetAllAch);
      editCard.appendChild(btns);
      body.appendChild(editCard);
    }
  },

  renderFloors(body) {
    body.innerHTML = '';

    if (typeof Game !== 'undefined' && Game.battleActive && Game.run) {
      const liveCard = this.card('🎮 Control en Vivo de la Run / Piso Actual');
      let jumpFloor = Game.floor;
      const jumpRow = this.numRow('Saltar al piso', jumpFloor, v => { jumpFloor = Math.max(1, Math.round(v)); }, { min: 1, max: 99 });
      const jumpBtn = document.createElement('button');
      jumpBtn.className = 'btn small gold';
      jumpBtn.textContent = 'Ir al piso';
      jumpBtn.addEventListener('click', () => {
        Game.floor = jumpFloor;
        Game.startNewFloor();
        this.close();
      });

      const chOptions = [['NONE', 'Sin reto'], ...FLOOR_CHALLENGES.map(c => [c.id, `${c.icon} ${c.name}`])];
      const chRow = this.selectRow('Reto del piso actual', Game.floorChallenge ? Game.floorChallenge.id : 'NONE', chOptions, val => {
        Game.floorChallenge = val === 'NONE' ? null : FLOOR_CHALLENGES.find(c => c.id === val) || null;
        Game.rebuildPlayers(true);
        UI.updateChallengeBadge();
        UI.updateHud();
        UI.toast(Game.floorChallenge ? `Reto cambiado: ${Game.floorChallenge.name}` : 'Reto desactivado', 'gold');
      });

      const liveBtns = document.createElement('div');
      liveBtns.className = 'admin-btn-row';
      const unlockBoss = document.createElement('button');
      unlockBoss.className = 'btn small';
      unlockBoss.textContent = '🔓 Desbloquear sala del Jefe';
      unlockBoss.addEventListener('click', () => {
        Game.bossUnlocked = true;
        UI.toast('🔓 Cámara del jefe desbloqueada', 'gold');
      });
      const clearRoom = document.createElement('button');
      clearRoom.className = 'btn small';
      clearRoom.textContent = '🧹 Limpiar sala actual';
      clearRoom.addEventListener('click', () => {
        for (const e of Game.enemies) e.dead = true;
        Game.enemies = [];
        if (Game.currentRoom) {
          Game.currentRoom.enemies = [];
          Game.currentRoom.cleared = true;
        }
        Game.checkBossUnlock();
        UI.toast('Sala marcada como despejada', 'gold');
      });
      const levelUpBtn = document.createElement('button');
      levelUpBtn.className = 'btn small gold';
      levelUpBtn.textContent = '⭐ Subir +1 nivel';
      levelUpBtn.addEventListener('click', () => Game.grantXp(Game.run.xpToNext));
      liveBtns.append(unlockBoss, clearRoom, levelUpBtn);
      liveCard.append(jumpRow, jumpBtn, chRow, liveBtns);
      body.appendChild(liveCard);
    }

    const list = document.createElement('div');
    list.className = 'admin-list';
    FLOOR_CHALLENGES.forEach(ch => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `admin-list-item ${ch.id === this.selectedChallengeId ? 'active' : ''}`;
      btn.innerHTML = `
        <div class="admin-list-thumb">${AdminSystem.escapeHtml(ch.icon || '🗺️')}</div>
        <div class="admin-list-meta">
          <strong>${AdminSystem.escapeHtml(ch.name)}</strong>
          <small>${AdminSystem.escapeHtml(ch.severity)}</small>
        </div>
      `;
      btn.addEventListener('click', () => {
        this.selectedChallengeId = ch.id;
        this.renderFloors(body);
      });
      list.appendChild(btn);
    });
    body.appendChild(list);

    const ch = FLOOR_CHALLENGES.find(c => c.id === this.selectedChallengeId) || FLOOR_CHALLENGES[0];
    if (ch) {
      const cCard = this.card(`🗺️ Editando Reto: ${ch.name}`);
      cCard.append(
        this.textRow('Nombre', ch.name, v => AdminSystem.setEntryOverride('challenges', ch.id, { name: v })),
        this.textRow('Descripción', ch.desc, v => AdminSystem.setEntryOverride('challenges', ch.id, { desc: v })),
        this.selectRow('Severidad', ch.severity, [['easy', 'Fácil'], ['medium', 'Media'], ['hard', 'Difícil'], ['extreme', 'Extrema']], v => AdminSystem.setEntryOverride('challenges', ch.id, { severity: v })),
        this.numRow('Daño jugador (×)', ch.apply.playerDmgMul ?? 1, v => AdminSystem.setEntryOverride('challenges', ch.id, { apply: { playerDmgMul: v } }), { step: 0.1, min: 0.1 }),
        this.numRow('HP máx jugador (×)', ch.apply.playerMaxHpMul ?? 1, v => AdminSystem.setEntryOverride('challenges', ch.id, { apply: { playerMaxHpMul: v } }), { step: 0.1, min: 0.1 }),
        this.numRow('Velocidad enemigos (×)', ch.apply.enemySpeedMul ?? 1, v => AdminSystem.setEntryOverride('challenges', ch.id, { apply: { enemySpeedMul: v } }), { step: 0.1, min: 0.1 }),
        this.numRow('HP enemigos (×)', ch.apply.enemyHpMul ?? 1, v => AdminSystem.setEntryOverride('challenges', ch.id, { apply: { enemyHpMul: v } }), { step: 0.1, min: 0.1 }),
        this.numRow('Monedas (×)', ch.apply.goldMul ?? 1, v => AdminSystem.setEntryOverride('challenges', ch.id, { apply: { goldMul: v } }), { step: 0.1, min: 0.1 }),
        this.checkRow('Bloquear curación', ch.apply.blockHeal, v => AdminSystem.setEntryOverride('challenges', ch.id, { apply: { blockHeal: v } })),
        this.checkRow('Bloquear escudos', ch.apply.blockShield, v => AdminSystem.setEntryOverride('challenges', ch.id, { apply: { blockShield: v } })),
      );
      body.appendChild(cCard);
    }

    if (typeof CHALLENGE_ROOMS !== 'undefined' && CHALLENGE_ROOMS.length) {
      const crCard = this.card('⚔️ Cámaras de Reto (CHALLENGE_ROOMS)');
      CHALLENGE_ROOMS.forEach(cr => {
        crCard.append(
          this.textRow(`${cr.icon} Nombre (${cr.id})`, cr.name, v => AdminSystem.setEntryOverride('challengeRooms', cr.id, { name: v })),
          this.numRow(`${cr.name} — Recompensa monedas`, cr.rewardCoins, v => AdminSystem.setEntryOverride('challengeRooms', cr.id, { rewardCoins: Math.max(0, Math.round(v)) }), { step: 5, min: 0 }),
        );
      });
      body.appendChild(crCard);
    }
  },

  renderEconomy(body) {
    body.innerHTML = '';
    const econCard = this.card('💰 Economía del Juego (Sin alterar perfiles/personajes)');
    econCard.append(
      this.numRow('Monedas Meta (tienda)', save.metaCoins || 0, v => {
        save.metaCoins = Math.max(0, Math.round(v));
        Save.write();
        if (typeof UI !== 'undefined') { UI.refreshLobby(); UI.refreshPermShop(); }
      }, { step: 50, min: 0 }),
      this.numRow('Gemas Meta', save.metaGems || 0, v => {
        save.metaGems = Math.max(0, Math.round(v));
        Save.write();
        if (typeof UI !== 'undefined') { UI.refreshLobby(); UI.refreshPermShop(); }
      }, { step: 5, min: 0 }),
    );
    if (typeof Game !== 'undefined' && Game.battleActive && Game.run) {
      econCard.append(
        this.numRow('Monedas de la Run actual', Game.run.coins || 0, v => {
          Game.run.coins = Math.max(0, Math.round(v));
          UI.updateHud();
        }, { step: 25, min: 0 }),
      );
    }
    body.appendChild(econCard);

    const rarityCard = this.card('💎 Multiplicadores de Rareza (RARITY)');
    Object.entries(RARITY).forEach(([key, r]) => {
      rarityCard.append(
        this.textRow(`${key} — Etiqueta`, r.label, v => AdminSystem.setEntryOverride('rarity', key, { label: v })),
        this.numRow(`${r.label} — Precio (×)`, r.priceMul, v => AdminSystem.setEntryOverride('rarity', key, { priceMul: Math.max(0.1, v) }), { step: 0.1, min: 0.1 }),
        this.numRow(`${r.label} — Stats (×)`, r.statMul, v => AdminSystem.setEntryOverride('rarity', key, { statMul: Math.max(0.1, v) }), { step: 0.1, min: 0.1 }),
      );
    });
    body.appendChild(rarityCard);

    const itemOpts = ITEMS_DB.map(i => [i.id, `${i.icon} ${i.name}`]);
    const item = ITEMS_DB.find(i => i.id === this.selectedItemId) || ITEMS_DB[0];
    if (item) {
      const iCard = this.card('📦 Ítems de Tienda y Cofres (ITEMS_DB)');
      iCard.append(
        this.selectRow('Seleccionar ítem', item.id, itemOpts, id => { this.selectedItemId = id; this.renderEconomy(body); }),
        this.textRow('Nombre', item.name, v => AdminSystem.setEntryOverride('items', item.id, { name: v })),
        this.textRow('Descripción', item.desc, v => AdminSystem.setEntryOverride('items', item.id, { desc: v })),
        this.numRow('Precio base', item.baseCost, v => AdminSystem.setEntryOverride('items', item.id, { baseCost: Math.max(0, Math.round(v)) }), { step: 5, min: 0 }),
        this.selectRow('Rareza', item.rarity, Object.entries(RARITY).map(([k, r]) => [k, r.label]), v => AdminSystem.setEntryOverride('items', item.id, { rarity: v })),
      );
      if (typeof Game !== 'undefined' && Game.battleActive && Game.run) {
        const giveBtn = document.createElement('button');
        giveBtn.className = 'btn small gold';
        giveBtn.textContent = '➕ Dar este ítem a la run actual';
        giveBtn.addEventListener('click', () => {
          if (!Game.run.items.includes(item.id)) {
            Game.run.items.push(item.id);
            Game.rebuildPlayers(true);
            UI.updateHud();
            UI.toast(`📦 ${item.name} añadido a la run`, 'gold');
          } else {
            UI.toast('El ítem ya está en la run actual', 'gold');
          }
        });
        iCard.appendChild(giveBtn);
      }
      body.appendChild(iCard);
    }

    const consOpts = CONSUMABLES_DB.map(c => [c.id, `${c.icon} ${c.name}`]);
    const cons = CONSUMABLES_DB.find(c => c.id === this.selectedConsumableId) || CONSUMABLES_DB[0];
    if (cons) {
      const cCard = this.card('🧪 Consumibles (CONSUMABLES_DB)');
      cCard.append(
        this.selectRow('Seleccionar consumible', cons.id, consOpts, id => { this.selectedConsumableId = id; this.renderEconomy(body); }),
        this.textRow('Nombre', cons.name, v => AdminSystem.setEntryOverride('consumables', cons.id, { name: v })),
        this.textRow('Descripción', cons.desc, v => AdminSystem.setEntryOverride('consumables', cons.id, { desc: v })),
        this.numRow('Precio base', cons.baseCost, v => AdminSystem.setEntryOverride('consumables', cons.id, { baseCost: Math.max(0, Math.round(v)) }), { step: 5, min: 0 }),
        this.numRow('Stack máx.', cons.maxStack, v => AdminSystem.setEntryOverride('consumables', cons.id, { maxStack: Math.max(1, Math.round(v)) }), { step: 1, min: 1, max: 99 }),
        this.numRow('Valor efecto', cons.value, v => AdminSystem.setEntryOverride('consumables', cons.id, { value: Math.max(0, Math.round(v)) }), { step: 5, min: 0 }),
      );
      if (typeof Game !== 'undefined' && Game.battleActive && Game.run) {
        const addConsBtn = document.createElement('button');
        addConsBtn.className = 'btn small gold';
        addConsBtn.textContent = '➕ Añadir consumible a la run';
        addConsBtn.addEventListener('click', () => {
          Game.addConsumable(cons.id);
          UI.updateConsumableBar();
          UI.toast(`${cons.icon} ${cons.name} añadido`, 'gold');
        });
        cCard.appendChild(addConsBtn);
      }
      body.appendChild(cCard);
    }

    if (typeof LEVELUP_POOL !== 'undefined' && LEVELUP_POOL.length) {
      const lu = LEVELUP_POOL.find(x => x.id === this.selectedLevelupId) || LEVELUP_POOL[0];
      const luCard = this.card('⭐ Mejoras de Nivel (LEVELUP_POOL)');
      luCard.append(
        this.selectRow('Seleccionar mejora', lu.id, LEVELUP_POOL.map(x => [x.id, `${x.icon} ${x.name}`]), id => { this.selectedLevelupId = id; this.renderEconomy(body); }),
        this.textRow('Nombre', lu.name, v => AdminSystem.setEntryOverride('levelup', lu.id, { name: v })),
        this.textRow('Descripción', lu.desc, v => AdminSystem.setEntryOverride('levelup', lu.id, { desc: v })),
        this.selectRow('Rareza', lu.rarity, Object.entries(RARITY).map(([k, r]) => [k, r.label]), v => AdminSystem.setEntryOverride('levelup', lu.id, { rarity: v })),
      );
      body.appendChild(luCard);
    }

    if (typeof GACHA_POOL !== 'undefined' && GACHA_POOL.length) {
      const ga = GACHA_POOL.find(x => x.id === this.selectedGachaId) || GACHA_POOL[0];
      const gaCard = this.card('🎰 Gacha Glacial (GACHA_POOL)');
      gaCard.append(
        this.selectRow('Seleccionar premio', ga.id, GACHA_POOL.map(x => [x.id, `${x.icon} ${x.name}`]), id => { this.selectedGachaId = id; this.renderEconomy(body); }),
        this.textRow('Nombre', ga.name, v => AdminSystem.setEntryOverride('gacha', ga.id, { name: v })),
        this.numRow('Peso probabilidad', ga.weight, v => AdminSystem.setEntryOverride('gacha', ga.id, { weight: Math.max(1, Math.round(v)) }), { min: 1 }),
        this.selectRow('Rareza', ga.rarity, Object.entries(RARITY).map(([k, r]) => [k, r.label]), v => AdminSystem.setEntryOverride('gacha', ga.id, { rarity: v })),
      );
      body.appendChild(gaCard);
    }
  },

  renderCharacters(body) {
    body.innerHTML = '';
    const characters = typeof CHARACTERS_DB !== 'undefined' ? CHARACTERS_DB : [];
    if (!characters.length) {
      body.textContent = 'No hay personajes configurados.';
      return;
    }

    if (!characters.some(character => character.id === this.selectedCharacterId)) {
      this.selectedCharacterId = characters[0].id;
    }

    const list = document.createElement('div');
    list.className = 'admin-list';
    characters.forEach(character => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `admin-list-item ${character.id === this.selectedCharacterId ? 'active' : ''}`;
      button.innerHTML = `
        <div class="admin-list-thumb">${AdminSystem.escapeHtml(character.active?.icon || '❄️')}</div>
        <div class="admin-list-meta">
          <strong>${AdminSystem.escapeHtml(character.name)}</strong>
          <small>${character.unlocked ? 'Disponible por defecto' : 'Desbloqueable'}</small>
        </div>
      `;
      button.addEventListener('click', () => {
        this.selectedCharacterId = character.id;
        this.renderCharacters(body);
      });
      list.appendChild(button);
    });
    body.appendChild(list);

    const character = characters.find(entry => entry.id === this.selectedCharacterId);
    if (!character) return;

    const updateCharacter = patch => {
      AdminSystem.setEntryOverride('characters', character.id, patch);
      this.renderCharacters(body);
    };

    const cardGrid = document.createElement('div');
    cardGrid.className = 'admin-grid-2';

    const profileCard = this.card(`❄️ ${character.name}`);
    const saveStatus = document.createElement('p');
    saveStatus.className = 'admin-config-hint';
    const unlocked = typeof CharacterSystem !== 'undefined' && CharacterSystem.isUnlocked(character);
    saveStatus.textContent = `ID fijo: ${character.id} · Estado en este guardado: ${unlocked ? 'desbloqueado' : 'bloqueado'}. Los usuarios/guardados no se modifican desde este módulo.`;
    profileCard.append(
      saveStatus,
      this.textRow('Nombre visible', character.name, value => {
        updateCharacter({ name: value });
      }),
      this.checkRow('Desbloqueado por defecto en guardados nuevos', Boolean(character.unlocked), value => {
        updateCharacter({ unlocked: value });
      }),
      this.selectRow('Rareza', character.rarity || '', [
        ['', 'Sin rareza'],
        ...Object.entries(RARITY).map(([key, rarity]) => [key, rarity.label]),
      ], value => {
        updateCharacter({ rarity: value || null });
      }),
      this.textRow('Condición de desbloqueo', character.unlockCondition || '', value => {
        updateCharacter({ unlockCondition: value });
      }),
      this.createImageEditor({
        currentSrc: character.src || '',
        fallbackIcon: character.active?.icon || '❄️',
        onSetSrc: value => {
          updateCharacter({ src: value || null });
        },
      }),
    );
    cardGrid.appendChild(profileCard);

    const jsonRow = (label, value, onSave) => {
      const row = document.createElement('div');
      row.className = 'admin-json-row';
      const editor = document.createElement('textarea');
      editor.className = 'admin-input admin-json-editor';
      editor.rows = 6;
      editor.spellcheck = false;
      editor.value = JSON.stringify(value === undefined ? null : value, null, 2);
      editor.setAttribute('aria-label', label);
      editor.addEventListener('change', () => {
        try {
          onSave(JSON.parse(editor.value));
        } catch {
          if (typeof UI !== 'undefined') UI.toast(`JSON inválido en ${label}.`, 'danger');
        }
      });
      const fieldLabel = document.createElement('label');
      fieldLabel.textContent = label;
      row.append(fieldLabel, editor);
      return row;
    };

    const passiveCard = this.card('✨ Habilidad pasiva');
    passiveCard.appendChild(jsonRow('Habilidad pasiva (JSON)', character.passive, value => {
      updateCharacter({ passive: value });
    }));
    cardGrid.appendChild(passiveCard);

    const activeCard = this.card('❤️ Habilidad activa');
    activeCard.appendChild(jsonRow('Habilidad activa (JSON)', character.active, value => {
      updateCharacter({ active: value });
    }));
    cardGrid.appendChild(activeCard);

    const priceCard = this.card('🪙 Precio');
    priceCard.appendChild(jsonRow('Precio (JSON)', character.price, value => {
      updateCharacter({ price: value });
    }));
    cardGrid.appendChild(priceCard);

    body.appendChild(cardGrid);

    const resetButton = document.createElement('button');
    resetButton.type = 'button';
    resetButton.className = 'btn small danger';
    resetButton.textContent = 'Restaurar este personaje';
    resetButton.addEventListener('click', () => {
      AdminSystem.resetEntry('characters', character.id);
      this.renderCharacters(body);
    });
    body.appendChild(resetButton);
  },

  renderUsers(body) {
    body.innerHTML = '';
    const card = this.card('👤 Usuarios');
    const note = document.createElement('p');
    note.className = 'admin-config-hint';
    note.textContent = 'Este juego no tiene un sistema de cuentas de usuario configurado. El progreso se guarda localmente en este navegador. Los personajes jugables se editan por separado en la pestaña Personajes.';
    card.appendChild(note);
    body.appendChild(card);
  },

  renderCodesAndSecurity(body) {
    body.innerHTML = '';
    const data = AdminSystem.getData();
    const codesCard = this.card('🎟️ Códigos de recompensa');

    const newCode = { code: '', label: 'Bono especial', rewardCoins: 200, rewardGems: 5, visibleInMenu: true };
    const newCodeInput = document.createElement('input');
    newCodeInput.className = 'admin-input';
    newCodeInput.placeholder = 'Nuevo código de recompensa (ej. HIELO2026)';
    const newCodeLabel = document.createElement('input');
    newCodeLabel.className = 'admin-input';
    newCodeLabel.placeholder = 'Descripción del código';
    const addCodeBtn = document.createElement('button');
    addCodeBtn.className = 'btn small gold';
    addCodeBtn.textContent = '➕ Agregar código de canje';
    addCodeBtn.addEventListener('click', () => {
      const res = AdminSystem.addRedeemCode({
        ...newCode,
        code: newCodeInput.value,
        label: newCodeLabel.value || 'Recompensa',
      });
      if (!res.ok) {
        if (typeof UI !== 'undefined') UI.toast(res.reason, 'danger');
        return;
      }
      this.refreshMenuRedeemViewer();
      this.renderCodesAndSecurity(body);
      if (typeof UI !== 'undefined') UI.toast('🎟️ Código de canje agregado', 'gold');
    });

    codesCard.append(
      newCodeInput,
      newCodeLabel,
      this.numRow('Monedas recompensa', newCode.rewardCoins, v => { newCode.rewardCoins = Math.max(0, Math.round(v)); }, { step: 25, min: 0 }),
      this.numRow('Gemas recompensa', newCode.rewardGems, v => { newCode.rewardGems = Math.max(0, Math.round(v)); }, { step: 1, min: 0 }),
      this.checkRow('Visible en "👁️ Ver código" del menú', newCode.visibleInMenu, v => { newCode.visibleInMenu = v; }),
      addCodeBtn,
    );

    (data.redeemCodes || []).forEach(c => {
      const row = document.createElement('div');
      row.className = 'admin-code-row';
      row.innerHTML = `<span><strong>${AdminSystem.escapeHtml(c.code)}</strong> · ${AdminSystem.escapeHtml(c.label)} (+${c.rewardCoins} ◆, +${c.rewardGems} ✦) ${c.visibleInMenu ? '👁️' : '🙈'}</span>`;
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn small danger';
      del.textContent = 'Eliminar';
      del.addEventListener('click', () => {
        AdminSystem.deleteRedeemCode(c.code);
        this.refreshMenuRedeemViewer();
        this.renderCodesAndSecurity(body);
      });
      row.appendChild(del);
      codesCard.appendChild(row);
    });

    const resetRedeemedBtn = document.createElement('button');
    resetRedeemedBtn.className = 'btn small';
    resetRedeemedBtn.textContent = '↺ Resetear historial de códigos canjeados';
    resetRedeemedBtn.addEventListener('click', () => {
      AdminSystem.clearRedeemedHistory();
      this.refreshMenuRedeemViewer();
      if (typeof UI !== 'undefined') UI.toast('Historial de canjes reiniciado', 'gold');
    });
    codesCard.appendChild(resetRedeemedBtn);
    body.appendChild(codesCard);

    const secCard = this.card('🔐 Seguridad del panel');
    const curInput = document.createElement('input');
    curInput.type = 'password';
    curInput.className = 'admin-input';
    curInput.placeholder = 'PIN actual';
    const newInput = document.createElement('input');
    newInput.type = 'password';
    newInput.className = 'admin-input';
    newInput.placeholder = 'Nuevo PIN (4-24 caracteres)';
    const changeBtn = document.createElement('button');
    changeBtn.className = 'btn small gold';
    changeBtn.textContent = '🔑 Actualizar PIN';
    changeBtn.addEventListener('click', () => {
      const res = AdminSystem.changePin(curInput.value, newInput.value);
      if (!res.ok) {
        if (typeof UI !== 'undefined') UI.toast(res.reason, 'danger');
        return;
      }
      curInput.value = '';
      newInput.value = '';
      if (typeof UI !== 'undefined') UI.toast('🔑 PIN de Admin actualizado', 'gold');
    });

    secCard.append(curInput, newInput, changeBtn);
    body.appendChild(secCard);
  },
};

if (typeof window !== 'undefined') {
  window.AdminSystem = AdminSystem;
  window.AdminPanel = AdminPanel;
  window.addEventListener('load', () => AdminPanel.init());
}
