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
    ...[KIDS, ADULT, X].flatMap((s) => [...s.PROMPTS, ...(s.NAMED || []), ...(s.PAIRS || []), ...s.DOUBLES])]) {
    const s = sentence(q, (q.match(/_{4,}/g) || []).length > 1 ? 'Socks + gravy' : 'Socks');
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
    assert.ok([...s.PROMPTS, ...(s.NAMED || []), ...(s.PAIRS || [])].every((q) => gaps(q) === 1));
    assert.ok(s.DOUBLES.every((q) => gaps(q) === 2));
  }
  assert.ok(!X.NAMED && !X.PAIRS && !JSON.stringify(X).includes('{'  + 'name'));
});
