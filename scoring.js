// Scoring rules from SPEC.md section 5.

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

// Key used to spot duplicates: ignores capitals, spacing, punctuation and a plural "s".
function keyOf(words) {
  const joined = words.join('');
  return joined.length > 3 ? joined.replace(/s$/, '') : joined;
}

// entries: [{ id, text }]. marks: { [id]: 'accept' | 'reject' } set by the host.
// Returns [{ id, text, status, points }] where status is one of
// blank, invalid, duplicate, ok, accepted, rejected.
function scoreCategory(entries, letter, bonus, marks = {}) {
  const L = String(letter).toLowerCase();
  const info = entries.map((e) => {
    const text = String(e.text || '').trim();
    const words = wordsOf(text);
    const blank = words.length === 0;
    const valid = !blank && words[0][0] === L;
    const qualifying = words.filter((w) => w[0] === L).length;
    return { id: e.id, text, blank, valid, qualifying, key: keyOf(words) };
  });

  const counts = new Map();
  for (const i of info) {
    if (i.valid && marks[i.id] !== 'reject') counts.set(i.key, (counts.get(i.key) || 0) + 1);
  }

  return info.map((i) => {
    const full = bonus ? Math.max(1, i.qualifying) : 1;
    let status;
    let points = 0;
    if (i.blank) status = 'blank';
    else if (marks[i.id] === 'reject') status = 'rejected';
    else if (marks[i.id] === 'accept') { status = 'accepted'; points = full; }
    else if (!i.valid) status = 'invalid';
    else if (counts.get(i.key) > 1) status = 'duplicate';
    else { status = 'ok'; points = full; }
    return { id: i.id, text: i.text, status, points };
  });
}

module.exports = { wordsOf, keyOf, scoreCategory };
