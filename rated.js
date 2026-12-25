// Which of the game's own questions get the laughs, so that the duds can be rested.
// Only the wording as written is kept, before any names go in: nothing a player wrote.
const fs = require('fs');
const path = require('path');

const FILE = process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'question-ratings.json') : null;
let notes = {}; // { question: { asked, stars, raters, scraps } }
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
  } catch (err) { console.error('could not save the question ratings', err.message); }
}

const note = (question) => {
  if (FILE && !timer) timer = setTimeout(save, 2000);
  return (notes[question] = notes[question] || { asked: 0, stars: 0, raters: 0, scraps: 0 });
};

// A question has been played: the stars its answers got, from how many scores.
function record(question, stars, raters) {
  const n = note(question);
  n.asked += 1;
  n.stars += stars;
  n.raters += raters;
}

// A player binned it.
function scrapped(question) { note(question).scraps += 1; }

// Rested once it has had a fair go: scrapped half the times it came up, or scored often and
// averaging under a star and a half.
function retired(question) {
  const n = notes[question];
  if (!n) return false;
  const shown = n.asked + n.scraps;
  if (shown >= 5 && n.scraps * 2 >= shown) return true;
  return n.asked >= 4 && n.raters >= 12 && n.stars / n.raters < 1.5;
}

load();
module.exports = { load, save, record, scrapped, retired, summary: () => notes };
