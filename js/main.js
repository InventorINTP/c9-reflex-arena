/*! C9 Draft & Reflex Arena — UI flow (title → draft → countdown → play → result). MIT License. */
(function () {
  'use strict';
  const Core = window.C9Core, Game = window.C9Game, A = window.C9Audio, Card = window.C9Card;
  const $ = s => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const urlSeed = Core.sanitizeSeed(params.get('seed'));
  const booth = params.get('booth') === '1';
  const durParam = parseInt(params.get('duration'), 10);
  const duration = durParam >= 10 && durParam <= 120 ? durParam : Core.CONFIG.DURATION; // dev/demo helper

  const screens = { title: $('#screen-title'), draft: $('#screen-draft'), result: $('#screen-result') };
  let phase = 'title', seed = null, perks = [], perkId = null, draftTimer = null, boothTimer = null, lastCard = null, lastSeed = null;

  /* ---------------- helpers ---------------- */
  function show(name) {
    for (const k in screens) screens[k].classList.toggle('hidden', k !== name);
  }
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 1800);
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function challengeUrl(s) { return location.href.split(/[?#]/)[0] + '?seed=' + s; }
  function isPortrait() { return window.innerWidth / window.innerHeight < 0.9; }

  /* ---------------- leaderboard (localStorage, this device only) ---------------- */
  const LB_KEY = 'c9arena.lb.v1';
  function loadLB() { try { return JSON.parse(localStorage.getItem(LB_KEY)) || []; } catch (e) { return []; } }
  function saveLB(entry) {
    const lb = loadLB(); lb.push(entry); lb.sort((a, b) => b.score - a.score);
    const top = lb.slice(0, 10);
    try { localStorage.setItem(LB_KEY, JSON.stringify(top)); } catch (e) { /* ignore */ }
    return top;
  }
  function renderLB(el, hiTs) {
    const lb = loadLB().slice(0, 5);
    el.innerHTML = lb.length ? lb.map(e =>
      '<li class="' + (e.ts === hiTs ? 'me' : '') + '"><b>' + esc(e.name || 'PLAYER') + '</b><span>' + esc(e.rank) + '</span><em>' + e.score + '</em></li>').join('')
      : '<li class="empty">No runs yet — be the first.</li>';
  }

  /* ---------------- title ---------------- */
  const nickEl = $('#nick');
  try { nickEl.value = booth ? '' : (localStorage.getItem('c9arena.nick') || ''); } catch (e) { /* ignore */ }
  if (urlSeed) {
    const b = $('#challengeBanner'); b.textContent = 'CHALLENGE MODE · CODE ' + urlSeed + ' — same draft & calls for everyone'; b.classList.remove('hidden');
  }
  function toTitle() {
    clearTimeout(boothTimer); clearInterval(draftTimer);
    Game.stop(); A.stopMusic();
    $('#hud').classList.add('hidden'); $('#pause').classList.add('hidden');
    phase = 'title'; document.body.classList.remove('playing'); show('title'); renderLB($('#lbTitle'));
    if (booth) nickEl.value = '';
  }

  /* ---------------- draft ---------------- */
  function startRun() {
    A.unlock(); A.sfx.ui();
    clearTimeout(boothTimer);
    try { if (!booth) localStorage.setItem('c9arena.nick', nickEl.value.trim()); } catch (e) { /* ignore */ }
    Game.stop();
    if ((Game.H > Game.W) !== isPortrait()) Game.setLayout(isPortrait());
    seed = urlSeed || Core.newSeedCode();
    perks = Core.drawPerks(Core.mulberry32(Core.hashSeed(seed + ':perk')));
    phase = 'draft'; show('draft');
    $('#perkList').innerHTML = perks.map((p, i) =>
      '<button class="perk" data-i="' + i + '"><kbd>' + (i + 1) + '</kbd><span class="icon">' + p.icon + '</span><b>' + p.name + '</b><small>' + p.desc + '</small></button>').join('');
    $('#perkList').querySelectorAll('.perk').forEach(b => b.addEventListener('click', () => choosePerk(+b.dataset.i)));
    const t0 = performance.now(), total = 8000, fill = $('#draftFill');
    clearInterval(draftTimer);
    draftTimer = setInterval(() => {
      const k = 1 - (performance.now() - t0) / total;
      fill.style.transform = 'scaleX(' + Math.max(0, k) + ')';
      if (k <= 0) choosePerk(0);
    }, 50);
  }
  function choosePerk(i) {
    if (phase !== 'draft') return;
    clearInterval(draftTimer);
    A.sfx.pick();
    const p = perks[i]; perkId = p.id;
    show(null);
    $('#hudPerk').textContent = p.icon + ' ' + p.name;
    Game.begin({ seed: seed, perkId: perkId, duration: duration });
    $('#hud').classList.remove('hidden'); $('#decision').classList.add('hidden');
    hudCache = {}; updateHud({ remaining: duration, ratio: 1, score: 0, combo: 0, mult: 1, decRatio: null });
    phase = 'count'; document.body.classList.add('playing');
    const cd = $('#countdown'), seq = ['3', '2', '1', 'GO!'];
    seq.forEach((txt, k) => setTimeout(() => {
      if (phase !== 'count') return;
      cd.classList.remove('hidden'); cd.classList.toggle('go', txt === 'GO!');
      cd.innerHTML = '<span>' + txt + '</span>';
      txt === 'GO!' ? A.sfx.go() : A.sfx.tick();
      if (txt === 'GO!') {
        Game.go(); phase = 'play'; A.startMusic();
        setTimeout(() => cd.classList.add('hidden'), 650);
      }
    }, k * 800));
  }

  /* ---------------- HUD / decisions ---------------- */
  let hudCache = {};
  function setText(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $('#' + id).textContent = v; } }
  function updateHud(h) {
    setText('hudScore', String(h.score));
    setText('hudCombo', String(h.combo));
    setText('hudMult', '×' + h.mult.toFixed(2));
    setText('hudTime', String(Math.ceil(h.remaining)));
    $('#timeFill').style.transform = 'scaleX(' + h.ratio + ')';
    $('.hud-mid').classList.toggle('low', h.remaining <= 10);
    if (h.decRatio != null) $('#decFill').style.transform = 'scaleX(' + h.decRatio + ')';
  }
  function openDecision(sc, dur, idx, total) {
    $('#decTag').textContent = 'CALL ' + (idx + 1) + '/' + total;
    $('#decAllies').textContent = sc.allies; $('#decEnemies').textContent = sc.enemies;
    $('#decInfo').innerHTML = 'ULTS <em>' + (sc.ult ? 'UP' : 'DOWN') + '</em> · ' + esc(sc.objective) + ' ' + esc(sc.state);
    $('#decBtns').innerHTML = Core.CALLS.map((c, i) => '<button data-call="' + c.id + '"><kbd>' + (i + 1) + '</kbd>' + c.label + '</button>').join('');
    $('#decBtns').querySelectorAll('button').forEach(b => b.addEventListener('click', () => Game.answer(b.dataset.call)));
    $('#decResult').classList.add('hidden'); $('#decBtns').classList.remove('hidden');
    $('#decision').classList.remove('hidden');
  }
  function decisionResult(r) {
    const label = Core.CALLS.find(c => c.id === r.best).label;
    const el = $('#decResult');
    el.className = 'dec-result ' + r.grade;
    el.textContent = r.grade === 'best' ? 'BEST CALL  +' + r.delta
      : r.grade === 'ok' ? 'OK CALL  +' + r.delta + '  (best: ' + label + ')'
      : (r.choice ? 'WRONG  ' : 'NO CALL  ') + r.delta + '  (best: ' + label + ')';
    $('#decBtns').classList.add('hidden');
    setTimeout(() => { if (phase === 'play') $('#decision').classList.add('hidden'); }, 1100);
  }

  /* ---------------- result ---------------- */
  function finishRun(run) {
    phase = 'result'; document.body.classList.remove('playing');
    A.stopMusic(); A.sfx.end();
    setTimeout(() => {
      $('#hud').classList.add('hidden'); $('#decision').classList.add('hidden');
      const res = Core.summarize(run.stats, run.perkId);
      const nick = nickEl.value.trim();
      const meta = { score: run.score, maxCombo: run.stats.maxCombo, perfect: run.stats.perfect, dodges: run.stats.dodges, seed: run.seed, nick: nick };
      const canvas = Card.render(res, meta);
      lastCard = canvas.toDataURL('image/png'); lastSeed = run.seed;
      $('#cardImg').src = lastCard;
      $('#resTitle').textContent = res.archetype.name;
      const rc = $('#resRank'); rc.textContent = res.rank; rc.className = 'rankchip ' + res.rank;
      $('#resScore').textContent = run.score + ' PTS';
      $('#coachList').innerHTML = res.coach.map(l => '<li><b>' + l.tag + '</b>' + esc(l.text) + '</li>').join('');
      const ts = Date.now();
      saveLB({ name: nick || 'PLAYER', score: run.score, rank: res.rank, archetype: res.archetype.id, seed: run.seed, ts: ts });
      renderLB($('#lbResult'), ts);
      show('result'); A.sfx.rank(res.rank);
      if (booth) startBoothCountdown();
      else $('#boothTimer').textContent = '';
    }, 900);
  }
  function startBoothCountdown() {
    let s = 30; const el = $('#boothTimer');
    (function tickBooth() {
      el.textContent = 'Next player in ' + s + 's…';
      if (s-- <= 0) { toTitle(); return; }
      boothTimer = setTimeout(tickBooth, 1000);
    })();
  }

  function saveCard() {
    if (!lastCard) return;
    const a = document.createElement('a'); a.href = lastCard; a.download = 'c9-arena-card-' + lastSeed + '.png';
    document.body.appendChild(a); a.click(); a.remove();
  }
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return Promise.reject();
  }
  function copyLink() {
    const url = challengeUrl(lastSeed);
    copy(url).then(() => toast('Challenge link copied'), () => window.prompt('Copy this challenge link:', url));
  }
  async function share() {
    const url = challengeUrl(lastSeed), text = 'My C9 Reflex Arena result — can you beat it?';
    try {
      const blob = await (await fetch(lastCard)).blob();
      const file = new File([blob], 'c9-arena-card.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: text + ' ' + url }); return; }
      if (navigator.share) { await navigator.share({ text: text, url: url }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    saveCard(); copyLink();
  }

  /* ---------------- pause ---------------- */
  function setPause(p) {
    if (phase !== 'play') return;
    Game.setPaused(p); $('#pause').classList.toggle('hidden', !p);
    p ? A.stopMusic() : A.startMusic();
  }

  /* ---------------- wiring ---------------- */
  Game.init($('#arena'), {
    onHud: updateHud, onDecision: openDecision, onDecisionResult: decisionResult, onEnd: finishRun
  });
  renderLB($('#lbTitle'));

  $('#startBtn').addEventListener('click', startRun);
  $('#againBtn').addEventListener('click', startRun);
  $('#homeBtn').addEventListener('click', toTitle);
  $('#saveBtn').addEventListener('click', saveCard);
  $('#shareBtn').addEventListener('click', share);
  $('#linkBtn').addEventListener('click', copyLink);
  $('#pause').addEventListener('click', () => setPause(false));
  $('#muteBtn').addEventListener('click', () => { A.setMuted(!A.isMuted()); syncMute(); A.unlock(); });
  function syncMute() { $('#muteBtn').textContent = A.isMuted() ? '🔇' : '🔊'; }
  syncMute();

  document.addEventListener('visibilitychange', () => { if (document.hidden) setPause(true); });
  window.addEventListener('keydown', e => {
    if (e.key === 'm' || e.key === 'M') { if (document.activeElement !== nickEl) { A.setMuted(!A.isMuted()); syncMute(); } return; }
    if (phase === 'title' && (e.key === 'Enter' || (e.key === ' ' && document.activeElement !== nickEl))) { e.preventDefault(); startRun(); return; }
    if (phase === 'draft' && '123'.indexOf(e.key) >= 0 && e.key) { choosePerk(+e.key - 1); return; }
    if (phase === 'play') {
      if (e.key === 'Escape') { setPause($('#pause').classList.contains('hidden')); return; }
      if ('123'.indexOf(e.key) >= 0 && e.key) Game.answer(Core.CALLS[+e.key - 1].id);
    }
    if (phase === 'result' && e.key === 'Enter') startRun();
  });
  // keep orientation-aware layout fresh while idle
  window.addEventListener('resize', () => {
    if (phase === 'title' && (Game.H > Game.W) !== isPortrait()) Game.setLayout(isPortrait());
  });

  // test/debug hook (harmless in production)
  window.C9Debug = { phase: () => phase, Game: Game };
})();
