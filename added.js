// Answers people have added for Small-E, with who added them, and the owner's private list.
// An answer is used straight away in the game it was added in. Other games only get it once
// the owner approves it, so a stranger cannot put words into your family's game.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const FILE = process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'added-answers.json') : null;
const KINDS = ['thing', 'said', 'place', 'reason', 'doing', 'food', 'title'];
const MAX = 3000;
const MAX_WRONG = 10;            // wrong passcodes allowed...
const WINDOW = 15 * 60 * 1000;   // ...in this long

let data = { owner: null, answers: [] };
let wrong = [];
if (FILE) {
  try { data = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (err) {
    // A damaged file must not reopen the owner's page to whoever turns up first.
    if (err.code !== 'ENOENT') throw err;
  }
}

function save() {
  if (!FILE) return;
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE + '.tmp', JSON.stringify(data));
  fs.renameSync(FILE + '.tmp', FILE);
}

function add({ text, kind, by, game }) {
  if (data.answers.length >= MAX) return null;
  const entry = { id: crypto.randomBytes(6).toString('hex'), text, kind, by, game, at: Date.now(), approved: false };
  data.answers.push(entry);
  save();
  return entry;
}

const approved = (kind) => data.answers.filter((a) => a.approved && a.kind === kind).map((a) => a.text);
const isApproved = (text) => data.answers.some((a) => a.approved && a.text === text);

const hash = (pass, salt) => crypto.scryptSync(pass, salt, 32).toString('hex');

// One request from the owner's page: { action, pass, id }. Returns [status, body].
function owner(req) {
  const action = String(req.action || '');
  const pass = String(req.pass || '');
  if (action === 'hello') return [200, { claimed: !!data.owner }];
  if (action === 'claim') {
    if (data.owner) return [403, { error: 'A passcode has already been set.' }];
    if (pass.length < 8 || pass.length > 200) return [400, { error: 'Use at least 8 characters.' }];
    const salt = crypto.randomBytes(16).toString('hex');
    data.owner = { salt, hash: hash(pass, salt) };
    save();
    return [200, { answers: data.answers }];
  }
  if (!data.owner) return [403, { error: 'Set a passcode first.' }];
  wrong = wrong.filter((t) => t > Date.now() - WINDOW);
  if (wrong.length >= MAX_WRONG) return [429, { error: 'Too many wrong passcodes. Try again in 15 minutes.' }];
  const ok = pass.length <= 200 && crypto.timingSafeEqual(
    Buffer.from(hash(pass, data.owner.salt), 'hex'), Buffer.from(data.owner.hash, 'hex'));
  if (!ok) { wrong.push(Date.now()); return [403, { error: 'That passcode is not right.' }]; }
  if (action !== 'list') {
    const entry = data.answers.find((a) => a.id === req.id);
    if (!entry) return [404, { error: 'That answer has already gone.' }];
    if (action === 'approve') entry.approved = true;
    else if (action === 'unapprove') entry.approved = false;
    else if (action === 'remove') data.answers = data.answers.filter((a) => a !== entry);
    else return [400, { error: 'Unknown request.' }];
    save();
  }
  return [200, { answers: data.answers }];
}

module.exports = { KINDS, add, approved, isApproved, owner };
