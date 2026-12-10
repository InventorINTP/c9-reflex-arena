/*! C9 Draft & Reflex Arena — synthesized sound (WebAudio, zero audio files). MIT License. */
(function () {
  'use strict';
  let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem('c9arena.muted') === '1'; } catch (e) { /* ignore */ }

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.85; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.32; musicBus.connect(master);
    const len = ctx.sampleRate * 1;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }
  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume();
  }

  // o: { f, f2, type, dur, vol, delay, when, bus }
  function tone(o) {
    const c = ensure(); if (!c) return;
    const t0 = (o.when != null ? o.when : c.currentTime) + (o.delay || 0);
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f2), t0 + o.dur);
    const v = o.vol == null ? 0.2 : o.vol;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    osc.connect(g); g.connect(o.bus || sfxBus);
    osc.start(t0); osc.stop(t0 + o.dur + 0.03);
  }
  // o: { dur, vol, delay, when, filter: 'highpass'|'lowpass'|'bandpass', freq, bus }
  function noise(o) {
    const c = ensure(); if (!c) return;
    const t0 = (o.when != null ? o.when : c.currentTime) + (o.delay || 0);
    const src = c.createBufferSource(); src.buffer = noiseBuf;
    const f = c.createBiquadFilter(); f.type = o.filter || 'highpass'; f.frequency.value = o.freq || 2000;
    const g = c.createGain();
    g.gain.setValueAtTime(o.vol == null ? 0.2 : o.vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(f); f.connect(g); g.connect(o.bus || sfxBus);
    src.start(t0, Math.random() * 0.5); src.stop(t0 + o.dur + 0.03);
  }

  const sfx = {
    perfect() { tone({ f: 880, f2: 1760, type: 'triangle', dur: 0.14, vol: 0.28 }); tone({ f: 1320, f2: 2640, type: 'sine', dur: 0.2, vol: 0.2, delay: 0.04 }); noise({ dur: 0.12, vol: 0.2, freq: 5000 }); },
    good()    { tone({ f: 620, f2: 990, type: 'triangle', dur: 0.11, vol: 0.24 }); noise({ dur: 0.07, vol: 0.12, freq: 4000 }); },
    early()   { tone({ f: 230, f2: 150, type: 'sawtooth', dur: 0.13, vol: 0.16 }); },
    miss()    { tone({ f: 150, f2: 60, type: 'sawtooth', dur: 0.22, vol: 0.18 }); noise({ dur: 0.15, vol: 0.12, filter: 'lowpass', freq: 600 }); },
    range()   { tone({ f: 300, type: 'square', dur: 0.05, vol: 0.07 }); },
    zoneWarn(){ tone({ f: 420, f2: 640, type: 'sine', dur: 0.09, vol: 0.08 }); },
    blast()   { noise({ dur: 0.26, vol: 0.28, filter: 'lowpass', freq: 1100 }); tone({ f: 100, f2: 38, type: 'sine', dur: 0.3, vol: 0.34 }); },
    dodge()   { tone({ f: 520, f2: 1040, type: 'sine', dur: 0.13, vol: 0.2 }); },
    close()   { [880, 1175, 1568].forEach((f, i) => tone({ f: f, type: 'triangle', dur: 0.12, vol: 0.18, delay: i * 0.05 })); },
    hurt()    { tone({ f: 190, f2: 55, type: 'sawtooth', dur: 0.32, vol: 0.3 }); noise({ dur: 0.2, vol: 0.2, filter: 'lowpass', freq: 900 }); },
    shield()  { tone({ f: 700, f2: 300, type: 'triangle', dur: 0.2, vol: 0.2 }); },
    decisionOpen() { tone({ f: 520, type: 'square', dur: 0.06, vol: 0.1 }); tone({ f: 780, type: 'square', dur: 0.08, vol: 0.1, delay: 0.09 }); },
    correct() { [523, 659, 784, 1047].forEach((f, i) => tone({ f: f, type: 'triangle', dur: 0.14, vol: 0.2, delay: i * 0.06 })); },
    okcall()  { [523, 659].forEach((f, i) => tone({ f: f, type: 'triangle', dur: 0.12, vol: 0.16, delay: i * 0.07 })); },
    wrong()   { tone({ f: 210, f2: 120, type: 'square', dur: 0.26, vol: 0.16 }); },
    combo(n)  { const base = 440 * Math.pow(2, Math.min(n / 5, 12) / 12 * 2); [1, 1.25, 1.5, 2].forEach((m, i) => tone({ f: base * m, type: 'triangle', dur: 0.1, vol: 0.18, delay: i * 0.045 })); },
    tick()    { tone({ f: 760, type: 'square', dur: 0.09, vol: 0.14 }); },
    go()      { tone({ f: 1180, type: 'square', dur: 0.2, vol: 0.18 }); tone({ f: 1760, type: 'triangle', dur: 0.3, vol: 0.18, delay: 0.05 }); },
    end()     { tone({ f: 880, f2: 110, type: 'sawtooth', dur: 0.7, vol: 0.2 }); noise({ dur: 0.5, vol: 0.18, filter: 'lowpass', freq: 1500 }); },
    ui()      { tone({ f: 900, f2: 700, type: 'square', dur: 0.04, vol: 0.07 }); },
    pick()    { tone({ f: 660, f2: 1320, type: 'triangle', dur: 0.12, vol: 0.2 }); tone({ f: 990, f2: 1980, type: 'sine', dur: 0.16, vol: 0.14, delay: 0.05 }); },
    rank(r)   {
      const seq = r === 'S' ? [523, 659, 784, 1047, 1319] : r === 'A' ? [523, 659, 784, 1047] : r === 'B' ? [523, 659, 784] : [392, 330];
      seq.forEach((f, i) => tone({ f: f, type: 'triangle', dur: 0.2, vol: 0.2, delay: 0.15 + i * 0.09 }));
    }
  };

  /* ---------- tiny procedural music: kick / hat / bass / arp, intensity grows with time ---------- */
  const Music = { timer: null, next: 0, step: 0, intensity: 0, bpm: 132 };
  const ROOTS = [55, 55, 65.41, 49]; // A1 A1 C2 G1
  function playStep(step, when) {
    const s = step % 16, bar = Math.floor(step / 16) % 4, root = ROOTS[bar], I = Music.intensity;
    if (s % 4 === 0) tone({ f: 120, f2: 42, type: 'sine', dur: 0.16, vol: 0.5, when: when, bus: musicBus });
    if (s === 4 || s === 12) noise({ dur: 0.1, vol: 0.18, freq: 1800, filter: 'bandpass', when: when, bus: musicBus });
    if (s % 2 === 1) noise({ dur: 0.04, vol: 0.06 + 0.06 * I, freq: 7000, when: when, bus: musicBus });
    if ([0, 3, 6, 10, 12].indexOf(s) >= 0) tone({ f: root * (s === 10 ? 1.5 : 1), type: 'sawtooth', dur: 0.2, vol: 0.2, when: when, bus: musicBus });
    if (I > 0.35 && s % 2 === 0) {
      const notes = [1, 1.2, 1.5, 1.8, 2, 1.8, 1.5, 1.2];
      tone({ f: root * 4 * notes[(s / 2 + bar) % 8], type: 'square', dur: 0.1, vol: 0.05 + 0.05 * I, when: when, bus: musicBus });
    }
  }
  function schedule() {
    if (!ctx) return;
    const spb = 60 / Music.bpm / 4;
    while (Music.next < ctx.currentTime + 0.15) {
      playStep(Music.step, Music.next);
      Music.next += spb; Music.step = (Music.step + 1) % 64;
    }
  }
  function startMusic() {
    const c = ensure(); if (!c || Music.timer) return;
    Music.next = c.currentTime + 0.05; Music.step = 0; Music.intensity = 0;
    Music.timer = setInterval(schedule, 25);
  }
  function stopMusic() { if (Music.timer) { clearInterval(Music.timer); Music.timer = null; } }

  window.C9Audio = {
    unlock: unlock, sfx: sfx,
    startMusic: startMusic, stopMusic: stopMusic,
    setIntensity: function (v) { Music.intensity = Math.max(0, Math.min(1, v)); },
    isMuted: function () { return muted; },
    setMuted: function (m) {
      muted = !!m;
      try { localStorage.setItem('c9arena.muted', muted ? '1' : '0'); } catch (e) { /* ignore */ }
      if (master) master.gain.value = muted ? 0 : 0.85;
    }
  };
})();
