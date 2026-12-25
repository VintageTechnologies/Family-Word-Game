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
    ...[KIDS, ADULT, X].flatMap((s) => [...s.PROMPTS, ...(s.NAMED || []), ...(s.PAIRS || []), ...(s.SECRETS || []), ...s.DOUBLES, ...(s.TRIPLES || [])])]) {
    const s = sentence(q, ['Socks', 'Socks', 'Socks + gravy', 'Socks + gravy + beans'][(q.match(/_{4,}/g) || []).length]);
    const text = s.map((p) => p.text).join('');
    assert.match(text, /[.!?…]”?$/, q);
    assert.ok(!/_/.test(text) && /socks/i.test(text), q);
    assert.ok(s.some((p) => p.answer));
  }
});

test('the packs are sound, and X-rated never names a player', () => {
  const gaps = (q) => (q.match(/_{4,}/g) || []).length;
  for (const s of [KIDS, ADULT, X]) {
    assert.ok(s.CARDS.length >= 50 && new Set(s.CARDS).size === s.CARDS.length);
    assert.ok(s.CARDS.every((c) => c.length <= 38 && !c.includes(' + ')), 'every card fits a gap');
    assert.ok([...s.PROMPTS, ...(s.NAMED || []), ...(s.PAIRS || [])].every((q) => gaps(q) <= 1));
    assert.ok(s.DOUBLES.every((q) => gaps(q) === 2));
  }
  // The main pack is Question Bank Rev A: one hundred questions, each with two answers for Small-E.
  const { ANSWERS, BANK } = require('../styles');
  const kinds = ['PROMPTS', 'NAMED', 'PAIRS', 'SECRETS', 'DOUBLES', 'TRIPLES'];
  assert.deepStrictEqual(kinds.map((k) => BANK[k].length), [25, 25, 15, 15, 15, 5]);
  const all = kinds.flatMap((k) => BANK[k]);
  assert.strictEqual(new Set(all).size, 100);
  assert.strictEqual(new Set(kinds.flatMap((k) => KIDS[k])).size, 200, 'with the second hundred');
  assert.ok(KIDS.TRIPLES.every((q) => gaps(q) === 3));
  for (const q of all) {
    assert.strictEqual(ANSWERS[q].length, 2, q);
    for (const a of ANSWERS[q]) {
      const parts = [].concat(a);
      assert.strictEqual(parts.length, Math.max(1, gaps(q)), q);
      assert.ok(parts.every((t) => t.length <= (parts.length > 1 ? 38 : 60) && !t.includes(' + ')), q + ': ' + a);
      assert.match(plain(q.replace(/\{\w+\}/g, 'Sam'), parts.join(' + '), ['Sam']), /[.!?…]”?$/);
    }
  }
  assert.strictEqual(plain('Our family holiday started with ________, ended with ________ and resulted in a lifetime ban from ________', 'A sing-song + A coastguard rescue + Wales'),
    'Our family holiday started with a sing-song, ended with a coastguard rescue and resulted in a lifetime ban from Wales.');
  assert.strictEqual(plain('The police found ________ hidden inside Sam’s ________', 'The remote + A sock drawer', ['Sam']), 'The police found the remote hidden inside Sam’s sock drawer.');
  assert.ok(!X.NAMED && !X.PAIRS && !JSON.stringify(X).includes('{'  + 'name'));
});
