/* ===== utils.js ===== */
'use strict';

const Utils = {
  clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  },
  
  lerp(a, b, t) {
    return a + (b - a) * t;
  },
  
  distance(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  },
  
  angleBetween(x1, y1, x2, y2) {
    return Math.atan2(y2 - y1, x2 - x1);
  },
  
  randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  },
  
  randomFloat(min, max) {
    return Math.random() * (max - min) + min;
  },
  
  chance(probability) {
    return Math.random() < probability;
  },
  
  weightedRandom(items) {
    const total = items.reduce((sum, item) => sum + item.weight, 0);
    let random = Math.random() * total;
    
    for (const item of items) {
      if (random < item.weight) return item;
      random -= item.weight;
    }
    
    return items[items.length - 1];
  }
};
