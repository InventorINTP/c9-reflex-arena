/*! C9 Draft & Reflex Arena — core logic (pure functions, no DOM). MIT License. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.C9Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const CONFIG = {
    DURATION: 60,          // seconds per run
    EXEC_HP: 30,           // creep can be last-hit at/below this HP
    PERFECT_HP: 12,        // "perfect" window
    RANGE: 190,            // attack range (logical px)
    SPEED: 560,            // avatar max speed (logical px / s)
    AVATAR_R: 14,
    DECISION_AT: [9, 22, 35, 48],
    DECISION_WINDOW: 4.5,  // seconds to make a call
    MAX_CREEPS: 5
  };

  /* ---------- seeded randomness ---------- */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashSeed(str) { // FNV-1a
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  const SEED_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function newSeedCode(rand) {
    rand = rand || Math.random;
    let s = '';
    for (let i = 0; i < 6; i++) s += SEED_ALPHABET[Math.floor(rand() * SEED_ALPHABET.length)];
    return s;
  }
  function sanitizeSeed(str) {
    if (!str) return null;
    const s = String(str).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    return s.length >= 4 ? s : null;
  }
  function shuffle(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ---------- draft perks ---------- */
  const PERKS = [
    { id: 'hawk',   name: 'HAWK RANGE',  icon: '🎯', desc: 'Attack range +45%.',                          mods: { range: 1.45 } },
    { id: 'boots',  name: 'SWIFT BOOTS', icon: '👟', desc: 'Move speed +30%.',                            mods: { speed: 1.3 } },
    { id: 'clock',  name: 'CLOCKWORK',   icon: '⏳', desc: 'Danger zones warn 25% longer.',               mods: { telegraph: 1.25 } },
    { id: 'edge',   name: 'WIDE EDGE',   icon: '🗡️', desc: 'Last-hit window opens at 40 HP (not 30).',    mods: { execute: 40 } },
    { id: 'aegis',  name: 'AEGIS CHARM', icon: '🛡️', desc: 'Ignore the first danger-zone hit.',           mods: { shield: 1 } },
    { id: 'rush',   name: 'GOLD RUSH',   icon: '💰', desc: 'Score +25%, but minions drain 20% faster.',   mods: { scoreMul: 1.25, drain: 1.2 } },
    { id: 'oracle', name: 'ORACLE LENS', icon: '🔮', desc: 'Calls give you +2 seconds to decide.',        mods: { decisionTime: 2000 } }
  ];
  function perkById(id) { return PERKS.find(p => p.id === id) || PERKS[0]; }
  function drawPerks(rng) { return shuffle(PERKS, rng).slice(0, 3); }

  /* ---------- macro calls ---------- */
  const CALLS = [
    { id: 'take',  label: 'TAKE OBJECTIVE' },
    { id: 'trade', label: 'TRADE ELSEWHERE' },
    { id: 'reset', label: 'RESET' }
  ];
  const OBJECTIVES = ['SKYWYRM', 'CUMULUS HERALD', 'NIMBUS CORE'];
  const OBJ_STATES = ['spawns in 5s', 'is UP right now', 'is being rotated to by the enemy'];

  function makeScenarios(rng, n) {
    n = n || CONFIG.DECISION_AT.length;
    const kinds = shuffle(['ahead', 'behind', 'even', 'edge'], rng);
    const out = [];
    for (let i = 0; i < n; i++) {
      const kind = kinds[i % kinds.length];
      let A, E;
      if (kind === 'ahead')       { E = 1 + Math.floor(rng() * 3); A = Math.min(5, E + 1 + Math.floor(rng() * 2)); }
      else if (kind === 'behind') { A = 1 + Math.floor(rng() * 2); E = Math.min(5, A + 2 + Math.floor(rng() * 2)); }
      else if (kind === 'even')   { A = E = 2 + Math.floor(rng() * 4); }
      else                        { E = 2 + Math.floor(rng() * 4); A = E - 1; }
      out.push({
        kind: kind, allies: A, enemies: E, ult: rng() < 0.5,
        objective: OBJECTIVES[Math.floor(rng() * OBJECTIVES.length)],
        state: OBJ_STATES[Math.floor(rng() * OBJ_STATES.length)]
      });
    }
    return out;
  }

  // Rule of thumb shown to the player on the title screen:
  //   ahead -> TAKE | even -> TAKE only with ults up, else TRADE | behind by 1 -> TRADE with ults, else RESET | behind 2+ -> RESET
  function bestCall(s) {
    const diff = s.allies - s.enemies;
    if (diff >= 1) return { best: 'take', ok: s.ult ? [] : ['trade'] };
    if (diff === 0) return s.ult ? { best: 'take', ok: ['trade'] } : { best: 'trade', ok: ['reset'] };
    if (diff === -1) return s.ult ? { best: 'trade', ok: ['reset'] } : { best: 'reset', ok: ['trade'] };
    return { best: 'reset', ok: [] };
  }
  function evaluateCall(s, choice) {
    const r = bestCall(s);
    let grade = 'bad';
    if (choice === r.best) grade = 'best';
    else if (r.ok.indexOf(choice) >= 0) grade = 'ok';
    return { grade: grade, best: r.best };
  }

  /* ---------- stats -> axes -> archetype ---------- */
  function emptyStats() {
    return {
      perfect: 0, good: 0, early: 0, missed: 0,
      threats: 0, zonesHit: 0, dodges: 0, closeCalls: 0, shieldUsed: 0,
      reacts: [], decisions: [], maxCombo: 0, score: 0
    };
  }

  const AXES = [
    { key: 'mech',      label: 'MECHANICS' },
    { key: 'awr',       label: 'AWARENESS' },
    { key: 'macro',     label: 'MACRO' },
    { key: 'tempo',     label: 'TEMPO' },
    { key: 'composure', label: 'COMPOSURE' }
  ];
  const WEIGHTS = { mech: 0.30, awr: 0.20, macro: 0.25, tempo: 0.15, composure: 0.10 };
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;

  function computeAxes(st) {
    const resolved = st.perfect + st.good + st.missed;
    const mech = resolved ? clamp(100 * (st.perfect + 0.7 * st.good) / resolved - st.early * 3, 0, 100) : 0;
    const awr = st.threats ? clamp(100 * (1 - st.zonesHit / st.threats) + st.closeCalls * 3, 0, 100) : 70;
    const n = st.decisions.length;
    const bestN = st.decisions.filter(d => d.grade === 'best').length;
    const okN = st.decisions.filter(d => d.grade === 'ok').length;
    const macro = n ? 100 * (bestN + 0.5 * okN) / n : 0;
    const rAvg = avg(st.reacts);
    const dAvg = avg(st.decisions.filter(d => d.ms != null).map(d => d.ms));
    const rScore = rAvg == null ? 0 : clamp(100 * (1 - (rAvg - 150) / 450), 0, 100);
    const dScore = dAvg == null ? 0 : clamp(100 * (1 - (dAvg - 600) / 3000), 0, 100);
    const tempo = rScore * 0.6 + dScore * 0.4;
    const composure = clamp(st.maxCombo / 20 * 100, 0, 100);
    const axes = {
      mech: Math.round(mech), awr: Math.round(awr), macro: Math.round(macro),
      tempo: Math.round(tempo), composure: Math.round(composure)
    };
    return { axes: axes, derived: { resolved: resolved, bestN: bestN, okN: okN, n: n, rAvg: rAvg, dAvg: dAvg } };
  }
  function overallOf(axes) {
    let s = 0;
    for (const k in WEIGHTS) s += axes[k] * WEIGHTS[k];
    return Math.round(s);
  }
  function rankFor(overall) {
    if (overall >= 85) return 'S';
    if (overall >= 70) return 'A';
    if (overall >= 55) return 'B';
    if (overall >= 40) return 'C';
    return 'D';
  }

  // Original archetypes — NOT real players. Roles are generic esports roles.
  const ARCHETYPES = {
    mech:      { name: 'THE LANE SNIPER',        role: 'Carry-lane instincts',   tag: 'You wait for the exact tick, then strike.' },
    awr:       { name: 'THE PHANTOM DANCER',     role: 'Jungle-style map sense', tag: 'Skillshots look slow when you read them early.' },
    macro:     { name: 'THE SHOTCALLER',         role: 'In-game-leader brain',   tag: 'You count the fight before you take it.' },
    tempo:     { name: 'THE FLASH ENTRY',        role: 'Entry-fragger speed',    tag: 'Fast hands, faster decisions.' },
    composure: { name: 'THE ICE-COLD CLUTCH',    role: 'Closer under pressure',  tag: 'Streaks do not scare you.' },
    balanced:  { name: 'THE FULL-STACK CAPTAIN', role: 'Flex / team captain',    tag: 'No weak lane. Every axis is playable.' },
    rookie:    { name: 'THE FRESH RECRUIT',      role: 'Academy prospect',       tag: 'Raw talent. One more run and your shape appears.' }
  };
  function archetypeFor(axes, overall) {
    const entries = AXES.map(a => ({ key: a.key, v: axes[a.key] })).sort((a, b) => b.v - a.v);
    const spread = entries[0].v - entries[entries.length - 1].v;
    let id;
    if (overall < 38) id = 'rookie';
    else if (entries[entries.length - 1].v >= 55 && spread <= 20) id = 'balanced';
    else id = entries[0].key;
    return Object.assign({ id: id, secondary: entries[1].key }, ARCHETYPES[id]);
  }

  /* ---------- coach text (on-device, rule-based; every number comes from the run) ---------- */
  const REC_PERK = { mech: 'edge', awr: 'clock', macro: 'oracle', tempo: 'boots', composure: 'aegis' };
  const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

  function buildCoach(st, axes, derived, perkId) {
    const order = AXES.map(a => a.key).sort((a, b) => axes[b] - axes[a]);
    const top = order[0], weak = order[order.length - 1];
    const lines = [];

    const strong = {
      mech: 'Clean execution: ' + st.perfect + ' perfect and ' + st.good + ' good last hits' + (st.early ? ', only ' + plural(st.early, 'early press') : '') + '.',
      awr: 'Map sense: you avoided ' + st.dodges + ' of the ' + st.threats + ' zones that targeted you' + (st.closeCalls ? ' (' + st.closeCalls + ' by a hair)' : '') + '.',
      macro: 'Sharp reads: ' + derived.bestN + ' best call' + (derived.bestN === 1 ? '' : 's') + ' out of ' + derived.n + '.',
      tempo: 'Fast hands: ' + (derived.rAvg == null ? 'n/a' : Math.round(derived.rAvg) + ' ms') + ' average last-hit reaction' + (derived.dAvg == null ? '' : ', ' + (derived.dAvg / 1000).toFixed(1) + ' s per call') + '.',
      composure: 'Streak control: best chain of ' + st.maxCombo + ' without a mistake.'
    };
    const leak = {
      mech: st.early >= 3 && st.early >= st.missed
        ? 'You pressed ' + plural(st.early, 'time') + ' before the white notch. Let the HP bar touch the line, then commit.'
        : (st.missed >= 3 ? st.missed + ' minions died untouched. Stay inside your range ring and take the lowest-HP one first.'
          : 'Last-hit precision is your lowest axis (' + axes.mech + '). Aim for the gold flash, not the first click.'),
      awr: 'Danger zones hit you ' + st.zonesHit + ' of ' + st.threats + ' times. Start moving when the zone appears, not when it fills.',
      macro: 'Best call only ' + derived.bestN + '/' + derived.n + '. Count living allies vs enemies first: ahead = TAKE, even = TAKE only with ults, behind = TRADE or RESET.',
      tempo: 'Reaction ' + (derived.rAvg == null ? 'n/a' : Math.round(derived.rAvg) + ' ms') + (derived.dAvg == null ? '' : ', calls ' + (derived.dAvg / 1000).toFixed(1) + ' s') + '. Park the cursor between two minions so the next click is a short flick.',
      composure: 'Best streak was only ' + st.maxCombo + '. One early click or zone hit resets it, so protect the chain over greed.'
    };
    const drill = {
      mech: 'Next run: ignore the score and chain 10 clean last hits.',
      awr: 'Next run: be outside every red zone before its fill ring is half full.',
      macro: 'Next run: say it out loud: "more allies, take; even, ults only; behind, trade or reset."',
      tempo: 'Next run: call within 2 seconds even if you are 80% sure.',
      composure: 'Next run: skip risky clicks until the bar kisses the notch.'
    };

    if (st.perfect + st.good === 0) {
      lines.push({ tag: 'START HERE', text: 'No clean last hits yet. Click a minion once its HP bar is below the white notch and inside your range ring.' });
    } else {
      lines.push({ tag: 'STRENGTH', text: strong[top] });
    }
    lines.push({ tag: 'LEAK', text: leak[weak] });
    lines.push({ tag: 'DRILL', text: drill[weak] });
    const rec = perkById(REC_PERK[weak]);
    const picked = perkById(perkId);
    lines.push({ tag: 'DRAFT', text: picked.id === rec.id
      ? 'Your ' + picked.name + ' pick already covers your weakest axis. Keep it.'
      : 'You drafted ' + picked.name + '. To cover your weakest axis, try ' + rec.name + ' next time.' });
    return lines;
  }

  function summarize(st, perkId) {
    const c = computeAxes(st);
    const overall = overallOf(c.axes);
    return {
      axes: c.axes, derived: c.derived, overall: overall, rank: rankFor(overall),
      archetype: archetypeFor(c.axes, overall),
      coach: buildCoach(st, c.axes, c.derived, perkId)
    };
  }

  return {
    CONFIG: CONFIG, AXES: AXES, PERKS: PERKS, CALLS: CALLS,
    clamp: clamp, mulberry32: mulberry32, hashSeed: hashSeed, newSeedCode: newSeedCode, sanitizeSeed: sanitizeSeed,
    shuffle: shuffle, perkById: perkById, drawPerks: drawPerks,
    makeScenarios: makeScenarios, bestCall: bestCall, evaluateCall: evaluateCall,
    emptyStats: emptyStats, computeAxes: computeAxes, overallOf: overallOf, rankFor: rankFor,
    archetypeFor: archetypeFor, buildCoach: buildCoach, summarize: summarize
  };
});
