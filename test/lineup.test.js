// The host looks through the cards coming up, bins some, and has Small-E write new ones.
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');
const WebSocket = require('ws');
const rated = require('../rated');

const PORT = 3990;
const API = 3991;

function device() {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws`);
  const d = { ws, state: null, ideas: null, waiters: [] };
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.t === 'state') d.state = m;
    if (m.t === 'ideas') d.ideas = m;
    d.waiters = d.waiters.filter((w) => !w());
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

test('questions most people answer rank above ones that are cut, scrapped or called boring', () => {
  rated.load({});
  assert.strictEqual(rated.score('New ________'), null, 'no score until it has come up');
  for (let i = 0; i < 5; i++) rated.record('Loved ________', 4, 4);
  for (let i = 0; i < 5; i++) rated.record('Shrug ________', 2, 4);
  rated.cut('Binned ________');
  rated.cut('Binned ________');
  const [loved, shrug, binned] = ['Loved ________', 'Shrug ________', 'Binned ________'].map(rated.score);
  assert.ok(loved > 90 && loved > shrug && shrug > binned, [loved, shrug, binned].join());
  assert.ok(rated.weight('Loved ________') > 1, 'to the top of the pile');
  assert.ok(rated.weight('Binned ________') < rated.weight('Shrug ________') && rated.weight('Shrug ________') < 1);
  const before = rated.score('Loved ________');
  rated.scrapped('Loved ________');
  rated.bored('Loved ________');
  assert.ok(rated.score('Loved ________') < before);
  rated.load({});
});

test('the host sees the cards coming up, bins one, adds Small-E\'s, and the game asks them', async () => {
  // Stands in for the Claude API, and keeps what it was sent.
  const asked = [];
  const cards = ['What did the tent do at 3am?', 'What would {name} pack instead of a sleeping bag?', 'What would Nan say at the funeral?',
    'The campfire went out because of __.', 'What would {name} and {other} argue about?', 'x'];
  const api = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      asked.push(JSON.parse(body));
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-6', stop_reason: 'end_turn', stop_sequence: null,
        content: [{ type: 'text', text: JSON.stringify({ cards }) }], usage: { input_tokens: 1, output_tokens: 1 } }));
    });
  });
  await new Promise((resolve) => api.listen(API, '127.0.0.1', resolve));
  const env = { ...process.env, PORT: String(PORT), REVEAL_MS: '100', ANTHROPIC_API_KEY: 'test-key', ANTHROPIC_BASE_URL: `http://127.0.0.1:${API}` };
  for (const k of ['HTTPS_PROXY', 'HTTP_PROXY', 'https_proxy', 'http_proxy', 'ANTHROPIC_AUTH_TOKEN', 'DATA_DIR']) delete env[k];
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  try {
    const host = device();
    const jo = device();
    await Promise.all([host.open, jo.open]);
    host.send({ t: 'create', name: 'Kev' });
    const { code } = await host.until((s) => s.phase === 'lobby');
    jo.send({ t: 'join', code, name: 'Jo' });
    await host.until((s) => s.players.filter((p) => !p.robot).length === 2);
    host.send({ t: 'settings', settings: { rounds: 2, questions: 3, robot: false } });
    jo.send({ t: 'lineup' }); // only the host
    host.send({ t: 'lineup' });
    const first = await host.until((s) => s.drawn);
    assert.strictEqual(first.lineup.length, 6);
    assert.strictEqual(new Set(first.lineup.map((c) => c.text)).size, 6);
    assert.ok(first.lineup[5].finale && !first.lineup.slice(0, 5).some((c) => c.finale), 'the finale is last');
    assert.deepStrictEqual(first.lineup.map((c) => c.show), ['FINISH', 'ROAST', 'ADVICE', 'DOUBLE', 'EXPLAIN', 'DOUBLE'], 'in the running order');
    assert.ok(first.canMake);
    assert.ok(!('lineup' in jo.state) && !('canMake' in jo.state), 'nobody else sees what is coming');

    // Binned: another takes its place, and it never comes back in this room.
    const gone = first.lineup[1].text;
    jo.send({ t: 'cut', q: first.lineup[0].text });
    host.send({ t: 'cut', q: gone });
    const second = await host.until((s) => !s.lineup.some((c) => c.text === gone));
    assert.strictEqual(second.lineup.length, 6);
    assert.strictEqual(second.lineup[0].text, first.lineup[0].text);
    assert.strictEqual(second.lineup[1].show, 'ROAST', 'the same challenge');
    host.send({ t: 'lineup', again: true });
    const third = await host.until((s) => s.lineup[0].text !== first.lineup[0].text || s.lineup[2].text !== second.lineup[2].text);
    assert.ok(!third.lineup.some((c) => c.text === gone));

    // Ten new cards from key words. The ones that break a rule are dropped before the host sees them.
    host.send({ t: 'ideas', words: '  camping\n trips ' });
    await host.until(() => host.ideas);
    assert.deepStrictEqual(host.ideas.cards, ['What did the tent do at 3am?', 'What would {name} pack instead of a sleeping bag?', 'The campfire went out because of ________.']);
    assert.strictEqual(asked.length, 1);
    assert.strictEqual(asked[0].messages[0].content, 'Key words from the host: camping trips');
    assert.ok(!/Kev|Jo\b/.test(JSON.stringify(asked[0])), 'no names are sent');
    assert.match(asked[0].system, /safe for an eight-year-old/);
    host.send({ t: 'addIdeas', picks: [1, 2, 7, 'x'] });
    const fourth = await host.until((s) => s.lineup.filter((c) => c.ai).length === 2);
    assert.deepStrictEqual(fourth.lineup.slice(0, 2).map((c) => c.text), host.ideas.cards.slice(1));
    assert.strictEqual(fourth.lineup.length, 6, 'no more than the game has room for');
    assert.ok(fourth.lineup[5].finale);
    host.send({ t: 'addIdeas', picks: [0] }); // that batch has been used
    // A change of settings deals again, and keeps what Small-E wrote.
    host.send({ t: 'settings', settings: { questions: 5 } });
    const fifth = await host.until((s) => s.lineup.length === 10);
    assert.deepStrictEqual(fifth.lineup.slice(0, 2).map((c) => c.text), host.ideas.cards.slice(1));

    // The game asks what the host saw, in that order, with the names filled in.
    host.send({ t: 'start' });
    host.send({ t: 'next' });
    const round = await host.until((s) => s.phase === 'playing');
    assert.match(round.questions[0], /^What would (Kev|Jo) pack instead of a sleeping bag\?$/);
    assert.strictEqual(round.questions[1], 'The campfire went out because of ________.');
    assert.deepStrictEqual(round.questionBy.slice(0, 3), ['Small-E', 'Small-E', null]);
    assert.deepStrictEqual(round.shows.slice(0, 2), ['ROAST', 'FINISH']);
    assert.strictEqual(round.questions.length, 5);
    assert.ok(!round.questions.some((q) => /\{/.test(q)));
    assert.ok(!('lineup' in round));
    for (const d of [host, jo]) d.ws.close();
  } finally {
    server.kill();
    api.close();
  }
});
