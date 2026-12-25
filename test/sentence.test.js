const test = require('node:test');
const assert = require('node:assert/strict');
const { sentence, plain } = require('../public/sentence');
const { KIDS, ADULT, X } = require('../styles');
const { PROMPTS, NAMED, PAIRS, DOUBLES, FAMILY } = require('../prompts');

test('answers are read out as whole sentences', () => {
  const names = ['Laura', 'Peter'];
  for (const [q, a, whole] of [
    ['The dog has been hiding ________ under the stairs', 'A dead body.', 'The dog has been hiding a dead body under the stairs.'],
    ['Something Dad would take on holiday', 'The good scissors', 'Something Dad would take on holiday is the good scissors.'],
    ['Something Dad always says', '"Who moved it?"', 'Something Dad always says is “Who moved it?”'],
    ['Nobody tell Peter about ________', 'Laura', 'Nobody tell Peter about Laura.'],
    ['The new family rule: no ________ at the dinner table', 'A sprout', 'The new family rule: no sprout at the dinner table.'],
    ['________ is just ________ for grown-ups', 'A loft + a naughty step', 'A loft is just a naughty step for grown-ups.'],
    ['Why Peter should never share a tent with Laura', 'Wind', 'The reason Peter should never share a tent with Laura is wind.'],
    ['What does Dad do in the shed?', 'sleeps', 'What does Dad do in the shed? Sleeps.'],
    ['Dad\'s favourite smell is...', 'Cheese', 'Dad\'s favourite smell is cheese.']
  ]) assert.equal(plain(q, a, names), whole);
});

test('every question makes one finished sentence that keeps the answer', () => {
  for (const q of [...PROMPTS, ...NAMED, ...PAIRS, ...DOUBLES, ...FAMILY,
    ...[KIDS, ADULT, X].flatMap((s) => Object.entries(s).filter(([k]) => k !== 'CARDS').flatMap(([, l]) => l))]) {
    const s = sentence(q, ['Socks', 'Socks', 'Socks + gravy', 'Socks + gravy + beans'][(q.match(/_{4,}/g) || []).length]);
    const text = s.map((p) => p.text).join('');
    assert.match(text, /[.!?…]”?$/, q);
    assert.ok(!/_/.test(text) && /socks/i.test(text), q);
    assert.ok(s.some((p) => p.answer));
  }
});

test('the packs are sound, and X-rated never names a player', () => {
  assert.ok(Object.values(X).flat().every((q) => !q.includes('{')));
  const gaps = (q) => (q.match(/_{4,}/g) || []).length;
  for (const s of [KIDS, ADULT, X]) {
    assert.ok(s.CARDS.length >= 50 && new Set(s.CARDS).size === s.CARDS.length);
    assert.ok(s.CARDS.every((c) => c.length <= 38 && !c.includes(' + ')), 'every stock answer fits a gap');
    for (const kind of ['PAIRS', 'SAY', 'SITUATIONS', 'CHAOS']) assert.ok((s[kind] || []).every((q) => gaps(q) <= 1), kind);
    assert.ok(s.FINISH.every((q) => gaps(q) === 1) && s.COMBOS.every((q) => gaps(q) === 2));
  }
  // Question Bank Rev A is kept whole in bank.js.
  const { ANSWERS, BANK, GROWN_ONLY } = require('../styles');
  const kinds = ['PROMPTS', 'NAMED', 'PAIRS', 'SECRETS', 'DOUBLES', 'TRIPLES'];
  assert.deepStrictEqual(kinds.map((k) => BANK[k].length), [25, 25, 15, 15, 15, 5]);
  const all = kinds.flatMap((k) => BANK[k]);
  assert.strictEqual(new Set(all).size, 100);
  // Every question in the main pack has answers for Small-E.
  const asked = ['NAMED', 'PAIRS', 'SAY', 'SITUATIONS', 'FINISH', 'COMBOS', 'CHAOS', 'TRIPLES', 'ADVICE', 'LINK', 'EXPLAIN', 'WHO'].flatMap((k) => KIDS[k]);
  assert.ok(asked.length > 100 && new Set(asked).size === asked.length);
  assert.ok(GROWN_ONLY.size >= 12);
  // Nobody who is not playing, and no guesses about who is related to whom.
  const { MADE_UP } = require('../styles');
  const { DARK } = require('../styles'); // the one exception, for adults only
  assert.ok(ADULT.SAY.includes(DARK) && !Object.values(KIDS).flat().includes(DARK));
  for (const s of [KIDS, ADULT, X]) for (const q of Object.values(s).flat()) if (q !== DARK) assert.doesNotMatch(q, MADE_UP);
  for (const [q, answers] of Object.entries({ ...require('../brutal').ANSWERS, ...require('../fresh').ANSWERS, ...Object.fromEntries(['NAMED', 'PAIRS', 'SITUATIONS', 'FINISH', 'COMBOS', 'CHAOS'].flatMap((k) => require('../short')[k]).map(([q, ...said]) => [q, said])) })) if (q !== DARK) for (const x of [q, ...answers.flat()]) assert.doesNotMatch(x, MADE_UP);
  // Nothing grim, and no question that does the insulting itself, behind any of the switches.
  const { GRIM, PROMPTS, NAMED: ABOUT, PAIRS: TWO, DOUBLES } = require('../prompts');
  assert.match('What will people really be saying at Vinny’s funeral?', GRIM);
  assert.match('Which three cruel words describe Vinny best?', GRIM);
  for (const s of [KIDS, ADULT, X]) for (const q of Object.values(s).flat()) if (q !== DARK) assert.doesNotMatch(q, GRIM);
  for (const [kind, l] of Object.entries(KIDS)) for (const q of l) assert.ok(kind === 'CARDS' || q.length <= 115, 'three lines on a phone: ' + q);
  for (const q of [...PROMPTS, ...ABOUT, ...TWO, ...DOUBLES]) assert.doesNotMatch(q, GRIM);
  assert.ok(KIDS.TRIPLES.every((q) => gaps(q) === 3));
  for (const q of [...new Set([...all, ...asked, ...ADULT.NAMED.filter((x) => ANSWERS[x]), ...ADULT.PAIRS.filter((x) => ANSWERS[x]), ...['ADVICE', 'LINK', 'EXPLAIN', 'WHO'].flatMap((k) => ADULT[k])])]) {
    assert.strictEqual(ANSWERS[q].length, 2, q);
    for (const a of ANSWERS[q]) {
      const parts = [].concat(a);
      assert.strictEqual(parts.length, Math.max(1, gaps(q)), q);
      assert.ok(parts.every((t) => t.length <= (parts.length > 1 ? 38 : 60) && !t.includes(' + ')), q + ': ' + a);
      assert.match(plain(q.replace(/\{\w+\}/g, 'Sam'), parts.join(' + '), ['Sam']), /[.!?…]”?$/);
    }
  }
  assert.strictEqual(plain('Sam is stuck in a cat flap. Explain yourself.', 'i was leaving'), 'Sam is stuck in a cat flap. Explain yourself. I was leaving.');
  assert.strictEqual(plain('Invent a law nobody asked for.', 'compulsory hats'), 'Invent a law nobody asked for: Compulsory hats.');
  assert.strictEqual(plain('Our family holiday started with ________, ended with ________ and resulted in a lifetime ban from ________', 'A sing-song + A coastguard rescue + Wales'),
    'Our family holiday started with a sing-song, ended with a coastguard rescue and resulted in a lifetime ban from Wales.');
  assert.strictEqual(plain('The police found ________ hidden inside Sam’s ________', 'The remote + A sock drawer', ['Sam']), 'The police found the remote hidden inside Sam’s sock drawer.');
  assert.ok(!X.NAMED && !X.PAIRS && !JSON.stringify(X).includes('{'  + 'name'));
});
