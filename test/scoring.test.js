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

test('first, second and third are worth three, two and one, and nobody picks their own', () => {
  const cards = buildCards(entries(['Beer', 'beer', 'BBQ']));
  const points = tally(cards, { p0: [1], p1: [0, 1], p2: [0] }, ['p0', 'p1', 'p2']);
  assert.deepStrictEqual(cards.map((c) => [c.points, c.raters, c.tops]), [[3, 1, 1], [5, 2, 1]]);
  assert.deepStrictEqual(points, { p0: 3, p1: 3, p2: 5 });
  const four = buildCards(entries(['A1', 'B2', 'C3', 'D4', 'E5']));
  // A fourth pick and a repeat count for nothing.
  tally(four, { p0: [1, 2, 3, 4], p1: [2, 2, 0], p4: [1] }, ['p0', 'p1', 'p4']);
  assert.deepStrictEqual(four.map((c) => c.points), [2, 6, 5, 1, 0]);
});

test('awards name the funniest answer and a clean sweep', () => {
  const names = { a: 'Mam', b: 'Dad', c: 'Nan' };
  const history = [{
    question: 'Q', passed: ['b'],
    cards: [{ text: 'Bagpipes', authors: ['a'], points: 2, raters: 2 }, { text: 'Socks', authors: ['c'], points: 0, raters: 2 }]
  }, {
    question: 'Q2', passed: [],
    cards: [{ text: 'X', authors: ['a', 'b'], points: 1, raters: 1 }, { text: 'Y', authors: ['c'], points: 1, raters: 2 }]
  }];
  const got = Object.fromEntries(awards(history, names).map((x) => [x.title, x.names]));
  assert.deepStrictEqual(got, { 'Funniest answer of the game': 'Mam', 'Clean sweep': 'Mam', 'Great minds': 'Mam and Dad', 'Pass master': 'Dad' });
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
  for (let i = 0; i < 4; i++) rated.record('Dud ________', 1, 4);
  assert.ok(rated.retired('Dud ________'), 'most people passed');
  for (let i = 0; i < 4; i++) rated.record('Fine ________', 3, 4);
  for (let i = 0; i < 2; i++) { rated.record('Binned ________', 3, 3); rated.scrapped('Binned ________'); }
  assert.ok(!rated.retired('Fine ________') && !rated.retired('Binned ________') && !rated.retired('New ________'));
  rated.scrapped('Binned ________');
  assert.ok(rated.retired('Binned ________'), 'scrapped three times out of five');
  rated.bored('Fine ________');
  assert.ok(rated.weight('Fine ________') < 1 && rated.weight('Fine ________') > 0.5 && !rated.retired('Fine ________'), 'one complaint makes it rarer, not gone');
  assert.strictEqual(rated.weight('New ________'), 1);
  rated.load({});
});

test('Small-E cannot win on second places just because everybody is able to pick him', () => {
  const cards = [['a'], ['b'], ['small-e']].map((authors) => ({ text: authors[0], authors, points: 0 }));
  const robot = (id) => id === 'small-e';
  // Two people put each other first and him second: he has twice the voters, not twice the laughs.
  assert.deepStrictEqual(tally(cards, { a: [1, 2], b: [0, 2] }, ['a', 'b'], robot), { a: 3, b: 3, 'small-e': 2 });
  // Somebody who did not vote changes nothing.
  assert.strictEqual(tally(cards, { a: [1, 2], b: [0, 2] }, ['a', 'b', 'c'], robot)['small-e'], 2);
  // He still wins when everybody really does put him first.
  assert.deepStrictEqual(tally(cards, { a: [2, 1], b: [2, 0] }, ['a', 'b'], robot), { a: 2, b: 2, 'small-e': 3 });
});
