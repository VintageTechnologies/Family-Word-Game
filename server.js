// Fun Vs Fam server: serves the web app and keeps every device in a room in sync.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { PROMPTS, NAMED, PAIRS, DOUBLES, ORIGINALS, materialFor, shapeOf, FAMILY, ROLES, RELATIVES, GROWN_UP, roleFromName } = require('./prompts');
const { PACKS, OVER_18, ORDER, CHALLENGES, SHARED, KIDS, ADULT, X, ANSWERS, GROWN_ONLY, FIRST } = require('./styles');
const learn = require('./learn');
const rated = require('./rated');
const added = require('./added');
const ai = require('./ai');
const archive = require('./history')(process.env.DATA_DIR);
setInterval(() => tryTo('prune game history', archive.list), 3600000).unref();
const visits = require('./visits')(process.env.DATA_DIR);
const { release } = require('./release');
const { PLACES, buildCards, tally, topAnswers, awards } = require('./scoring');

const deck = require('./review')(process.env.DATA_DIR);
const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MAX_PLAYERS = 16;
const FINALE = ['board', 'jokes', 'awards']; // the steps of the ending
const ROBOT = { id: 'small-e', name: 'Small-E' }; // the host, when he plays as a competitor
const MAX_MATES = 5; // extra people sharing one player's device
const ANSWER_LENGTH = 120; // three gaps, each as long as a card
const GAP_LENGTH = 38;    // each gap of an answer with more than one
const MAX_ADDED = 20;   // questions one device can add for the next game
const MAX_MADE = 20;    // cards Small-E has written for the host, waiting to be asked
const GROWN = 16;       // under this, a player is a child
const REVEAL_MS = Number(process.env.REVEAL_MS) || 3500; // the countdown to a round
const DROPPED_MS = 5000; // how long a question waits for a device that has just lost connection
const ROOM_IDLE_MS = 3 * 60 * 60 * 1000;

// Codes get read out over the phone, so letters that sound or look alike are left out.
const CODE_CHARS = 'AFHJKLRTWXYZ';
const TWIN = {id:'second-bot',name:'Small-E Junior'};
const practice = room => room.phase === 'lobby' ? room.players.length === 1 && room.settings.robot : room.practice;

const ALLOWED = {
  questions: [3, 5, 8, 10],
  timer: [15, 20, 30, 45, 60]
};
const DEFAULTS = { rounds: 2, questions: 5, timer: 60, packs: ['kids'], robot: true };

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
  if (url.pathname === '/api/review') return deck.serve(req,res);
  if (url.pathname === '/api/history') return visits.serve(req,res,archive.serve);
  if (url.pathname === '/api/visits') return visits.serve(req,res);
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
  const rel = url.pathname === '/' ? 'index.html' : url.pathname === '/review' ? 'review.html' : url.pathname === '/questions' ? 'questions.html' : url.pathname.slice(1);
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

const GAP = /_{4,}/;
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

const cleanName = (raw) => String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 20) || 'Player';
const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();
// Whoever has a name first keeps it, and there is only one Small-E. Everybody else picks a nickname.
const taken = (room, name, me) => sameName(name, ROBOT.name) || sameName(name, TWIN.name)
  || (!!room && room.players.some((p) => p !== me && peopleOf(p).some((n) => sameName(n, name))));
// A device's own team, without anybody it has put down twice.
function teamOf(m) {
  const names = [cleanName(m.name)];
  return (Array.isArray(m.mates) ? m.mates.slice(0, MAX_MATES) : []).flatMap((mate) => {
    if (!mate || !String(mate.name || '').trim()) return [];
    const name = cleanName(mate.name);
    if (names.some((n) => sameName(n, name))) return [];
    names.push(name);
    return [{ name, age: mate.age }];
  });
}
// Tells the device which of its names has gone. True if there was one.
function refuseNames(ws, room, m, me) {
  const gone = [cleanName(m.name), ...teamOf(m).map((x) => x.name)].find((n) => taken(room, n, me));
  if (!gone) return false;
  send(ws, { t: 'error', taken: gone, msg: takenLine(gone) });
  return true;
}
const takenLine = (name) => (sameName(name, TWIN.name) ? 'That nickname belongs to Small-E Junior.' : sameName(name, ROBOT.name) ? 'There\'s only one Small-E. Pick a nickname.'
  : `Somebody's already called ${name}. Pick a nickname.`);

function send(ws, msg) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg));
}

// ---------- room state ----------

// Adults never give an age. A child's stays in memory for the game only, and is never sent to
// other players.
const cleanAge = (raw) => {
  if (raw === 'child') return 'child'; // category only, no exact age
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
  const child = childrenOf(room).length > 0;
  const pack = room.settings.packs.find(k => PACKS.includes(k) && !(child && OVER_18.includes(k)));
  room.settings.packs = pack ? [pack] : DEFAULTS.packs;
}

// Everybody is described by who they are to the youngest player, so a dad is the youngest
// player's dad even though he is somebody's son. The host can correct who that is.
function youngestOf(room) {
  if (room.youngest && room.players.some((p) => peopleOf(p).includes(room.youngest))) return room.youngest;
  const known = agesOf(room).filter(([, a]) => Number.isInteger(a));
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
  player.seen = cleanSeen(m.seen);
  for (const mate of teamOf(m)) {
    player.mates.push(mate.name);
    player.mateAges[mate.name] = cleanAge(mate.age);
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
  keepClean(room);
  room.round = 0;
  room.showSeed = crypto.randomInt(1000000);
  room.usedPrompts = [];
  // The cards coming up go with the game. The ones Small-E wrote for the host wait for the next.
  room.lineup = (room.lineup || []).filter((e) => e.ai);
  room.ideas = null;
  room.nameQueue = [];
  room.questionChoice = {}; // 'writing', 'added' or 'no' for each player
  room.robotScore = 0;
  room.practice = false;
  room.twinScore = 0;
  room.robotAnswers = [];
  room.robotUsed = [];
  room.borrowed = [];  // family answers Small-E has brought back: never learnt from
  room.templates = [];
  room.questions = [];
  room.answers = {};
  room.at = {};        // which question each player has got to
  room.binned = [];    // questions somebody scrapped, which are never reviewed
  room.endsAt = null;
  room.q = 0;          // which question is on stage during review
  room.stage = null;   // reveal -> vote -> winner, or nobody if there were no answers
  room.cardSets = [];  // one list of anonymous answer cards per question
  room.revealed = 0;
  room.votes = {};     // { playerId: cardIndex } for the question on stage
  room.archiveStart = null;
  room.history = [];   // every question played, for round highlights and end-of-game awards
  for (const p of room.players) { p.score = 0; p.scrapped = false; p.stuck = null; }
}

const cardsNow = (room) => room.cardSets[room.q] || [];
// Small-E's card, when it is one of his own lines and nobody else wrote the same.
const robotCard = (room) => cardsNow(room).find((c) =>
  c.authors.length === 1 && c.authors[0] === ROBOT.id && !room.borrowed.includes(c.text));

// The roast, unless only the original family questions are switched on.
const cardGame = (room) => room.settings.packs.some((k) => k !== 'family');

// When the host moves on from a question, note how Small-E's answer went down.
function learnFrom(room) {
  const card = robotCard(room);
  if (!card || !room.templates[room.q] || room.decided === 'guess') return;
  // He learns from his share of the votes: none is a middling score, all of them is top marks.
  if (!deck.allowed(room.robotAnswers[room.q])) return;
  learn.record({
    answer: room.robotAnswers[room.q],
    shape: cardGame(room) || ANSWERS[room.templates[room.q]] ? 'card' : shapeOf(room.templates[room.q]),
    stars: 2.5 * card.raters + 2.5 * card.given / (room.decided === 'judge' ? JUDGED : PLACES[0]),
    raters: card.raters,
    downs: 0,
    devices: card.raters
  });
}
// Who decides: everybody picks a top three, except when the question is about somebody. Then they
// are in the spotlight, and pick the one winner themselves, unless their device has gone, when it
// is back to everybody. For Who Said That? everybody guesses instead.
const JUDGED = 5; // points for the one the judge picks
const GUESSED = 2; // points for each right guess
const showOf = (room, q = room.q) => (room.shows || [])[q] || null;
const spotOf = (room, q = room.q) => (room.spots || [])[q] || null;
const judge = (room) => room.players.find((p) => p.id === spotOf(room) && p.ws && !p.left
  && !(room.skipped || []).includes(p.id) && cardsNow(room).length) || null;
const modeOf = (room) => (showOf(room) === 'WHO' ? 'guess' : judge(room) ? 'judge' : 'top');
const theirs = (room, p) => cardsNow(room).filter((c) => !c.authors.includes(p.id)).length;
const mayVote = (room, p) => theirs(room, p) > 0 && (modeOf(room) !== 'judge' || p === judge(room));
// Everybody picks their top three, or as many as there are that are not their own.
const need = (room, p) => ({ guess: theirs(room, p), judge: 1, top: Math.min(PLACES.length, theirs(room, p)) })[modeOf(room)];
const guessesOf = (room, p) => (room.guesses || {})[p.id] || {};
const picksOf = (room, p) => (modeOf(room) === 'guess' ? Object.keys(guessesOf(room, p)).map(Number)
  : [].concat(room.votes[p.id] === undefined ? [] : room.votes[p.id]));
const finished = (room, p) => need(room, p) > 0 && picksOf(room, p).length >= need(room, p);
// The people everybody is waiting for: on the line, with a vote to cast, and not skipped by the host.
const waitingOn = (room) => room.players.filter((p) =>
  p.ws && mayVote(room, p) && !finished(room, p) && !(room.skipped || []).includes(p.id));
// The questions that count, by position: everything that has not been scrapped.
const live = (room) => room.questions.map((_, i) => i).filter((i) => !(room.binned || []).includes(i));
// A device is done when it has no questions left to answer.
// Whoever is judging a question does not answer it.
const toAnswer = (room, p) => live(room).filter((i) => spotOf(room, i) !== p.id);
const done = (room, p) => room.phase === 'playing' && !toAnswer(room, p).some((i) => i >= ((room.at || {})[p.id] || 0));
const canVote = (room) => (room.players.length >= 2 || practice(room)) && room.players.some((p) => p.ws && mayVote(room, p));

// What one player is allowed to see. Answers stay private while playing, and
// nobody is told who wrote a card until the scoring on it has closed.
// Between rounds and at the end of a game, players can write questions for what comes next.
// One of the game's own questions, or one Small-E wrote: not a player's. These are rated.
const ours = (room, q) => !room.questionBy[q] || !!(room.made || [])[q];
const adding = (room) => room.phase === 'scores' || room.phase === 'results';

// Everybody who could have written an answer, by id: people, the robots standing in for them, and Small-E.
function namesOf(room) {
  const names = Object.fromEntries(room.players.flatMap((p) => [[p.id, labelOf(p)], ...(p.wasBot ? [[botId(p), botName(p)]] : [])]));
  if (room.settings.robot) names[ROBOT.id] = ROBOT.name;
  if (practice(room)) names[TWIN.id] = TWIN.name;
  return names;
}

// Everybody an answer could have come from, for the guessing.
const writersOf = (room) => [...room.players.map((p) => ({ id: p.id, name: p.left ? botName(p) : labelOf(p) })),
  ...(room.settings.robot ? [{ id: ROBOT.id, name: ROBOT.name }] : [])];
const wroteIt = (card, id) => card.authors.includes(id) || card.authors.includes(id + '-bot');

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
    game: (room.games || 0) + 1, // how many games this lot have played, counting this one
    newHost: !!room.newHost, // somebody else has taken over since the last round
    gone: room.gone || null, // the last person to leave, for Small-E to announce
    settings: room.settings,
    round: room.round,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      mates: p.mates,
      label: p.left ? botName(p) : labelOf(p),
      score: room.phase === 'results' ? p.score : null, // a secret until the end
      connected: !!p.ws,
      left: !!p.left,
      answered: room.phase === 'playing' ? toAnswer(room, p).filter((i) => i < (room.at[p.id] || 0)).length : undefined,
      of: room.phase === 'playing' ? toAnswer(room, p).length : undefined,
      admin: p.id === room.adminId,
      done: p.left || (voting ? finished(room, p) : done(room, p))
    }))
  };
  // Small-E sits last in the list, with his own colour and score.
  if (room.settings.robot) {
    v.players.push({ id: ROBOT.id, name: ROBOT.name, mates: [], label: ROBOT.name, score: room.phase === 'results' ? room.robotScore : null, connected: true, done: true, robot: true });
    if (practice(room)) v.players.push({...v.players[v.players.length-1], ...TWIN, label:TWIN.name, score:room.phase === "results" ? room.twinScore : null});
  }
  if (['playing', 'review', 'scores'].includes(room.phase)) {
    v.questions = room.questions;
    v.live = live(room);
    v.doubleQ = room.doubleQ;
    v.questionBy = room.questionBy;
    v.shows = room.shows || [];
    v.spots = room.spots || [];
  }
  if (room.phase === 'lobby') {
    v.youngest = youngestOf(room);
    v.childIn = childrenOf(room).length > 0;
    v.roles = rolesOf(room);
  }
  // Only the host sees what is coming up, and only before the game.
  if (room.phase === 'lobby' && player.id === room.hostId) {
    v.canMake = ai.available();
    v.lineup = (room.lineup || []).map((e) => ({ text: e.q, finale: !!e.finale, ai: !!e.ai, show: e.kind, score: e.ai ? null : rated.score(e.q) }));
    v.drawn = drawn(room);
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
    v.at = room.at[player.id] || 0;
    v.mine = toAnswer(room, player);
    // The last one still answering gets the red screen.
    const here = room.players.filter((p) => p.ws);
    v.lastOne = here.length > 1 && !done(room, player) && here.every((p) => p === player || done(room, p));
    if (player.stuck && player.stuck.round === room.round) v.stuck = { q: player.stuck.q, ideas: player.stuck.ideas };
    v.canScrap = !player.scrapped;
    v.scrappedBy = room.scrappedBy || null;
    v.current = room.current;
    v.endsAt = room.endsAt;
    v.myAnswers = room.answers[player.id] || [];
  }
  if (room.phase === 'review') {
    // For the device to remember, so that it is not asked them another night.
    v.marks = live(room).filter((i) => !room.questionBy[i]).map((i) => mark(room.templates[i]));
    v.q = room.q;
    v.double = room.q === room.doubleQ;
    v.stage = room.stage;
    v.revealed = room.revealed;
    v.canVote = canVote(room);
    v.mode = modeOf(room);
    v.judge = v.mode === 'judge' ? judge(room).id : null;
    // Nobody is told who wrote what until the end of the game.
    v.cards = cardsNow(room).map((c, i) => {
      const card = { text: room.stage !== 'reveal' || i < room.revealed ? c.text : null };
      if (room.stage !== 'reveal') card.mine = c.authors.includes(player.id);
      return card;
    });
    if (voting) {
      v.myPicks = picksOf(room, player);
      v.need = need(room, player);
      if (v.mode === 'guess') {
        v.myGuesses = guessesOf(room, player);
        v.writers = writersOf(room).filter((w) => w.id !== player.id);
      }
      const scorers = room.players.filter((p) => p.ws && mayVote(room, p));
      const waiting = waitingOn(room);
      v.voters = scorers.length;
      v.voted = scorers.length - waiting.length;
      v.lastOne = scorers.length > 1 && waiting.length === 1 && waiting[0] === player;
      v.waiting = waiting.map((p) => p.id);
    }
    if (room.stage === 'winner') {
      const names = namesOf(room);
      const byline = (c) => ({ text: c.text, by: c.authors.map((id) => names[id] || '?'), robot: c.authors.every(isRobot) });
      v.wonAt = room.wonAt;
      v.mode = room.decided || 'top';
      v.judge = v.mode === 'judge' ? spotOf(room) : null;
      if (v.mode === 'guess') {
        // Everybody is unmasked, and the best detective gets the glory.
        v.unmasked = cardsNow(room).map(byline);
        v.myRight = (room.right || {})[player.id] || 0;
        const best = Math.max(0, ...Object.values(room.right || {}));
        v.sleuths = best ? Object.keys(room.right).filter((id) => room.right[id] === best).map((id) => names[id]) : [];
        v.sleuthed = best;
      } else {
        // The joke first; the device keeps everybody in suspense for a moment before saying who.
        const top = Math.max(...cardsNow(room).map((c) => c.points));
        // On a tie between a person and a robot, the person wins.
        const best = cardsNow(room).filter((c) => c.points === top);
        const people = best.filter((c) => !c.authors.every(isRobot));
        v.winners = (people.length ? people : best).map(byline);
      }
    }
  }
  if (room.phase === 'scores' || room.phase === 'results') {
    const names = namesOf(room);
    if (room.phase === 'results') {
      // The host walks everyone through the ending: the leaderboard, the jokes, the awards.
      v.recap = room.history.map(h => h.recap).filter(Boolean);
      v.finale = room.finale || 'board';
      if (v.finale === 'jokes') {
        // The best jokes, best first.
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
  const confession = SHARED.WHO.includes(question) || ADULT.WHO.includes(question); // these have to be his own
  const random = () => crypto.randomInt(1000000) / 1000000;
  const use = (answer) => {
    const parts = [].concat(answer);
    room.robotUsed.push(...parts);
    return parts.join(' + ');
  };
  if (cardGame(room) || ANSWERS[question]) {
    // Now and then he brings back one of the best jokes of the night, in a completely different
    // question. It never teaches him anything, because it is not his.
    const best = room.history.flatMap((h) => h.cards).filter((c) => c.raters && c.points * 2 >= c.raters
      && !c.authors.some(isRobot) && deck.allowed(c.text) && !c.text.includes(' + ') && !room.robotUsed.includes(c.text));
    if (best.length && cardGame(room) && shape !== 'pair' && !confession && crypto.randomInt(7) === 0) {
      const again = pick(best).text;
      room.borrowed.push(again);
      return use(again);
    }
    // An answer written for this very question, if he has one he has not used.
    const written = (ANSWERS[question] || []).filter(deck.allowed).filter((a) => !room.robotUsed.includes([].concat(a).join(' + ')));
    if (written.length) return use([[].concat(learn.choose(written, 'card', random)).join(' + ')]);
    // Otherwise something from his own stock, if this pack has one.
    if (cardGame(room)) {
    const card = () => {
      const all = packFor(room);
      if (!all.length) return "";
      let fresh = all.filter((c) => !room.robotUsed.includes(c));
      if (!fresh.length) fresh = all;
      const c = learn.choose(fresh, 'card', random);
      room.robotUsed.push(c);
      return c;
    };
    const gaps = (question.match(/_{4,}/g) || []).length;
    return Array.from({ length: Math.max(1, gaps) }, card).join(' + ');
    }
  }
  // Lines written for this kind of question first; his general list is made of things.
  const own = () => {
    let fresh = materialFor(question, room.robotUsed).filter(deck.allowed);
    if (!fresh.length && shape !== 'thing' && shape !== 'pair') fresh = materialFor(question, []).filter(deck.allowed);
    if (!fresh.length) fresh = ORIGINALS.filter((a) => !room.robotUsed.includes(a));
    if (!fresh.length) { room.robotUsed = []; fresh = ORIGINALS; }
    return fresh.length ? use(learn.choose(fresh, shape, random)) : "";
  };
  if (shape === 'pair') {
    if (materialFor(question, room.robotUsed).filter(deck.allowed).length) return own();
    const short = shuffle(ORIGINALS.filter((a) => a.length <= GAP_LENGTH));
    return short.length >= 2 ? use([short[0], short[1]]) : "";
  }
  // Now and then he brings back a family favourite, but only where a thing fits the question.
  const hits = room.history.flatMap((h) => h.cards)
    .filter((c) => c.points > 0 && deck.allowed(c.text) && !c.authors.some(isRobot) && !room.robotUsed.includes(c.text));
  if (shape === 'thing' && hits.length && crypto.randomInt(3) === 0) {
    const best = hits.reduce((a, b) => (b.points > a.points ? b : a));
    room.borrowed.push(best.text);
    return use(best.text);
  }
  return own();
}

// Small-E's stock of answers: from every pack that is switched on.
const CARDS = { kids: KIDS.CARDS, adult: ADULT.CARDS, x: X.CARDS };
const packFor = (room) => room.settings.packs.flatMap((k) => CARDS[k] || []);

// The challenges for so many questions, starting so far into the game.
const orderFrom = (from, count) => Array.from({ length: count }, (_, i) => ORDER[(from + i) % ORDER.length]);
// The kinds of question a challenge can use, likeliest first.
const kindsFor = (challenge) => Object.entries(CHALLENGES[challenge])
  .map(([kind, n]) => [kind, (crypto.randomInt(1, 1000000) / 1000000) ** (1 / n)]).sort((x, y) => y[1] - x[1]).map(([kind]) => kind);
const challengeOf = (kind) => Object.keys(CHALLENGES).find((c) => CHALLENGES[c][kind]);

// A question's fingerprint. Devices remember the ones they have played, so that the next game
// night starts with ones that nobody there has seen.
const mark = (q) => crypto.createHash('sha1').update(q).digest('hex').slice(0, 6);
const MAX_SEEN = 600;
const cleanSeen = (list) => (Array.isArray(list) ? list.filter((x) => /^[0-9a-f]{6}$/.test(x)).slice(-MAX_SEEN) : []);

// Questions from the packs that are switched on, with the names filled in and shared round fairly.
// What the players here can be asked. choose() takes the challenge wanted in each place and gives
// back [{ q, kind }], kind being the challenge, without the names filled in yet.
function asker(room) {
  const cut = new Set(room.cut || []); // the host got rid of these
  const seen = new Set(room.players.filter((p) => !p.left).flatMap((p) => p.seen || []));
  const unused = (all, n) => {
    const list = all.filter((c) => !cut.has(c));
    if (!n || !list.length) return [];
    // Not ones that keep falling flat, or that somebody here has had on another night, unless
    // there is nothing else left.
    let fresh = list.filter((c) => !room.usedPrompts.includes(c) && !rated.retired(c) && !seen.has(mark(c)));
    if (fresh.length < n) fresh = list.filter((c) => !room.usedPrompts.includes(c) && !rated.retired(c));
    if (fresh.length < n) fresh = list.filter((c) => !room.usedPrompts.includes(c));
    if (fresh.length < n) {
      room.usedPrompts = room.usedPrompts.filter((c) => !list.includes(c));
      fresh = list;
    }
    // The owner's own questions, and the short ones in the style he asked for, come before the rest.
    const first = fresh.filter((c) => FIRST.has(c));
    // With only a handful of them the same few would open every game, so then they are mixed in.
    if (first.length >= Math.max(n, 8)) fresh = first;
    // Ones that players have said are boring come up less often.
    const luck = new Map(fresh.map((c) => [c, (crypto.randomInt(1, 1000000) / 1000000) ** (1 / rated.weight(c))]));
    const chosen = shuffle(fresh).sort((x, y) => luck.get(y) - luck.get(x)).slice(0, n);
    room.usedPrompts.push(...chosen);
    return chosen;
  };
  const packs = room.settings.packs;
  const filthy = packs.includes('x'); // then nobody is named, because the players are usually related
  // The original family questions. The ones about who is related to whom need somebody to fit them.
  const original = () => ({ ...SHARED, SITUATIONS: PROMPTS.filter((q) => !GAP.test(q)), FINISH: PROMPTS.filter((q) => GAP.test(q)),
    NAMED, KIN: FAMILY.filter((q) => relations(q).every((r) => family[r])), PAIRS, COMBOS: DOUBLES });
  const from = { kids: KIDS, adult: ADULT, x: X };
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
  if (packs.includes('family')) from.family = original();
  const fill = (q) => {
    let text = q;
    for (const r of relations(q)) text = text.split(`{${r}}`).join(pick(family[r]));
    if (!/\{/.test(q) && !filthy) {
      for (const [word, role] of Object.entries(RELATIVES)) {
        if (family[role]) text = text.replace(new RegExp(`\\b${word}\\b`, 'g'), pick(family[role]).replace(/\$/g, '$$$$'));
      }
    }
    if (!q.includes('{name}')) return { text };
    const grown = GROWN_UP.test(q) || GROWN_ONLY.has(q);
    const name = nextName(null, grown);
    text = text.split('{name}').join(name);
    return { text: q.includes('{other}') ? text.split('{other}').join(nextName(name, grown)) : text, who: name };
  };
  // With nobody grown up enough to name, the grown-up ones are left out altogether.
  const adults = people.filter((n) => !children.includes(n)).length;
  const fair = (q) => !(GROWN_UP.test(q) || GROWN_ONLY.has(q)) || adults >= (q.includes('{other}') ? 2 : 1);
  const lists = (kind) => packs.map((p) => from[p][kind]).filter(Boolean)
    .map((l) => l.filter((q) => !cut.has(q) && (filthy ? !q.includes('{') : fair(q) && (people.length > 1 || !q.includes('{other}'))))).filter((l) => l.length);
  const left = (l) => l.some((q) => !room.usedPrompts.includes(q));
  const devices = room.players.filter((p) => !p.left);
  // Guessing who wrote what needs at least three suspects.
  const suspects = devices.length + (room.settings.robot ? 1 : 0);
  const playable = (challenge) => challenge !== 'WHO' || suspects >= 3;
  // Whether one of the game's own questions can still be asked of the people who are here now.
  const fits = (q) => Object.keys(CHALLENGES).filter(playable).flatMap((c) => Object.keys(CHALLENGES[c]))
    .some((kind) => lists(kind).some((l) => l.includes(q)));

  // One question for the challenge asked for, from any pack that has some left, each pack getting
  // an equal share. If there are none, another challenge takes its place rather than repeat one.
  const choose = (wanted) => wanted.map((challenge) => {
    const kin = challenge === 'ROAST' && packs.join() === 'family' ? ['KIN'] : []; // what that pack is for
    const order = [...kin, ...[challenge, ...shuffle(Object.keys(CHALLENGES))].filter(playable).flatMap(kindsFor)];
    const kind = order.find((k) => lists(k).some(left)) || order.find((k) => lists(k).length);
    if (!kind) return null;
    const have = lists(kind);
    return { q: unused(pick(have.some(left) ? have.filter(left) : have), 1)[0], kind: challengeOf(kind) };
  }).filter((x) => x && x.q);

  // The question as it is asked, with the names in. Whoever it is about judges it, as long as
  // there are two other people to write the jokes.
  const ask = ({ q, kind }) => {
    const { text, who } = fill(q);
    const spot = who && ['ROAST', 'EXPLAIN'].includes(kind) && devices.length >= 3
      ? devices.find((p) => peopleOf(p).includes(who)).id : null;
    return { q, by: null, text, show: kind, spot };
  };
  return { choose, ask, fits };
}

// The challenge a card that Small-E wrote belongs to.
const showFor = (q) => ((q.match(/_{4,}/g) || []).length > 1 ? 'DOUBLE' : q.includes('{name}') ? 'ROAST' : 'FINISH');

// ---------- the cards coming up ----------

// The host can look through the questions for the game before it starts, get rid of any, and
// have Small-E write new ones. room.lineup holds them in the order they will be asked, the
// finale apart: [{ q, kind, finale, ai, rude }].
const drawn = (room) => (room.lineup || []).some((e) => !e.ai);
// One of Small-E's can stay while the pack it was written for is still on.
const keepable = (room, e) => !(e.rude && !room.settings.packs.some((k) => OVER_18.includes(k)))
  && !(room.settings.packs.includes('x') && e.q.includes('{'));

function drawLineup(room) {
  const old = room.lineup || [];
  room.usedPrompts = room.usedPrompts.filter((q) => !old.some((e) => !e.ai && e.q === q));
  const out = old.filter((e) => e.ai && keepable(room, e));
  const a = asker(room);
  const { rounds, questions } = room.settings;
  for (let r = room.round; r < rounds; r++) {
    const wanted = orderFrom(r * questions, questions);
    const last = r === rounds - 1;
    if (last) wanted[questions - 1] = 'DOUBLE'; // the last question of the game
    const got = a.choose(wanted);
    got.forEach((x, i) => out.push({ ...x, finale: last && got.length === questions && i === questions - 1 }));
  }
  room.lineup = out;
  trimLineup(room);
}

// No more than the game has room for: the last ones drawn go back in the pack.
function trimLineup(room) {
  const room_for = (room.settings.rounds - room.round) * room.settings.questions;
  let spare = room.lineup.length - room_for;
  for (let i = room.lineup.length - 1; i >= 0 && spare > 0; i--) {
    const e = room.lineup[i];
    if (e.finale || e.ai) continue;
    room.lineup.splice(i, 1);
    room.usedPrompts = room.usedPrompts.filter((q) => q !== e.q);
    spare -= 1;
  }
}

// The settings or the players changed: what was drawn may not suit any more.
function refreshLineup(room) {
  if (room.phase !== 'lobby' || !(room.lineup || []).length) return;
  if (drawn(room)) drawLineup(room);
  else room.lineup = room.lineup.filter((e) => keepable(room, e));
}

// The host swipes one away. It never comes up in this room again, it counts against the question
// in the ranking, and another of the same kind takes its place.
function cutCard(room, q) {
  const i = (room.lineup || []).findIndex((e) => e.q === q);
  if (i < 0) return;
  const [e] = room.lineup.splice(i, 1);
  if (e.ai) return;
  room.cut = [...(room.cut || []), q];
  if (!deck.removed('question', q)) rated.cut(q);
  const [fresh] = asker(room).choose([e.kind]);
  if (fresh) room.lineup.splice(i, 0, { ...fresh, finale: e.finale });
}

// This round's questions out of what the host has seen, as far as they still suit who is playing.
function fromLineup(room, count, last, a) {
  const line = room.lineup || [];
  const ok = (e) => (e.ai ? keepable(room, e) : a.fits(e.q));
  const take = [];
  const finale = last ? line.findIndex((e) => e.finale) : -1;
  const [end] = finale < 0 ? [] : line.splice(finale, 1);
  const body = count - (end && ok(end) ? 1 : 0);
  while (take.length < body) {
    const i = line.findIndex((e) => !e.finale);
    if (i < 0) break;
    const [e] = line.splice(i, 1);
    if (ok(e)) take.push(e);
  }
  if (end && ok(end)) take.push(end);
  return take;
}

// Ideas for a question: answers written for it that Small-E is not using, then odds and ends
// from his stock. One part for each gap.
function ideas(room, q) {
  const gaps = Math.max(1, (room.templates[q].match(/_{4,}/g) || []).length);
  const his = (room.robotAnswers[q] || '').toLowerCase();
  const written = shuffle((ANSWERS[room.templates[q]] || []).filter(deck.allowed)).map((a) => [].concat(a).join(' + ')).filter((a) => a.toLowerCase() !== his);
  const pack = packFor(room);
  const stock = shuffle(pack.length ? pack : KIDS.CARDS);
  while (stock.length >= gaps && written.length < 3) written.push(stock.splice(0, gaps).join(' + '));
  return written.slice(0, 3);
}

// A player bins the question they are on. It goes for everybody, whoever has answered it, and
// a new one of the same kind goes on the end of the round for everybody.
function scrap(room, player, q) {
  const [next] = asker(room).choose([CHALLENGES[showOf(room, q)] ? showOf(room, q) : 'FINISH']);
  if (!next) return;
  if (ours(room, q) && !deck.removed('question',room.templates[q])) rated.scrapped(room.templates[q]);
  const fresh = asker(room).ask(next);
  room.binned.push(q);
  room.templates.push(fresh.q);
  room.questions.push(fresh.text);
  room.questionBy.push(null);
  room.shows = [...(room.shows || []), fresh.show];
  room.spots = [...(room.spots || []), fresh.spot];
  if (room.settings.robot) room.robotAnswers.push(robotAnswer(room, fresh.q));
  if (room.doubleQ === q) room.doubleQ = room.questions.length - 1;
  player.scrapped = true;
  room.scrappedBy = player.id;
  advanceQuestion(room);
}

function startRound(room) {
  clearTimeout(room.timer);
  room.round += 1;
  room.newHost = room.round > 1 && room.hostId !== room.lastHost;
  room.lastHost = room.hostId;
  keepClean(room);

  // Questions the players wrote come first, taking turns between devices if there are too many.
  const turns = {};
  const theirs = shuffle(room.added.filter((a) => !a.asked))
    .map((a) => ({ a, turn: (turns[a.player] = (turns[a.player] || 0) + 1) }))
    .sort((x, y) => x.turn - y.turn).slice(0, room.settings.questions).map((x) => x.a);
  for (const a of theirs) a.asked = true;

  // The wording without names is kept beside each question: it is what Small-E learns from.
  const count = room.settings.questions - theirs.length;
  const last = room.round >= room.settings.rounds;
  const wanted = orderFrom((room.round - 1) * room.settings.questions, count);
  // The very last question of the game is Double Trouble, for double points.
  room.doubleQ = last ? room.settings.questions - 1 : null;
  if (last && count > 0) wanted[count - 1] = 'DOUBLE';
  const a = asker(room);
  // What the host looked through comes first; anything missing is drawn now, and the finale stays last.
  const seenByHost = count > 0 ? fromLineup(room, count, last, a) : [];
  const finale = seenByHost.filter((e) => e.finale);
  const body = seenByHost.filter((e) => !e.finale);
  const rest = [...body, ...a.choose(wanted.slice(body.length, count - finale.length)), ...finale];
  const list = [...theirs.map((x) => ({ q: x.text, by: x.by, text: x.text, show: 'YOURS', spot: null })),
    ...rest.map((e) => ({ ...a.ask(e), by: e.ai ? ROBOT.name : null, ai: !!e.ai }))];
  if (!list.length) {
    resetGame(room);
    broadcast(room);
    for (const p of room.players) if (p.ws) send(p.ws,{t:'error',msg:'This pack is empty. Pick another pack.'});
    return;
  }
  if (last) room.doubleQ = list.length - 1;
  room.shows = list.map((x) => x.show);
  room.spots = list.map((x) => x.spot);
  room.made = list.map((x) => !!x.ai); // Small-E wrote these: they are rated like the game's own
  room.templates = list.map((x) => x.q);
  room.questionBy = list.map((x) => x.by);
  room.questions = list.map((x) => x.text);
  room.robotAnswers = room.settings.robot ? room.templates.map((q) => robotAnswer(room, q)) : [];

  for (const p of room.players) p.botFrom = 0;
  room.answers = {};
  room.at = {};
  room.binned = [];
  room.bored = [];
  room.cardSets = [];
  room.scrappedBy = null;
  room.endsAt = null;
  room.phase = 'reveal';
  broadcast(room);

  room.timer = setTimeout(() => beginPlaying(room), REVEAL_MS);
}

function beginPlaying(room) {
  room.phase = 'playing';
  room.at = room.at || {};
  room.binned = room.binned || [];
  room.current = -1;
  advanceQuestion(room);
}

// One shared deadline. Judges, passes and disconnected players never hold up a question.
function advanceQuestion(room, expired = false) {
  const waiting = (q) => room.players.some(p => p.ws && p.id !== spotOf(room, q) && (room.at[p.id] || 0) <= q);
  const questions = live(room);
  if (!expired && questions.includes(room.current) && waiting(room.current)) return broadcast(room);
  const next = questions.find(q => q > room.current && (waiting(q) || !room.players.some(p => p.ws)));
  if (next === undefined) return endRound(room);
  room.current = next;
  for (const p of room.players) room.at[p.id] = Math.max(room.at[p.id] || 0, next);
  room.endsAt = Date.now() + room.settings.timer * 1000;
  timeRound(room);
  broadcast(room);
}

function timeRound(room) {
  clearTimeout(room.timer);
  room.timer = setTimeout(() => advanceQuestion(room, true), room.endsAt - Date.now());
}

function opponents(room,q) {
  if (!room.settings.robot) return [];
  const entries = [{id:ROBOT.id,text:room.robotAnswers[q]}];
  if (practice(room)) {
    let text;
    for (let attempt=0; attempt<8; attempt++) {
      text=robotAnswer(room,room.templates[q]);
      if (buildCards([...entries,{id:TWIN.id,text}]).length === 2) break;
    }
    entries.push({id:TWIN.id,text});
  }
  return entries;
}

function endRound(room) {
  if (room.phase !== 'playing') return;
  clearTimeout(room.timer);
  // Shuffle each question's cards so their order gives nothing away.
  room.cardSets = room.questions.map((_, q) =>
    shuffle(buildCards(
      room.players.map((p) => {
        const text = spotOf(room, q) === p.id ? '' : (room.answers[p.id] || [])[q] || ''; // the judge does not enter
        const bot = p.left && q >= (p.botFrom || 0) && !text && spotOf(room, q) !== p.id;
        if (bot) p.wasBot = true;
        return bot ? { id: botId(p), text: robotAnswer(room, room.templates[q]) } : { id: p.id, text };
      })
        .concat(opponents(room,q))
    ))
  );
  room.phase = 'review';
  room.q = live(room)[0];
  stageQuestion(room);
  broadcast(room);
}

function stageQuestion(room) {
  room.revealed = 1; // the first answer is up straight away, on every device
  room.votes = {};
  room.guesses = {};
  room.right = {};
  room.decided = null;
  room.skipped = [];
  room.stage = cardsNow(room).length ? 'reveal' : 'nobody';
  if (room.stage === 'nobody') remember(room);
}

// Keep the finished question for the round highlight and the awards.
function remember(room, chosen = {}) {
  const cards = cardsNow(room);
  const wrote = new Set(cards.flatMap((c) => c.authors));
  const names = namesOf(room);
  const mode = room.decided || 'none';
  const factor = room.q === room.doubleQ ? 2 : 1;
  const scores = room.players.map(p => ({name:labelOf(p), score:p.score}));
  if (room.settings.robot) scores.push({name:ROBOT.name, score:room.robotScore});
  if (practice(room)) scores.push({name:TWIN.name, score:room.twinScore});
  const lines = [room.questions[room.q], factor === 2 ? 'Double points' : ''];
  for (const [i,c] of cards.entries()) {
    const points = mode === 'guess' ? '' : ' · ' + c.points * factor + ' pts each';
    lines.push('#' + (i+1) + '  ' + c.text + points);
    for (const id of c.authors) {
      const typed = room.answers[id]?.[room.q];
      lines.push('    ' + names[id] + (typed && typed !== c.text ? ' entered “' + typed + '”' : ''));
    }
  }
  const missing = room.players.filter(p => !wrote.has(p.id) && !wrote.has(botId(p)) && spotOf(room) !== p.id);
  if (missing.length) lines.push('No answer · ' + missing.map(p => labelOf(p)).join(', '));
  if (mode === 'guess') {
    lines.push('\nWho Said That?');
    for (const p of room.players) {
      const guesses = Object.entries(guessesOf(room,p)).map(([i,id]) =>
        '#' + (+i+1) + ' → ' + names[id] + (wroteIt(cards[i],id) ? ' ✓' : ' ✗'));
      lines.push(labelOf(p) + ' · ' + (guesses.join(', ') || 'No guess') + ' · +' + room.right[p.id]*GUESSED*factor);
    }
  } else if (mode !== 'none') {
    lines.push(mode === 'judge' ? '\nJudge’s pick' : '\nVotes in order of preference');
    const ids = new Set([...room.players.filter(p => mayVote(room,p)).map(p => p.id), ...Object.keys(chosen)]);
    for (const id of ids) {
      const picks = [].concat(chosen[id] ?? []).map(i => '#' + (i+1) + ' ' + cards[i].authors.map(a => names[a]).join(' & '));
      lines.push(names[id] + ' · ' + (picks.join(' → ') || 'No vote'));
    }
  } else lines.push('No votes');
  lines.push('\nRunning scores · ' + scores.map(p => p.name + ' ' + p.score).join(' · '));
  const recap = {round:room.round, number:live(room).indexOf(room.q)+1, text:lines.filter(Boolean).join('\n')};
  room.history.push({
    recap,
    round: room.round,
    question: room.questions[room.q],
    cards: cards.map((c) => ({ text: c.text, authors: c.authors, points: c.points, raters: c.raters, tops: c.tops })),
    passed: room.players.filter((p) => !p.left && !wrote.has(p.id) && spotOf(room) !== p.id).map((p) => p.id)
  });
  if (room.archiveStart) tryTo('save game history', () => archive.save({
    id:room.archiveId, start:room.archiveStart, code:room.code, game:(room.games || 0)+1,
    complete:room.round >= room.settings.rounds && room.q === live(room).at(-1),
    scores, questions:room.history.map(h => h.recap).filter(Boolean)
  }));
}

// Close the voting, add it up, and crown the winner on every screen.
function closeVoting(room) {
  room.decided = modeOf(room);
  if (room.decided === 'guess') return unmask(room);
  const voters = room.players.filter((p) => mayVote(room, p) && (p.ws || finished(room, p))).map((p) => p.id);
  const chosen = room.decided === 'judge' ? { [judge(room).id]: room.votes[judge(room).id] || [] } : room.votes;
  // Only practice games simulate votes. Use the ordinary eligible cards and point values.
  if (practice(room)) {
    for (const bot of [ROBOT,TWIN]) {
      const eligible = cardsNow(room).flatMap((card,i) => card.authors.includes(bot.id) ? [] : [i]);
      chosen[bot.id] = shuffle(eligible).slice(0, PLACES.length);
      voters.push(bot.id);
    }
  }
  const points = tally(cardsNow(room), chosen, voters, isRobot, room.decided === 'judge' ? [JUDGED] : PLACES);
  const worth = room.q === room.doubleQ ? 2 : 1;
  for (const p of room.players) {
    const n = ((points[p.id] || 0) + (points[botId(p)] || 0)) * worth;
    p.score += n;
  }
  room.twinScore = (room.twinScore || 0) + (points[TWIN.id] || 0) * worth;
  room.robotScore += (points[ROBOT.id] || 0) * worth;
  remember(room, chosen);
  if (!cardsNow(room).some((c) => c.points)) return afterQuestion(room); // nobody could or would vote
  room.stage = 'winner';
  room.wonAt = Date.now();
}

// Who Said That?: points for every right guess, then everybody is unmasked.
function unmask(room) {
  const worth = room.q === room.doubleQ ? 2 : 1;
  room.right = {};
  for (const p of room.players) {
    room.right[p.id] = Object.entries(guessesOf(room, p)).filter(([i, id]) => wroteIt(cardsNow(room)[i], id)).length;
    p.score += room.right[p.id] * GUESSED * worth;
  }
  remember(room);
  room.stage = 'winner';
  room.wonAt = Date.now();
}

// Straight on to the next question. Nobody sees how an answer scored.
function afterQuestion(room) {
  if (!practice(room)) learnFrom(room);
  // How many people had something to say to one of the game's own questions.
  const wrote = new Set(cardsNow(room).flatMap((c) => c.authors).filter((id) => !isRobot(id))).size;
  if (!practice(room) && !deck.removed('question',room.templates[room.q]) && room.templates[room.q] && ours(room, room.q)) {
    rated.record(room.templates[room.q], wrote, room.players.filter((p) => p.ws && p.id !== spotOf(room)).length);
  }
  const following = live(room).find((i) => i > room.q);
  if (following !== undefined) {
    room.q = following;
    stageQuestion(room);
    return;
  }
  room.phase = room.round >= room.settings.rounds ? 'results' : 'scores';
  if (room.phase === 'results') {
    room.games = (room.games || 0) + 1;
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
      else closeVoting(room);
    } else if (room.stage === 'vote') {
      return; // it ends by itself when everybody has voted
    } else afterQuestion(room);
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
    const packs = s.packs.filter(k => PACKS.includes(k));
    if (packs.length) out.packs = packs; // keepClean selects one eligible pack
  }
  if (typeof s.robot === 'boolean') out.robot = s.robot;
  room.settings = out;
  keepClean(room);
}

// ---------- messages from devices ----------

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });

function attach(ws, room, player, m) {
  if (ws.ctx) visits.stop(ws.ctx.player.id);
  visits.start(player,m,ws.visitHeaders);
  ws.visitHeaders = null;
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
  visits.stop(player.id);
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
  // The robot answers from here on, starting with the question they were on.
  const at = room.at[player.id] || 0;
  player.botFrom = room.phase === 'playing' ? at : room.phase === 'review' ? Infinity : 0;
  if (room.phase === 'playing' && room.answers[player.id]) room.answers[player.id][at] = '';
  if (player.ws) player.ws.ctx = null;
  player.ws = null;
  broadcast(room);
  settle(room);
}

// Somebody has gone. If they were the last one everybody was waiting for, carry on.
function settle(room) {
  if (room.phase === 'playing' && room.players.some(p => p.ws)) return advanceQuestion(room);
  if (room.phase === 'review' && room.stage === 'vote' && room.players.some((p) => p.ws) && !waitingOn(room).length) {
    closeVoting(room);
    broadcast(room);
  }
}

function removePlayer(room, player, msg) {
  visits.stop(player.id);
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
    if (refuseNames(ws, null, m)) return;
    const code = makeCode();
    const player = newPlayer(cleanName(m.name));
    const room = { code, players: [player], hostId: player.id, settings: { ...DEFAULTS }, timer: null, added: [], adminId: player.id, games: 0 };
    describe(player, m, room);
    resetGame(room);
    rooms.set(code, room);
    return attach(ws, room, player, m);
  }

  if (m.t === 'join' || m.t === 'rejoin') {
    const room = rooms.get(String(m.code || '').toUpperCase().replace(/[^A-Z]/g, ''));
    if (!room) return send(ws, { t: 'error', gone: m.t === 'rejoin', msg: m.t === 'rejoin' ? 'That game has ended. Ask the host for the new code.' : 'There is no game with that code. Check each letter with the host, or ask them to share the link.' });
    if (m.t === 'rejoin') {
      const player = room.players.find((p) => p.token === m.token);
      if (!player || player.left) return send(ws, { t: 'error', gone: true, msg: 'Please join the game again.' });
      return attach(ws, room, player, m);
    }
    if (room.players.filter((p) => !p.left).length >= MAX_PLAYERS) return send(ws, { t: 'error', msg: 'That game is full (16 players).' });
    // Somebody who left and thinks better of it gets their score back, but only on the device
    // they left on, which holds their token. A name on its own proves nothing.
    let player = typeof m.token === 'string' && room.players.find((p) => p.left && p.token === m.token
      && sameName(p.name, cleanName(m.name)));
    if (refuseNames(ws, room, m, player || null)) return;
    if (player) Object.assign(player, { left: false, mates: [], mateAges: {} });
    else {
      player = newPlayer(cleanName(m.name));
      room.players.push(player);
    }
    describe(player, m, room);
    keepClean(room);
    refreshLineup(room);
    return attach(ws, room, player, m);
  }

  if (!ws.ctx) return;
  const { room, player } = ws.ctx;
  const isHost = player.id === room.hostId;

  switch (m.t) {
    case 'answers':
      if (room.phase !== 'playing' || !Array.isArray(m.answers)) return;
      if (Number.isInteger(m.q)) {
        if (m.q !== room.current || room.at[player.id] > m.q || Date.now() >= room.endsAt) return;
        const sheet = room.answers[player.id] ||= [];
        sheet[m.q] = String(m.answers[m.q] || '').slice(0, ANSWER_LENGTH);
        return;
      }
      room.answers[player.id] = room.questions.map((_, i) => String(m.answers[i] || '').slice(0, ANSWER_LENGTH));
      room.touched = Date.now();
      return;
    case 'at':
      // On to the next question. When everybody has none left, the reviewing starts by itself.
      if (room.phase !== 'playing' || !Number.isInteger(m.at)) return;
      room.at[player.id] = Math.max(room.at[player.id] || 0, Math.min(m.at, room.questions.length));
      return advanceQuestion(room);
    case 'bored': {
      // A quiet word that a question is boring: it comes up less often, and nobody is told.
      const key = m.q + ':' + player.id;
      if (!['playing', 'review'].includes(room.phase) || !live(room).includes(m.q) || !ours(room, m.q) || (room.bored || []).includes(key)) return;
      room.bored = [...(room.bored || []), key];
      if (!deck.removed('question',room.templates[m.q])) rated.bored(room.templates[m.q]);
      return;
    }
    case 'scrap':
      // Each device can bin one question a game: the one it is on.
      if (room.phase !== 'playing' || player.scrapped || !toAnswer(room, player).includes(m.q) || m.q < (room.at[player.id] || 0)) return;
      return scrap(room, player, m.q);
    case 'finish':
      // The host stops waiting for the stragglers.
      if (!isHost) return;
      return endRound(room);
    case 'settings':
      if (!isHost || room.phase !== 'lobby') return;
      applySettings(room, m.settings);
      refreshLineup(room);
      return broadcast(room);
    case 'lineup':
      // The host looks through the cards coming up.
      if (!isHost || room.phase !== 'lobby') return;
      if (!drawn(room) || m.again) drawLineup(room);
      return broadcast(room);
    case 'cut':
      if (!isHost || room.phase !== 'lobby' || typeof m.q !== 'string') return;
      cutCard(room, m.q);
      return broadcast(room);
    case 'ideas': {
      // Small-E writes ten new cards from the host's key words. Nothing is added until they pick.
      if (!isHost || room.phase !== 'lobby' || room.thinking) return;
      const packs = room.settings.packs.slice();
      const taken = [...(room.lineup || []).map((e) => e.q), ...room.usedPrompts];
      room.thinking = true;
      ai.ideas(room, m.words, packs, taken).then((out) => {
        room.thinking = false;
        if (out.cards) room.ideas = { cards: out.cards, rude: packs.some((k) => OVER_18.includes(k)), packs: packs.join() };
        send(player.ws, { t: 'ideas', cards: out.cards || [], problem: out.error || '' });
      });
      return;
    }
    case 'addIdeas': {
      // The ones the host liked go to the front of the cards coming up.
      const batch = room.ideas;
      if (!isHost || room.phase !== 'lobby' || !batch || !Array.isArray(m.picks)) return;
      if (batch.packs !== room.settings.packs.join()) return; // written for another pack
      const have = (room.lineup || []).filter((e) => e.ai);
      const picked = [...new Set(m.picks)].filter((i) => Number.isInteger(i) && batch.cards[i])
        .map((i) => batch.cards[i]).filter((q) => !have.some((e) => e.q === q)).slice(0, MAX_MADE - have.length);
      for (const q of picked) {
        rated.made(q);
        added.add({ text: q, by: ROBOT.name + ' (AI)', game: room.code });
      }
      room.lineup = [...picked.map((q) => ({ q, kind: showFor(q), ai: true, rude: batch.rude })), ...(room.lineup || [])];
      room.ideas = null;
      trimLineup(room);
      return broadcast(room);
    }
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
        const name = cleanName(m.name);
        if (taken(room, name)) return send(ws, { t: 'error', taken: name, msg: takenLine(name) });
        player.mates.push(name);
        player.mateAges[name] = cleanAge(m.age);
        keepClean(room);
        refreshLineup(room);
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
      // The host stays the host until the admin passes it on, at any interval: between rounds and
      // between games. If the host has vanished the admin can take over at any time.
      const to = room.players.find((p) => p.id === m.id && p.ws && !p.left);
      const host = room.players.find((p) => p.id === room.hostId);
      const rescue = to === player && !(host && host.ws);
      const between = ['scores', 'results', 'lobby'].includes(room.phase);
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
      room.practice = practice(room);
      room.archiveStart = Date.now();
      room.archiveId = room.archiveStart + '-' + crypto.randomBytes(16).toString('hex') + '.json';
      room.phase = 'rules';
      return broadcast(room);
    case 'vote': {
      // Top three, funniest first. Tapping one again takes it back, until the last pick is in.
      if (room.phase !== 'review' || room.stage !== 'vote') return;
      const card = cardsNow(room)[m.card];
      if (!Number.isInteger(m.card) || !card || card.authors.includes(player.id)) return; // not your own
      if (modeOf(room) === 'guess' || !mayVote(room, player)) return;
      const picks = picksOf(room, player);
      if (picks.includes(m.card)) room.votes[player.id] = picks.filter((i) => i !== m.card);
      else if (picks.length < need(room, player)) room.votes[player.id] = [...picks, m.card];
      else return;
      if (!waitingOn(room).length) closeVoting(room);
      return broadcast(room);
    }
    case 'guess': {
      // Who wrote this one? It can be changed until the last guess is in.
      if (room.phase !== 'review' || room.stage !== 'vote' || modeOf(room) !== 'guess') return;
      const card = cardsNow(room)[m.card];
      if (!Number.isInteger(m.card) || !card || card.authors.includes(player.id)) return;
      if (m.id === player.id || !writersOf(room).some((w) => w.id === m.id)) return;
      room.guesses = { ...room.guesses, [player.id]: { ...guessesOf(room, player), [m.card]: m.id } };
      if (!waitingOn(room).length) closeVoting(room);
      return broadcast(room);
    }
    case 'skip':
      // Somebody has wandered off: the host can carry on without their vote for this question.
      if (!isHost || room.phase !== 'review' || room.stage !== 'vote') return;
      if (!waitingOn(room).some((p) => p.id === m.id)) return;
      room.skipped = [...(room.skipped || []), m.id]; // without the judge, everybody else decides
      if (!waitingOn(room).length) closeVoting(room);
      return broadcast(room);
    case 'stuck':
      // Three ideas for somebody whose mind has gone blank.
      if (room.phase !== 'playing' || !toAnswer(room, player).includes(m.q)) return;
      if (!player.stuck || player.stuck.round !== room.round || player.stuck.q !== m.q) player.stuck = { round: room.round, q: m.q, ideas: ideas(room, m.q) };
      return send(ws, viewFor(room, player));
    case 'next':
      if (!isHost) return;
      return next(room);
    default:
  }
}

wss.on('connection', (ws, req) => {
  ws.visitHeaders = Object.fromEntries(["cf-connecting-ip","x-real-ip","x-forwarded-for"].map(k => [k,req.headers[k]]));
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
      visits.stop(player.id);
      player.ws = null;
      broadcast(room);
      // If they were the last one to answer, nobody is kept waiting for long.
      setTimeout(() => settle(room), DROPPED_MS).unref();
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
    thinking: false,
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
    if (!ALLOWED.timer.includes(room.settings.timer)) room.settings.timer = DEFAULTS.timer;
    if (!room.settings.packs) room.settings.packs = [{ sweet: 'family', adult: 'adult' }[room.settings.style] || 'kids'];
    if (room.phase === 'lobby') keepClean(room);
    if (room.stage === 'reveal') room.revealed = Math.max(1, room.revealed); // there used to be a face-down card first
    room.votes = room.votes || {}; // there used to be star ratings
    if (room.stage === 'names') room.stage = 'nobody'; // saved by a version that showed each answer's stars
    if (!room.adminId) room.adminId = room.hostId; // saved before there was an admin
    rooms.set(room.code, room);
    // Nobody loses thinking time to a restart.
    if (room.phase === 'reveal') room.timer = setTimeout(() => beginPlaying(room), REVEAL_MS);
    if (room.phase === 'playing' && (!room.at || !Number.isInteger(room.current))) beginPlaying(room); // saved by a version where everybody waited for each other
    else if (room.phase === 'playing' && room.endsAt) {
      room.endsAt += away;
      timeRound(room);
    }
  }
}

const tryTo = (what, fn) => { try { fn(); } catch (err) { console.error('could not ' + what, err.message); } };
if (GAMES) fs.mkdirSync(path.dirname(GAMES), { recursive: true });
tryTo('pick up saved games', loadGames);
setInterval(() => tryTo('save games', saveGames), 3000).unref();
setInterval(visits.save, 15000).unref();

// Railway stops the old version on a release: write everything down first.
process.on('SIGTERM', () => {
  visits.save();
  tryTo('save games', saveGames);
  learn.save();
  rated.save();
  process.exit(0);
});

server.listen(PORT, () => console.log(`Fun Vs Fam listening on ${PORT}`));
