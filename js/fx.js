/*! C9 Draft & Reflex Arena — juice: particles, rings, floating text, shake, flash, hit-stop. MIT License. */
(function () {
  'use strict';
  const TAU = Math.PI * 2;

  const FX = {
    parts: [], floats: [], rings: [], flashes: [],
    shakeT: 0, shakeDur: 0.001, shakeMag: 0, freezeT: 0,
    reduced: !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches),

    reset: function () {
      this.parts.length = 0; this.floats.length = 0; this.rings.length = 0; this.flashes.length = 0;
      this.shakeT = 0; this.freezeT = 0;
    },
    burst: function (x, y, color, n, speed, life) {
      if (this.reduced) n = Math.ceil(n * 0.4);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, s = speed * (0.35 + Math.random() * 0.85);
        const l = (life || 0.55) * (0.6 + Math.random() * 0.7);
        this.parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: l, max: l, size: 1.5 + Math.random() * 3, color: color });
      }
      if (this.parts.length > 600) this.parts.splice(0, this.parts.length - 600);
    },
    ring: function (x, y, color, maxR, life) {
      this.rings.push({ x: x, y: y, color: color, maxR: maxR || 60, t: 0, life: life || 0.4 });
    },
    float: function (x, y, text, color, size) {
      this.floats.push({ x: x, y: y, text: text, color: color || '#fff', size: size || 22, t: 0, life: 0.95 });
    },
    shake: function (mag, dur) {
      if (this.reduced) mag *= 0.25;
      if (mag >= this.shakeMag * (this.shakeT / this.shakeDur) || this.shakeT <= 0) {
        this.shakeMag = mag; this.shakeDur = dur || 0.15; this.shakeT = this.shakeDur;
      }
    },
    flash: function (color, alpha, dur) {
      if (this.reduced) alpha *= 0.35;
      this.flashes.push({ color: color, alpha: alpha, t: 0, life: dur || 0.2 });
    },
    freeze: function (ms) {
      if (this.reduced) return;
      this.freezeT = Math.max(this.freezeT, ms / 1000);
    },
    update: function (dt) {
      const drag = Math.pow(0.04, dt);
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        p.life -= dt;
        if (p.life <= 0) { this.parts.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= drag; p.vy *= drag;
      }
      for (let i = this.floats.length - 1; i >= 0; i--) {
        const f = this.floats[i];
        f.t += dt; f.y -= 46 * dt;
        if (f.t >= f.life) this.floats.splice(i, 1);
      }
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i]; r.t += dt;
        if (r.t >= r.life) this.rings.splice(i, 1);
      }
      for (let i = this.flashes.length - 1; i >= 0; i--) {
        const f = this.flashes[i]; f.t += dt;
        if (f.t >= f.life) this.flashes.splice(i, 1);
      }
      if (this.shakeT > 0) this.shakeT -= dt;
    },
    shakeOffset: function () {
      if (this.shakeT <= 0) return { x: 0, y: 0 };
      const k = this.shakeT / this.shakeDur, m = this.shakeMag * k;
      return { x: (Math.random() * 2 - 1) * m, y: (Math.random() * 2 - 1) * m };
    },
    drawWorld: function (ctx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const r of this.rings) {
        const k = r.t / r.life;
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = r.color; ctx.lineWidth = 3 * (1 - k) + 1;
        ctx.beginPath(); ctx.arc(r.x, r.y, r.maxR * (0.2 + 0.8 * k), 0, TAU); ctx.stroke();
      }
      for (const p of this.parts) {
        const k = p.life / p.max;
        ctx.globalAlpha = Math.max(0, k);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * k), 0, TAU); ctx.fill();
      }
      ctx.restore();
      ctx.save();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const f of this.floats) {
        const k = f.t / f.life;
        const pop = k < 0.12 ? 0.6 + (k / 0.12) * 0.55 : 1.15 - Math.min(0.15, (k - 0.12) * 0.3);
        ctx.globalAlpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
        ctx.font = '800 ' + Math.round(f.size * pop) + 'px Orbitron, "Segoe UI", system-ui, sans-serif';
        ctx.shadowColor = f.color; ctx.shadowBlur = 14;
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.restore();
    },
    drawFlash: function (ctx, W, H) {
      for (const f of this.flashes) {
        ctx.save();
        ctx.globalAlpha = f.alpha * (1 - f.t / f.life);
        ctx.fillStyle = f.color;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
    }
  };

  window.C9FX = FX;
})();
