// Plays a whole short game through the real server with three simulated devices.
const test = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const path = require('node:path');
const WebSocket = require('ws');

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
    dad.send({ t: 'join', code, name: 'Nan' });
    await host.until((s) => s.players.length === 3);
    assert.deepStrictEqual(host.state.players.map((p) => p.name), ['Mum', 'Nan', 'Nan 2']);

    // Only the host can change settings or start.
    nan.send({ t: 'settings', settings: { rounds: 9 } });
    nan.send({ t: 'start' });
    host.send({ t: 'settings', settings: { rounds: 1, categories: 5, timer: 60 } });
    await host.until((s) => s.settings.categories === 5);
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
    assert.strictEqual(round.categories.length, 5);
    assert.ok(round.endsAt > round.now);

    host.send({ t: 'answers', answers: [L + 'adger', L + 'ob ' + L + 'arker', 'Zzz', '', L + 'us'] });
    nan.send({ t: 'answers', answers: [L + 'ADGER', L + 'ear', L + 'ig', L + 'at', L + 'us'] });
    dad.send({ t: 'answers', answers: [L + 'adgers', L + 'oat', L + 'ed', '', ''] });

    await new Promise((resolve) => setTimeout(resolve, 200)); // let all three sheets arrive

    // Answers stay private while the round is being played.
    host.send({ t: 'done' });
    const mid = await nan.until((s) => s.players[0].done);
    assert.strictEqual(mid.entries, undefined);
    assert.strictEqual(mid.myAnswers[1], L + 'ear');

    // A dropped device can come back without losing its answers.
    nan.ws.close();
    await host.until((s) => !s.players[1].connected);
    const nan2 = device();
    await nan2.open;
    nan2.send({ t: 'rejoin', code, token: nan.joined.token });
    const back = await nan2.until((s) => s.phase === 'playing');
    assert.strictEqual(back.myAnswers[1], L + 'ear');

    nan2.send({ t: 'done' });
    dad.send({ t: 'done' });
    const review = await host.until((s) => s.phase === 'review');

    // Category 1: all three gave the same answer in different forms.
    assert.deepStrictEqual(review.entries.map((e) => e.status), ['duplicate', 'duplicate', 'duplicate']);

    host.send({ t: 'next' });
    const cat2 = await host.until((s) => s.catIndex === 1);
    assert.deepStrictEqual(cat2.entries.map((e) => e.points), [2, 1, 1]);

    host.send({ t: 'next' });
    const cat3 = await host.until((s) => s.catIndex === 2);
    assert.strictEqual(cat3.entries[0].status, 'invalid');
    // The family overrules: host rejects Nan's answer; a player cannot.
    dad.send({ t: 'mark', id: cat3.entries[2].id });
    host.send({ t: 'mark', id: cat3.entries[1].id });
    const marked = await host.until((s) => s.entries && s.entries[1].status === 'rejected');
    assert.deepStrictEqual(marked.entries.map((e) => e.points), [0, 0, 1]);

    host.send({ t: 'next' });
    await host.until((s) => s.catIndex === 3);
    host.send({ t: 'next' });
    const cat5 = await host.until((s) => s.catIndex === 4);
    assert.deepStrictEqual(cat5.entries.map((e) => e.status), ['duplicate', 'duplicate', 'blank']);

    host.send({ t: 'next' });
    const end = await dad.until((s) => s.phase === 'results');
    // Mum: 2. Nan: 1 + 0 (rejected) + 1. Dad: 1 + 1.
    assert.deepStrictEqual(end.players.map((p) => p.score), [2, 2, 2]);

    host.send({ t: 'next' });
    const again = await dad.until((s) => s.phase === 'lobby');
    assert.deepStrictEqual(again.players.map((p) => p.score), [0, 0, 0]);

    for (const d of [host, nan2, dad]) d.ws.close();
  } finally {
    server.kill();
  }
});
