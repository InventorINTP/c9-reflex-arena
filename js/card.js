/*! C9 Draft & Reflex Arena — shareable result card (1080x1350 PNG, drawn with canvas). MIT License. */
(function () {
  'use strict';
  const Core = window.C9Core, TAU = Math.PI * 2;
  const BLUE = '#00AEEF', CYAN = '#5fe0ff', WHITE = '#eaf8ff', GOLD = '#ffd84a';
  const FONT = 'Orbitron, "Segoe UI", system-ui, sans-serif';

  function rr(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function wrap(g, text, x, y, maxW, lh, maxLines) {
    const words = String(text).split(' '); let line = '', n = 0;
    for (let i = 0; i < words.length; i++) {
      const t = line ? line + ' ' + words[i] : words[i];
      if (g.measureText(t).width > maxW && line) {
        n++; if (maxLines && n >= maxLines) { g.fillText(line + '…', x, y); return y + lh; }
        g.fillText(line, x, y); y += lh; line = words[i];
      } else line = t;
    }
    if (line) { g.fillText(line, x, y); y += lh; }
    return y;
  }

  function render(res, meta) {
    const W = 1080, H = 1350;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    // background
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#04101c'); bg.addColorStop(0.5, '#062236'); bg.addColorStop(1, '#02070e');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const glow = g.createRadialGradient(W / 2, 330, 20, W / 2, 330, 640);
    glow.addColorStop(0, 'rgba(0,174,239,0.35)'); glow.addColorStop(1, 'rgba(0,174,239,0)');
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(0,174,239,0.08)'; g.lineWidth = 1;
    for (let x = 0; x <= W; x += 54) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, H); g.stroke(); }
    for (let y = 0; y <= H; y += 54) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(W, y + .5); g.stroke(); }
    // frame
    g.save(); g.shadowColor = BLUE; g.shadowBlur = 24; g.strokeStyle = BLUE; g.lineWidth = 4;
    rr(g, 28, 28, W - 56, H - 56, 28); g.stroke(); g.restore();

    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    // header
    g.fillStyle = CYAN; g.font = '700 26px ' + FONT; g.fillText('CLOUD9 FAN MINIGAME', W / 2, 95);
    g.save(); g.shadowColor = BLUE; g.shadowBlur = 22; g.fillStyle = WHITE; g.font = '900 50px ' + FONT;
    g.fillText('C9 DRAFT & REFLEX ARENA', W / 2, 160); g.restore();

    // rank medallion
    const rx = 180, ry = 340;
    g.save(); g.shadowColor = BLUE; g.shadowBlur = 40;
    g.fillStyle = 'rgba(0,174,239,0.15)'; g.strokeStyle = BLUE; g.lineWidth = 6;
    g.beginPath(); g.arc(rx, ry, 110, 0, TAU); g.fill(); g.stroke(); g.restore();
    g.save(); g.shadowColor = res.rank === 'S' ? GOLD : BLUE; g.shadowBlur = 30;
    g.fillStyle = res.rank === 'S' ? GOLD : WHITE; g.font = '900 150px ' + FONT; g.textBaseline = 'middle';
    g.fillText(res.rank, rx, ry + 8); g.restore();
    g.textBaseline = 'alphabetic';
    g.fillStyle = CYAN; g.font = '700 22px ' + FONT; g.fillText('RANK', rx, ry + 150);

    // archetype
    g.textAlign = 'left';
    const ax = 340;
    g.fillStyle = CYAN; g.font = '700 24px ' + FONT; g.fillText('YOUR PLAYSTYLE MATCH', ax, 275);
    g.save(); g.shadowColor = BLUE; g.shadowBlur = 20; g.fillStyle = WHITE;
    let fs = 54; g.font = '900 ' + fs + 'px ' + FONT;
    while (g.measureText(res.archetype.name).width > 690 && fs > 30) { fs -= 2; g.font = '900 ' + fs + 'px ' + FONT; }
    g.fillText(res.archetype.name, ax, 340); g.restore();
    g.fillStyle = GOLD; g.font = '700 26px ' + FONT; g.fillText(res.archetype.role.toUpperCase(), ax, 385);
    g.fillStyle = '#b9d9ea'; g.font = '500 28px ' + FONT;
    wrap(g, res.archetype.tag, ax, 428, 690, 33, 2);

    // radar
    const cx = W / 2, cy = 805, R = 215;
    const axes = Core.AXES, n = axes.length;
    const pt = (i, k) => { const a = -Math.PI / 2 + i * TAU / n; return [cx + Math.cos(a) * R * k, cy + Math.sin(a) * R * k]; };
    g.strokeStyle = 'rgba(95,224,255,0.22)'; g.lineWidth = 1.5;
    [0.25, 0.5, 0.75, 1].forEach(k => { g.beginPath(); for (let i = 0; i < n; i++) { const p = pt(i, k); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.closePath(); g.stroke(); });
    for (let i = 0; i < n; i++) { const p = pt(i, 1); g.beginPath(); g.moveTo(cx, cy); g.lineTo(p[0], p[1]); g.stroke(); }
    g.save(); g.shadowColor = BLUE; g.shadowBlur = 26;
    g.beginPath(); axes.forEach((a, i) => { const p = pt(i, Math.max(0.04, res.axes[a.key] / 100)); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.closePath();
    g.fillStyle = 'rgba(0,174,239,0.35)'; g.fill(); g.strokeStyle = BLUE; g.lineWidth = 5; g.stroke(); g.restore();
    g.textAlign = 'center';
    axes.forEach((a, i) => {
      const p = pt(i, Math.max(0.04, res.axes[a.key] / 100));
      g.fillStyle = WHITE; g.beginPath(); g.arc(p[0], p[1], 7, 0, TAU); g.fill();
      const l = pt(i, 1.2);
      g.fillStyle = CYAN; g.font = '700 22px ' + FONT; g.fillText(a.label, l[0], l[1] - 4);
      g.fillStyle = WHITE; g.font = '900 34px ' + FONT; g.fillText(String(res.axes[a.key]), l[0], l[1] + 34);
    });

    // stat chips
    const chips = [['SCORE', String(meta.score)], ['BEST COMBO', 'x' + meta.maxCombo], ['PERFECT', String(meta.perfect)], ['DODGES', String(meta.dodges)]];
    const cw = 218, gap = 20, x0 = (W - (cw * 4 + gap * 3)) / 2, y0 = 1075;
    chips.forEach((ch, i) => {
      const x = x0 + i * (cw + gap);
      g.fillStyle = 'rgba(0,174,239,0.12)'; rr(g, x, y0, cw, 110, 16); g.fill();
      g.strokeStyle = 'rgba(0,174,239,0.6)'; g.lineWidth = 2; g.stroke();
      g.fillStyle = CYAN; g.font = '700 18px ' + FONT; g.fillText(ch[0], x + cw / 2, y0 + 34);
      g.fillStyle = WHITE; g.font = '900 40px ' + FONT; g.fillText(ch[1], x + cw / 2, y0 + 84);
    });

    // coach line
    g.fillStyle = '#b9d9ea'; g.font = 'italic 500 25px ' + FONT;
    wrap(g, '“' + res.coach[0].text + '”', W / 2, 1212, 880, 32, 2);

    // footer
    g.fillStyle = 'rgba(234,248,255,0.65)'; g.font = '600 20px ' + FONT;
    g.fillText((meta.nick ? meta.nick + '  ·  ' : '') + 'RUN CODE ' + meta.seed + '  ·  60s', W / 2, 1284);
    g.fillStyle = 'rgba(234,248,255,0.4)'; g.font = '500 15px ' + FONT;
    g.fillText('Unofficial fan project. Not affiliated with Cloud9 or JetBrains. Archetypes are original, not real players.', W / 2, 1308);
    return c;
  }

  window.C9Card = { render: render };
})();
