// Funny Vs Family server: serves the web app and keeps every device in a room in sync.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { PROMPTS, NAMED, PAIRS, DOUBLES, ORIGINALS, materialFor, shapeOf, FAMILY, ROLES, RELATIVES, GROWN_UP, roleFromName } = require('./prompts');
const { PACKS, OVER_18, KIDS, ADULT, X, ANSWERS } = require('./styles');
const learn = require('./learn');
const rated = require('./rated');
const added = require('./added');
const { release } = require('./release');
const { buildCards, tally, topAnswers, awards, MAX_STARS } = require('./scoring');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MAX_PLAYERS = 16;
const FINALE = ['board', 'jokes', 'awards']; // the steps of the ending
const ROBOT = { id: 'small-e', name: 'Small-E' }; // the host, when he plays as a competitor
const BLOCK = 3; // games before the admin is asked who hosts next
const MAX_MATES = 5; // extra people sharing one player's device
const ANSWER_LENGTH = 120; // three gaps, each as long as a card
const GAP_LENGTH = 38;    // each gap of an answer with more than one
const MAX_ADDED = 20;   // questions one device can add for the next game
const GROWN = 16;       // under this, a player is a child
const HAND = 6;         // answer cards each device holds
const MORE_TIME = 30;   // seconds the host can add at a time
const REVEAL_MS = 3500;
const GRACE_MS = 700;   // for the last few letters to arrive after the time is up
const DROPPED_MS = 5000; // how long a question waits for a device that has just lost connection
const ROOM_IDLE_MS = 3 * 60 * 60 * 1000;

// Codes get read out over the phone, so letters that sound or look alike are left out.
const CODE_CHARS = 'AFHJKLRTWXYZ';
const MIN_SCORERS = 2; // nobody scores their own answer, so one player cannot score

const ALLOWED = {
  questions: [3, 5, 8, 10],
  timer: [15, 20, 30, 0] // the most seconds for each question; 0 = no limit
};
const DEFAULTS = { rounds: 3, questions: 5, timer: 30, packs: ['kids'], robot: true };

// Changes with every release, so that open pages know to load the new version.
const BUILD = fs.readdirSync(path.join(__dirname, 'public')).filter((f) => /\.(js|css|html)$/.test(f))
  .reduce((h, f) => h.update(fs.readFileSync(path.join(__dirname, 'public', f))), crypto.createHash('sha1')).digest('hex').slice(0, 10);

const RELEASE = release(process.env.RAILWAY_GIT_COMMIT_SHA || BUILD, process.env.DATA_DIR);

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
  // How many games are being played right now, so a release can wait for a quiet moment.
  if (url.pathname === '/status') {
    const live = [...rooms.values()].filter((r) => r.players.some((p) => p.ws));
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({
      games: live.length,
      inPlay: live.filter((r) => r.phase !== 'lobby' && r.phase !== 'results').length,
      devices: live.reduce((n, r) => n + r.players.filter((p) => p.ws).length, 0)
    }));
  }
  if (url.pathname === '/api/added' && req.method === 'POST') {
    let body = '';
    req.on('data', (d) => { body += d; if (body.length > 4096) req.destroy(); });
    req.on('end', () => {
      let answer;
      try { answer = added.owner(JSON.parse(body) || {}); } catch (err) { answer = [400, { error: 'Something went wrong. Try again.' }]; }
      res.writeHead(answer[0], { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(answer[1]));
    });
    return;
  }
  if (url.pathname === '/version') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ build: BUILD, number: RELEASE.number, at: RELEASE.at }));
  }
  if (url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    return res.end('ok');
  }
  const rel = url.pathname === '/' ? 'index.html' : url.pathname === '/questions' ? 'questions.html' : url.pathname.slice(1);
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
// When somebody leaves part-way through, a robot plays on in their place and adds to their
// score. Its jokes are kept under its own id, so that nobody is given credit for the other's.
const botId = (p) => p.id + '-bot';
const botName = (p) => p.name + 'Bot';
const isRobot = (id) => id === ROBOT.id || id.endsWith('-bot');

function cleanName(raw, room) {
  let name = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 20) || 'Player';
  if (name.toLowerCase() === ROBOT.name.toLowerCase()) name += ' 2'; // there is only one Small-E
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

// Adults never give an age. A child's stays in memory for the game only, and is never sent to
// other players.
const cleanAge = (raw) => {
  const age = Math.floor(Number(raw));
  return raw !== '' && raw != null && age >= 1 && age < GROWN ? age : null;
};
const agesOf = (room) => room.players.flatMap((p) => [[p.name, p.age], ...p.mates.map((n) => [n, p.mateAges[n]])]);
const childrenOf = (room) => {
  const here = room.players.flatMap(peopleOf);
  return [...new Set([...(room.children || []).filter((n) => here.includes(n)), ...agesOf(room).filter(([, a]) => a).map(([n]) => n)])];
};
// Adults-only questions stop being possible the moment a child joins.
function keepClean(room) {
  if (!childrenOf(room).length) return;
  const packs = room.settings.packs.filter((k) => !OVER_18.includes(k));
  room.settings.packs = packs.length ? packs : DEFAULTS.packs;
}

// Everybody is described by who they are to the youngest player, so a dad is the youngest
// player's dad even though he is somebody's son. The host can correct who that is.
function youngestOf(room) {
  if (room.youngest && room.players.some((p) => peopleOf(p).includes(room.youngest))) return room.youngest;
  const known = agesOf(room).filter(([, a]) => a);
  return known.length ? known.reduce((a, b) => (b[1] < a[1] ? b : a))[0] : null;
}
// { name: role } for everyone whose place in the family is known.
function rolesOf(room) {
  const to = youngestOf(room);
  const roles = {};
  if (!to) return roles;
  for (const p of room.players) {
    for (const name of peopleOf(p)) {
      if (name === to) continue;
      const said = (p.roles || {})[name];
      const role = said && said.to === to ? said.role : roleFromName(name);
      if (role) roles[name] = role;
    }
  }
  return roles;
}

// Who is playing on a new device: the player's age, and their team with ages.
function describe(player, m, room) {
  player.age = cleanAge(m.age);
  for (const mate of Array.isArray(m.mates) ? m.mates.slice(0, MAX_MATES) : []) {
    if (!mate || !String(mate.name || '').trim()) continue;
    const name = cleanName(mate.name, room);
    player.mates.push(name);
    player.mateAges[name] = cleanAge(mate.age);
  }
}

function newPlayer(name) {
  return {
    id: crypto.randomBytes(6).toString('hex'),
    token: crypto.randomBytes(16).toString('hex'),
    name,
    mates: [],
    age: null,
    mateAges: {},
    score: 0,
    ws: null
  };
}

function resetGame(room) {
  room.phase = 'lobby';
  room.players = room.players.filter((p) => !p.left);
  room.round = 0;
  room.showSeed = crypto.randomInt(1000000);
  room.usedPrompts = [];
  room.nameQueue = [];
  room.questionChoice = {}; // 'writing', 'added' or 'no' for each player
  room.robotScore = 0;
  room.robotAnswers = [];
  room.robotUsed = [];
  room.borrowed = [];  // family answers Small-E has brought back: never learnt from
  room.templates = [];
  room.questions = [];
  room.answers = {};
  room.done = new Set();
  room.endsAt = null;
  room.ask = 0;        // the question everyone is answering
  room.q = 0;          // which question is on stage during review
  room.stage = null;   // reveal -> vote, or nobody if there were no answers
  room.cardSets = [];  // one list of anonymous answer cards per question
  room.revealed = 0;
  room.ratings = {};   // { playerId: { cardIndex: stars } } for the question on stage
  room.roundPoints = {};
  room.history = [];   // every question played, for round highlights and end-of-game awards
  room.played = [];    // answer cards already used
  for (const p of room.players) { p.score = 0; p.hand = []; p.scrapped = false; }
}

const cardsNow = (room) => room.cardSets[room.q] || [];
// Small-E's card, when it is one of his own lines and nobody else wrote the same.
const robotCard = (room) => cardsNow(room).find((c) =>
  c.authors.length === 1 && c.authors[0] === ROBOT.id && !room.borrowed.includes(c.text));

// Played with a hand of answer cards, unless only the family questions are switched on.
const cardGame = (room) => room.settings.packs.some((k) => k !== 'family');

// When the host moves on from a question, note how Small-E's answer went down.
function learnFrom(room) {
  const card = robotCard(room);
  if (!card || !room.templates[room.q]) return;
  learn.record({
    answer: room.robotAnswers[room.q],
    shape: cardGame(room) ? 'card' : shapeOf(room.templates[room.q]),
    stars: card.stars || 0,
    raters: card.raters,
    // A thumbs-down is a score of 0: the answer did not fit the question.
    downs: Object.values(room.ratings).filter((given) => given[cardsNow(room).indexOf(card)] === 0).length,
    devices: card.raters
  });
}
// The cards a player scores: every one they did not write.
const toScore = (room, p) => cardsNow(room).map((c, i) => (c.authors.includes(p.id) ? -1 : i)).filter((i) => i >= 0);
const mayVote = (room, p) => toScore(room, p).length > 0;
const finished = (room, p) => toScore(room, p).every((i) => (room.ratings[p.id] || {})[i] !== undefined);
// Scoring is compulsory. These are the people holding it up: on the line, with answers left
// to score, and not skipped by the host.
const waitingOn = (room) => room.players.filter((p) =>
  p.ws && mayVote(room, p) && !finished(room, p) && !(room.skipped || []).includes(p.id));
const everyoneIn = (room) => room.players.some((p) => p.ws) && room.players.every((p) => !p.ws || room.done.has(p.id));
const canVote = (room) => room.players.length >= MIN_SCORERS && room.players.some((p) => p.ws && mayVote(room, p));

// What one player is allowed to see. Answers stay private while playing, and
// nobody is told who wrote a card until the scoring on it has closed.
// Between rounds and at the end of a game, players can write questions for what comes next.
const adding = (room) => room.phase === 'scores' || room.phase === 'results';

function viewFor(room, player) {
  const voting = room.phase === 'review' && room.stage === 'vote';
  const v = {
    t: 'state',
    build: BUILD,
    now: Date.now(),
    code: room.code,
    showSeed: room.showSeed,
    phase: room.phase,
    you: player.id,
    hostId: room.hostId,
    game: (room.games || 0) % BLOCK + 1, // which game of the block
    handover: !!room.handover,
    gone: room.gone || null, // the last person to leave, for Small-E to announce
    settings: room.settings,
    round: room.round,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      mates: p.mates,
      label: p.left ? botName(p) : labelOf(p),
      score: p.score,
      connected: !!p.ws,
      left: !!p.left,
      admin: p.id === room.adminId,
      done: p.left || (voting ? finished(room, p) : room.done.has(p.id))
    }))
  };
  // Small-E sits last in the list, with his own colour and score.
  if (room.settings.robot) {
    v.players.push({ id: ROBOT.id, name: ROBOT.name, mates: [], label: ROBOT.name, score: room.robotScore, connected: true, done: true, robot: true });
  }
  if (['playing', 'review', 'scores'].includes(room.phase)) {
    v.questions = room.questions;
    v.questionBy = room.questionBy;
  }
  if (room.phase === 'lobby') {
    v.youngest = youngestOf(room);
    v.childIn = childrenOf(room).length > 0;
    v.roles = rolesOf(room);
  }
  if (['lobby', 'scores', 'results'].includes(room.phase)) {
    v.addedCount = room.added.filter((a) => !a.asked).length;
  }
  if (adding(room)) {
    // Everyone is asked to write a question for the next round or game, or pass.
    v.myAdded = room.added.filter((a) => a.player === player.id && !a.asked).map((a) => ({ text: a.text, by: a.by }));
    v.questionChoice = Object.fromEntries(room.players.map((p) => [p.id, room.questionChoice[p.id] || 'asked']));
  }
  if (room.phase === 'playing') {
    v.ask = room.ask;
    // The last one still to answer gets the red screen.
    const here = room.players.filter((p) => p.ws);
    v.lastOne = here.length > 1 && !room.done.has(player.id) && here.every((p) => p === player || room.done.has(p.id));
    v.double = room.ask === room.doubleQ;
    v.swaps = room.swaps || 0; // goes up when a question is scrapped, so late answers to it are ignored
    v.canScrap = !player.scrapped;
    v.scrappedBy = room.scrappedBy || null;
    v.endsAt = room.endsAt;
    v.myAnswers = room.answers[player.id] || [];
    if (cardGame(room)) v.hand = player.hand || [];
  }
  if (room.phase === 'review') {
    v.q = room.q;
    v.double = room.q === room.doubleQ;
    v.stage = room.stage;
    v.revealed = room.revealed;
    v.canVote = canVote(room);
    // Nobody is told who wrote what until the end of the game.
    v.cards = cardsNow(room).map((c, i) => {
      const card = { text: room.stage !== 'reveal' || i < room.revealed ? c.text : null };
      if (room.stage !== 'reveal') card.mine = c.authors.includes(player.id);
      return card;
    });
    if (voting) {
      v.myRatings = room.ratings[player.id] || {};
      const scorers = room.players.filter((p) => p.ws && mayVote(room, p));
      const waiting = waitingOn(room);
      v.voters = scorers.length;
      v.voted = scorers.length - waiting.length;
      v.allScored = !waiting.length;
      v.lastOne = scorers.length > 1 && waiting.length === 1 && waiting[0] === player;
      if (player.id === room.hostId) {
        v.scoring = Object.fromEntries(room.players.map((p) => [p.id, {
          left: toScore(room, p).filter((c) => (room.ratings[p.id] || {})[c] === undefined).length,
          skipped: (room.skipped || []).includes(p.id)
        }]));
      }
    }
  }
  if (room.phase === 'scores' || room.phase === 'results') {
    v.roundPoints = room.roundPoints;
    const names = Object.fromEntries(room.players.flatMap((p) => [[p.id, labelOf(p)], ...(p.wasBot ? [[botId(p), botName(p)]] : [])]));
    if (room.settings.robot) names[ROBOT.id] = ROBOT.name;
    if (room.phase === 'results') {
      // The host walks everyone through the ending: the leaderboard, the jokes, the awards.
      v.finale = room.finale || 'board';
      if (v.finale === 'jokes') {
        // The best jokes, best first. How many stars anything got is never shown.
        v.jokes = topAnswers(room.history, names, 5).map(({ text, question, names: by }) => ({ text, question, names: by }));
        v.whoSaid = room.history.map((h) => ({
          question: h.question,
          cards: h.cards.map((c) => ({ text: c.text, by: c.authors.map((id) => names[id] || '?') }))
        }));
      }
      if (v.finale === 'awards') v.awards = awards(room.history, names);
    }
  }
  return v;
}

function broadcast(room) {
  room.touched = Date.now();
  for (const p of room.players) send(p.ws, viewFor(room, p));
}

// ---------- game flow ----------

// Small-E's answer: usually one of his own, but now and then he brings back
// an answer the family liked earlier in the game.
function robotAnswer(room, question) {
  const shape = shapeOf(question);
  const random = () => crypto.randomInt(1000000) / 1000000;
  const use = (answer) => {
    const parts = [].concat(answer);
    room.robotUsed.push(...parts);
    return parts.join(' + ');
  };
  if (cardGame(room)) {
    // An answer written for this very question, if he has one he has not used.
    const written = (ANSWERS[question] || []).filter((a) => !room.robotUsed.includes([].concat(a).join(' + ')));
    if (written.length) return use([[].concat(learn.choose(written, 'card', random)).join(' + ')]);
    // He plays from the same pack as everybody else, but never a card somebody is holding.
    const card = () => {
      const all = packFor(room);
      const held = room.players.flatMap((p) => p.hand || []);
      let fresh = all.filter((c) => !room.robotUsed.includes(c) && !held.includes(c) && !(room.played || []).includes(c));
      if (!fresh.length) fresh = all;
      const c = learn.choose(fresh, 'card', random);
      room.robotUsed.push(c);
      return c;
    };
    const gaps = (question.match(/_{4,}/g) || []).length;
    return Array.from({ length: Math.max(1, gaps) }, card).join(' + ');
  }
  // Lines written for this kind of question first; his general list is made of things.
  const own = () => {
    let fresh = materialFor(question, room.robotUsed);
    if (!fresh.length && shape !== 'thing' && shape !== 'pair') fresh = materialFor(question, []);
    if (!fresh.length) fresh = ORIGINALS.filter((a) => !room.robotUsed.includes(a));
    if (!fresh.length) { room.robotUsed = []; fresh = ORIGINALS; }
    return use(learn.choose(fresh, shape, random));
  };
  if (shape === 'pair') {
    if (materialFor(question, room.robotUsed).length) return own();
    const short = shuffle(ORIGINALS.filter((a) => a.length <= GAP_LENGTH));
    return use([short[0], short[1]]);
  }
  // Now and then he brings back a family favourite, but only where a thing fits the question.
  const hits = room.history.flatMap((h) => h.cards)
    .filter((c) => c.points > 0 && !c.authors.some(isRobot) && !room.robotUsed.includes(c.text));
  if (shape === 'thing' && hits.length && crypto.randomInt(3) === 0) {
    const best = hits.reduce((a, b) => (b.points > a.points ? b : a));
    room.borrowed.push(best.text);
    return use(best.text);
  }
  return own();
}

// The answer cards in play: every pack that is switched on. A single over-18s pack is topped
// up with some of the milder cards, so that it lasts a whole game.
const third = (cards) => cards.filter((_, i) => i % 3 === 0);
const CARDS = { kids: KIDS.CARDS, adult: ADULT.CARDS, x: X.CARDS };
function packFor(room) {
  const on = room.settings.packs.filter((k) => CARDS[k]);
  const all = on.flatMap((k) => CARDS[k]);
  return on.length === 1 && on[0] !== 'kids' ? all.concat(third(KIDS.CARDS)) : all;
}

// Before each question a device gives up the cards it has just played and its oldest one,
// and is dealt back up to a full hand.
function deal(room, q) {
  if (!cardGame(room)) return;
  const all = packFor(room);
  room.played = room.played || [];
  for (const p of room.players.filter((o) => !o.left)) {
    let hand = (p.hand || []).filter((c) => all.includes(c));
    if (q !== null) {
      const said = ((room.answers[p.id] || [])[q] || '').split(' + ').map((s) => s.trim().toLowerCase());
      const kept = hand.filter((c) => !said.includes(c.toLowerCase()));
      room.played.push(...hand.filter((c) => !kept.includes(c)), ...kept.slice(0, 1));
      hand = kept.slice(1);
    }
    const taken = new Set([...room.players.flatMap((o) => (o === p ? hand : o.hand || [])), ...room.robotUsed]);
    let pack = all.filter((c) => !taken.has(c) && !room.played.includes(c));
    if (pack.length < HAND - hand.length) {
      // Right through the pack: shuffle the played cards back in.
      room.played = [];
      pack = all.filter((c) => !hand.includes(c));
    }
    p.hand = hand.concat(shuffle(pack).slice(0, HAND - hand.length));
  }
}

// A round of the card game has one question of each kind, in this order, then round again.
const ROUND = ['PROMPTS', 'NAMED', 'PAIRS', 'SECRETS', 'DOUBLES'];

// Questions from the packs that are switched on, with the names filled in and shared round fairly.
// kinds: in the card game, the kind of question wanted in each place.
function writeQuestions(room, count, kinds) {
  const unused = (list, n) => {
    // Questions that keep falling flat are rested, unless there is nothing else left.
    let fresh = list.filter((c) => !room.usedPrompts.includes(c) && !rated.retired(c));
    if (fresh.length < n) fresh = list.filter((c) => !room.usedPrompts.includes(c));
    if (fresh.length < n) {
      room.usedPrompts = room.usedPrompts.filter((c) => !list.includes(c));
      fresh = list;
    }
    const chosen = shuffle(fresh).slice(0, n);
    room.usedPrompts.push(...chosen);
    return chosen;
  };
  const packs = room.settings.packs;
  const filthy = packs.includes('x'); // then nobody is named, because the players are usually related
  const from = { family: { PROMPTS, NAMED, PAIRS, DOUBLES }, kids: KIDS, adult: ADULT, x: X };
  const people = room.players.filter((p) => !p.left).flatMap(peopleOf);
  const children = childrenOf(room);
  // Everybody gets a turn before anybody is named again, carrying on from round to round.
  const nextName = (not, grownUp) => {
    const fits = (n) => n !== not && !(grownUp && children.includes(n));
    if (!room.nameQueue.some(fits)) room.nameQueue.push(...shuffle(people));
    return room.nameQueue.splice(room.nameQueue.findIndex(people.some(fits) ? fits : (n) => n !== not), 1)[0];
  };
  // Who is who, as { role: [names] }.
  const family = { youngest: [youngestOf(room)].filter(Boolean) };
  for (const [name, role] of Object.entries(rolesOf(room))) (family[role] = family[role] || []).push(name);
  const relations = (q) => (q.match(/\{(?!name|other)\w+\}/g) || []).map((t) => t.slice(1, -1));
  const fill = (q) => {
    let text = q;
    for (const r of relations(q)) text = text.split(`{${r}}`).join(pick(family[r]));
    if (!/\{/.test(q) && !filthy) {
      for (const [word, role] of Object.entries(RELATIVES)) {
        if (family[role]) text = text.replace(new RegExp(`\\b${word}\\b`, 'g'), pick(family[role]).replace(/\$/g, '$$$$$$$$'));
      }
    }
    if (!q.includes('{name}')) return text;
    const name = nextName(null, GROWN_UP.test(q));
    text = text.split('{name}').join(name);
    return q.includes('{other}') ? text.split('{other}').join(nextName(name, GROWN_UP.test(q))) : text;
  };
  const written = (list) => list.map((q) => ({ q, by: null, text: fill(q) }));

  if (cardGame(room)) {
    // One question of the kind asked for, from a pack that has it, each pack getting an equal share.
    const one = (wanted) => {
      const lists = (k) => packs.map((p) => from[p][k]).filter(Boolean)
        .map((l) => (filthy ? l.filter((q) => !q.includes('{')) : l)).filter((l) => l.length);
      const kind = wanted === 'PAIRS' && people.length < 2 ? 'NAMED' : wanted;
      const have = lists(kind).length ? lists(kind) : kind === 'TRIPLES' ? lists('DOUBLES') : lists('PROMPTS');
      return unused(pick(have), 1)[0];
    };
    return written((kinds || Array.from({ length: count }, (_, i) => ROUND[i % ROUND.length])).map(one));
  }

  // The family questions on their own: half are about the players.
  const aboutUs = Math.ceil(count / 2);
  // Some of those set two people against each other.
  const pairs = people.length < 2 || aboutUs < 2 ? 0 : aboutUs < 4 ? 1 : 2;
  const askable = FAMILY.filter((q) => relations(q).every((r) => family[r]));
  const kin = Math.min(askable.length, aboutUs >= 4 ? 2 : aboutUs >= 2 ? 1 : 0, aboutUs - pairs);
  // One question a round has two gaps to fill.
  const doubles = count - aboutUs >= 2 ? 1 : 0;
  return written([...unused(PAIRS, pairs), ...unused(askable, kin), ...unused(NAMED, aboutUs - pairs - kin),
    ...unused(DOUBLES, doubles), ...unused(PROMPTS, count - aboutUs - doubles)]);
}

// A player bins the question everyone is on. Everybody gets a new one and a fresh clock.
function scrap(room, player) {
  const q = room.ask;
  if (!room.questionBy[q]) rated.scrapped(room.templates[q]);
  const [fresh] = writeQuestions(room, 1, [(room.kinds || [])[q] || 'PROMPTS']); // the same kind again
  room.templates[q] = fresh.q;
  room.questions[q] = fresh.text;
  room.questionBy[q] = null;
  if (room.settings.robot) room.robotAnswers[q] = robotAnswer(room, fresh.q);
  for (const list of Object.values(room.answers)) list[q] = '';
  player.scrapped = true;
  room.swaps = (room.swaps || 0) + 1;
  room.scrappedBy = player.id;
  askQuestion(room, q);
}

function startRound(room) {
  clearTimeout(room.timer);
  room.round += 1;
  keepClean(room);

  // Questions the players wrote come first, taking turns between devices if there are too many.
  const turns = {};
  const theirs = shuffle(room.added.filter((a) => !a.asked))
    .map((a) => ({ a, turn: (turns[a.player] = (turns[a.player] || 0) + 1) }))
    .sort((x, y) => x.turn - y.turn).slice(0, room.settings.questions).map((x) => x.a);
  for (const a of theirs) a.asked = true;

  // The wording without names is kept beside each question: it is what Small-E learns from.
  const count = room.settings.questions - theirs.length;
  const kinds = Array.from({ length: count }, (_, i) => ROUND[i % ROUND.length]);
  // The very last question of the game is triple trouble, for double points.
  room.doubleQ = null;
  if (cardGame(room) && room.round >= room.settings.rounds && count > 0) {
    kinds[count - 1] = 'TRIPLES';
    room.doubleQ = room.settings.questions - 1;
  }
  const own = theirs.map((x) => ({ q: x.text, by: x.by, text: x.text }));
  // The card game keeps its order; the family questions are shuffled.
  const list = cardGame(room) ? [...own, ...writeQuestions(room, count, kinds)] : shuffle([...own, ...writeQuestions(room, count)]);
  room.kinds = [...own.map(() => 'PROMPTS'), ...kinds];
  room.templates = list.map((x) => x.q);
  room.questionBy = list.map((x) => x.by);
  room.questions = list.map((x) => x.text);
  room.robotAnswers = room.settings.robot ? room.templates.map((q) => robotAnswer(room, q)) : [];

  deal(room, null);
  for (const p of room.players) p.botFrom = 0;
  room.answers = {};
  room.done = new Set();
  room.cardSets = [];
  room.roundPoints = {};
  for (const p of room.players) room.roundPoints[p.id] = 0;
  if (room.settings.robot) room.roundPoints[ROBOT.id] = 0;
  room.scrappedBy = null;
  room.endsAt = null;
  room.phase = 'reveal';
  broadcast(room);

  room.timer = setTimeout(() => beginPlaying(room), REVEAL_MS);
}

function beginPlaying(room) {
  room.phase = 'playing';
  askQuestion(room, 0);
}

// Everyone gets the same question at the same moment, with its own time limit.
function askQuestion(room, q) {
  if (room.ask !== q) room.scrappedBy = null;
  room.ask = q;
  room.done = new Set();
  room.endsAt = room.settings.timer ? Date.now() + room.settings.timer * 1000 : null;
  timeQuestion(room);
  broadcast(room);
}

function timeQuestion(room) {
  clearTimeout(room.timer);
  if (room.endsAt) room.timer = setTimeout(() => moveOn(room), room.endsAt - Date.now() + GRACE_MS);
}

// On to the next question, or to the reading out after the last one.
function moveOn(room) {
  if (room.phase !== 'playing') return;
  deal(room, room.ask);
  if (room.ask < room.questions.length - 1) askQuestion(room, room.ask + 1);
  else endRound(room);
}

function endRound(room) {
  clearTimeout(room.timer);
  // Shuffle each question's cards so their order gives nothing away.
  room.cardSets = room.questions.map((_, q) =>
    shuffle(buildCards(
      room.players.map((p) => {
        const text = (room.answers[p.id] || [])[q] || '';
        const bot = p.left && q >= (p.botFrom || 0) && !text;
        if (bot) p.wasBot = true;
        return bot ? { id: botId(p), text: robotAnswer(room, room.templates[q]) } : { id: p.id, text };
      })
        .concat(room.settings.robot ? [{ id: ROBOT.id, text: room.robotAnswers[q] }] : [])
    ))
  );
  room.phase = 'review';
  room.q = 0;
  stageQuestion(room);
  broadcast(room);
}

function stageQuestion(room) {
  room.revealed = 1; // the first answer is up straight away, on every device
  room.ratings = {};
  room.skipped = [];
  room.stage = cardsNow(room).length ? 'reveal' : 'nobody';
  if (room.stage === 'nobody') remember(room);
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
    passed: room.players.filter((p) => !p.left && !wrote.has(p.id)).map((p) => p.id)
  });
}

// Close the scoring and add it up.
function closeScoring(room) {
  const points = tally(cardsNow(room), room.ratings);
  // More devices score a robot's card than anyone else's, because nobody scores their own.
  // So each robot gets its average star rating times the number of scores a family card actually
  // received on this question, which allows for anyone who dropped out or did not finish.
  const cards = cardsNow(room);
  const family = cards.filter((c) => !c.authors.some(isRobot) && c.raters > 0);
  for (const c of cards) {
    if (c.authors.length === 1 && isRobot(c.authors[0]) && c.raters > 0) {
      c.stars = c.points; // the unscaled total, which is what he learns from
      const typical = family.length
        ? family.reduce((n, f) => n + f.raters, 0) / family.length
        : Math.max(1, c.raters - 1);
      c.points = Math.round(c.points / c.raters * Math.min(typical, c.raters));
      points[c.authors[0]] = c.points;
    }
  }
  const worth = room.q === room.doubleQ ? 2 : 1;
  for (const p of room.players) {
    const n = ((points[p.id] || 0) + (points[botId(p)] || 0)) * worth;
    p.score += n;
    room.roundPoints[p.id] = (room.roundPoints[p.id] || 0) + n;
  }
  room.robotScore += (points[ROBOT.id] || 0) * worth;
  room.roundPoints[ROBOT.id] = (room.roundPoints[ROBOT.id] || 0) + (points[ROBOT.id] || 0) * worth;
  remember(room);
}

// Straight on to the next question. Nobody sees how an answer scored.
function afterQuestion(room) {
  learnFrom(room);
  // How the family's answers to one of the game's own questions went down.
  const family = cardsNow(room).filter((c) => !c.authors.some(isRobot) && c.raters > 0);
  if (family.length && room.templates[room.q] && !room.questionBy[room.q]) {
    rated.record(room.templates[room.q], family.reduce((n, c) => n + c.points, 0), family.reduce((n, c) => n + c.raters, 0));
  }
  if (room.q < room.questions.length - 1) {
    room.q += 1;
    stageQuestion(room);
    return;
  }
  room.phase = room.round >= room.settings.rounds ? 'results' : 'scores';
  if (room.phase === 'results') {
    room.games = (room.games || 0) + 1;
    room.handover = room.games % BLOCK === 0; // the admin says who hosts the next block
  }
  room.finale = 'board';
  room.questionChoice = {}; // everybody is asked again
}

function next(room) {
  if (room.phase === 'rules') return startRound(room);
  if (room.phase === 'review') {
    if (room.stage === 'reveal') {
      if (room.revealed < cardsNow(room).length) room.revealed += 1;
      else if (canVote(room)) room.stage = 'vote';
      else { closeScoring(room); afterQuestion(room); }
    } else if (room.stage === 'vote') {
      if (waitingOn(room).length) return; // scoring is compulsory
      closeScoring(room);
      afterQuestion(room);
    } else afterQuestion(room); // nobody answered this one
    broadcast(room);
  } else if (room.phase === 'scores') {
    startRound(room);
  } else if (room.phase === 'results') {
    const step = FINALE.indexOf(room.finale || 'board') + 1;
    if (step < FINALE.length) room.finale = FINALE[step];
    else resetGame(room);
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
  if (Array.isArray(s.packs)) {
    const packs = PACKS.filter((k) => s.packs.includes(k));
    if (packs.length) out.packs = packs; // at least one stays on
  }
  if (typeof s.robot === 'boolean') out.robot = s.robot;
  room.settings = out;
  keepClean(room);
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

// Somebody leaves for good. In the waiting room they go from the list; in a game their score
// and jokes stay for the ending. If it was the host, the next player in line takes over.
function quit(room, player) {
  const staying = room.players.filter((p) => p !== player && !p.left);
  if (!staying.length) {
    clearTimeout(room.timer);
    rooms.delete(room.code);
    if (player.ws) player.ws.ctx = null;
    player.ws = null;
    return;
  }
  // The admin takes over from a host who leaves; if it is the admin, the next player in line does.
  const heir = staying.find((p) => p.id === room.adminId && p.ws) || staying.find((p) => p.ws) || staying[0];
  if (room.hostId === player.id) room.hostId = heir.id;
  if (room.adminId === player.id) room.adminId = heir.id;
  room.gone = { n: ((room.gone || {}).n || 0) + 1, name: player.name, at: Date.now(), bot: !['lobby', 'results'].includes(room.phase) };
  if (room.phase === 'lobby') return removePlayer(room, player);
  player.left = true;
  player.hand = [];
  // The robot answers from here on, starting with this question if it is still being asked.
  player.botFrom = room.phase === 'playing' ? room.ask : room.phase === 'review' ? Infinity : 0;
  if (room.phase === 'playing' && !room.done.has(player.id) && room.answers[player.id]) room.answers[player.id][room.ask] = '';
  if (player.ws) player.ws.ctx = null;
  player.ws = null;
  if (room.phase === 'playing' && everyoneIn(room)) return moveOn(room);
  broadcast(room);
}

function removePlayer(room, player, msg) {
  room.players = room.players.filter((p) => p !== player);
  if (player.ws) {
    player.ws.ctx = null;
    if (msg) send(player.ws, { t: 'error', gone: true, msg });
    player.ws = null;
  }
  broadcast(room);
}

function onMessage(ws, m) {
  if (m.t === 'create') {
    const code = makeCode();
    const player = newPlayer(cleanName(m.name));
    const room = { code, players: [player], hostId: player.id, settings: { ...DEFAULTS }, timer: null, added: [], adminId: player.id, games: 0 };
    describe(player, m, room);
    resetGame(room);
    rooms.set(code, room);
    return attach(ws, room, player);
  }

  if (m.t === 'join' || m.t === 'rejoin') {
    const room = rooms.get(String(m.code || '').toUpperCase().replace(/[^A-Z]/g, ''));
    if (!room) return send(ws, { t: 'error', gone: m.t === 'rejoin', msg: m.t === 'rejoin' ? 'That game has ended. Ask the host for the new code.' : 'There is no game with that code. Check each letter with the host, or ask them to share the link.' });
    if (m.t === 'rejoin') {
      const player = room.players.find((p) => p.token === m.token);
      if (!player || player.left) return send(ws, { t: 'error', gone: true, msg: 'Please join the game again.' });
      return attach(ws, room, player);
    }
    if (room.players.filter((p) => !p.left).length >= MAX_PLAYERS) return send(ws, { t: 'error', msg: 'That game is full (16 players).' });
    // Somebody who left and thinks better of it gets their score back, but only on the device
    // they left on, which holds their token. A name on its own proves nothing.
    let player = typeof m.token === 'string' && room.players.find((p) => p.left && p.token === m.token
      && p.name.toLowerCase() === cleanName(m.name).toLowerCase());
    if (player) Object.assign(player, { left: false, mates: [], mateAges: {} });
    else {
      player = newPlayer(cleanName(m.name, room));
      room.players.push(player);
    }
    describe(player, m, room);
    keepClean(room);
    if (room.phase === 'playing') deal(room, null); // cards for somebody arriving part-way through
    return attach(ws, room, player);
  }

  if (!ws.ctx) return;
  const { room, player } = ws.ctx;
  const isHost = player.id === room.hostId;

  switch (m.t) {
    case 'answers':
      if (room.phase !== 'playing' || !Array.isArray(m.answers) || (m.swaps || 0) !== (room.swaps || 0)) return;
      room.answers[player.id] = room.questions.map((_, i) => String(m.answers[i] || '').slice(0, ANSWER_LENGTH));
      room.touched = Date.now();
      return;
    case 'done':
      // One that arrives late, for a question that has gone, is ignored.
      if (room.phase !== 'playing' || m.q !== room.ask || (m.swaps || 0) !== (room.swaps || 0)) return;
      if (m.done === false) room.done.delete(player.id);
      else room.done.add(player.id);
      return everyoneIn(room) ? moveOn(room) : broadcast(room);
    case 'scrap':
      // Each device can bin one question a game.
      if (room.phase !== 'playing' || player.scrapped || m.q !== room.ask || (m.swaps || 0) !== (room.swaps || 0)) return;
      return scrap(room, player);
    case 'moreTime':
      if (!isHost || room.phase !== 'playing' || !room.endsAt) return;
      room.endsAt = Math.max(room.endsAt, Date.now()) + MORE_TIME * 1000;
      timeQuestion(room);
      return broadcast(room);
    case 'settings':
      if (!isHost || room.phase !== 'lobby') return;
      applySettings(room, m.settings);
      return broadcast(room);
    case 'wantQuestion':
      if (!adding(room)) return;
      room.questionChoice[player.id] = m.want ? 'writing'
        : room.added.some((a) => a.player === player.id && !a.asked) ? 'added' : 'no';
      return broadcast(room);
    case 'addQuestion': {
      // A question for the next game, recorded with the name of whoever wrote it.
      if (!adding(room)) return;
      const text = String(m.text || '').replace(/[{}]/g, '').replace(/_{2,}/g, '________')
        .replace(/\s+/g, ' ').trim().slice(0, 140);
      const by = peopleOf(player).includes(m.by) ? m.by : player.name;
      if (text.length < 4 || (text.match(/_{4,}/g) || []).length > 2) return;
      if (room.added.filter((a) => a.player === player.id && !a.asked).length >= MAX_ADDED) return;
      if (room.added.some((a) => a.text.toLowerCase() === text.toLowerCase())) return;
      room.added.push({ text, by, player: player.id, asked: false });
      added.add({ text, by, game: room.code });
      room.questionChoice[player.id] = 'added';
      return broadcast(room);
    }
    case 'youngest':
      if (!isHost || room.phase !== 'lobby') return;
      room.youngest = room.players.flatMap(peopleOf).includes(m.name) ? m.name : null;
      return broadcast(room);
    case 'role': {
      // Who somebody on this device is to the youngest player.
      const to = youngestOf(room);
      if (room.phase !== 'lobby' || !to || m.to !== to || m.name === to || !peopleOf(player).includes(m.name)) return;
      if (m.role !== null && m.role !== 'other' && !ROLES.includes(m.role)) return;
      player.roles = { ...player.roles, [m.name]: { to, role: m.role } };
      return broadcast(room);
    }
    case 'addMate':
      if (room.phase !== 'lobby' || player.mates.length >= MAX_MATES || !String(m.name || '').trim()) return;
      {
        const name = cleanName(m.name, room);
        player.mates.push(name);
        player.mateAges[name] = cleanAge(m.age);
        keepClean(room);
      }
      return broadcast(room);
    case 'kick': {
      // The host can clear out anyone who joined twice or is not playing.
      const out = room.players.find((p) => p.id === m.id);
      if (!isHost || room.phase !== 'lobby' || !out || out === player || out.id === room.adminId) return;
      return removePlayer(room, out, 'The host removed you from the game. You can join again with the code.');
    }
    case 'leave':
      return quit(room, player);
    case 'setHost': {
      // The admin says who hosts, after every block of games. If the host has vanished the admin
      // can take over at any time, so nobody is left stuck.
      const to = room.players.find((p) => p.id === m.id && p.ws && !p.left);
      const host = room.players.find((p) => p.id === room.hostId);
      const rescue = to === player && !(host && host.ws);
      const between = room.handover && ['results', 'lobby'].includes(room.phase);
      if (player.id !== room.adminId || !to || !(between || rescue)) return;
      room.hostId = to.id;
      return broadcast(room);
    }
    case 'removeMate':
      if (room.phase !== 'lobby') return;
      player.mates = player.mates.filter((n) => n !== m.name);
      if (player.roles) delete player.roles[m.name];
      delete player.mateAges[m.name];
      return broadcast(room);
    case 'start':
      if (!isHost || room.phase !== 'lobby') return;
      // Everyone reads the rules first; the host then starts round one with "next".
      room.phase = 'rules';
      room.handover = false;
      return broadcast(room);
    case 'moveOn':
      if (!isHost || m.q !== room.ask) return;
      return moveOn(room);
    case 'rate': {
      if (room.phase !== 'review' || room.stage !== 'vote') return;
      const card = cardsNow(room)[m.card];
      const stars = Number(m.stars);
      if (!card || card.authors.includes(player.id)) return; // no scoring your own answer
      if (!Number.isInteger(stars) || stars < 0 || stars > MAX_STARS) return;
      (room.ratings[player.id] = room.ratings[player.id] || {})[m.card] = stars;
      return broadcast(room);
    }
    case 'skip':
      // Somebody has wandered off: the host can carry on without their scores for this question.
      if (!isHost || room.phase !== 'review' || room.stage !== 'vote') return;
      if (!waitingOn(room).some((p) => p.id === m.id)) return;
      room.skipped = [...(room.skipped || []), m.id];
      return broadcast(room);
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
      // If they were the last one to answer, nobody is kept waiting for long.
      const q = room.ask;
      if (room.phase === 'playing') setTimeout(() => { if (room.ask === q && everyoneIn(room)) moveOn(room); }, DROPPED_MS).unref();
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
}, 10000).unref(); // a device that vanishes shows as lost within about 20 seconds

// Games in progress are written down every few seconds and picked up again after a release or
// restart; everyone's device rejoins by itself. A game goes from the file when it is forgotten.
const GAMES = process.env.DATA_DIR ? path.join(process.env.DATA_DIR, 'games.json') : null;
let gamesSaved = '[]';

function saveGames() {
  if (!GAMES) return;
  const list = [...rooms.values()].map((r) => ({
    ...r,
    timer: null,
    done: [...r.done],
    // Ages are never written down: only who the youngest is and who is a child.
    youngest: youngestOf(r),
    children: childrenOf(r),
    players: r.players.map((p) => ({ ...p, ws: null, age: null, mateAges: {} }))
  }));
  const text = JSON.stringify(list);
  if (text === gamesSaved) return;
  fs.writeFileSync(GAMES + '.tmp', JSON.stringify({ at: Date.now(), list }));
  fs.renameSync(GAMES + '.tmp', GAMES);
  gamesSaved = text;
}

function loadGames() {
  if (!GAMES || !fs.existsSync(GAMES)) return;
  const { at, list } = JSON.parse(fs.readFileSync(GAMES, 'utf8'));
  const away = Date.now() - at;
  for (const room of list) {
    if (room.touched < Date.now() - ROOM_IDLE_MS) continue;
    room.done = new Set(room.done);
    if (!ALLOWED.timer.includes(room.settings.timer)) room.settings.timer = DEFAULTS.timer;
    if (!room.settings.packs) room.settings.packs = [{ sweet: 'family', adult: 'adult' }[room.settings.style] || 'kids'];
    if (room.stage === 'reveal') room.revealed = Math.max(1, room.revealed); // there used to be a face-down card first
    if (room.stage === 'names') room.stage = 'nobody'; // saved by a version that showed each answer's stars
    if (!room.adminId) room.adminId = room.hostId; // saved before there was an admin
    rooms.set(room.code, room);
    // Nobody loses thinking time to a restart.
    if (room.phase === 'reveal') room.timer = setTimeout(() => beginPlaying(room), REVEAL_MS);
    if (room.phase === 'playing' && room.ask === undefined) beginPlaying(room); // saved by a version with one timer for the round
    else if (room.phase === 'playing' && room.endsAt) {
      room.endsAt += away;
      timeQuestion(room);
    }
  }
}

const tryTo = (what, fn) => { try { fn(); } catch (err) { console.error('could not ' + what, err.message); } };
if (GAMES) fs.mkdirSync(path.dirname(GAMES), { recursive: true });
tryTo('pick up saved games', loadGames);
setInterval(() => tryTo('save games', saveGames), 3000).unref();

// Railway stops the old version on a release: write everything down first.
process.on('SIGTERM', () => {
  tryTo('save games', saveGames);
  learn.save();
  rated.save();
  process.exit(0);
});

server.listen(PORT, () => console.log(`Funny Vs Family listening on ${PORT}`));
