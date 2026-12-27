// Answers become anonymous cards; everyone's top three become points.

const { plain } = require('./public/sentence');

const ARTICLES = new Set(['the', 'a', 'an']);

// Lower-case words with accents and punctuation removed, leading article dropped.
function wordsOf(text) {
  const words = String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  if (words.length > 1 && ARTICLES.has(words[0])) words.shift();
  return words;
}

// Key used to spot the same answer: ignores capitals, spacing, punctuation and a plural "s".
function keyOf(words) {
  const joined = words.join('');
  return joined.length > 3 ? joined.replace(/s$/, '') : joined;
}

// entries: [{ id, text }]. Blank and single-letter answers are left out; identical answers share one card.
// Returns [{ text, authors: [id], points, raters }].
function buildCards(entries) {
  const byKey = new Map();
  for (const e of entries) {
    // Sentence case: a capital to start, and the rest as it was typed.
    const typed = String(e.text || '').replace(/\s+/g, ' ').trim();
    const text = typed.charAt(0).toUpperCase() + typed.slice(1);
    const words = wordsOf(text);
    // Nothing, or a lone letter or digit, is not an answer: it counts as a pass.
    // An answer with one of its gaps left empty is not an answer either.
    if (!text || (text.length === 1 && words.length) || /^\+|\+$|\+ \+/.test(text)) continue;
    const key = words.length ? keyOf(words) : text;
    let card = byKey.get(key);
    if (!card) {
      card = { text, authors: [], points: 0, raters: 0 };
      byKey.set(key, card);
    }
    card.authors.push(e.id);
  }
  return [...byKey.values()];
}

// Funniest, second and third.
const PLACES = [3, 2, 1];

// votes: { voterId: [cardIndex, ...] }, funniest first: three points, two and one. Everyone who
// wrote a card gets all of its points; nobody can pick their own. voters: everyone who could have.
// A robot that does not vote can be picked by one more person than anybody who does, so its points
// are scaled down to match. With two people voting he used to win on two
// second places against one first.
function tally(cards, votes, voters, robot = () => false, places = PLACES) {
  cards.forEach((c, i) => {
    c.points = 0;
    c.tops = 0; // how many put it first
    for (const [id, picks] of Object.entries(votes)) {
      if (c.authors.includes(id)) continue;
      const place = [...new Set([].concat(picks))].slice(0, places.length).indexOf(i);
      if (place < 0) continue;
      c.points += places[place];
      if (place === 0) c.tops += 1;
    }
    c.raters = voters.filter((id) => !c.authors.includes(id)).length;
    c.given = c.points; // before any scaling
    // Only the people who did vote count: not somebody the host carried on without.
    const cast = voters.filter((id) => votes[id] && [].concat(votes[id]).length && !c.authors.includes(id)).length;
    if (cast > 1 && c.authors.every(robot) && !c.authors.some((id) => votes[id])) c.points = Math.round(c.points * (cast - 1) / cast);
  });
  const points = {};
  for (const c of cards) for (const id of c.authors) points[id] = (points[id] || 0) + c.points;
  return points;
}

const listNames = (names) => (names.length < 2
  ? names.join('')
  : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]);

// history: [{ question, cards: [{ text, authors, points, raters }], passed: [id] }].
// names: { id: name }. The answer with the most votes, earliest first on a tie. null if there were none.
const bestAnswer = (history, names) => topAnswers(history, names, 1)[0] || null;

function topAnswers(history, names, count) {
  return history.flatMap((h) => h.cards.map((c) => ({ h, c })))
    .filter(({ c }) => c.points > 0)
    .sort((a, b) => b.c.points - a.c.points)
    .slice(0, count)
    .map(({ h, c }) => ({ text: c.text, question: h.question, points: c.points, names: listNames(c.authors.map((id) => names[id] || '?')) }));
}

// Everyone tied on the highest count, as long as it reaches min.
function leaders(counts, min) {
  const top = Math.max(0, ...Object.values(counts));
  if (top < min) return null;
  return { ids: Object.keys(counts).filter((id) => counts[id] === top), n: top };
}

// End-of-game family awards: [{ icon, title, names, detail }]. Only the ones somebody earned.
function awards(history, names) {
  const out = [];
  const everyone = Object.keys(names).length;
  const who = (ids) => listNames(ids.map((id) => names[id]));
  const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times');
  const bump = (counts, id) => { counts[id] = (counts[id] || 0) + 1; };

  const best = bestAnswer(history, names);
  if (best) {
    out.push({ icon: '🏆', title: 'Funniest answer of the game', names: best.names,
      detail: `${plain(best.question, best.text, Object.values(names).flatMap((n) => n.split(' & ')))}` });
  }

  const perfect = {};
  const passes = {};
  let twin = null;
  for (const h of history) {
    for (const c of h.cards) {
      if (c.authors.length > 1 && !twin) twin = c;
      if (c.raters >= 2 && (c.tops === undefined ? c.points : c.tops) === c.raters) c.authors.forEach((id) => bump(perfect, id));
    }
    h.passed.forEach((id) => bump(passes, id));
  }

  const full = leaders(perfect, 1);
  if (full) {
    out.push({ icon: '🌟', title: 'Clean sweep', names: who(full.ids),
      detail: `Everybody's favourite, ${times(full.n)}. Show-off.` });
  }
  if (twin) {
    out.push({ icon: '🧠', title: 'Great minds', names: who(twin.authors),
      detail: `${twin.authors.length === 2 ? 'Both' : 'All'} wrote “${twin.text}”. One brain between them.` });
  }

  const pass = leaders(passes, 1);
  if (pass && pass.ids.length < everyone) {
    out.push({ icon: '🙈', title: 'Pass master', names: who(pass.ids),
      detail: `Passed ${times(pass.n)}. Saving the good stuff for next game.` });
  }
  return out;
}

module.exports = { PLACES, wordsOf, keyOf, buildCards, tally, bestAnswer, topAnswers, awards };
