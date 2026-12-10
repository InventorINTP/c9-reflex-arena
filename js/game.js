/*! C9 Draft & Reflex Arena — game engine (canvas). MIT License. */
(function () {
  'use strict';
  const Core = window.C9Core, FX = window.C9FX, A = window.C9Audio;
  const CFG = Core.CONFIG, TAU = Math.PI * 2;
  const COL = { blue: '#00AEEF', cyan: '#5fe0ff', white: '#eaf8ff', gold: '#ffd84a', danger: '#ff3b5c', green: '#3dffa0', gray: '#7f93a6' };
  const clamp = Core.clamp;
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignore */ } };

  const Game = {
    canvas: null, ctx: null, stage: null, W: 960, H: 540, dpr: 1, bg: null,
    S: null, hooks: {}, last: 0, paused: false, idleT: 0, idleSpawn: 0, duration: CFG.DURATION,
    ptr: { x: 480, y: 270 },

    /* ---------------- setup ---------------- */
    init: function (canvas, hooks) {
      this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.stage = canvas.parentElement; this.hooks = hooks || {};
      canvas.style.touchAction = 'none';
      canvas.addEventListener('contextmenu', e => e.preventDefault());
      canvas.addEventListener('pointermove', e => this.onMove(e));
      canvas.addEventListener('pointerdown', e => { this.onMove(e); this.onDown(); e.preventDefault(); });
      window.addEventListener('resize', () => this.fit());
      this.setLayout(window.innerWidth / window.innerHeight < 0.9);
      requestAnimationFrame(ts => { this.last = ts; this.loop(ts); });
    },
    setLayout: function (portrait) {
      this.W = portrait ? 540 : 960; this.H = portrait ? 960 : 540;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.W * this.dpr); this.canvas.height = Math.round(this.H * this.dpr);
      this.ptr = { x: this.W / 2, y: this.H / 2 };
      this.buildBg(); this.fit();
    },
    fit: function () {
      const sc = Math.min(window.innerWidth / this.W, window.innerHeight / this.H);
      this.stage.style.width = Math.floor(this.W * sc) + 'px';
      this.stage.style.height = Math.floor(this.H * sc) + 'px';
      this.stage.style.setProperty('--u', (sc).toFixed(4)); // 1 logical px in CSS px (HUD scales with it)
      this.stage.classList.toggle('portrait', this.H > this.W);
    },
    buildBg: function () {
      const c = document.createElement('canvas'); c.width = this.canvas.width; c.height = this.canvas.height;
      const g = c.getContext('2d'); g.scale(this.dpr, this.dpr);
      const W = this.W, H = this.H;
      const rg = g.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H / 2, Math.max(W, H) * 0.75);
      rg.addColorStop(0, '#0a2a47'); rg.addColorStop(0.55, '#061726'); rg.addColorStop(1, '#02060d');
      g.fillStyle = rg; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(0,174,239,0.10)'; g.lineWidth = 1;
      for (let x = 0; x <= W; x += 48) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); g.stroke(); }
      for (let y = 0; y <= H; y += 48) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke(); }
      // lane glow
      const lg = g.createLinearGradient(0, H * 0.3, 0, H * 0.7);
      lg.addColorStop(0, 'rgba(0,174,239,0)'); lg.addColorStop(0.5, 'rgba(0,174,239,0.07)'); lg.addColorStop(1, 'rgba(0,174,239,0)');
      g.fillStyle = lg; g.fillRect(0, H * 0.3, W, H * 0.4);
      // frame
      g.strokeStyle = 'rgba(0,174,239,0.55)'; g.lineWidth = 3; g.shadowColor = COL.blue; g.shadowBlur = 18;
      g.strokeRect(2, 2, W - 4, H - 4);
      this.bg = c;
    },

    /* ---------------- run lifecycle ---------------- */
    begin: function (o) {
      const perk = Core.perkById(o.perkId);
      const mods = Object.assign({ range: 1, speed: 1, telegraph: 1, execute: CFG.EXEC_HP, shield: 0, scoreMul: 1, drain: 1, decisionTime: 0 }, perk.mods);
      this.duration = o.duration || CFG.DURATION;
      FX.reset();
      this.paused = false;
      this.S = {
        seed: o.seed, perk: perk, mods: mods, t: 0, live: false, ended: false,
        score: 0, combo: 0, maxCombo: 0, shield: mods.shield,
        rngW: Core.mulberry32(Core.hashSeed(o.seed + ':world')),
        scenarios: Core.makeScenarios(Core.mulberry32(Core.hashSeed(o.seed + ':scen'))),
        decisionIdx: 0, decision: null,
        creeps: [], zones: [], nextCreep: 0.8, nextZone: 2.5, nextId: 1,
        avatar: { x: this.W / 2, y: this.H / 2, stun: 0, trail: [] },
        ptr: { x: this.ptr.x, y: this.ptr.y },
        stats: Core.emptyStats()
      };
      this.S.avatar.x = this.S.ptr.x; this.S.avatar.y = this.S.ptr.y;
    },
    go: function () { if (this.S) this.S.live = true; },
    stop: function () { this.S = null; this.paused = false; FX.reset(); },
    setPaused: function (p) { this.paused = !!p; },

    finish: function () {
      const S = this.S; if (!S || S.ended) return;
      if (S.decision) this.resolveDecision(null);
      S.ended = true; S.live = false;
      S.stats.maxCombo = S.maxCombo; S.stats.score = S.score;
      FX.flash(COL.blue, 0.5, 0.5); FX.shake(8, 0.3);
      if (this.hooks.onEnd) this.hooks.onEnd({ stats: S.stats, score: S.score, perkId: S.perk.id, seed: S.seed, duration: this.duration });
    },

    /* ---------------- input ---------------- */
    onMove: function (e) {
      const r = this.canvas.getBoundingClientRect();
      const x = clamp((e.clientX - r.left) / r.width * this.W, 0, this.W);
      const y = clamp((e.clientY - r.top) / r.height * this.H, 0, this.H);
      this.ptr.x = x; this.ptr.y = y;
      if (this.S) { this.S.ptr.x = x; this.S.ptr.y = y; }
    },
    onDown: function () {
      const S = this.S;
      if (!S || !S.live || S.ended || this.paused) return;
      this.attack(S.ptr.x, S.ptr.y);
    },
    mult: function () { return 1 + Math.min(12, Math.floor(this.S.combo / 5)) * 0.25; },

    attack: function (px, py) {
      const S = this.S, st = S.stats;
      let target = null;
      for (const c of S.creeps) {
        if (dist(c.x, c.y, px, py) <= c.r + 18 && (!target || c.hp < target.hp)) target = c;
      }
      if (!target) { FX.ring(px, py, COL.gray, 22, 0.18); return; }
      const a = S.avatar, range = CFG.RANGE * S.mods.range;
      if (dist(target.x, target.y, a.x, a.y) > range + target.r) {
        FX.float(target.x, target.y - 34, 'OUT OF RANGE', COL.gray, 16); A.sfx.range(); return;
      }
      if (target.hp <= S.mods.execute) {
        const perfect = target.hp <= CFG.PERFECT_HP;
        st[perfect ? 'perfect' : 'good']++;
        st.reacts.push(target.windowAt != null ? (S.t - target.windowAt) * 1000 : 0);
        S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo);
        const gain = Math.round((perfect ? 150 : 100) * this.mult() * S.mods.scoreMul);
        S.score += gain;
        S.creeps.splice(S.creeps.indexOf(target), 1);
        FX.burst(target.x, target.y, perfect ? COL.gold : COL.cyan, perfect ? 28 : 16, perfect ? 340 : 230);
        FX.ring(target.x, target.y, perfect ? COL.gold : COL.cyan, perfect ? 70 : 48, 0.35);
        FX.float(target.x, target.y - 30, (perfect ? 'PERFECT +' : '+') + gain, perfect ? COL.gold : COL.cyan, perfect ? 26 : 21);
        FX.shake(perfect ? 5 : 2.5, 0.12); FX.freeze(perfect ? 55 : 28);
        perfect ? A.sfx.perfect() : A.sfx.good();
        buzz(perfect ? 22 : 12);
        if (S.combo % 5 === 0) {
          A.sfx.combo(S.combo);
          FX.flash(COL.blue, 0.28, 0.25);
          FX.float(this.W / 2, this.H * 0.28, 'COMBO x' + S.combo + '  ·  ×' + this.mult().toFixed(2), COL.blue, 30);
          FX.ring(this.W / 2, this.H / 2, COL.blue, Math.max(this.W, this.H) * 0.5, 0.6);
        }
      } else {
        st.early++; S.combo = 0; S.score = Math.max(0, S.score - 25);
        target.hp = Math.min(target.max, target.hp + 10);
        FX.float(target.x, target.y - 30, 'TOO EARLY', COL.danger, 20);
        FX.burst(target.x, target.y, COL.danger, 8, 120);
        FX.shake(2, 0.1); A.sfx.early();
      }
    },

    /* ---------------- decisions ---------------- */
    answer: function (choice) { if (this.S && this.S.decision && !this.paused) this.resolveDecision(choice); },
    openDecision: function () {
      const S = this.S, sc = S.scenarios[S.decisionIdx];
      S.decision = { sc: sc, t: 0, dur: CFG.DECISION_WINDOW + S.mods.decisionTime / 1000, idx: S.decisionIdx };
      A.sfx.decisionOpen();
      if (this.hooks.onDecision) this.hooks.onDecision(sc, S.decision.dur, S.decisionIdx, S.scenarios.length);
    },
    resolveDecision: function (choice) {
      const S = this.S, d = S.decision; if (!d) return;
      const r = Core.evaluateCall(d.sc, choice);
      const ms = choice ? d.t * 1000 : null;
      S.stats.decisions.push({ grade: r.grade, ms: ms, choice: choice, best: r.best });
      let delta = 0;
      if (r.grade === 'best') { delta = Math.round(300 * S.mods.scoreMul); A.sfx.correct(); FX.flash(COL.green, 0.2, 0.25); }
      else if (r.grade === 'ok') { delta = Math.round(120 * S.mods.scoreMul); A.sfx.okcall(); }
      else { delta = -100; A.sfx.wrong(); FX.flash(COL.danger, 0.18, 0.2); }
      S.score = Math.max(0, S.score + delta);
      FX.float(this.W / 2, this.H * 0.42, (r.grade === 'best' ? 'BEST CALL +' : r.grade === 'ok' ? 'OK CALL +' : choice ? 'WRONG CALL ' : 'NO CALL ') + delta, r.grade === 'best' ? COL.green : r.grade === 'ok' ? COL.gold : COL.danger, 28);
      S.decision = null; S.decisionIdx++;
      if (this.hooks.onDecisionResult) this.hooks.onDecisionResult({ grade: r.grade, best: r.best, choice: choice, delta: delta });
    },

    /* ---------------- spawning ---------------- */
    spawnCreep: function (d) {
      const S = this.S, rng = S.rngW, W = this.W, H = this.H;
      let x = 0, y = 0;
      for (let tries = 0; tries < 8; tries++) {
        x = 70 + rng() * (W - 140); y = 100 + rng() * (H - 250);
        if (S.creeps.every(c => dist(c.x, c.y, x, y) > 70)) break;
      }
      const ang = rng() * TAU, spd = 14 + rng() * 22;
      S.creeps.push({
        id: S.nextId++, x: x, y: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: 20,
        hp: 100, max: 100, drain: (36 + 30 * d) * S.mods.drain * (0.85 + rng() * 0.3),
        age: 0, appear: 0.35, windowAt: null, rot: rng() * TAU
      });
    },
    spawnZone: function (d) {
      const S = this.S, rng = S.rngW, a = S.avatar, W = this.W, H = this.H;
      const tele = lerp(1.15, 0.7, d) * S.mods.telegraph;
      const kind = rng(), aimed = rng() < 0.7;
      let z;
      if (kind < 0.55) {
        const r = 62 + rng() * 34;
        const rx = 80 + rng() * (W - 160), ry = 100 + rng() * (H - 220);
        z = { type: 'circle', r: r, x: clamp(aimed ? a.x + (rng() - 0.5) * 50 : rx, r * 0.5, W - r * 0.5), y: clamp(aimed ? a.y + (rng() - 0.5) * 50 : ry, r * 0.5, H - r * 0.5), tele: tele };
      } else if (kind < 0.78) {
        z = { type: 'beamH', w: 60 + rng() * 20, y: aimed ? a.y + (rng() - 0.5) * 30 : 100 + rng() * (H - 220), x: 0, tele: tele * 1.15 };
      } else {
        z = { type: 'beamV', w: 60 + rng() * 20, x: aimed ? a.x + (rng() - 0.5) * 30 : 60 + rng() * (W - 120), y: 0, tele: tele * 1.15 };
      }
      z.t = 0; z.state = 'warn'; z.threat = this.inside(z, a.x, a.y);
      S.zones.push(z);
      A.sfx.zoneWarn();
    },
    inside: function (z, x, y) {
      if (z.type === 'circle') return dist(x, y, z.x, z.y) < z.r;
      if (z.type === 'beamH') return Math.abs(y - z.y) < z.w / 2;
      return Math.abs(x - z.x) < z.w / 2;
    },
    edgeDist: function (z, x, y) {
      if (z.type === 'circle') return Math.abs(dist(x, y, z.x, z.y) - z.r);
      if (z.type === 'beamH') return Math.abs(Math.abs(y - z.y) - z.w / 2);
      return Math.abs(Math.abs(x - z.x) - z.w / 2);
    },
    blast: function (z) {
      const S = this.S, a = S.avatar, st = S.stats;
      const inside = this.inside(z, a.x, a.y);
      if (inside) z.threat = true;
      A.sfx.blast(); FX.shake(3, 0.12);
      if (z.type === 'circle') { FX.ring(z.x, z.y, COL.danger, z.r * 1.1, 0.3); FX.burst(z.x, z.y, COL.danger, 10, 200); }
      if (!z.threat) return;
      st.threats++;
      if (inside) {
        if (S.shield > 0) {
          S.shield--; st.shieldUsed++;
          FX.float(a.x, a.y - 40, 'AEGIS!', COL.cyan, 24); FX.ring(a.x, a.y, COL.cyan, 60, 0.4); A.sfx.shield();
        } else {
          st.zonesHit++; S.combo = 0; S.score = Math.max(0, S.score - 150); a.stun = 0.5;
          FX.float(a.x, a.y - 40, 'HIT  -150', COL.danger, 26); FX.burst(a.x, a.y, COL.danger, 24, 280);
          FX.flash(COL.danger, 0.35, 0.3); FX.shake(10, 0.3); FX.freeze(70); A.sfx.hurt(); buzz([40, 30, 40]);
        }
      } else {
        st.dodges++;
        const close = this.edgeDist(z, a.x, a.y) < 22;
        const gain = Math.round((close ? 120 : 60) * S.mods.scoreMul);
        S.score += gain;
        if (close) { st.closeCalls++; FX.float(a.x, a.y - 40, 'CLOSE CALL +' + gain, COL.gold, 24); FX.ring(a.x, a.y, COL.gold, 50, 0.35); A.sfx.close(); }
        else { FX.float(a.x, a.y - 40, 'DODGE +' + gain, COL.cyan, 20); A.sfx.dodge(); }
      }
    },

    /* ---------------- per-frame ---------------- */
    loop: function (ts) {
      const dt = Math.min(0.05, (ts - this.last) / 1000); this.last = ts;
      this.tick(dt); this.render();
      requestAnimationFrame(t => this.loop(t));
    },
    tick: function (dt) {
      if (this.paused) return;
      const S = this.S;
      if (!S) {
        this.idleT += dt; this.idleSpawn -= dt;
        if (this.idleSpawn <= 0) {
          this.idleSpawn = 0.22;
          FX.burst(Math.random() * this.W, Math.random() * this.H, Math.random() < 0.5 ? COL.blue : COL.cyan, 2, 40, 1.6);
        }
        FX.update(dt); return;
      }
      if (FX.freezeT > 0) { FX.freezeT -= dt; FX.update(dt * 0.2); return; }
      this.moveAvatar(dt);
      if (S.live && !S.ended) this.step(dt);
      FX.update(dt);
    },
    moveAvatar: function (dt) {
      const S = this.S, a = S.avatar;
      const speed = CFG.SPEED * S.mods.speed * (a.stun > 0 ? 0.35 : 1);
      if (a.stun > 0) a.stun -= dt;
      const dx = S.ptr.x - a.x, dy = S.ptr.y - a.y, d = Math.hypot(dx, dy), stp = speed * dt;
      if (d <= stp) { a.x = S.ptr.x; a.y = S.ptr.y; } else { a.x += dx / d * stp; a.y += dy / d * stp; }
      a.trail.push({ x: a.x, y: a.y }); if (a.trail.length > 12) a.trail.shift();
    },
    step: function (dt) {
      const S = this.S, st = S.stats, d = clamp(S.t / this.duration, 0, 1), W = this.W, H = this.H;
      S.t += dt;
      A.setIntensity(d);

      S.nextCreep -= dt;
      if (S.nextCreep <= 0) { if (S.creeps.length < CFG.MAX_CREEPS) this.spawnCreep(d); S.nextCreep += lerp(1.0, 0.55, d); }
      S.nextZone -= dt;
      if (S.nextZone <= 0) { this.spawnZone(d); S.nextZone += lerp(2.5, 1.3, d); }

      // decisions (scaled if a shorter dev duration is used)
      if (!S.decision && S.decisionIdx < S.scenarios.length && S.t >= CFG.DECISION_AT[S.decisionIdx] * this.duration / CFG.DURATION) this.openDecision();
      if (S.decision) { S.decision.t += dt; if (S.decision.t >= S.decision.dur) this.resolveDecision(null); }

      // creeps
      for (let i = S.creeps.length - 1; i >= 0; i--) {
        const c = S.creeps[i];
        c.age += dt; c.rot += dt * 0.8;
        c.x += c.vx * dt; c.y += c.vy * dt;
        if (c.x < 50 || c.x > W - 50) c.vx *= -1;
        if (c.y < 90 || c.y > H - 140) c.vy *= -1;
        c.x = clamp(c.x, 50, W - 50); c.y = clamp(c.y, 90, H - 140);
        if (c.age >= c.appear) c.hp -= c.drain * dt;
        if (c.hp <= S.mods.execute && c.windowAt == null) c.windowAt = S.t;
        if (c.hp <= 0) {
          st.missed++; S.combo = 0; S.creeps.splice(i, 1);
          FX.float(c.x, c.y - 24, 'MISS', COL.gray, 20); FX.burst(c.x, c.y, COL.gray, 10, 90); A.sfx.miss();
        }
      }
      // zones
      for (let i = S.zones.length - 1; i >= 0; i--) {
        const z = S.zones[i];
        z.t += dt;
        if (z.state === 'warn') {
          if (!z.threat && this.inside(z, S.avatar.x, S.avatar.y)) z.threat = true;
          if (z.t >= z.tele) { z.state = 'blast'; z.t = 0; this.blast(z); }
        } else if (z.t >= 0.25) S.zones.splice(i, 1);
      }

      if (this.hooks.onHud) this.hooks.onHud({
        remaining: Math.max(0, this.duration - S.t), ratio: clamp(1 - S.t / this.duration, 0, 1),
        score: S.score, combo: S.combo, mult: this.mult(),
        decRatio: S.decision ? clamp(1 - S.decision.t / S.decision.dur, 0, 1) : null
      });
      if (S.t >= this.duration) this.finish();
    },

    /* ---------------- rendering ---------------- */
    render: function () {
      const ctx = this.ctx, W = this.W, H = this.H, S = this.S;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(this.bg, 0, 0, W, H);
      // moving scan line
      const t = S ? S.t : this.idleT;
      ctx.fillStyle = 'rgba(0,174,239,0.05)'; ctx.fillRect(0, (t * 90) % H, W, 3);

      const off = FX.shakeOffset();
      ctx.save(); ctx.translate(off.x, off.y);
      if (S) {
        for (const z of S.zones) this.drawZone(z);
        for (const c of S.creeps) this.drawCreep(c);
        this.drawAvatar();
      }
      FX.drawWorld(ctx);
      ctx.restore();
      FX.drawFlash(ctx, W, H);
      if (S && !S.ended) this.drawReticle();
    },
    drawZone: function (z) {
      const ctx = this.ctx, W = this.W, H = this.H, warn = z.state === 'warn';
      const p = warn ? clamp(z.t / z.tele, 0, 1) : 1, bk = warn ? 0 : 1 - z.t / 0.25;
      ctx.save();
      const path = (scale) => {
        ctx.beginPath();
        if (z.type === 'circle') ctx.arc(z.x, z.y, z.r * scale, 0, TAU);
        else if (z.type === 'beamH') ctx.rect(0, z.y - z.w / 2 * scale, W, z.w * scale);
        else ctx.rect(z.x - z.w / 2 * scale, 0, z.w * scale, H);
      };
      if (warn) {
        path(1); ctx.fillStyle = 'rgba(255,59,92,' + (0.07 + 0.08 * p) + ')'; ctx.fill();
        ctx.setLineDash([10, 8]); ctx.lineDashOffset = -z.t * 60;
        ctx.strokeStyle = COL.danger; ctx.lineWidth = 2.5; ctx.shadowColor = COL.danger; ctx.shadowBlur = 12; ctx.stroke();
        ctx.setLineDash([]); path(p); ctx.fillStyle = 'rgba(255,59,92,' + (0.16 + 0.24 * p) + ')'; ctx.fill();
      } else {
        path(1); ctx.fillStyle = 'rgba(190,240,255,' + (0.85 * bk) + ')'; ctx.shadowColor = COL.cyan; ctx.shadowBlur = 30; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,' + bk + ')'; ctx.lineWidth = 3; ctx.stroke();
      }
      ctx.restore();
    },
    drawCreep: function (c) {
      const ctx = this.ctx, S = this.S, k = Math.min(1, c.age / c.appear), ready = c.hp <= S.mods.execute;
      const inRange = dist(c.x, c.y, S.avatar.x, S.avatar.y) <= CFG.RANGE * S.mods.range + c.r;
      const pulse = 0.5 + 0.5 * Math.sin(S.t * 14);
      ctx.save();
      ctx.translate(c.x, c.y); ctx.scale(k, k);
      ctx.shadowColor = ready ? COL.gold : COL.blue; ctx.shadowBlur = ready ? 20 + 10 * pulse : 12;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = c.rot + i * TAU / 6; ctx.lineTo(Math.cos(a) * c.r, Math.sin(a) * c.r); }
      ctx.closePath();
      const g = ctx.createRadialGradient(0, -4, 2, 0, 0, c.r);
      if (ready) { g.addColorStop(0, '#fffbe0'); g.addColorStop(1, '#ffb52e'); } else { g.addColorStop(0, '#9fe9ff'); g.addColorStop(1, '#0a7fbf'); }
      ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = ready ? '#fff2a8' : '#bff3ff'; ctx.stroke();
      ctx.shadowBlur = 0;
      if (ready && inRange) {
        ctx.strokeStyle = 'rgba(255,216,74,' + (0.5 + 0.5 * pulse) + ')'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, c.r + 9 + 3 * pulse, 0, TAU); ctx.stroke();
      }
      // hp bar + execute notch
      const bw = 48, bx = -bw / 2, by = -c.r - 16;
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 8);
      ctx.fillStyle = ready ? COL.gold : COL.blue; ctx.fillRect(bx, by, bw * clamp(c.hp / c.max, 0, 1), 6);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(bx + bw * S.mods.execute / c.max - 1, by - 3, 2, 12);
      ctx.restore();
    },
    drawAvatar: function () {
      const ctx = this.ctx, S = this.S, a = S.avatar, range = CFG.RANGE * S.mods.range;
      ctx.save();
      // range ring
      ctx.setLineDash([6, 10]); ctx.lineDashOffset = -S.t * 20;
      ctx.strokeStyle = 'rgba(95,224,255,0.30)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(a.x, a.y, range, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      // trail
      for (let i = 0; i < a.trail.length; i++) {
        const p = a.trail[i], k = i / a.trail.length;
        ctx.fillStyle = 'rgba(0,174,239,' + (0.25 * k) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, CFG.AVATAR_R * k, 0, TAU); ctx.fill();
      }
      const stun = a.stun > 0;
      ctx.shadowColor = stun ? COL.danger : COL.blue; ctx.shadowBlur = 22;
      ctx.fillStyle = stun ? '#ff8aa0' : COL.blue;
      ctx.beginPath(); ctx.arc(a.x, a.y, CFG.AVATAR_R, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = '#eaf8ff';
      ctx.beginPath(); ctx.arc(a.x, a.y, 5, 0, TAU); ctx.fill();
      if (S.shield > 0) { ctx.strokeStyle = COL.cyan; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(a.x, a.y, CFG.AVATAR_R + 6, 0, TAU); ctx.stroke(); }
      ctx.restore();
    },
    drawReticle: function () {
      const ctx = this.ctx, p = this.S.ptr;
      ctx.save(); ctx.strokeStyle = 'rgba(234,248,255,0.9)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p.x - 15, p.y); ctx.lineTo(p.x - 5, p.y); ctx.moveTo(p.x + 5, p.y); ctx.lineTo(p.x + 15, p.y);
      ctx.moveTo(p.x, p.y - 15); ctx.lineTo(p.x, p.y - 5); ctx.moveTo(p.x, p.y + 5); ctx.lineTo(p.x, p.y + 15); ctx.stroke();
      ctx.restore();
    }
  };

  window.C9Game = Game;
})();
