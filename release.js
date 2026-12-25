// The release number and when it went live, shown at the bottom of the opening screen.
// A new commit going live is a new release; a restart of the same one is not.
const fs = require('fs');
const path = require('path');

const FIRST = 10; // nine pull requests were released before the game counted for itself

function release(commit, dir) {
  if (!dir) return { number: null, at: null };
  const file = path.join(dir, 'release.json');
  let last = null;
  try { last = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* the first one counted */ }
  if (last && last.commit === commit) return last;
  const now = { number: last ? last.number + 1 : FIRST, at: Date.now(), commit };
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(now));
  } catch (err) { console.error('could not save the release number', err.message); }
  return now;
}

module.exports = { release };
