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

test('Small-E has a suitable line for every kind of question', () => {
  const { PROMPTS, NAMED, PAIRS, shapeOf, materialFor } = require('../prompts');
  const shapes = {};
  for (const q of [...PROMPTS, ...NAMED, ...PAIRS]) {
    const shape = shapeOf(q);
    shapes[shape] = (shapes[shape] || 0) + 1;
    if (shape !== 'thing') assert.ok(materialFor(q, []).length >= 10, q);
  }
  assert.strictEqual(shapeOf('{name} was found asleep in ________'), 'place');
  assert.strictEqual(shapeOf('What {name} would text {other} from the moon'), 'said');
  assert.strictEqual(shapeOf('The elves went on strike because of ________'), 'reason');
  assert.strictEqual(shapeOf('{name} dared {other} to ________'), 'verb');
  assert.strictEqual(shapeOf('Something Nan keeps in her handbag'), 'thing');
});

test('Small-E drops an answer the room says does not fit, and favours the ones that score', () => {
  const learn = require('../learn');
  learn.load({});
  const fresh = learn.weight('The good scissors', 'place');
  learn.record({ answer: 'The good scissors', shape: 'place', stars: 4, raters: 2, downs: 2, devices: 3 });
  assert.strictEqual(learn.weight('The good scissors', 'place'), 0, 'most of the room gave it a thumbs-down');
  assert.ok(learn.weight('The good scissors', 'thing') > 0, 'it can still be used where a thing fits');
  learn.record({ answer: 'Nan’s airing cupboard', shape: 'place', stars: 14, raters: 3, downs: 0, devices: 3 });
  learn.record({ answer: 'Row Z, behind a pillar', shape: 'place', stars: 3, raters: 3, downs: 1, devices: 3 });
  assert.ok(learn.weight('Nan’s airing cupboard', 'place') > fresh);
  assert.ok(learn.weight('Row Z, behind a pillar', 'place') < fresh);
  let n = 0;
  const pick = () => learn.choose(['The good scissors', 'Nan’s airing cupboard', 'Row Z, behind a pillar'], 'place', () => (n++ % 100) / 100);
  const picks = Array.from({ length: 100 }, pick);
  assert.ok(!picks.includes('The good scissors'));
  assert.ok(picks.filter((p) => p.startsWith('Nan')).length > 60);
  learn.load({});
});

test('answers are shown in sentence case, as they were typed after the first letter', () => {
  assert.deepStrictEqual(buildCards(entries(['eating Nan’s sandwiches', 'my little brother + the receipt', 'élan'])).map((c) => c.text),
    ['Eating Nan’s sandwiches', 'My little brother + the receipt', 'Élan']);
});

test('a new commit is a new release, and a restart is not', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const { release } = require('../release');
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'fvf-'));
  const first = release('aaa', dir);
  assert.strictEqual(first.number, 10);
  assert.deepStrictEqual(release('aaa', dir), first);
  assert.strictEqual(release('bbb', dir).number, 11);
  assert.strictEqual(release('ccc', undefined).number, null);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('a gap left empty makes no card, and questions that keep falling flat are rested', () => {
  assert.strictEqual(buildCards([{ id: 'a', text: 'Socks + + gravy' }, { id: 'b', text: 'Socks + beans + gravy' }]).length, 1);
  const rated = require('../rated');
  rated.load({});
  for (let i = 0; i < 4; i++) rated.record('Dud ________', 4, 4);
  assert.ok(rated.retired('Dud ________'), 'a star each from sixteen scores');
  for (let i = 0; i < 4; i++) rated.record('Fine ________', 12, 4);
  for (let i = 0; i < 2; i++) { rated.record('Binned ________', 15, 3); rated.scrapped('Binned ________'); }
  assert.ok(!rated.retired('Fine ________') && !rated.retired('Binned ________') && !rated.retired('New ________'));
  rated.scrapped('Binned ________');
  assert.ok(rated.retired('Binned ________'), 'scrapped three times out of five');
  rated.load({});
});
