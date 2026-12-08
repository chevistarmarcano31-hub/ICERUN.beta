/* ===== config.js ===== */
'use strict';

const CFG = {
  W: 960, H: 640,
  WALL: 30, DOOR_W: 80,
  PLAYER: {
    size: 16, hp: 100, speed: 3.2, atk: 10, def: 0,
    atkSpeed: 300, crit: 0.05, range: 320, invulnTime: 500,
    dashDistance: 140, dashCooldown: 1800, dashDuration: 180,
  },
  BASIC: { speed: 10, life: 900, size: 5, cooldown: 500, damageMul: 1.0 },
  MELEE: {
    range: 82, arc: Math.PI * 0.6, cooldown: 400, activeTime: 220,
    damageMul: 2.0, knockback: 26,
  },
  BLOCK: {
    cooldown: 500, activeTime: 360, damageReduction: 0.85,
  },
  LONG: {
    speed: 5.5, life: 1800, size: 22, cooldown: 3500,
    damageMul: 4.0, slowDuration: 2500, explodeRadius: 120, explodeDamageMul: 2.5,
  },
  ENEMY: { hp: 12, speed: 1.2, damage: 6, size: 14 },
  MAX_FLOORS: 10,
  COOP_MAX_FLOORS: 12,
  ENDLESS_UNLOCK: 5,
};
