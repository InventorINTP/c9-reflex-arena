// Run: node tests/core.test.js   (no dependencies)
const assert = require('assert');
const C = require('../js/core.js');

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok -', name); };

test('seed helpers', () => {
  assert.strictEqual(C.sanitizeSeed('ab-12 cd!'), 'AB12CD');
  assert.strictEqual(C.sanitizeSeed('ab'), null);
  assert.strictEqual(C.sanitizeSeed(''), null);
  assert.strictEqual(C.newSeedCode().length, 6);
  const a = C.mulberry32(C.hashSeed('X1')), b = C.mulberry32(C.hashSeed('X1'));
  for (let i = 0; i < 5; i++) assert.strictEqual(a(), b());
});

test('drawPerks returns 3 unique perks, deterministic per seed', () => {
  const p1 = C.drawPerks(C.mulberry32(C.hashSeed('DEMO42:perk'))).map(p => p.id);
  const p2 = C.drawPerks(C.mulberry32(C.hashSeed('DEMO42:perk'))).map(p => p.id);
  assert.deepStrictEqual(p1, p2);
  assert.strictEqual(new Set(p1).size, 3);
});

test('scenarios: deterministic, valid ranges, one of each kind per run', () => {
  const s1 = C.makeScenarios(C.mulberry32(7)), s2 = C.makeScenarios(C.mulberry32(7));
  assert.deepStrictEqual(s1, s2);
  assert.strictEqual(s1.length, 4);
  assert.deepStrictEqual(s1.map(s => s.kind).sort(), ['ahead', 'behind', 'edge', 'even']);
  for (let seed = 1; seed <= 500; seed++) {
    for (const s of C.makeScenarios(C.mulberry32(seed))) {
      assert.ok(s.allies >= 1 && s.allies <= 5 && s.enemies >= 1 && s.enemies <= 5, 'counts in 1..5');
      const diff = s.allies - s.enemies;
      if (s.kind === 'ahead') assert.ok(diff >= 1);
      if (s.kind === 'behind') assert.ok(diff <= -2);
      if (s.kind === 'even') assert.strictEqual(diff, 0);
      if (s.kind === 'edge') assert.strictEqual(diff, -1);
    }
  }
});

test('bestCall follows the documented rule table', () => {
  assert.strictEqual(C.bestCall({ allies: 4, enemies: 2, ult: false }).best, 'take');
  assert.strictEqual(C.bestCall({ allies: 3, enemies: 3, ult: true }).best, 'take');
  assert.strictEqual(C.bestCall({ allies: 3, enemies: 3, ult: false }).best, 'trade');
  assert.strictEqual(C.bestCall({ allies: 2, enemies: 3, ult: true }).best, 'trade');
  assert.strictEqual(C.bestCall({ allies: 2, enemies: 3, ult: false }).best, 'reset');
  assert.strictEqual(C.bestCall({ allies: 1, enemies: 4, ult: true }).best, 'reset');
});

test('evaluateCall grades best / ok / bad, and null (timeout) is bad', () => {
  const s = { allies: 4, enemies: 2, ult: false };
  assert.strictEqual(C.evaluateCall(s, 'take').grade, 'best');
  assert.strictEqual(C.evaluateCall(s, 'trade').grade, 'ok');
  assert.strictEqual(C.evaluateCall(s, 'reset').grade, 'bad');
  assert.strictEqual(C.evaluateCall(s, null).grade, 'bad');
});

test('axes stay within 0..100 and empty run does not throw', () => {
  const empty = C.summarize(C.emptyStats(), 'hawk');
  for (const a of C.AXES) assert.ok(empty.axes[a.key] >= 0 && empty.axes[a.key] <= 100);
  assert.strictEqual(empty.archetype.id, 'rookie');
  assert.strictEqual(empty.rank, 'D');
  assert.strictEqual(empty.coach.length, 4);
});

test('a strong run ranks high; a sloppy run ranks lower', () => {
  const strong = C.emptyStats();
  Object.assign(strong, { perfect: 22, good: 6, early: 0, missed: 1, threats: 20, zonesHit: 1, dodges: 19, closeCalls: 6, maxCombo: 24, reacts: Array(28).fill(190) });
  strong.decisions = [{ grade: 'best', ms: 1200 }, { grade: 'best', ms: 1500 }, { grade: 'best', ms: 1000 }, { grade: 'ok', ms: 1800 }];
  const weak = C.emptyStats();
  Object.assign(weak, { perfect: 2, good: 4, early: 9, missed: 14, threats: 20, zonesHit: 12, dodges: 8, maxCombo: 3, reacts: Array(6).fill(520) });
  weak.decisions = [{ grade: 'bad', ms: null }, { grade: 'bad', ms: 3900 }, { grade: 'ok', ms: 3000 }, { grade: 'bad', ms: null }];
  const rs = C.summarize(strong, 'edge'), rw = C.summarize(weak, 'edge');
  assert.ok(rs.overall > rw.overall + 25, 'strong ' + rs.overall + ' vs weak ' + rw.overall);
  assert.ok('SA'.includes(rs.rank), 'strong rank ' + rs.rank);
  assert.ok('CD'.includes(rw.rank), 'weak rank ' + rw.rank);
});

test('archetype follows the highest axis (unbalanced run)', () => {
  const a = C.archetypeFor({ mech: 95, awr: 40, macro: 50, tempo: 45, composure: 60 }, 62);
  assert.strictEqual(a.id, 'mech');
  const b = C.archetypeFor({ mech: 70, awr: 72, macro: 68, tempo: 66, composure: 71 }, 70);
  assert.strictEqual(b.id, 'balanced');
});

test('rank thresholds', () => {
  assert.deepStrictEqual([90, 85, 84, 70, 69, 55, 54, 40, 39].map(C.rankFor), ['S', 'S', 'A', 'A', 'B', 'B', 'C', 'C', 'D']);
});

console.log('\n' + n + ' test groups passed');
