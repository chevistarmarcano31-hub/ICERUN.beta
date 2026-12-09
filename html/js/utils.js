'use strict';

const Util = {
  clamp: (value, min, max) => Math.max(min, Math.min(max, value)),
  dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  rand: (min, max) => Math.random() * (max - min) + min,
  randInt: (min, max) => Math.floor(Math.random() * (max - min + 1)) + min,
  pick: items => items[Math.floor(Math.random() * items.length)],
  weightedPick(items, weights) {
    let remainingWeight = weights.reduce((sum, weight) => sum + weight, 0);
    let random = Math.random() * remainingWeight;
    for (let index = 0; index < items.length; index += 1) {
      random -= weights[index];
      if (random <= 0) return items[index];
    }
    return items[items.length - 1];
  },
  circleCollide: (a, b, radiusA, radiusB) =>
    (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < (radiusA + radiusB) ** 2,
  pointInRect: (x, y, rect) =>
    x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h,
  shuffle(items) {
    for (let index = items.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
    }
    return items;
  },
  rectsOverlap: (a, b) =>
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y,
};

const Fx = {
  _rgba: new Map(),
  _glow: new Map(),

  color(hex, alpha) {
    const key = `${hex}|${alpha}`;
    if (this._rgba.has(key)) return this._rgba.get(key);

    let red = 255;
    let green = 255;
    let blue = 255;
    if (typeof hex === 'string' && hex.startsWith('#')) {
      const value = hex.slice(1);
      if (value.length === 3) {
        red = parseInt(value[0] + value[0], 16);
        green = parseInt(value[1] + value[1], 16);
        blue = parseInt(value[2] + value[2], 16);
      } else if (value.length >= 6) {
        red = parseInt(value.slice(0, 2), 16);
        green = parseInt(value.slice(2, 4), 16);
        blue = parseInt(value.slice(4, 6), 16);
      }
    }
    const color = `rgba(${red},${green},${blue},${alpha})`;
    this._rgba.set(key, color);
    return color;
  },

  glow(ctx, hex, radius, alpha = 0.4, inner = 2) {
    const key = `${hex}|${radius}|${alpha}|${inner}`;
    if (!this._glow.has(key)) {
      const gradient = ctx.createRadialGradient(0, 0, inner, 0, 0, radius);
      gradient.addColorStop(0, this.color(hex, alpha));
      gradient.addColorStop(1, this.color(hex, 0));
      this._glow.set(key, gradient);
    }
    return this._glow.get(key);
  },

  drawGlow(ctx, x, y, radius, hex, alpha = 0.4, inner = 2) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = this.glow(ctx, hex, radius, alpha, inner);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },
};
