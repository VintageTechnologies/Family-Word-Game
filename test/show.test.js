const test = require('node:test');
const assert = require('node:assert/strict');
const show = require('../public/show');
const { DOUBLES, materialFor, ROBOT_ANSWERS } = require('../prompts');

const state = { showSeed: 14, round: 1, settings: { questions: 5 }, players: [
  { name: 'Nan', mates: ['Mam'] }, { name: 'Small-E', robot: true }
] };

test('shared commentary ignores private details, device ID and rating state', () => {
  const lines = new Set();
  for (let revealed = 1; revealed <= 16; revealed++) {
    const event = { ...state, revealed };
    const joke = show.say('turning', event);
    assert.deepEqual(joke, show.say('turning', { ...event, you: 'other', myRatings: { 1: 5 }, cards: [{mine:true}] }));
    lines.add(joke.line);
  }
  assert.equal(lines.size, 16);
});

test('Small-E reacts to a win and a loss and preserves names literally', () => {
  assert.equal(show.say('robotChampion', state).mood, 'cheer');
  assert.equal(show.say('robotLose', state).mood, 'sulk');
  const name = '$&{name}';
  assert.ok(show.say('robotLast', { ...state, showSeed:0 }, name).line.includes(name));
});

test('all two-gap templates have at least two matched comedy pairs', () => {
  const { CHEEKY, ADULT } = require('../styles');
  for (const q of [...DOUBLES, ...CHEEKY.DOUBLES, ...ADULT.DOUBLES]) {
    const options = materialFor(q, []);
    assert.ok(options.length >= 2, q);
    for (const pair of options) {
      assert.equal(pair.length, 2);
      for (const text of pair) {
        assert.ok(ROBOT_ANSWERS.includes(text) && text.length <= 40 && !text.includes(' + '), text);
        assert.ok(!materialFor(q, [text]).flat().includes(text));
      }
    }
  }
});

test('every opening line is shown once before any repeats', () => {
  let seen = null;
  const first = [];
  for (let i = 0; i < 41; i++) { const next = show.nextWelcome(seen); seen = next.seen; first.push(next.line); }
  assert.equal(new Set(first.slice(0, 40)).size, 40);
  assert.notEqual(first[40], first[39]);
  assert.equal(show.say('signature', { ...state, showSeed: 3 }).line, 'May the funniest human come second.');
});
