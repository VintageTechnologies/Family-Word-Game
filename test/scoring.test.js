const test = require('node:test');
const assert = require('node:assert');
const { scoreCategory } = require('../scoring');

const score = (texts, letter = 'B', bonus = true, marks = {}) =>
  scoreCategory(texts.map((text, i) => ({ id: String(i), text })), letter, bonus, marks);

test('valid unique answer scores 1', () => {
  assert.deepStrictEqual(score(['Badger', 'Bear']).map((r) => r.points), [1, 1]);
});

test('same answer scores 0, ignoring capitals, spacing and plurals', () => {
  const r = score(['Boots', ' boot ', 'BIRD BATH', 'birdbath', 'Bus']);
  assert.deepStrictEqual(r.map((x) => x.status), ['duplicate', 'duplicate', 'duplicate', 'duplicate', 'ok']);
  assert.deepStrictEqual(r.map((x) => x.points), [0, 0, 0, 0, 1]);
});

test('wrong letter and blank score 0', () => {
  const r = score(['Apple', '', '   ']);
  assert.deepStrictEqual(r.map((x) => x.status), ['invalid', 'blank', 'blank']);
});

test('bonus points for extra qualifying words', () => {
  assert.strictEqual(score(['Bob Barker'])[0].points, 2);
  assert.strictEqual(score(['Big Bad Bear'])[0].points, 3);
  assert.strictEqual(score(['Bradley Walsh'])[0].points, 1);
  assert.strictEqual(score(['Bob Barker'], 'B', false)[0].points, 1);
});

test('leading article is ignored', () => {
  assert.strictEqual(score(['The Beatles'])[0].status, 'ok');
  assert.strictEqual(score(['A Bug\'s Life'])[0].status, 'ok');
});

test('host can reject or accept', () => {
  const r = score(['Banana', 'Banana', 'Apple'], 'B', true, { 0: 'reject', 2: 'accept' });
  assert.deepStrictEqual(r.map((x) => x.status), ['rejected', 'ok', 'accepted']);
  assert.deepStrictEqual(r.map((x) => x.points), [0, 1, 1]);
});
