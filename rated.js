// Which of the game's own questions get the laughs, so that the duds can be rested.
// Only the wording as written is kept, before any names go in: nothing a player wrote.
const fs = require('fs');
const path = require('path');

const FILE = process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'question-ratings.json') : null;
let notes = {}; // { question: { asked, wrote, could, scraps, bored, cuts, ai } }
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
  return (notes[question] = notes[question] || { asked: 0, scraps: 0 });
};

// A question has been played: how many people wrote something, out of how many who could have.
function record(question, wrote, could) {
  const n = note(question);
  n.asked += 1;
  n.wrote = (n.wrote || 0) + wrote;
  n.could = (n.could || 0) + could;
}

// A player has quietly said it is boring.
function bored(question) { const n = note(question); n.bored = (n.bored || 0) + 1; }

// A host swiped it out of the cards coming up.
function cut(question) { const n = note(question); n.cuts = (n.cuts || 0) + 1; }

// Small-E wrote this one for a host, from their key words.
function made(question) { note(question).ai = true; }

// Out of 100: how many of the people asked had something to say, less a share for every time it
// was cut by a host, scrapped by a player or called boring. One that has never come up has no
// score, and is treated as a 70.
const UNPLAYED = 70;
function score(question) {
  const n = notes[question];
  if (!n) return null;
  const shown = n.asked + n.scraps + (n.cuts || 0);
  if (!shown && !n.bored) return null;
  const answered = ((n.wrote || 0) + 3 * UNPLAYED / 100) / ((n.could || 0) + 3);
  const against = ((n.cuts || 0) + n.scraps + (n.bored || 0) / 2) / (shown + 3);
  return Math.round(100 * Math.max(0, Math.min(1, answered - against)));
}

// How often to ask it: 1 is as often as any. The ones most people answer go to the top of the pile
// and the ones people get rid of sink. Each complaint counts against the number of times it has
// come up, so one grumpy player cannot kill a question.
function weight(question) {
  const n = notes[question];
  if (!n) return 1;
  const s = score(question);
  const liked = s === null ? 1 : Math.max(0.25, Math.min(1.6, s / UNPLAYED));
  return liked * (n.bored ? 1 / (1 + 4 * n.bored / (n.asked + n.scraps + 3)) : 1);
}

// A player binned it.
function scrapped(question) { note(question).scraps += 1; }

// Rested once it has had a fair go: scrapped half the times it came up, or passed by more than
// half of the people asked.
function retired(question) {
  const n = notes[question];
  if (!n) return false;
  const shown = n.asked + n.scraps;
  if (shown >= 5 && n.scraps * 2 >= shown) return true;
  return n.asked >= 4 && n.could >= 12 && n.wrote / n.could < 0.5;
}

load();
module.exports = { load, save, record, scrapped, bored, cut, made, score, weight, retired, summary: () => notes };
