// Plays a whole short game through the real server with three simulated devices.
const test = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const path = require('node:path');
const WebSocket = require('ws');
const { PROMPTS } = require('../prompts');

const PORT = 3977;

function device() {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws`);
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

test('a full game from create to results', async () => {
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  await new Promise((resolve) => server.stdout.once('data', resolve));

  try {
    const page = await fetch(`http://localhost:${PORT}/`);
    assert.strictEqual(page.status, 200);
    assert.match(await page.text(), /Family Word Game/);
    assert.strictEqual((await fetch(`http://localhost:${PORT}/../server.js`)).status, 404);

    const host = device();
    const nan = device();
    const dad = device();
    await Promise.all([host.open, nan.open, dad.open]);

    host.send({ t: 'create', name: 'Mum' });
    const lobby = await host.until((s) => s.phase === 'lobby');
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
    host.send({ t: 'settings', settings: { rounds: 1, questions: 3, timer: 60 } });
    await host.until((s) => s.settings.questions === 3);
    assert.strictEqual(host.state.settings.rounds, 1);
    assert.strictEqual(host.state.phase, 'lobby');

    host.send({ t: 'start' });
    const rules = await nan.until((s) => s.phase === 'rules');
    assert.strictEqual(rules.letter, undefined);
    nan.send({ t: 'next' }); // only the host can move on from the rules
    host.send({ t: 'next' });
    const reveal = await nan.until((s) => s.phase === 'reveal');
    assert.strictEqual(reveal.letter, undefined, 'letter is hidden until everyone gets it together');

    const round = await nan.until((s) => s.phase === 'playing');
    const L = round.letter;
    assert.match(L, /^[A-Z]$/);
    assert.strictEqual(round.questions.length, 3);
    assert.ok(round.questions.every((q) => !q.includes('{name}')));
    const about = round.questions.filter((q) => !PROMPTS.includes(q));
    assert.ok(about.every((q) => /Mum|Nan/.test(q)));
    assert.strictEqual(about.length, 2, 'about half the questions name a player');
    assert.strictEqual(about.filter((q) => /(Mum|Nan).*(Mum|Nan)/.test(q)).length, 1, 'one sets two players against each other');
    assert.ok(round.questions.every((q) => !q.includes('{other}')));
    assert.ok(round.endsAt > round.now);

    host.send({ t: 'answers', answers: [L + 'eer', L + 'iscuits', ''] });
    nan.send({ t: 'answers', answers: [L + 'EER', L + 'inoculars', L + 'ananas'] });
    dad.send({ t: 'answers', answers: [L + 'BQ', L + 'loody everything', 'Zebra'] });
    await new Promise((resolve) => setTimeout(resolve, 200)); // let all three sheets arrive

    // Answers stay private while the round is being played.
    host.send({ t: 'done' });
    const mid = await nan.until((s) => s.players[0].done);
    assert.strictEqual(mid.cards, undefined);
    assert.strictEqual(mid.myAnswers[1], L + 'inoculars');

    // A dropped device can come back without losing its answers.
    nan.ws.close();
    await host.until((s) => !s.players[1].connected);
    const nan2 = device();
    await nan2.open;
    nan2.send({ t: 'rejoin', code, token: nan.joined.token });
    const back = await nan2.until((s) => s.phase === 'playing');
    assert.strictEqual(back.myAnswers[1], L + 'inoculars');

    nan2.send({ t: 'done' });
    dad.send({ t: 'done' });

    const find = (state, text) => state.cards.findIndex((c) => c.text === text);
    // Host turns every card over, then opens the vote.
    const revealAll = async (q, count) => {
      const start = await dad.until((s) => s.phase === 'review' && s.q === q && s.stage === 'reveal');
      assert.strictEqual(start.cards.length, count);
      assert.ok(start.cards.every((c) => c.text === null && c.authors === undefined), 'cards start face down');
      for (let i = 1; i <= count; i++) {
        dad.send({ t: 'next' }); // players cannot turn cards over
        host.send({ t: 'next' });
        const s = await dad.until((x) => x.q === q && x.revealed === i);
        assert.strictEqual(s.cards.filter((c) => c.text !== null).length, i);
      }
      host.send({ t: 'next' });
      const vote = await dad.until((s) => s.q === q && s.stage === 'vote');
      assert.ok(vote.cards.every((c) => c.authors === undefined), 'no names during the vote');
      return vote;
    };

    // Question 1: Mum and Nan wrote the same thing, so it is one card.
    await revealAll(0, 2);
    const beer = find(host.state, L + 'eer');
    const bbq = find(host.state, L + 'BQ');
    assert.ok(host.state.cards[beer].mine && !host.state.cards[bbq].mine);
    host.send({ t: 'vote', card: beer }); // voting for your own answer is ignored
    host.send({ t: 'vote', card: bbq });
    nan2.send({ t: 'vote', card: bbq });
    const partly = await dad.until((s) => s.voted === 2);
    assert.strictEqual(partly.voters, 3);
    dad.send({ t: 'vote', card: beer });
    // The vote closes by itself once everyone is in.
    const names1 = await host.until((s) => s.q === 0 && s.stage === 'names');
    assert.deepStrictEqual(names1.cards[find(names1, L + 'eer')].authors, [mumId, nanId]);
    assert.strictEqual(names1.cards[find(names1, L + 'eer')].votes, 1);
    assert.strictEqual(names1.cards[find(names1, L + 'BQ')].votes, 2);

    // Question 2: three different answers.
    host.send({ t: 'next' });
    await revealAll(1, 3);
    const bloody = find(host.state, L + 'loody everything');
    host.send({ t: 'vote', card: bloody });
    nan2.send({ t: 'vote', card: bloody });
    dad.send({ t: 'vote', card: find(host.state, L + 'iscuits') });
    await host.until((s) => s.q === 1 && s.stage === 'names');

    // Question 3: Mum passed, and Dad's answer is off the letter but still counts.
    host.send({ t: 'next' });
    await revealAll(2, 2);
    const bananas = find(host.state, L + 'ananas');
    host.send({ t: 'vote', card: bananas });
    dad.send({ t: 'vote', card: bananas });
    await host.until((s) => s.voted === 2);
    host.send({ t: 'next' }); // host closes the vote without waiting for Nan
    const names3 = await host.until((s) => s.q === 2 && s.stage === 'names');
    assert.deepStrictEqual(names3.passed, [mumId]);
    assert.strictEqual(names3.cards[find(names3, 'Zebra')].off, true);
    assert.deepStrictEqual(names3.cards[find(names3, 'Zebra')].authors, [dadId]);

    host.send({ t: 'next' });
    const end = await dad.until((s) => s.phase === 'results');
    // Mum: 1 + 1 + 0. Nan: 1 + 0 + 2. Dad: 2 + 2 + 0.
    assert.deepStrictEqual(end.players.map((p) => p.score), [2, 3, 4]);
    // Family awards: Dad's first two-vote answer, and Mum and Nan's shared one.
    const award = (title) => end.awards.find((a) => a.title === title);
    assert.strictEqual(award('Funniest answer of the game').names, 'Nan 2');
    assert.match(award('Funniest answer of the game').detail, new RegExp(L + 'BQ'));
    assert.strictEqual(award('Great minds').names, 'Mum and Nan');
    assert.strictEqual(award('Pass master').names, 'Mum');
    assert.strictEqual(award('Clean sweep').names, 'Nan');

    host.send({ t: 'next' });
    const again = await dad.until((s) => s.phase === 'lobby');
    assert.deepStrictEqual(again.players.map((p) => p.score), [0, 0, 0]);

    for (const d of [host, nan2, dad]) d.ws.close();
  } finally {
    server.kill();
  }
});
