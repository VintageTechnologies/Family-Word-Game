const test = require('node:test');
const assert = require('node:assert');
const { buildCards, tally, awards } = require('../scoring');

const entries = (texts) => texts.map((text, i) => ({ id: 'p' + i, text }));

test('blank answers make no card', () => {
  assert.strictEqual(buildCards(entries(['', '   ', 'Beer'])).length, 1);
  assert.deepStrictEqual(buildCards(entries(['C', ' c ', '7', 'Ox', '🍺'])).map((c) => c.text), ['Ox', '🍺'], 'a lone letter is a pass');
});

test('the same answer is one card shared by its authors', () => {
  const cards = buildCards(entries(['Boots', ' boot ', 'BIRD BATH', 'birdbath', 'Bus']));
  assert.deepStrictEqual(cards.map((c) => c.authors), [['p0', 'p1'], ['p2', 'p3'], ['p4']]);
  assert.strictEqual(cards[0].text, 'Boots');
});

test('every star is a point for everyone who wrote the card, and nobody scores their own', () => {
  const cards = buildCards(entries(['Beer', 'beer', 'BBQ']));
  const points = tally(cards, { p0: { 0: 5, 1: 3 }, p1: { 1: 4 }, p2: { 0: 2, 1: 5 } });
  assert.deepStrictEqual(cards.map((c) => [c.points, c.raters]), [[2, 1], [7, 2]]);
  assert.deepStrictEqual(points, { p0: 2, p1: 2, p2: 7 });
});

test('awards name the funniest answer and the judges', () => {
  const names = { a: 'Mam', b: 'Dad', c: 'Nan' };
  const history = [{
    question: 'Q', passed: ['b'],
    cards: [{ text: 'Bagpipes', authors: ['a'], points: 10, raters: 2 }, { text: 'Socks', authors: ['c'], points: 3, raters: 2 }],
    given: { a: [1], b: [5, 2], c: [5] }
  }, {
    question: 'Q2', passed: [],
    cards: [{ text: 'X', authors: ['a', 'b'], points: 4, raters: 1 }, { text: 'Y', authors: ['c'], points: 4, raters: 2 }],
    given: { a: [1, 2], b: [5], c: [5, 4] }
  }];
  const got = Object.fromEntries(awards(history, names).map((x) => [x.title, x.names]));
  assert.deepStrictEqual(got, {
    'Funniest answer of the game': 'Mam', 'Full marks': 'Mam', 'Great minds': 'Mam and Dad',
    'Hardest to please': 'Mam', 'Soft touch': 'Nan', 'Pass master': 'Dad'
  });
});

test('every question about a player has a name slot, and no other question does', () => {
  const { PROMPTS, NAMED } = require('../prompts');
  assert.ok(NAMED.length >= 20 && NAMED.every((q) => q.includes('{name}')));
  assert.ok(PROMPTS.every((q) => !q.includes('{name}')));
  assert.strictEqual(new Set([...PROMPTS, ...NAMED]).size, PROMPTS.length + NAMED.length);
});
