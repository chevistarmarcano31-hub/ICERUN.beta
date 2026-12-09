'use strict';

const CHARACTERS_DB = [
  {
    id: 'mago-glacial',
    spriteId: 'default',
    name: 'Mago Glacial',
    src: null,
    unlocked: true,
    passive: null,
    active: null,
    unlockCondition: 'Disponible desde el inicio',
    rarity: null,
    price: null,
  },
  {
    id: 'tomas',
    spriteId: 'personaje-3',
    name: 'Tomás',
    src: 'player.customize/player.customize/personaje.3.png',
    unlocked: true,
    passive: null,
    active: {
      id: 'heal',
      name: 'Curación',
      icon: '❤️',
      description: 'Recupera 30% del HP máximo.',
      healPercent: 0.3,
      cooldownMs: 30000,
    },
    unlockCondition: 'Disponible desde el inicio',
    rarity: null,
    price: null,
  },
  ...Array.from({ length: 14 }, (_, index) => index + 1)
    .filter(number => number !== 3 && number !== 14)
    .map(number => {
      const rarity = number <= 4 ? 'common' : number <= 8 ? 'rare' : number <= 11 ? 'epic' : 'legend';
      const currency = rarity === 'legend' ? 'metaGems' : 'metaCoins';
      const basePrice = currency === 'metaGems' ? 5 : rarity === 'common' ? 120 : rarity === 'rare' ? 200 : 300;
      return {
        id: `personaje-${number}`,
        spriteId: `personaje-${number}`,
        name: `Personaje ${number}`,
        src: `player.customize/player.customize/personaje.${number}.png`,
        unlocked: false,
        passive: null,
        active: null,
        unlockCondition: 'Disponible en la Tienda Permanente',
        rarity,
        price: {
          currency,
          amount: Math.round(basePrice * RARITY[rarity].priceMul),
        },
      };
    }),
];

const CharacterSystem = {
  getById(id) {
    return CHARACTERS_DB.find(character => character.id === id) || null;
  },

  bySpriteId(spriteId) {
    return CHARACTERS_DB.find(character => character.spriteId === spriteId) || null;
  },

  defaultUnlockedIds() {
    return CHARACTERS_DB.filter(character => character.unlocked).map(character => character.id);
  },

  migrateProgress(stored, defaults) {
    const unlocked = new Set(defaults);
    if (Array.isArray(stored.charactersUnlocked)) {
      for (const id of stored.charactersUnlocked) {
        if (this.getById(id)) unlocked.add(id);
      }
    } else {
      const customization = stored.customization || {};
      for (const spriteId of [customization.sprite, customization.p1, customization.p2]) {
        const character = this.bySpriteId(spriteId);
        if (character) unlocked.add(character.id);
      }
    }
    const owned = new Set(unlocked);
    if (Array.isArray(stored.characterOwned)) {
      for (const id of stored.characterOwned) {
        if (this.getById(id)) {
          owned.add(id);
          unlocked.add(id);
        }
      }
    }
    return { unlocked: [...unlocked], owned: [...owned] };
  },

  isOwned(characterOrId) {
    const character = typeof characterOrId === 'string'
      ? this.getById(characterOrId)
      : characterOrId;
    if (!character) return false;
    if (typeof save === 'undefined') return character.unlocked;
    return Array.isArray(save.characterOwned) && save.characterOwned.includes(character.id);
  },

  isUnlocked(characterOrId) {
    const character = typeof characterOrId === 'string'
      ? this.getById(characterOrId)
      : characterOrId;
    if (!character) return false;
    if (typeof save === 'undefined') return character.unlocked;
    return Array.isArray(save.charactersUnlocked) && save.charactersUnlocked.includes(character.id);
  },

  activeAbility(spriteId) {
    return this.bySpriteId(spriteId)?.active || null;
  },
};
