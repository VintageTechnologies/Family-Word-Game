// Plays a whole short game through the real server with three simulated devices.
const test = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const path = require('node:path');
const WebSocket = require('ws');
const { ROBOT_ANSWERS } = require('../prompts');
const { KIDS, ADULT, X } = require('../styles');
const { PROMPTS } = require('../prompts');

const gaps = (q) => (q.match(/_{4,}/g) || []).length;

const PORT = 3977;

function device(port = PORT) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`);
  const d = { ws, state: null, joined: null, waiters: [] };
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.t === 'joined') d.joined = m;
    if (m.t === 'state') d.state = m;
    d.waiters = d.waiters.filter((w) => !w(m));
  });
  d.send = (m) => ws.send(JSON.stringify(m));
  d.until = (check) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timed out waiting for the server')), 8000);
    const w = () => {
      if (d.state && check(d.state)) { clearTimeout(timer); resolve(d.state); return true; }
      return false;
    };
    if (!w()) d.waiters.push(w);
  });
  d.open = new Promise((resolve) => ws.on('open', resolve));
  return d;
}

// The host moves everyone through the questions without waiting for answers.
const finishRound = (d) => d.state.questions.forEach((_, q) => { if (q >= d.state.ask) d.send({ t: 'moveOn', q }); });

test('a full game from create to results', async () => {
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  await new Promise((resolve) => server.stdout.once('data', resolve));

  try {
    const page = await fetch(`http://localhost:${PORT}/`);
    assert.strictEqual(page.status, 200);
    assert.match(await page.text(), /Funny Vs Family/);
    assert.strictEqual((await fetch(`http://localhost:${PORT}/../server.js`)).status, 404);

    const host = device();
    const nan = device();
    const dad = device();
    await Promise.all([host.open, nan.open, dad.open]);

    host.send({ t: 'create', name: 'Mum' });
    host.send({ t: 'settings', settings: { robot: false, packs: ['family'] } }); // this game is humans only
    const lobby = await host.until((s) => s.phase === 'lobby' && s.players.length === 1);
    const code = lobby.code;
    assert.match(code, /^[A-Z]{4}$/);

    nan.send({ t: 'join', code: code.toLowerCase(), name: 'Nan' });
    await host.until((s) => s.players.length === 2);
    dad.send({ t: 'join', code, name: 'Nan' });
    await host.until((s) => s.players.length === 3);
    assert.deepStrictEqual(host.state.players.map((p) => p.name), ['Mum', 'Nan', 'Nan 2']);
    const [mumId, nanId, dadId] = host.state.players.map((p) => p.id);

    // Only the host can change settings or start.
    nan.send({ t: 'settings', settings: { rounds: 9 } });
    nan.send({ t: 'start' });
    host.send({ t: 'settings', settings: { rounds: 1, questions: 3, timer: 30, robot: false } });
    await host.until((s) => s.settings.questions === 3);
    assert.strictEqual(host.state.settings.rounds, 1);
    assert.strictEqual(host.state.phase, 'lobby');

    host.send({ t: 'start' });
    const rules = await nan.until((s) => s.phase === 'rules');
    nan.send({ t: 'next' }); // only the host can move on from the rules
    host.send({ t: 'next' });
    const reveal = await nan.until((s) => s.phase === 'reveal');
    assert.strictEqual(reveal.questions, undefined, 'questions are hidden until everyone gets them together');

    const round = await nan.until((s) => s.phase === 'playing');
    assert.strictEqual(round.letter, undefined, 'there is no letter any more');
    assert.strictEqual(round.questions.length, 3);
    assert.ok(round.questions.every((q) => !q.includes('{name}')));
    const about = round.questions.filter((q) => !PROMPTS.includes(q));
    assert.ok(about.every((q) => /Mum|Nan/.test(q)));
    assert.strictEqual(about.length, 2, 'about half the questions name a player');
    assert.strictEqual(about.filter((q) => /(Mum|Nan).*(Mum|Nan)/.test(q)).length, 1, 'one sets two players against each other');
    assert.ok(round.questions.every((q) => !q.includes('{other}')));
    assert.ok(round.endsAt - round.now > 29000 && round.endsAt - round.now <= 30000, 'at most 30 seconds for each question');
    assert.strictEqual(round.ask, 0);

    host.send({ t: 'answers', answers: ['Beer', 'Biscuits', ''] });
    nan.send({ t: 'answers', answers: ['BEER', 'Binoculars', 'Bananas'] });
    dad.send({ t: 'answers', answers: ['BBQ', 'Bloody everything', 'Zebra'] });
    await new Promise((resolve) => setTimeout(resolve, 200)); // let all three sheets arrive

    // Answers stay private while the round is being played.
    host.send({ t: 'done', q: 0 });
    const mid = await nan.until((s) => s.players[0].done);
    assert.strictEqual(mid.cards, undefined);
    assert.strictEqual(mid.myAnswers[1], 'Binoculars');

    // A dropped device can come back without losing its answers.
    nan.ws.close();
    await host.until((s) => !s.players[1].connected);
    const nan2 = device();
    await nan2.open;
    nan2.send({ t: 'rejoin', code, token: nan.joined.token });
    const back = await nan2.until((s) => s.phase === 'playing');
    assert.strictEqual(back.myAnswers[1], 'Binoculars');

    // The next question comes up as soon as the last answer is in, without the host.
    nan2.send({ t: 'done', q: 0 });
    await dad.until((s) => s.players[1].done);
    assert.strictEqual(dad.state.ask, 0, 'still waiting for Dad');
    dad.send({ t: 'done', q: 0 });
    const second = await dad.until((s) => s.ask === 1);
    assert.deepStrictEqual(second.players.map((p) => p.done), [false, false, false]);
    assert.ok(second.endsAt - second.now > 29000, 'and has its own 30 seconds');
    dad.send({ t: 'moveOn', q: 1 }); // only the host can move on early
    for (const d of [host, nan2, dad]) d.send({ t: 'done', q: 0 }); // too late: that question has gone
    await new Promise((resolve) => setTimeout(resolve, 150));
    assert.strictEqual(dad.state.ask, 1);
    assert.ok(dad.state.players.every((p) => !p.done));
    host.send({ t: 'moveOn', q: 1 });
    await dad.until((s) => s.ask === 2);
    for (const d of [host, nan2, dad]) d.send({ t: 'done', q: 2 });

    const find = (state, text) => state.cards.findIndex((c) => c.text === text);
    // Host turns every card over, then opens the vote.
    const revealAll = async (q, count) => {
      const start = await dad.until((s) => s.phase === 'review' && s.q === q && s.stage === 'reveal');
      assert.strictEqual(start.cards.length, count);
      assert.strictEqual(start.revealed, 1, 'the first answer is up for everybody straight away');
      assert.ok(start.cards.every((c, i) => (c.text === null) === (i > 0) && c.authors === undefined), 'the rest stay hidden');
      for (let i = 2; i <= count; i++) {
        dad.send({ t: 'next' }); // players cannot turn cards over
        host.send({ t: 'next' });
        const s = await dad.until((x) => x.q === q && x.revealed === i);
        assert.strictEqual(s.cards.filter((c) => c.text !== null).length, i);
      }
      host.send({ t: 'next' });
      const vote = await dad.until((s) => s.q === q && s.stage === 'vote');
      // The host may receive its own snapshot after the other devices.
      await host.until((s) => s.q === q && s.stage === 'vote');
      assert.ok(vote.cards.every((c) => c.authors === undefined), 'no names during the vote');
      return vote;
    };

    const rate = (d, text, stars) => d.send({ t: 'rate', card: find(host.state, text), stars });

    // Question 1: Mum and Nan wrote the same thing, so it is one card.
    await revealAll(0, 2);
    assert.ok(host.state.cards[find(host.state, 'Beer')].mine && !host.state.cards[find(host.state, 'BBQ')].mine);
    rate(host, 'Beer', 5); // scoring your own answer is ignored
    rate(host, 'BBQ', 9);  // and so is a score out of range
    rate(host, 'BBQ', 2);
    rate(host, 'BBQ', 4);  // a score can be changed until scoring closes
    rate(nan2, 'BBQ', 5);
    const partly = await dad.until((s) => s.voted === 2);
    assert.strictEqual(partly.voters, 3);
    assert.deepStrictEqual(partly.players.map((p) => p.done), [true, true, false]);
    // Dad is the last one in: only his screen says so, and only the host sees the list.
    assert.ok(partly.lastOne && !partly.allScored && !partly.scoring);
    await host.until((s) => s.voted === 2);
    assert.ok(!host.state.lastOne);
    assert.deepStrictEqual([mumId, nanId, dadId].map((id) => host.state.scoring[id].left), [0, 0, 1]);
    host.send({ t: 'next' }); // scoring is compulsory, so even the host cannot move on
    rate(dad, 'Beer', 3);
    await host.until((s) => s.allScored);
    assert.strictEqual(host.state.stage, 'vote', 'the host moves things on, not the last score');
    dad.send({ t: 'next' });
    host.send({ t: 'next' });
    // Straight on to the next question: nobody sees how an answer scored.
    const onward = await host.until((s) => s.q === 1 && s.stage === 'reveal');
    assert.ok(!/points|outcome|authors/.test(JSON.stringify([onward.cards, onward.outcome])));

    // Question 2: three different answers, so everyone scores two.
    await revealAll(1, 3);
    rate(host, 'Binoculars', 1);
    rate(host, 'Bloody everything', 5);
    rate(nan2, 'Biscuits', 0); // a thumbs-down: worth nothing, but it counts as scored
    rate(nan2, 'Biscuits', -1);
    rate(nan2, 'Bloody everything', 5);
    rate(dad, 'Biscuits', 3);
    const half = await host.until((s) => s.voted === 2);
    assert.strictEqual(half.stage, 'vote', 'Dad still has one to score');
    rate(dad, 'Binoculars', 1);
    await host.until((s) => s.allScored);
    // Question 3: Mum passed. Nan has wandered off, so the host skips her scores.
    host.send({ t: 'next' });
    await revealAll(2, 2);
    rate(host, 'Bananas', 4);
    rate(host, 'Zebra', 1);
    rate(dad, 'Bananas', 4);
    await host.until((s) => s.voted === 2);
    dad.send({ t: 'skip', id: nanId }); // only the host can
    host.send({ t: 'next' });
    host.send({ t: 'skip', id: nanId });
    await host.until((s) => s.allScored && s.scoring[nanId].skipped);
    host.send({ t: 'next' });
    const end = await dad.until((s) => s.phase === 'results');
    assert.ok(end.finale === 'board' && !end.jokes && !end.awards, 'the leaderboard comes first, on its own');
    // Mum: 3 + 3 + 0. Nan: 3 + 2 + 8. Dad: 9 + 10 + 1.
    assert.deepStrictEqual(end.players.map((p) => p.score), [6, 13, 20]);
    host.send({ t: 'next' });
    const best = await dad.until((s) => s.finale === 'jokes');
    assert.deepStrictEqual(best.jokes.map((j) => [j.text, j.names, j.points]),
      [['Bloody everything', 'Nan 2', undefined], ['BBQ', 'Nan 2', undefined], ['Bananas', 'Nan', undefined], ['Beer', 'Mum and Nan', undefined], ['Biscuits', 'Mum', undefined]], 'best first, without their stars');
    assert.ok(!JSON.stringify(best.whoSaid).includes('points'));
    assert.strictEqual(best.whoSaid.length, 3);
    assert.deepStrictEqual(best.whoSaid[2].cards.map((c) => c.by[0]).sort(), ['Nan', 'Nan 2']);
    host.send({ t: 'next' });
    const last = await dad.until((s) => s.finale === 'awards');
    const award = (title) => last.awards.find((a) => a.title === title);
    assert.strictEqual(award('Funniest answer of the game').names, 'Nan 2');
    assert.match(award('Funniest answer of the game').detail, /bloody everything/i);
    assert.doesNotMatch(award('Funniest answer of the game').detail, /stars/);
    assert.strictEqual(award('Full marks').names, 'Nan 2');
    assert.strictEqual(award('Great minds').names, 'Mum and Nan');
    assert.strictEqual(award('Pass master').names, 'Mum');
    assert.strictEqual(award('Hardest to please').names, 'Nan 2');

    host.send({ t: 'next' });
    const again = await dad.until((s) => s.phase === 'lobby');
    assert.deepStrictEqual(again.players.map((p) => p.score), [0, 0, 0]);

    for (const d of [host, nan2, dad]) d.ws.close();
  } finally {
    server.kill();
  }
});

test('people sharing a device all appear in the questions', async () => {
  const port = PORT + 1;
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  try {
    const dad = device(port);
    const nan = device(port);
    await Promise.all([dad.open, nan.open]);
    dad.send({ t: 'create', name: 'Dad' });
    dad.send({ t: 'settings', settings: { robot: false } });
    const { code } = await dad.until((s) => s.phase === 'lobby' && s.players.length === 1);
    nan.send({ t: 'join', code, name: 'Nan' });
    await dad.until((s) => s.players.length === 2);
    dad.send({ t: 'addMate', name: 'Lydia' });
    dad.send({ t: 'addMate', name: '  ' }); // blank names are ignored
    dad.send({ t: 'addMate', name: 'Sam' });
    dad.send({ t: 'removeMate', name: 'Sam' });
    await nan.until((s) => s.players[0].label === 'Dad & Lydia');
    nan.send({ t: 'removeMate', name: 'Lydia' }); // only your own team
    nan.send({ t: 'addMate', name: 'lydia' });
    const lobby = await dad.until((s) => s.players[1].mates.length === 1);
    assert.deepStrictEqual(lobby.players.map((p) => p.label), ['Dad & Lydia', 'Nan & lydia 2']);
    nan.send({ t: 'removeMate', name: 'lydia 2' });
    await dad.until((s) => s.players[1].mates.length === 0);
    // Three questions name a person, one of them two people: enough for everybody.
    dad.send({ t: 'settings', settings: { questions: 5, robot: false, packs: ['family'] } });
    dad.send({ t: 'start' });
    await dad.until((s) => s.phase === 'rules');
    dad.send({ t: 'next' });
    const round = await dad.until((s) => s.phase === 'playing');
    assert.strictEqual(round.questions.filter((q) => gaps(q) === 2).length, 1, 'one question has two gaps');
    const about = round.questions.filter((q) => !PROMPTS.includes(q)).join(' | ');
    for (const name of ['Dad', 'Lydia', 'Nan']) assert.ok(about.includes(name), name + ' is missing from ' + about);
    for (const d of [dad, nan]) d.ws.close();
  } finally {
    server.kill();
  }
});

test('Small-E plays as a competitor, and half a two-gap answer is a pass', async () => {
  const port = PORT + 2;
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  try {
    const status = async () => (await fetch(`http://localhost:${port}/status`)).json();
    assert.deepStrictEqual(await status(), { games: 0, inPlay: 0, devices: 0 });
    const mam = device(port);
    const dad = device(port);
    await Promise.all([mam.open, dad.open]);
    mam.send({ t: 'create', name: 'Mam' });
    const { code } = await mam.until((s) => s.phase === 'lobby');
    dad.send({ t: 'join', code, name: 'small-e' }); // nobody else can be Small-E
    const lobby = await mam.until((s) => s.players.length === 3);
    assert.deepStrictEqual(lobby.players.map((p) => p.label), ['Mam', 'small-e 2', 'Small-E']);
    assert.ok(lobby.players[2].robot && lobby.settings.robot, 'Small-E plays by default, last in the list');
    assert.deepStrictEqual(await status(), { games: 1, inPlay: 0, devices: 2 });

    mam.send({ t: 'settings', settings: { rounds: 1, questions: 5, packs: ['family'] } });
    mam.send({ t: 'start' });
    await mam.until((s) => s.phase === 'rules');
    mam.send({ t: 'next' });
    const round = await mam.until((s) => s.phase === 'playing');
    assert.strictEqual((await status()).inPlay, 1);
    assert.ok(round.questions.every((q) => !q.includes('Small-E')), 'questions are about the family, not Small-E');
    const two = round.questions.findIndex((q) => gaps(q) === 2);
    mam.send({ t: 'answers', answers: round.questions.map((_, i) => (i === two ? 'Sprouts + ' : 'Mam ' + i)) });
    dad.send({ t: 'answers', answers: round.questions.map((_, i) => (i === two ? 'Gravy + regret' : '')) });
    await new Promise((resolve) => setTimeout(resolve, 200));
    finishRound(mam);

    const bare = (t) => t.toLowerCase();
    const isHis = (t) => ROBOT_ANSWERS.some((a) => bare(a) === bare(t));
    for (let q = 0; q < 5; q++) {
      const start = await mam.until((s) => s.phase === 'review' && s.q === q && s.stage === 'reveal');
      assert.strictEqual(start.cards.length, 2, 'one human answer and Small-E\'s on every question');
      for (let i = 0; i < 2; i++) mam.send({ t: 'next' });
      const vote = await dad.until((s) => s.q === q && s.stage === 'vote');
      // Each of them gives every card that is not their own two stars.
      for (const d of [mam, dad]) vote.cards.forEach((_, i) => d.send({ t: 'rate', card: i, stars: 2 }));
      await mam.until((s) => s.allScored);
      const theirs = vote.cards.map((c, i) => c.mine || mam.state.cards[i].mine);
      mam.send({ t: 'next' });
      const his = vote.cards[theirs.indexOf(false)];
      const [a, b] = his.text.split(' + ');
      assert.ok(q === two ? isHis(a) && isHis(b) : isHis(his.text) || /^Mam \d$/.test(his.text),
        'his answer is one of his own or one brought back from earlier: ' + his.text);
    }
    // Play again starts a fresh game: Small-E can only bring back answers from the game in hand.
    const end = await mam.until((s) => s.phase === 'results');
    assert.strictEqual(end.players[2].score, 10, 'two devices score his card, but he gets what one score would give, like a family card');
    mam.send({ t: 'next' });
    await mam.until((s) => s.finale === 'jokes');
    assert.deepStrictEqual(mam.state.whoSaid[two].cards.flatMap((c) => c.by).sort(), ['Small-E', 'small-e 2'], 'half an answer is a pass');
    mam.send({ t: 'next' });
    await mam.until((s) => s.finale === 'awards');
    mam.send({ t: 'next' });
    await mam.until((s) => s.phase === 'lobby');
    mam.send({ t: 'settings', settings: { questions: 3 } });
    mam.send({ t: 'start' });
    await mam.until((s) => s.phase === 'rules');
    mam.send({ t: 'next' });
    await mam.until((s) => s.phase === 'playing');
    dad.ws.close(); // Dad drops out before scoring
    await mam.until((s) => !s.players[1].connected);
    mam.send({ t: 'answers', answers: ['Fresh 0', 'Fresh 1', 'Fresh 2'] });
    await new Promise((resolve) => setTimeout(resolve, 200));
    finishRound(mam);
    for (let q = 0; q < 3; q++) {
      await mam.until((s) => s.phase === 'review' && s.q === q && s.stage === 'reveal');
      for (let i = 0; i < 2; i++) mam.send({ t: 'next' });
      const vote = await mam.until((s) => s.q === q && s.stage === 'vote');
      assert.ok(vote.cards.every((c) => c.authors === undefined), 'no authors reach a device before scoring closes');
      vote.cards.forEach((_, i) => mam.send({ t: 'rate', card: i, stars: 5 }));
      await mam.until((s) => s.allScored);
      const his = vote.cards.find((c) => !c.mine);
      assert.ok(isHis(his.text), 'nothing from the last game comes back: ' + his.text);
      mam.send({ t: 'next' });
    }
    const second = await mam.until((s) => s.phase === 'results' || s.phase === 'scores');
    assert.strictEqual(second.players[2].score, 15, 'with Dad gone, one device scored him and nothing is scaled away');
    assert.strictEqual(end.players[2].score, end.roundPoints['small-e']);
    mam.ws.close();
  } finally {
    server.kill();
  }
});

test('the host sees everyone arrive, and can remove a duplicate', async () => {
  const port = PORT + 3;
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  try {
    const [host, first, second, wrong] = [device(port), device(port), device(port), device(port)];
    await Promise.all([host, first, second, wrong].map((d) => d.open));
    const errors = [];
    for (const d of [first, wrong]) d.ws.on('message', (raw) => { const m = JSON.parse(raw); if (m.t === 'error') errors.push(m); });
    host.send({ t: 'create', name: 'Mam' });
    host.send({ t: 'settings', settings: { robot: false } });
    const { code } = await host.until((s) => s.phase === 'lobby' && s.players.length === 1);
    first.send({ t: 'join', code: ' ' + code.toLowerCase().split('').join(' '), name: 'Sis' }); // spaces and capitals do not matter
    await host.until((s) => s.players.length === 2);
    second.send({ t: 'join', code, name: 'Sis' });
    const both = await host.until((s) => s.players.length === 3);
    second.send({ t: 'kick', id: both.players[1].id }); // only the host can remove people
    host.send({ t: 'kick', id: both.players[0].id }); // and not themselves
    host.send({ t: 'kick', id: both.players[1].id });
    const left = await host.until((s) => s.players.length === 2);
    assert.deepStrictEqual(left.players.map((p) => p.label), ['Mam', 'Sis 2']);
    second.send({ t: 'leave' });
    await host.until((s) => s.players.length === 1);
    wrong.send({ t: 'join', code: 'QQQQ', name: 'Nan' });
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.ok(errors[0].gone && /removed/.test(errors[0].msg));
    assert.match(errors[1].msg, /no game with that code/);
    for (const d of [host, first, second, wrong]) d.ws.close();
  } finally {
    server.kill();
  }
});

test('ages stay private, teams arrive with the player, and everyone gets the same time', async () => {
  const port = PORT + 4;
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  try {
    const dad = device(port);
    const nan = device(port);
    await Promise.all([dad.open, nan.open]);
    dad.send({ t: 'create', name: 'Dad', age: '44', mates: [{ name: 'Lydia', age: 7 }, { name: ' ' }] });
    dad.send({ t: 'settings', settings: { robot: false, timer: 15, questions: 3 } });
    const { code } = await dad.until((s) => s.phase === 'lobby' && s.players.length === 1);
    nan.send({ t: 'join', code, name: 'Nan', age: 'old enough', mates: [{ name: 'lydia', age: 80 }] });
    const lobby = await nan.until((s) => s.players.length === 2);
    assert.deepStrictEqual(lobby.players.map((p) => p.label), ['Dad & Lydia', 'Nan & lydia 2']);
    assert.ok(!JSON.stringify(lobby).includes('"age"') && !JSON.stringify(lobby).includes('mateAges'), 'no ages are sent to devices');
    dad.send({ t: 'start' });
    await dad.until((s) => s.phase === 'rules');
    dad.send({ t: 'next' });
    const young = await dad.until((s) => s.phase === 'playing');
    const older = await nan.until((s) => s.phase === 'playing');
    assert.strictEqual(young.endsAt, older.endsAt);
    assert.ok(Math.abs(older.endsAt - older.now - 15000) < 1000);
    // Only the host can add time, and everybody gets it.
    nan.send({ t: 'moreTime' });
    dad.send({ t: 'moreTime' });
    const longer = await nan.until((s) => s.endsAt > older.endsAt);
    assert.strictEqual(longer.endsAt - older.endsAt, 30000);
    // If the only one still answering loses connection, the game does not wait for long.
    dad.send({ t: 'done', q: 0 });
    nan.ws.close();
    await dad.until((s) => s.ask === 1);
    assert.ok(longer.endsAt > Date.now());
    for (const d of [dad, nan]) d.ws.close();
  } finally {
    server.kill();
  }
});

test('at the end players can add questions for the next game, asked in their game only, and the owner sees who wrote them', async () => {
  const fs = require('node:fs');
  const port = PORT + 5;
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'fvf-'));
  const run = async () => {
    const s = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
      env: { ...process.env, PORT: String(port), DATA_DIR: dir }, stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise((resolve) => s.stdout.once('data', resolve));
    return s;
  };
  const stop = async (s) => {
    if (s.exitCode !== null || s.signalCode) return;
    s.kill();
    await new Promise((resolve) => s.once('exit', resolve));
  };
  const api = async (body) => {
    const r = await fetch(`http://localhost:${port}/api/added`, { method: 'POST', body: JSON.stringify(body) });
    return { status: r.status, ...(await r.json()) };
  };
  const begin = async (d) => {
    d.send({ t: 'start' });
    await d.until((s) => s.phase === 'rules');
    d.send({ t: 'next' });
    return d.until((s) => s.phase === 'playing');
  };
  let server = await run();
  try {
    const dad = device(port);
    const nan = device(port);
    await Promise.all([dad.open, nan.open]);
    dad.send({ t: 'create', name: 'Dad', mates: [{ name: 'Lydia' }] });
    dad.send({ t: 'settings', settings: { rounds: 1, questions: 3 } });
    const { code } = await dad.until((s) => s.phase === 'lobby' && s.settings.questions === 3);
    nan.send({ t: 'join', code, name: 'Nan' });
    await nan.until((s) => s.phase === 'lobby');
    const playTo = async (phase) => {
      finishRound(dad);
      while (dad.state.phase !== phase) {
        const was = JSON.stringify([dad.state.phase, dad.state.q, dad.state.stage, dad.state.revealed]);
        if (dad.state.stage === 'vote') {
          dad.state.cards.forEach((_, i) => { for (const d of [dad, nan]) d.send({ t: 'rate', card: i, stars: 1 }); });
          await dad.until((s) => s.allScored);
        }
        if (dad.state.phase === 'review') dad.send({ t: 'next' });
        await dad.until((s) => JSON.stringify([s.phase, s.q, s.stage, s.revealed]) !== was);
      }
    };

    // Only the end of a game is the time to add one, and everybody is asked.
    dad.send({ t: 'addQuestion', text: 'Far too early' });
    await begin(dad);
    await playTo('results');
    assert.strictEqual(dad.state.addedCount, 0);
    assert.deepStrictEqual(dad.state.players.filter((p) => !p.robot).map((p) => dad.state.questionChoice[p.id]), ['asked', 'asked']);
    nan.send({ t: 'wantQuestion', want: false });
    await dad.until((s) => s.questionChoice[s.players[1].id] === 'no');
    nan.send({ t: 'wantQuestion', want: true });
    await dad.until((s) => s.questionChoice[s.players[1].id] === 'writing');
    for (const n of ['one', 'two', 'three']) dad.send({ t: 'addQuestion', text: `Lydia's  question ${n}`, by: 'Lydia' });
    dad.send({ t: 'addQuestion', text: "LYDIA'S question one" });     // the same again
    dad.send({ t: 'addQuestion', text: 'A __ B __ C __ D' });          // too many gaps
    dad.send({ t: 'addQuestion', text: '  ' });
    await dad.until((s) => s.addedCount === 3);
    nan.send({ t: 'addQuestion', text: 'My {name} + ___ = ____', by: 'Lydia' }); // Lydia is not on this device
    await dad.until((s) => s.addedCount === 4 && s.questionChoice[s.players[1].id] === 'added');
    assert.strictEqual(dad.state.myAdded.length, 3);
    await nan.until((s) => s.addedCount === 4);
    assert.deepStrictEqual(nan.state.myAdded, [{ text: 'My name + ________ = ________', by: 'Nan' }]);
    assert.ok(!JSON.stringify(nan.state).includes("Lydia's question"), 'nobody sees another device\'s questions early');

    for (const step of ['jokes', 'awards']) {
      dad.send({ t: 'next' });
      await dad.until((s) => s.finale === step);
    }
    dad.send({ t: 'next' });
    await dad.until((s) => s.phase === 'lobby' && s.addedCount === 4);
    dad.send({ t: 'settings', settings: { rounds: 2 } });
    const one = await begin(dad);
    assert.strictEqual(one.questions.length, 3);
    assert.ok(one.questions.includes('My name + ________ = ________'), 'every device gets a turn');
    one.questions.forEach((q, i) => assert.strictEqual(one.questionBy[i], q.startsWith('Lydia') ? 'Lydia' : 'Nan'));

    // Round two asks the one left over, then goes back to the game's own questions.
    await playTo('scores');
    // Between rounds everybody is asked again. Nan adds one and Dad passes.
    assert.deepStrictEqual(Object.values(dad.state.questionChoice), ['asked', 'asked']);
    assert.strictEqual(dad.state.addedCount, 1);
    dad.send({ t: 'wantQuestion', want: false });
    nan.send({ t: 'addQuestion', text: 'What the milkman saw' });
    await dad.until((s) => s.addedCount === 2 && s.questionChoice[s.players[1].id] === 'added');
    dad.send({ t: 'next' });
    const two = await dad.until((s) => s.phase === 'playing' && s.round === 2);
    assert.ok(two.questions.includes('What the milkman saw'), 'asked in the very next round');
    assert.strictEqual(two.questionBy.filter((b) => b === 'Lydia').length, 1);
    assert.strictEqual(two.questionBy.filter((b) => b === null).length, 1);
    assert.ok(!two.questions.some((q) => one.questions.includes(q)));

    assert.strictEqual((await api({ action: 'list', pass: 'guess' })).status, 403);
    assert.strictEqual((await api({ action: 'claim', pass: 'short' })).status, 400);
    assert.strictEqual((await api({ action: 'claim', pass: 'test passcode' })).questions.length, 5);
    assert.strictEqual((await api({ action: 'claim', pass: 'somebody else' })).status, 403);
    const bad = await api({ action: 'list', pass: 'somebody else' });
    assert.ok(bad.status === 403 && !bad.questions);
    const { questions } = await api({ action: 'list', pass: 'test passcode' });
    assert.deepStrictEqual([questions[0].text, questions[0].by, questions[0].game], ["Lydia's question one", 'Lydia', code]);
    await api({ action: 'remove', pass: 'test passcode', id: questions[0].id });
    assert.ok(!fs.readFileSync(path.join(dir, 'added-questions.json'), 'utf8').includes('test passcode'), 'the passcode is not stored');

    // After a restart the list is still there, and another game never gets these questions.
    dad.ws.close();
    nan.ws.close();
    await stop(server);
    server = await run();
    const sis = device(port);
    await sis.open;
    sis.send({ t: 'create', name: 'Sis' });
    await sis.until((s) => s.phase === 'lobby');
    assert.ok((await begin(sis)).questionBy.every((b) => b === null));
    assert.strictEqual((await api({ action: 'list', pass: 'test passcode' })).questions.length, 4);
    for (let i = 0; i < 10; i++) await api({ action: 'list', pass: 'wrong' + i });
    assert.strictEqual((await api({ action: 'list', pass: 'test passcode' })).status, 429, 'guessing is slowed down');
    sis.ws.close();
  } finally {
    await stop(server);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a game in progress carries on after a release', async () => {
  const fs = require('node:fs');
  const port = PORT + 6;
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'fvf-'));
  const run = async () => {
    const s = spawn('npm', ['start'], { cwd: path.join(__dirname, '..'), env: { ...process.env, PORT: String(port), DATA_DIR: dir }, stdio: ['ignore', 'pipe', 'ignore'] });
    await new Promise((resolve) => s.stdout.on('data', (d) => /listening/.test(d) && resolve()));
    return s;
  };
  const stop = (s) => new Promise((resolve) => {
    if (s.exitCode !== null || s.signalCode) return resolve();
    s.once('exit', resolve);
    s.kill('SIGTERM');
  });
  const back = async (old) => {
    const d = device(port);
    await d.open;
    d.send({ t: 'rejoin', code: old.joined.code, token: old.joined.token });
    d.joined = old.joined;
    await d.until((s) => s.code === old.joined.code);
    return d;
  };
  let server = await run();
  try {
    let dad = device(port);
    let nan = device(port);
    await Promise.all([dad.open, nan.open]);
    dad.send({ t: 'create', name: 'Dad', mates: [{ name: 'Lydia', age: 7 }] });
    const { code } = await dad.until((s) => s.phase === 'lobby');
    dad.send({ t: 'settings', settings: { rounds: 1, questions: 3, timer: 30 } });
    nan.send({ t: 'join', code, name: 'Nan', age: 83 });
    await nan.until((s) => s.phase === 'lobby');
    dad.send({ t: 'start' });
    await dad.until((s) => s.phase === 'rules');
    dad.send({ t: 'next' });
    const before = await dad.until((s) => s.phase === 'playing');
    dad.send({ t: 'answers', answers: ['Bagpipes', 'Socks', 'Gravy'] });
    nan.send({ t: 'done', q: 0 });
    await dad.until((s) => s.players[1].done);

    await stop(server);
    const file = fs.readFileSync(path.join(dir, 'games.json'), 'utf8');
    assert.ok(!/"age":(7|83)|"Lydia":7/.test(file), 'ages are not written down');
    server = await run();
    dad = await back(dad);
    nan = await back(nan);
    await dad.until((s) => s.players[1].connected);
    assert.strictEqual(dad.state.phase, 'playing');
    assert.deepStrictEqual(dad.state.questions, before.questions);
    assert.deepStrictEqual(dad.state.myAnswers, ['Bagpipes', 'Socks', 'Gravy']);
    assert.ok(dad.state.ask === 0 && dad.state.players[1].done);
    assert.ok(dad.state.endsAt >= before.endsAt && dad.state.endsAt - dad.state.now <= 30000);
    finishRound(dad);
    await dad.until((s) => s.phase === 'review');

    // And again part-way through scoring.
    while (dad.state.stage !== 'vote') {
      const was = dad.state.revealed + dad.state.stage;
      dad.send({ t: 'next' });
      await dad.until((s) => s.revealed + s.stage !== was);
    }
    const mine = dad.state.cards.findIndex((c) => !c.mine);
    await nan.until((s) => s.stage === 'vote');
    dad.send({ t: 'rate', card: mine, stars: 4 });
    await dad.until((s) => s.myRatings[mine] === 4);
    await stop(server);
    server = await run();
    dad = await back(dad);
    assert.strictEqual(dad.state.stage, 'vote');
    assert.strictEqual(dad.state.myRatings[mine], 4);
    dad.ws.close();
  } finally {
    await stop(server);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('everybody is described by who they are to the youngest player', async () => {
  const port = PORT + 7;
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  try {
    const steven = device(port);
    const peter = device(port);
    await Promise.all([steven.open, peter.open]);
    steven.send({ t: 'create', name: 'Steven', age: 45, mates: [{ name: 'Lydia', age: 8 }] });
    steven.send({ t: 'settings', settings: { rounds: 2, questions: 10, robot: false, packs: ['family'] } });
    const { code } = await steven.until((s) => s.phase === 'lobby' && s.youngest);
    peter.send({ t: 'join', code, name: 'Peter', age: 74, mates: [{ name: 'Auntie Jean' }] });
    const lobby = await peter.until((s) => s.players.length === 2);
    assert.strictEqual(lobby.youngest, 'Lydia');
    // With no children the game does not guess; the host can say.
    const alone = device(port);
    await alone.open;
    alone.send({ t: 'create', name: 'Bob', age: 16, mates: [{ name: 'Sue', age: 61 }] });
    assert.strictEqual((await alone.until((s) => s.phase === 'lobby')).youngest, null);
    alone.send({ t: 'youngest', name: 'Bob' });
    await alone.until((s) => s.youngest === 'Bob');
    alone.ws.close();
    assert.deepStrictEqual(lobby.roles, { 'Auntie Jean': 'auntie' }, 'a name can say it all');
    // Steven is Peter's son, but here he is Lydia's dad.
    peter.send({ t: 'role', name: 'Steven', role: 'uncle', to: 'Lydia' }); // not his to say
    peter.send({ t: 'role', name: 'Peter', role: 'king', to: 'Lydia' });
    steven.send({ t: 'role', name: 'Steven', role: 'dad', to: 'Lydia' });
    peter.send({ t: 'role', name: 'Peter', role: 'grandad', to: 'Lydia' });
    await steven.until((s) => Object.keys(s.roles).length === 3);
    assert.deepStrictEqual(steven.state.roles, { Steven: 'dad', Peter: 'grandad', 'Auntie Jean': 'auntie' });
    // If the youngest changes, what was said about the last one no longer counts.
    peter.send({ t: 'youngest', name: 'Peter' });
    steven.send({ t: 'youngest', name: 'Steven' });
    await steven.until((s) => s.youngest === 'Steven');
    assert.deepStrictEqual(steven.state.roles, { 'Auntie Jean': 'auntie' });
    steven.send({ t: 'youngest', name: 'Lydia' });
    await steven.until((s) => s.youngest === 'Lydia' && s.roles.Steven === 'dad');
    assert.ok(!/"age"|"children"/.test(JSON.stringify(peter.state)), 'ages stay private');

    steven.send({ t: 'start' });
    await steven.until((s) => s.phase === 'rules');
    steven.send({ t: 'next' });
    const round = await steven.until((s) => s.phase === 'playing');
    assert.ok(round.questions.every((q) => !/[{}]/.test(q)), round.questions.join(' | '));
    assert.ok(round.questions.every((q) => !/\b(Dad|Grandad)\b/.test(q)), 'the real ones are named instead');
    const { FAMILY } = require('../prompts');
    const about = FAMILY.map((q) => q.split('{youngest}').join('Lydia').split('{dad}').join('Steven').split('{grandad}').join('Peter').split('{auntie}').join('Auntie Jean'));
    assert.strictEqual(round.questions.filter((q) => about.includes(q)).length, 2, 'two about the family and Lydia');
    assert.ok(!round.questions.some((q) => /sherry|driving|arrested/i.test(q) && /^(What )?Lydia/.test(q)), 'none of the grown-up ones are about a child');
    for (const d of [steven, peter]) d.ws.close();
  } finally {
    server.kill();
  }
});

test('a question moves on by itself when the time is up', async () => {
  const port = PORT + 9;
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  try {
    const mam = device(port);
    await mam.open;
    mam.send({ t: 'create', name: 'Mam' });
    mam.send({ t: 'settings', settings: { questions: 3, timer: 15 } });
    mam.send({ t: 'settings', settings: { timer: 90 } }); // longer than is allowed
    await mam.until((s) => s.settings && s.settings.timer === 15);
    mam.send({ t: 'start' });
    mam.send({ t: 'next' });
    const first = await mam.until((s) => s.phase === 'playing');
    await new Promise((resolve) => setTimeout(resolve, first.endsAt - Date.now() - 1000));
    assert.strictEqual(mam.state.ask, 0);
    await mam.until((s) => s.ask === 1);
    mam.ws.close();
  } finally {
    server.kill();
  }
});

test('each pack has its own switch, hands are dealt from the ones that are on, and a child locks the rude ones', async () => {
  const port = PORT + 10;
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  const packs = (d, list) => d.send({ t: 'settings', settings: { packs: list } });
  const are = (list) => (s) => s.settings.packs.join() === list;
  const questions = (s) => [...s.PROMPTS, ...(s.NAMED || []), ...(s.PAIRS || []), ...(s.SECRETS || []), ...s.DOUBLES, ...(s.TRIPLES || [])]
    .map((q) => new RegExp('^' + q.split(/\{\w+\}/).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\b(Dad|Mum|Nan|Grandad)\b/g, '.+')).join('.+') + '$'));
  const isFrom = (s, q) => questions(s).some((r) => r.test(q));
  try {
    const kev = device(port);
    const jo = device(port);
    await Promise.all([kev.open, jo.open]);
    kev.send({ t: 'create', name: 'Kev' });
    const { code } = await kev.until((s) => s.phase === 'lobby');
    assert.deepStrictEqual(kev.state.settings.packs, ['kids']);
    packs(kev, ['x', 'filth', 'adult', 'kids']);
    await kev.until(are('kids,adult,x'));
    // A child arriving, on any device, switches the rude ones off.
    jo.send({ t: 'join', code, name: 'Jo', mates: [{ name: 'Lydia', age: 8 }] });
    await kev.until((s) => s.players.length === 3 && s.childIn && are('kids')(s));
    packs(kev, ['adult']);
    packs(kev, ['x', 'family']);
    await kev.until(are('family'));
    packs(kev, []); // one always stays on
    packs(jo, ['x']); // only the host
    jo.send({ t: 'removeMate', name: 'Lydia' });
    await kev.until((s) => !s.childIn);
    assert.deepStrictEqual(kev.state.settings.packs, ['family']);
    packs(kev, ['x']);
    await kev.until(are('x'));
    jo.send({ t: 'addMate', name: 'Sam', age: 12 });
    await kev.until(are('kids'));
    jo.send({ t: 'removeMate', name: 'Sam' });
    await kev.until((s) => !s.childIn);

    for (const [list, sets] of [[['kids'], [KIDS]], [['adult'], [ADULT]], [['x'], [X]], [['adult', 'x'], [ADULT, X]], [['family'], []]]) {
      packs(kev, list);
      kev.send({ t: 'settings', settings: { rounds: 1, questions: 10 } });
      await kev.until((s) => are(list.join())(s) && s.settings.questions === 10);
      kev.send({ t: 'start' });
      kev.send({ t: 'next' });
      const first = await kev.until((s) => s.phase === 'playing');
      await jo.until((s) => s.phase === 'playing');
      assert.strictEqual(new Set(first.questions).size, 10);
      if (sets.length) {
        for (const q of first.questions) assert.ok(sets.some((s) => isFrom(s, q)), list + ': ' + q);
        const cards = [...sets.flatMap((s) => s.CARDS), ...KIDS.CARDS];
        assert.ok(first.hand.length === 6 && first.hand.every((c) => cards.includes(c)));
        assert.strictEqual(new Set([...first.hand, ...jo.state.hand]).size, 12, 'nobody holds the same card');
        if (list.includes('x')) assert.ok(!first.questions.some((q) => /Kev|Jo\b/.test(q)), 'X-rated names nobody');
        else assert.ok([4, 5, 6].includes(first.questions.filter((q) => /Kev|Jo\b/.test(q)).length), 'two in five roast somebody, and the ones with several gaps may too');
        // Playing a card brings two new ones: that one and the oldest are replaced.
        const [oldest, , played] = first.hand;
        kev.send({ t: 'answers', answers: [played] });
        kev.send({ t: 'done', q: 0 });
        jo.send({ t: 'done', q: 0 });
        const second = await kev.until((s) => s.ask === 1);
        assert.strictEqual(second.hand.length, 6);
        assert.ok(!second.hand.includes(oldest) && !second.hand.includes(played));
        assert.strictEqual(second.hand.filter((c) => first.hand.includes(c)).length, 4);
        await jo.until((s) => s.ask === 1);
      } else assert.strictEqual(first.hand, undefined, 'the family questions are typed');
      finishRound(kev);
      while (kev.state.phase !== 'lobby') {
        const was = JSON.stringify([kev.state.phase, kev.state.q, kev.state.stage, kev.state.revealed, kev.state.finale]);
        if (kev.state.stage === 'vote') {
          for (const d of [kev, jo]) {
            await d.until((s) => s.stage === 'vote' && s.q === kev.state.q);
            d.state.cards.forEach((_, card) => d.send({ t: 'rate', card, stars: 3 }));
          }
          await kev.until((s) => s.allScored);
        }
        kev.send({ t: 'next' });
        await kev.until((s) => JSON.stringify([s.phase, s.q, s.stage, s.revealed, s.finale]) !== was);
      }
    }
    for (const d of [kev, jo]) d.ws.close();
  } finally {
    server.kill();
  }
});

test('each player can scrap one question a game, and everybody gets a new one', async () => {
  const port = PORT + 11;
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  try {
    const kev = device(port);
    const jo = device(port);
    await Promise.all([kev.open, jo.open]);
    kev.send({ t: 'create', name: 'Kev' });
    const { code } = await kev.until((s) => s.phase === 'lobby');
    jo.send({ t: 'join', code, name: 'Jo' });
    await kev.until((s) => s.players.length === 3);
    kev.send({ t: 'settings', settings: { questions: 3 } });
    kev.send({ t: 'start' });
    kev.send({ t: 'next' });
    const first = await kev.until((s) => s.phase === 'playing');
    await jo.until((s) => s.phase === 'playing');
    kev.send({ t: 'answers', answers: ['Something about the old one'], swaps: 0 });
    kev.send({ t: 'done', q: 0, swaps: 0 });
    await jo.until((s) => s.players[0].done);
    jo.send({ t: 'scrap', q: 0, swaps: 0 });
    const second = await kev.until((s) => s.swaps === 1);
    assert.notStrictEqual(second.questions[0], first.questions[0]);
    assert.deepStrictEqual(second.questions.slice(1), first.questions.slice(1));
    assert.ok(second.ask === 0 && !second.players[0].done && !second.myAnswers[0], 'everyone starts it afresh');
    assert.strictEqual(second.scrappedBy, second.players[1].id);
    await jo.until((s) => s.swaps === 1);
    assert.ok(second.canScrap && !jo.state.canScrap);
    // A late answer to the old question, and a second go at scrapping, do nothing.
    kev.send({ t: 'answers', answers: ['Something about the old one'], swaps: 0 });
    kev.send({ t: 'done', q: 0, swaps: 0 });
    jo.send({ t: 'scrap', q: 0, swaps: 1 });
    kev.send({ t: 'scrap', q: 0, swaps: 0 });
    await new Promise((resolve) => setTimeout(resolve, 150));
    assert.ok(kev.state.swaps === 1 && !kev.state.players[0].done);
    kev.send({ t: 'moveOn', q: 0 });
    const next = await kev.until((s) => s.ask === 1);
    assert.ok(next.scrappedBy === null && next.canScrap, 'the note goes, and Kev still has his');
    for (const d of [kev, jo]) d.ws.close();
  } finally {
    server.kill();
  }
});

test('a round has one question of each kind in order, and the last question of the game is triple trouble for double points', async () => {
  const port = PORT + 12;
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  try {
    const kev = device(port);
    const jo = device(port);
    await Promise.all([kev.open, jo.open]);
    kev.send({ t: 'create', name: 'Kev' });
    const { code } = await kev.until((s) => s.phase === 'lobby');
    jo.send({ t: 'join', code, name: 'Jo' });
    await kev.until((s) => s.players.length === 3);
    kev.send({ t: 'settings', settings: { robot: false, rounds: 1, questions: 5 } });
    kev.send({ t: 'start' });
    kev.send({ t: 'next' });
    const round = await kev.until((s) => s.phase === 'playing');
    const [q1, q2, q3, q4, q5] = round.questions;
    assert.ok(KIDS.PROMPTS.includes(q1) && KIDS.SECRETS.includes(q4), 'everyday madness first, a family secret fourth');
    assert.ok(/Kev|Jo/.test(q2) && /Kev/.test(q3) && /Jo/.test(q3), 'then one player, then two');
    assert.strictEqual(gaps(q5), 3);
    assert.ok(!round.double);
    for (let q = 0; q < 4; q++) {
      kev.send({ t: 'moveOn', q });
      await kev.until((s) => s.ask === q + 1);
    }
    await jo.until((s) => s.ask === 4);
    assert.ok(kev.state.double && jo.state.double);
    kev.send({ t: 'answers', answers: ['', '', '', '', 'A ladder + flippers + a trifle'] });
    kev.send({ t: 'done', q: 4 });
    jo.send({ t: 'done', q: 4 });
    await kev.until((s) => s.phase === 'review');
    while (kev.state.phase !== 'results') {
      const was = JSON.stringify([kev.state.q, kev.state.stage, kev.state.revealed]);
      if (kev.state.stage === 'vote') {
        await jo.until((s) => s.stage === 'vote');
        assert.ok(kev.state.double);
        jo.send({ t: 'rate', card: 0, stars: 3 });
        await kev.until((s) => s.allScored);
      }
      kev.send({ t: 'next' });
      await kev.until((s) => s.phase === 'results' || JSON.stringify([s.q, s.stage, s.revealed]) !== was);
    }
    assert.deepStrictEqual(kev.state.players.map((p) => p.score), [6, 0], 'three stars, doubled');
    for (const d of [kev, jo]) d.ws.close();
  } finally {
    server.kill();
  }
});

test('anyone can leave: the game goes on, the host is replaced, and they can come back to their score', async () => {
  const port = PORT + 13;
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  try {
    const [kev, jo, sam] = [device(port), device(port), device(port)];
    await Promise.all([kev.open, jo.open, sam.open]);
    kev.send({ t: 'create', name: 'Kev' });
    const { code } = await kev.until((s) => s.phase === 'lobby');
    jo.send({ t: 'join', code, name: 'Jo' });
    await kev.until((s) => s.players.length === 3);
    sam.send({ t: 'join', code, name: 'Sam' });
    await kev.until((s) => s.players.length === 4);
    kev.send({ t: 'start' });
    kev.send({ t: 'next' });
    await jo.until((s) => s.phase === 'playing');
    assert.ok(!jo.state.lastOne);
    jo.send({ t: 'done', q: 0 });
    sam.send({ t: 'done', q: 0 });
    await kev.until((s) => s.lastOne); // the red screen
    await jo.until((s) => s.players[2].done);
    assert.ok(!jo.state.lastOne);
    // The host, the only one still answering, leaves: Jo takes over and nobody waits.
    kev.send({ t: 'leave' });
    const on = await jo.until((s) => s.ask === 1);
    assert.strictEqual(on.hostId, on.you);
    assert.ok(on.players[0].left && on.players.length === 4, 'his score stays for the ending');
    // Somebody else using his name, with no token or the wrong one, is a new player.
    for (const [token, name] of [[undefined, 'Kev 2'], ['x'.repeat(32), 'Kev 3'], [jo.joined.token, 'Kev 4']]) {
      const fake = device(port);
      await fake.open;
      fake.send({ t: 'join', code, name: 'Kev', token });
      const got = await fake.until((s) => s.phase === 'playing');
      const me = got.players.find((p) => p.id === got.you);
      assert.ok(me.name === name && me.score === 0 && got.you !== on.players[0].id && got.players[0].left);
      assert.notStrictEqual(fake.joined.token, kev.joined.token);
      assert.ok(!JSON.stringify(got).includes(kev.joined.token), 'nobody is sent his token');
      fake.send({ t: 'leave' });
      await jo.until((s) => s.players.find((p) => p.id === got.you)?.left);
      fake.ws.close();
    }
    // He changes his mind on his own device, and gets his place and a hand of cards back.
    const kev2 = device(port);
    await kev2.open;
    kev2.send({ t: 'join', code, name: 'kev', token: kev.joined.token });
    const back = await kev2.until((s) => s.phase === 'playing');
    assert.ok(back.you === on.players[0].id && back.players.length === 7 && !back.players[0].left && back.hand.length === 6);
    assert.notStrictEqual(back.hostId, back.you);
    // When everybody has gone the game is over.
    for (const d of [kev2, jo, sam]) d.send({ t: 'leave' });
    await new Promise((resolve) => setTimeout(resolve, 200));
    const late = device(port);
    await late.open;
    const reply = new Promise((resolve) => late.ws.on('message', (raw) => resolve(JSON.parse(raw))));
    late.send({ t: 'join', code, name: 'Late' });
    assert.match((await reply).msg, /no game with that code/);
    for (const d of [kev, jo, sam, kev2, late]) d.ws.close();
  } finally {
    server.kill();
  }
});

test('a robot plays on for whoever leaves, and the admin picks a host after every three games', async () => {
  const port = PORT + 14;
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  try {
    const [kev, jo, sam] = [device(port), device(port), device(port)];
    await Promise.all([kev.open, jo.open, sam.open]);
    kev.send({ t: 'create', name: 'Kev' });
    const { code } = await kev.until((s) => s.phase === 'lobby');
    for (const [d, name, n] of [[jo, 'Jo', 3], [sam, 'Sam', 4]]) {
      d.send({ t: 'join', code, name });
      await kev.until((s) => s.players.length === n);
    }
    const [kevId, joId, samId] = kev.state.players.map((p) => p.id);
    kev.send({ t: 'settings', settings: { rounds: 1, questions: 3 } });
    // Play to the awards, with d as host and the others scoring everything three stars.
    const play = async (d, all, during) => {
      d.send({ t: 'start' });
      d.send({ t: 'next' });
      await d.until((s) => s.phase === 'playing');
      if (during) await during();
      for (let q = d.state.ask; q < 3; q++) {
        await d.until((s) => s.ask === q);
        d.send({ t: 'moveOn', q });
      }
      const seen = [];
      await d.until((s) => s.phase === 'review');
      while (d.state.phase !== 'results' || d.state.finale !== 'awards') {
        const s = d.state;
        const was = JSON.stringify([s.phase, s.q, s.stage, s.revealed, s.finale]);
        if (s.stage === 'vote') {
          for (const x of all) {
            await x.until((y) => y.stage === 'vote' && y.q === s.q);
            x.state.cards.forEach((_, card) => x.send({ t: 'rate', card, stars: 3 }));
          }
          await d.until((y) => y.allScored);
          seen.push(s.cards.length);
        }
        d.send({ t: 'next' });
        await d.until((y) => JSON.stringify([y.phase, y.q, y.stage, y.revealed, y.finale]) !== was);
        if (d.state.finale === 'jokes') seen.said = d.state.whoSaid;
      }
      return seen;
    };
    kev.send({ t: 'setHost', id: joId }); // not until three games are done
    const first = await play(kev, [kev, jo], async () => {
      sam.send({ t: 'leave' });
      const s = await kev.until((x) => x.players[2].left);
      assert.ok(s.players[2].label === 'SamBot' && s.players[2].done && s.gone.name === 'Sam' && s.gone.bot);
      assert.strictEqual(s.hostId, kevId);
    });
    assert.deepStrictEqual([...first], [2, 2, 2], 'Small-E and SamBot answer when nobody else does');
    assert.ok(first.said.every((q) => q.cards.flatMap((c) => c.by).includes('SamBot')) && !JSON.stringify(first.said).includes('"Sam"'));
    // Three questions, the last for double points, and a robot's score is what one other person would give.
    assert.strictEqual(kev.state.players[2].score, kev.state.players[3].score);
    assert.ok(kev.state.players[2].score > 0 && !kev.state.awards.some((x) => /Sam\b/.test(x.names)));
    assert.ok(!kev.state.handover);
    for (let g = 2; g <= 3; g++) {
      kev.send({ t: 'next' });
      const lobby = await kev.until((s) => s.phase === 'lobby');
      assert.ok(lobby.game === g && lobby.players.length === 3, 'the robot goes when the game is over');
      await play(kev, [kev, jo]);
    }
    assert.ok(kev.state.handover);
    jo.send({ t: 'setHost', id: joId }); // only the admin
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.strictEqual(kev.state.hostId, kevId);
    kev.send({ t: 'setHost', id: joId });
    await jo.until((s) => s.hostId === joId);
    assert.ok(jo.state.players[0].admin && !jo.state.players[1].admin, 'Kev is still the admin');
    jo.send({ t: 'next' });
    await jo.until((s) => s.phase === 'lobby' && s.game === 1);
    jo.send({ t: 'kick', id: kevId }); // nobody can remove the admin
    jo.send({ t: 'start' });
    await kev.until((s) => s.phase === 'rules');
    kev.send({ t: 'setHost', id: kevId }); // Jo is still there, so it waits for the next block
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.strictEqual(kev.state.hostId, joId);
    jo.ws.close(); // her phone dies: the admin can step in
    await kev.until((s) => !s.players[1].connected);
    kev.send({ t: 'setHost', id: kevId });
    await kev.until((s) => s.hostId === kevId);
    for (const d of [kev, sam]) d.ws.close();
  } finally {
    server.kill();
  }
});
