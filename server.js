// Family Word Game server: serves the web app and keeps every device in a room in sync.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { CATEGORIES } = require('./categories');
const { scoreCategory } = require('./scoring');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MAX_PLAYERS = 16;
const REVEAL_MS = 3500;
const ROOM_IDLE_MS = 3 * 60 * 60 * 1000;

const EASY_LETTERS = 'ABCDEFGHLMNOPRSTW'.split('');
const ALL_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

const ALLOWED = {
  categories: [5, 8, 10, 12, 15],
  timer: [60, 90, 120, 180, 0] // 0 = unlimited
};
const DEFAULTS = { rounds: 3, categories: 12, timer: 120, difficultLetters: false, bonus: true };

const rooms = new Map();

// ---------- web pages ----------

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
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

function cleanName(raw, room) {
  let name = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 20) || 'Player';
  if (room) {
    const taken = new Set(room.players.map((p) => p.name.toLowerCase()));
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
    score: 0,
    ws: null
  };
}

function resetGame(room) {
  room.phase = 'lobby';
  room.round = 0;
  room.usedLetters = [];
  room.usedCategories = [];
  room.letter = null;
  room.categories = [];
  room.answers = {};
  room.done = new Set();
  room.endsAt = null;
  room.catIndex = 0;
  room.marks = [];
  room.results = [];
  room.roundPoints = {};
  for (const p of room.players) p.score = 0;
}

function computeResults(room) {
  room.results = room.categories.map((_, c) =>
    scoreCategory(
      room.players.map((p) => ({ id: p.id, text: (room.answers[p.id] || [])[c] || '' })),
      room.letter,
      room.settings.bonus,
      room.marks[c] || {}
    )
  );
  room.roundPoints = {};
  for (const p of room.players) room.roundPoints[p.id] = 0;
  for (const cat of room.results) for (const r of cat) room.roundPoints[r.id] += r.points;
}

// What one player is allowed to see. Other people's answers stay private until review.
function viewFor(room, player) {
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
      score: p.score,
      connected: !!p.ws,
      done: room.done.has(p.id)
    }))
  };
  if (['playing', 'review', 'scores'].includes(room.phase)) {
    v.letter = room.letter;
    v.categories = room.categories;
  }
  if (room.phase === 'playing') {
    v.endsAt = room.endsAt;
    v.myAnswers = room.answers[player.id] || [];
  }
  if (room.phase === 'review') {
    v.catIndex = room.catIndex;
    v.entries = room.results[room.catIndex];
    v.marks = room.marks[room.catIndex] || {};
  }
  if (room.phase === 'scores' || room.phase === 'results') v.roundPoints = room.roundPoints;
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

  const pool = room.settings.difficultLetters ? ALL_LETTERS : EASY_LETTERS;
  let letters = pool.filter((l) => !room.usedLetters.includes(l));
  if (!letters.length) { room.usedLetters = []; letters = pool; }
  room.letter = pick(letters);
  room.usedLetters.push(room.letter);

  const count = room.settings.categories;
  let fresh = CATEGORIES.filter((c) => !room.usedCategories.includes(c));
  if (fresh.length < count) { room.usedCategories = []; fresh = CATEGORIES; }
  room.categories = shuffle(fresh).slice(0, count);
  room.usedCategories.push(...room.categories);

  room.answers = {};
  room.done = new Set();
  room.marks = [];
  room.results = [];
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
  room.phase = 'review';
  room.catIndex = 0;
  computeResults(room);
  broadcast(room);
}

function next(room) {
  if (room.phase === 'rules') return startRound(room);
  if (room.phase === 'review') {
    if (room.catIndex < room.categories.length - 1) {
      room.catIndex += 1;
    } else {
      computeResults(room);
      for (const p of room.players) p.score += room.roundPoints[p.id] || 0;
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
  if (ALLOWED.categories.includes(Number(s.categories))) out.categories = Number(s.categories);
  if (ALLOWED.timer.includes(Number(s.timer))) out.timer = Number(s.timer);
  if (typeof s.difficultLetters === 'boolean') out.difficultLetters = s.difficultLetters;
  if (typeof s.bonus === 'boolean') out.bonus = s.bonus;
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
      room.answers[player.id] = room.categories.map((_, i) => String(m.answers[i] || '').slice(0, 60));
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
    case 'start':
      if (!isHost || room.phase !== 'lobby') return;
      // Everyone reads the rules first; the host then starts round one with "next".
      room.phase = 'rules';
      return broadcast(room);
    case 'endRound':
      if (!isHost) return;
      return endRound(room);
    case 'mark': {
      if (!isHost || room.phase !== 'review') return;
      if (!room.players.some((p) => p.id === m.id)) return;
      const marks = (room.marks[room.catIndex] = room.marks[room.catIndex] || {});
      const order = [undefined, 'reject', 'accept'];
      const nextMark = order[(order.indexOf(marks[m.id]) + 1) % order.length];
      if (nextMark) marks[m.id] = nextMark;
      else delete marks[m.id];
      computeResults(room);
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

