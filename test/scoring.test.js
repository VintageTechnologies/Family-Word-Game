const test = require('node:test');
const assert = require('node:assert');
const { buildCards, tally } = require('../scoring');

const entries = (texts) => texts.map((text, i) => ({ id: 'p' + i, text }));

test('blank answers make no card', () => {
  assert.strictEqual(buildCards(entries(['', '   ', 'Beer']), 'B').length, 1);
});

test('the same answer is one card shared by its authors', () => {
  const cards = buildCards(entries(['Boots', ' boot ', 'BIRD BATH', 'birdbath', 'Bus']), 'B');
  assert.deepStrictEqual(cards.map((c) => c.authors), [['p0', 'p1'], ['p2', 'p3'], ['p4']]);
  assert.strictEqual(cards[0].text, 'Boots');
});

test('answers off the letter are flagged but kept', () => {
  const cards = buildCards(entries(['Zebra', 'The Beatles', '🍺']), 'B');
  assert.deepStrictEqual(cards.map((c) => c.off), [true, false, true]);
  assert.deepStrictEqual(buildCards(entries(['Zebra']), null).map((c) => c.off), [false]);
});

test('each vote is a point for everyone who wrote the card', () => {
  const cards = buildCards(entries(['Beer', 'beer', 'BBQ']), 'B');
  const points = tally(cards, { p0: 1, p1: 1, p2: 0 });
  assert.deepStrictEqual(cards.map((c) => c.votes), [1, 2]);
  assert.deepStrictEqual(points, { p0: 1, p1: 1, p2: 2 });
});

test('every question about a player has a name slot, and no other question does', () => {
  const { PROMPTS, NAMED } = require('../prompts');
  assert.ok(NAMED.length >= 20 && NAMED.every((q) => q.includes('{name}')));
  assert.ok(PROMPTS.every((q) => !q.includes('{name}')));
  assert.strictEqual(new Set([...PROMPTS, ...NAMED]).size, PROMPTS.length + NAMED.length);
});
