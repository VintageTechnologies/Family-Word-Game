// Answers become anonymous cards; votes become points.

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

// entries: [{ id, text }]. Blank answers are left out; identical answers share one card.
// Returns [{ text, authors: [id], off, votes }]; off = does not begin with the round's letter.
function buildCards(entries, letter) {
  const L = letter ? String(letter).toLowerCase() : null;
  const byKey = new Map();
  for (const e of entries) {
    const text = String(e.text || '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    const words = wordsOf(text);
    const key = words.length ? keyOf(words) : text;
    let card = byKey.get(key);
    if (!card) {
      card = { text, authors: [], off: !!L && (!words.length || words[0][0] !== L), votes: 0 };
      byKey.set(key, card);
    }
    card.authors.push(e.id);
  }
  return [...byKey.values()];
}

// votes: { voterId: cardIndex }. Sets each card's votes and returns points per author.
// Everyone who wrote a card scores that card's votes.
function tally(cards, votes) {
  for (const c of cards) c.votes = 0;
  for (const i of Object.values(votes)) if (cards[i]) cards[i].votes += 1;
  const points = {};
  for (const c of cards) for (const id of c.authors) points[id] = (points[id] || 0) + c.votes;
  return points;
}

const listNames = (names) => (names.length < 2
  ? names.join('')
  : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]);

// history: [{ question, cards: [{ text, authors, votes }], passed: [id] }]. names: { id: name }.
// The answer with the most votes, earliest first on a tie. null if nothing was voted for.
function bestAnswer(history, names) {
  let best = null;
  for (const h of history) {
    for (const c of h.cards) {
      if (c.votes > 0 && (!best || c.votes > best.votes)) {
        best = { text: c.text, question: h.question, votes: c.votes, names: listNames(c.authors.map((id) => names[id])) };
      }
    }
  }
  return best;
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
  const who = (ids) => listNames(ids.map((id) => names[id]));
  const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times');
  const bump = (counts, id) => { counts[id] = (counts[id] || 0) + 1; };

  const best = bestAnswer(history, names);
  if (best) {
    out.push({ icon: '🏆', title: 'Funniest answer of the game', names: best.names,
      detail: `“${best.text}” for “${best.question}”. ${best.votes} vote${best.votes === 1 ? '' : 's'}.` });
  }

  const sweeps = {};
  const flops = {};
  const passes = {};
  let twin = null;
  for (const h of history) {
    const total = h.cards.reduce((n, c) => n + c.votes, 0);
    for (const c of h.cards) {
      if (c.authors.length > 1 && !twin) twin = c;
      if (total >= 2 && h.cards.length > 1) {
        if (c.votes === total) c.authors.forEach((id) => bump(sweeps, id));
        if (c.votes === 0) c.authors.forEach((id) => bump(flops, id));
      }
    }
    h.passed.forEach((id) => bump(passes, id));
  }

  const sweep = leaders(sweeps, 1);
  if (sweep) {
    out.push({ icon: '🧹', title: 'Clean sweep', names: who(sweep.ids),
      detail: `Took every single vote ${times(sweep.n)}. Show-off.` });
  }
  if (twin) {
    out.push({ icon: '🧠', title: 'Great minds', names: who(twin.authors),
      detail: `All wrote “${twin.text}”. One brain between them.` });
  }
  const flop = leaders(flops, 2);
  if (flop && flop.ids.length < Object.keys(names).length) {
    out.push({ icon: '🦗', title: 'Ahead of their time', names: who(flop.ids),
      detail: `${flop.n} answers, no votes. The world isn’t ready.` });
  }
  const pass = leaders(passes, 1);
  if (pass && pass.ids.length < Object.keys(names).length) {
    out.push({ icon: '🙈', title: 'Pass master', names: who(pass.ids),
      detail: `Passed ${times(pass.n)}. Saving the good stuff for next game.` });
  }
  return out;
}

module.exports = { wordsOf, keyOf, buildCards, tally, bestAnswer, awards };
