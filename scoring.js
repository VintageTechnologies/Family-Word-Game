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

module.exports = { wordsOf, keyOf, buildCards, tally };
