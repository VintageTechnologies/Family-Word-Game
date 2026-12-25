// Family Word Game server: serves the web app and keeps every device in a room in sync.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { PROMPTS, NAMED, PAIRS } = require('./prompts');
const { buildCards, tally, bestAnswer, awards, MAX_STARS } = require('./scoring');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MAX_PLAYERS = 16;
const MAX_MATES = 5; // extra people sharing one player's device
const REVEAL_MS = 3500;
const ROOM_IDLE_MS = 3 * 60 * 60 * 1000;

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const MIN_SCORERS = 2; // nobody scores their own answer, so one player cannot score

const ALLOWED = {
  questions: [3, 5, 8, 10],
  timer: [60, 90, 120, 180, 0] // 0 = unlimited
};
const DEFAULTS = { rounds: 3, questions: 5, timer: 120 };

const rooms = new Map();

// ---------- web pages ----------

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    return res.end('ok');
  }
  const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC + path.sep)) {
    res.writeHead(403);
    return res.end();
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not found');
    }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(data);
  });
});

// ---------- helpers ----------

const pick = (list) => list[crypto.randomInt(list.length)];

function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeCode() {
  for (;;) {
    let code = '';
    for (let i = 0; i < 4; i++) code += pick(CODE_CHARS);
    if (!rooms.has(code)) return code;
  }
}

// Everyone on a player's device: the player first, then anyone they added.
const peopleOf = (p) => [p.name, ...p.mates];
const labelOf = (p) => peopleOf(p).join(' & ');

function cleanName(raw, room) {
  let name = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 20) || 'Player';
  if (room) {
    const taken = new Set(room.players.flatMap(peopleOf).map((n) => n.toLowerCase()));
    const base = name;
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base} ${n}`;
  }
  return name;
}

function send(ws, msg) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
}

// ---------- room state ----------

function newPlayer(name) {
  return {
    id: crypto.randomBytes(6).toString('hex'),
    token: crypto.randomBytes(16).toString('hex'),
    name,
    mates: [],
    score: 0,
    ws: null
  };
}

function resetGame(room) {
  room.phase = 'lobby';
  room.round = 0;
  room.usedPrompts = [];
  room.nameQueue = [];
  room.questions = [];
  room.answers = {};
  room.done = new Set();
  room.endsAt = null;
  room.q = 0;          // which question is on stage during review
  room.stage = null;   // reveal -> vote -> names
  room.cardSets = [];  // one list of anonymous answer cards per question
  room.revealed = 0;
  room.ratings = {};   // { playerId: { cardIndex: stars } } for the question on stage
  room.roundPoints = {};
  room.history = [];   // every question played, for round highlights and end-of-game awards
  for (const p of room.players) p.score = 0;
}

const cardsNow = (room) => room.cardSets[room.q] || [];
// The cards a player scores: every one they did not write.
const toScore = (room, p) => cardsNow(room).map((c, i) => (c.authors.includes(p.id) ? -1 : i)).filter((i) => i >= 0);
const mayVote = (room, p) => toScore(room, p).length > 0;
const finished = (room, p) => toScore(room, p).every((i) => (room.ratings[p.id] || {})[i]);
const canVote = (room) => room.players.length >= MIN_SCORERS && room.players.some((p) => p.ws && mayVote(room, p));

// What one player is allowed to see. Answers stay private while playing, and
// nobody is told who wrote a card until the scoring on it has closed.
function viewFor(room, player) {
  const voting = room.phase === 'review' && room.stage === 'vote';
  const v = {
    t: 'state',
    now: Date.now(),
    code: room.code,
    phase: room.phase,
    you: player.id,
    hostId: room.hostId,
    settings: room.settings,
    round: room.round,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      mates: p.mates,
      label: labelOf(p),
      score: p.score,
      connected: !!p.ws,
      done: voting ? finished(room, p) : room.done.has(p.id)
    }))
  };
  if (['playing', 'review', 'scores'].includes(room.phase)) {
    v.questions = room.questions;
  }
  if (room.phase === 'playing') {
    v.endsAt = room.endsAt;
    v.myAnswers = room.answers[player.id] || [];
  }
  if (room.phase === 'review') {
    const named = room.stage === 'names';
    v.q = room.q;
    v.stage = room.stage;
    v.revealed = room.revealed;
    v.canVote = canVote(room);
    v.cards = cardsNow(room).map((c, i) => {
      const card = { text: room.stage !== 'reveal' || i < room.revealed ? c.text : null };
      if (room.stage !== 'reveal') card.mine = c.authors.includes(player.id);
      if (named) Object.assign(card, { authors: c.authors, points: c.points, raters: c.raters });
      return card;
    });
    if (voting) {
      v.myRatings = room.ratings[player.id] || {};
      const scorers = room.players.filter((p) => p.ws && mayVote(room, p));
      v.voters = scorers.length;
      v.voted = scorers.filter((p) => finished(room, p)).length;
    }
    if (named) {
      const wrote = new Set(cardsNow(room).flatMap((c) => c.authors));
      v.passed = room.players.filter((p) => !wrote.has(p.id)).map((p) => p.id);
    }
  }
  if (room.phase === 'scores' || room.phase === 'results') {
    v.roundPoints = room.roundPoints;
    const names = Object.fromEntries(room.players.map((p) => [p.id, labelOf(p)]));
    if (room.phase === 'scores') v.best = bestAnswer(room.history.filter((h) => h.round === room.round), names);
    else v.awards = awards(room.history, names);
  }
  return v;
}

function broadcast(room) {
  room.touched = Date.now();
  for (const p of room.players) send(p.ws, viewFor(room, p));
}

// ---------- game flow ----------

function startRound(room) {
  clearTimeout(room.timer);
  room.round += 1;

  // About half the questions are about the people playing, sharing the names round fairly.
  const count = room.settings.questions;
  const unused = (list, n) => {
    let fresh = list.filter((c) => !room.usedPrompts.includes(c));
    if (fresh.length < n) {
      room.usedPrompts = room.usedPrompts.filter((c) => !list.includes(c));
      fresh = list;
    }
    const chosen = shuffle(fresh).slice(0, n);
    room.usedPrompts.push(...chosen);
    return chosen;
  };
  const aboutUs = Math.ceil(count / 2);
  const people = room.players.flatMap(peopleOf);
  // Everybody gets a turn before anybody is named again, carrying on from round to round.
  const nextName = (not) => {
    if (!room.nameQueue.some((n) => n !== not)) room.nameQueue.push(...shuffle(people));
    return room.nameQueue.splice(room.nameQueue.findIndex((n) => n !== not), 1)[0];
  };
  // Some of those set two people against each other.
  const pairs = people.length < 2 || aboutUs < 2 ? 0 : aboutUs < 4 ? 1 : 2;
  const fill = (q) => {
    const name = nextName();
    const text = q.split('{name}').join(name);
    return q.includes('{other}') ? text.split('{other}').join(nextName(name)) : text;
  };
  room.questions = shuffle([
    ...unused(PAIRS, pairs).map(fill),
    ...unused(NAMED, aboutUs - pairs).map(fill),
    ...unused(PROMPTS, count - aboutUs)
  ]);

  room.answers = {};
  room.done = new Set();
  room.cardSets = [];
  room.roundPoints = {};
  for (const p of room.players) room.roundPoints[p.id] = 0;
  room.endsAt = null;
  room.phase = 'reveal';
  broadcast(room);

  room.timer = setTimeout(() => {
    room.phase = 'playing';
    const secs = room.settings.timer;
    room.endsAt = secs ? Date.now() + secs * 1000 : null;
    if (secs) room.timer = setTimeout(() => endRound(room), secs * 1000 + 400);
    broadcast(room);
  }, REVEAL_MS);
}

function endRound(room) {
  if (room.phase !== 'playing') return;
  clearTimeout(room.timer);
  // Shuffle each question's cards so their order gives nothing away.
  room.cardSets = room.questions.map((_, q) =>
    shuffle(buildCards(
      room.players.map((p) => ({ id: p.id, text: (room.answers[p.id] || [])[q] || '' }))
    ))
  );
  room.phase = 'review';
  room.q = 0;
  stageQuestion(room);
  broadcast(room);
}

function stageQuestion(room) {
  room.revealed = 0;
  room.ratings = {};
  room.stage = cardsNow(room).length ? 'reveal' : 'names';
  if (room.stage === 'names') remember(room);
}

// Keep the finished question for the round highlight and the awards.
function remember(room) {
  const cards = cardsNow(room);
  const wrote = new Set(cards.flatMap((c) => c.authors));
  room.history.push({
    round: room.round,
    question: room.questions[room.q],
    cards: cards.map((c) => ({ text: c.text, authors: c.authors, points: c.points, raters: c.raters })),
    given: Object.fromEntries(Object.entries(room.ratings).map(([id, g]) => [id, Object.values(g)])),
    passed: room.players.filter((p) => !wrote.has(p.id)).map((p) => p.id)
  });
}

// Close the scoring, add it up, and let everyone see who wrote what.
function showNames(room) {
  const points = tally(cardsNow(room), room.ratings);
  for (const p of room.players) {
    const n = points[p.id] || 0;
    p.score += n;
    room.roundPoints[p.id] = (room.roundPoints[p.id] || 0) + n;
  }
  room.stage = 'names';
  remember(room);
}

function next(room) {
  if (room.phase === 'rules') return startRound(room);
  if (room.phase === 'review') {
    if (room.stage === 'reveal') {
      if (room.revealed < cardsNow(room).length) room.revealed += 1;
      else if (canVote(room)) room.stage = 'vote';
      else showNames(room);
    } else if (room.stage === 'vote') {
      showNames(room);
    } else if (room.q < room.questions.length - 1) {
      room.q += 1;
      stageQuestion(room);
    } else {
      room.phase = room.round >= room.settings.rounds ? 'results' : 'scores';
    }
    broadcast(room);
  } else if (room.phase === 'scores') {
    startRound(room);
  } else if (room.phase === 'results') {
    resetGame(room);
    broadcast(room);
  }
}

function applySettings(room, s) {
  if (!s || typeof s !== 'object') return;
  const out = { ...room.settings };
  const rounds = Number(s.rounds);
  if (Number.isInteger(rounds) && rounds >= 1 && rounds <= 10) out.rounds = rounds;
  if (ALLOWED.questions.includes(Number(s.questions))) out.questions = Number(s.questions);
  if (ALLOWED.timer.includes(Number(s.timer))) out.timer = Number(s.timer);
  room.settings = out;
}

// ---------- messages from devices ----------

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });

function attach(ws, room, player) {
  if (player.ws && player.ws !== ws) {
    player.ws.ctx = null;
    player.ws.close();
  }
  player.ws = ws;
  ws.ctx = { room, player };
  send(ws, { t: 'joined', code: room.code, token: player.token, name: player.name });
  broadcast(room);
}

function onMessage(ws, m) {
  if (m.t === 'create') {
    const code = makeCode();
    const player = newPlayer(cleanName(m.name));
    const room = { code, players: [player], hostId: player.id, settings: { ...DEFAULTS }, timer: null };
    resetGame(room);
    rooms.set(code, room);
    return attach(ws, room, player);
  }

  if (m.t === 'join' || m.t === 'rejoin') {
    const room = rooms.get(String(m.code || '').toUpperCase().trim());
    if (!room) return send(ws, { t: 'error', gone: m.t === 'rejoin', msg: 'That game was not found. Check the code and try again.' });
    if (m.t === 'rejoin') {
      const player = room.players.find((p) => p.token === m.token);
      if (!player) return send(ws, { t: 'error', gone: true, msg: 'Please join the game again.' });
      return attach(ws, room, player);
    }
    if (room.players.length >= MAX_PLAYERS) return send(ws, { t: 'error', msg: 'That game is full (16 players).' });
    const player = newPlayer(cleanName(m.name, room));
    room.players.push(player);
    return attach(ws, room, player);
  }

  if (!ws.ctx) return;
  const { room, player } = ws.ctx;
  const isHost = player.id === room.hostId;

  switch (m.t) {
    case 'answers':
      if (room.phase !== 'playing' || !Array.isArray(m.answers)) return;
      room.answers[player.id] = room.questions.map((_, i) => String(m.answers[i] || '').slice(0, 60));
      room.touched = Date.now();
      return;
    case 'done':
      if (room.phase !== 'playing') return;
      if (m.done === false) room.done.delete(player.id);
      else room.done.add(player.id);
      if (room.players.filter((p) => p.ws).every((p) => room.done.has(p.id))) return endRound(room);
      return broadcast(room);
    case 'settings':
      if (!isHost || room.phase !== 'lobby') return;
      applySettings(room, m.settings);
      return broadcast(room);
    case 'addMate':
      if (room.phase !== 'lobby' || player.mates.length >= MAX_MATES || !String(m.name || '').trim()) return;
      player.mates.push(cleanName(m.name, room));
      return broadcast(room);
    case 'removeMate':
      if (room.phase !== 'lobby') return;
      player.mates = player.mates.filter((n) => n !== m.name);
      return broadcast(room);
    case 'start':
      if (!isHost || room.phase !== 'lobby') return;
      // Everyone reads the rules first; the host then starts round one with "next".
      room.phase = 'rules';
      return broadcast(room);
    case 'endRound':
      if (!isHost) return;
      return endRound(room);
    case 'rate': {
      if (room.phase !== 'review' || room.stage !== 'vote') return;
      const card = cardsNow(room)[m.card];
      const stars = Number(m.stars);
      if (!card || card.authors.includes(player.id)) return; // no scoring your own answer
      if (!Number.isInteger(stars) || stars < 1 || stars > MAX_STARS) return;
      (room.ratings[player.id] = room.ratings[player.id] || {})[m.card] = stars;
      // Scoring closes by itself once everyone has scored every answer.
      if (room.players.filter((p) => p.ws && mayVote(room, p)).every((p) => finished(room, p))) showNames(room);
      return broadcast(room);
    }
    case 'next':
      if (!isHost) return;
      return next(room);
    default:
  }
}

wss.on('connection', (ws) => {
  ws.ctx = null;
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    try { onMessage(ws, m); } catch (err) { console.error('message failed', err); }
  });
  ws.on('close', () => {
    if (!ws.ctx) return;
    const { room, player } = ws.ctx;
    if (player.ws === ws) {
      player.ws = null;
      broadcast(room);
    }
  });
});

// Drop dead connections and forget rooms nobody has used for a while.
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false;
    ws.ping();
  }
  const cutoff = Date.now() - ROOM_IDLE_MS;
  for (const [code, room] of rooms) {
    if (room.touched < cutoff && !room.players.some((p) => p.ws)) {
      clearTimeout(room.timer);
      rooms.delete(code);
    }
  }
}, 30000).unref();

server.listen(PORT, () => console.log(`Family Word Game listening on ${PORT}`));


