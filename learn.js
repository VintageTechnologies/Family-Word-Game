// What Small-E has learnt about his own answers from the stars and thumbs-down families give them.
// Only his own lines and the kind of question are kept: no names, and nothing a player wrote.
const fs = require('fs');
const path = require('path');

const FILE = process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'small-e-learning.json') : null;
let notes = {}; // { answer: { stars, raters, shapes: { shape: { shown, devices, downs } } } }
let timer = null;

function load(data) {
  if (data !== undefined) { notes = data; return; }
  if (!FILE) return;
  try { notes = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { notes = {}; }
}

function save() {
  clearTimeout(timer);
  timer = null;
  if (!FILE) return;
  try {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE + '.tmp', JSON.stringify(notes));
    fs.renameSync(FILE + '.tmp', FILE);
  } catch (err) { console.error('could not save what Small-E learnt', err.message); }
}

// One of his answers has been scored: stars from raters devices, and downs of devices said
// it did not fit a question of this shape.
function record({ answer, shape, stars, raters, downs, devices }) {
  const n = notes[answer] = notes[answer] || { stars: 0, raters: 0, shapes: {} };
  n.stars += stars;
  n.raters += raters;
  const s = n.shapes[shape] = n.shapes[shape] || { shown: 0, devices: 0, downs: 0 };
  s.shown += 1;
  s.devices += devices;
  s.downs += downs;
  if (FILE && !timer) timer = setTimeout(save, 2000);
}

// How keen he should be to use an answer for this shape of question. 0 = never again.
function weight(answer, shape) {
  const n = notes[answer];
  if (!n) return 3.5;
  const s = n.shapes[shape];
  // Most of the room said it did not fit this kind of question.
  if (s && s.downs >= 2 && s.downs * 2 > s.devices) return 0;
  const average = n.raters ? n.stars / n.raters : 3;
  // Scored often and still not funny: nearly retired.
  if (n.raters >= 8 && average < 2) return 0.2;
  return 0.5 + average - (s && s.devices ? 2 * s.downs / s.devices : 0);
}

// Choose among options, favouring the ones families have liked. random() is 0 to 1.
function choose(options, shape, random) {
  const key = (o) => [].concat(o).join(' + ');
  const weights = options.map((o) => Math.max(0, weight(key(o), shape)));
  const total = weights.reduce((a, b) => a + b, 0);
  if (!total) return options[Math.floor(random() * options.length)];
  let at = random() * total;
  for (let i = 0; i < options.length; i++) {
    at -= weights[i];
    if (at < 0) return options[i];
  }
  return options[options.length - 1];
}

load();
module.exports = { load, save, record, weight, choose, summary: () => notes };
