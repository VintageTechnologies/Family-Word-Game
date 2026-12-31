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
process.env.REVEAL_MS = '150'; // no need for the countdown here

// The next message a device is refused with.
const refused = (d) => new Promise((resolve) => {
  const on = (raw) => { const m = JSON.parse(raw); if (m.t === 'error') { d.ws.off('message', on); resolve(m); } };
  d.ws.on('message', on);
});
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

// The host stops waiting and starts the reviewing.
const finishRound = (d) => d.send({ t: 'finish' });
// Somebody picks their top three, or as many as they are asked for, in the order they come.
const pickAll = (d) => {
  const { cards, need, mode, judge, writers, you } = d.state;
  if (mode === 'judge' && judge !== you) return;
  const others = cards.map((c, i) => i).filter((i) => !cards[i].mine);
  if (mode === 'guess') others.forEach((card) => d.send({ t: 'guess', card, id: writers[0].id }));
  else others.slice(0, need).forEach((card) => d.send({ t: 'vote', card }));
};
// Everybody picks, which closes the voting.
const everyoneVotes = async (all) => {
  const { q } = all[0].state;
  for (const d of all) {
    await d.until((s) => s.stage === 'vote' && s.q === q);
    pickAll(d);
  }
  await all[0].until((s) => s.stage !== 'vote');
};

test('a full game from create to results', async () => {
  const fs = require('node:fs');
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'recap-'));
  const key = require('node:crypto').randomUUID();
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(PORT), DATA_DIR:dir, VISITS_KEY:key },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  await new Promise((resolve) => server.stdout.once('data', resolve));

  try {
    const page = await fetch(`http://localhost:${PORT}/`);
    assert.strictEqual(page.status, 200);
    assert.match(await page.text(), /Fun Vs Fam/);
    assert.strictEqual((await fetch(`http://localhost:${PORT}/../server.js`)).status, 404);

    const host = device();
    const nan = device();
    const dad = device();
    await Promise.all([host.open, nan.open, dad.open]);

    host.send({ t: 'create', name: 'Mum' });
    host.send({ t: 'settings', settings: { robot: false } }); // this game is humans only
    const lobby = await host.until((s) => s.phase === 'lobby' && s.players.length === 1);
    const code = lobby.code;
    assert.match(code, /^[A-Z]{4}$/);

    nan.send({ t: 'join', code: code.toLowerCase(), name: 'Nan' });
    await host.until((s) => s.players.length === 2);
    // The first Nan keeps the name; the second picks another.
    let no = refused(dad);
    dad.send({ t: 'join', code, name: ' nan ' });
    no = await no;
    assert.ok(no.taken === 'nan' && !no.gone && /nickname/.test(no.msg));
    assert.strictEqual(host.state.players.length, 2);
    dad.send({ t: 'join', code, name: 'Nan 2' });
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
    assert.deepStrictEqual(round.shows, ['FINISH', 'ROAST', 'DOUBLE']);
    // The roast is judged by whoever it is about, who does not answer it.
    const judge = [host, nan, dad][[mumId, nanId, dadId].indexOf(round.spots[1])];
    assert.ok(judge && round.spots[0] === null && round.spots[2] === null);
    assert.ok(round.questions.every((q) => !q.includes('{other}')));
    assert.ok(round.endsAt - round.now > 29000 && round.endsAt - round.now <= 30000, 'at most 30 seconds or so for each question');
    assert.strictEqual(round.at, 0);

    host.send({ t: 'answers', answers: ['Beer', 'Biscuits', 'Biscuits + tea'] });
    nan.send({ t: 'answers', answers: ['BEER', 'Binoculars', 'Binoculars + sand'] });
    dad.send({ t: 'answers', answers: ['BBQ', 'Bloody everything', 'Bloody everything + more'] });
    await new Promise((resolve) => setTimeout(resolve, 200)); // let all three sheets arrive

    // Answers stay private while the round is being played.
    host.send({ t: 'at', at: 3 });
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

    // Everybody goes at their own speed, and the reviewing starts when the last one finishes.
    nan2.send({ t: 'at', at: 2 });
    const part = await dad.until((s) => s.players[1].answered === (nanId === round.spots[1] ? 1 : 2));
    const less = (id, at) => at - (at > 1 && id === round.spots[1] ? 1 : 0);
    assert.deepStrictEqual(part.players.map((p) => p.answered), [less(mumId, 3), less(nanId, 2), 0]);
    assert.deepStrictEqual(part.players.map((p) => p.of), [mumId, nanId, dadId].map((id) => less(id, 3)));
    assert.ok(part.at === 0 && !part.lastOne && part.phase === 'playing');
    dad.send({ t: 'at', at: 3 });
    nan2.send({ t: 'at', at: 1 }); // nobody goes backwards
    await nan2.until((s) => s.lastOne);
    assert.strictEqual(nan2.state.at, 2);
    dad.send({ t: 'finish' }); // only the host can stop waiting
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.strictEqual(nan2.state.phase, 'playing');
    nan2.send({ t: 'at', at: 3 });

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

    const vote = (d, text) => d.send({ t: 'vote', card: find(host.state, text) });

    // Question 1: Mum and Nan wrote the same thing, so it is one card.
    await revealAll(0, 2);
    assert.ok(host.state.cards[find(host.state, 'Beer')].mine && !host.state.cards[find(host.state, 'BBQ')].mine);
    vote(host, 'Beer'); // nobody votes for their own
    host.send({ t: 'vote', card: 9 });
    vote(host, 'BBQ');
    vote(nan2, 'BBQ');
    const partly = await dad.until((s) => s.lastOne);
    assert.deepStrictEqual(partly.waiting, [dadId]);
    assert.deepStrictEqual(partly.players.map((p) => p.done), [true, true, false]);
    assert.ok(partly.players.every((p) => p.score === null) && !partly.winners, 'the scores are secret');
    host.send({ t: 'next' }); // everybody votes, so even the host cannot move on
    vote(dad, 'Beer');
    // The last vote brings up the winner, with who wrote it.
    const crown = await host.until((s) => s.stage === 'winner');
    assert.deepStrictEqual(crown.winners, [{ text: 'BBQ', by: ['Nan 2'], robot: false }]);
    assert.ok(crown.wonAt <= Date.now() && !JSON.stringify(crown.cards).includes('points'));
    dad.send({ t: 'next' });
    host.send({ t: 'next' });

    // Question 2: only the judge picks, and it is worth five.
    const jury = [host, nan2, dad][[mumId, nanId, dadId].indexOf(round.spots[1])];
    const writers = [['Biscuits', 'Mum', 0], ['Binoculars', 'Nan', 1], ['Bloody everything', 'Nan 2', 2]].filter((w) => [mumId, nanId, dadId][w[2]] !== round.spots[1]);
    await revealAll(1, 2);
    assert.ok(!host.state.cards.some((c) => !writers.some((w) => w[0] === c.text)), 'what the judge typed is not in it');
    assert.ok(host.state.mode === 'judge' && host.state.judge === round.spots[1]);
    const other = [host, nan2, dad].find((d) => d !== jury);
    other.send({ t: 'vote', card: 0 });
    other.send({ t: 'vote', card: 1 });
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.ok(host.state.stage === 'vote' && host.state.waiting.join() === round.spots[1], 'nobody else has a say');
    await jury.until((s) => s.q === 1 && s.stage === 'vote');
    vote(jury, writers[0][0]);
    const picked = await host.until((s) => s.q === 1 && s.stage === 'winner');
    assert.deepStrictEqual(picked.winners, [{ text: writers[0][0], by: [writers[0][1]], robot: false }]);
    assert.strictEqual(picked.judge, round.spots[1]);
    host.send({ t: 'next' });

    // Question 3, for double points: first and second from everybody, and a change of mind.
    await revealAll(2, 3);
    assert.ok(host.state.double);
    assert.strictEqual(host.state.need, 2, 'there are only two that are not your own');
    vote(host, 'Bloody everything + more');
    vote(nan2, 'Biscuits + tea');
    vote(nan2, 'Biscuits + tea'); // tapped again: taken back
    vote(nan2, 'Bloody everything + more');
    vote(nan2, 'Biscuits + tea');
    vote(nan2, 'Binoculars + sand'); // her own, and she has picked her two anyway
    vote(host, 'Binoculars + sand');
    const mid2 = await dad.until((s) => s.lastOne);
    assert.deepStrictEqual(mid2.myPicks, []);
    vote(dad, 'Biscuits + tea');
    const one = await dad.until((s) => s.myPicks.length === 1);
    assert.ok(one.stage === 'vote' && one.myPicks[0] === find(one, 'Biscuits + tea'), 'not finished until the second is in');
    vote(dad, 'Binoculars + sand');
    const second = await host.until((s) => s.q === 2 && s.stage === 'winner');
    // Biscuits 2 + 3, Binoculars 2 + 2, Bloody everything 3 + 3.
    assert.deepStrictEqual(second.winners, [{ text: 'Bloody everything + more', by: ['Nan 2'], robot: false }]);
    host.send({ t: 'next' });

    const end = await dad.until((s) => s.phase === 'results');
    assert.ok(!round.recap && !second.recap);
    assert.equal(end.recap.length, 3);
    assert.match(end.recap[1].text, /Judge’s pick/);
    assert.match(end.recap[2].text, /Double points/);
    assert.match(end.recap[2].text, /Votes in order/);
    const report = (suffix = '', secret = key) => fetch('http://localhost:' + PORT + '/api/history' + suffix,
      {method:'POST', headers:{Authorization:'Bearer ' + secret}});
    assert.equal((await report('', 'wrong')).status,403);
    const [summary] = await (await report()).json();
    assert.equal(summary.complete,true);
    assert.deepEqual(summary.scores.map(p => p.score),end.players.map(p => p.score));
    const saved = await (await report('?id=' + summary.id)).json();
    assert.deepEqual(saved.questions,end.recap);
    assert.equal((await report('?id=../games.json')).status,404);
    assert.ok(end.finale === 'board' && !end.jokes && !end.awards, 'the leaderboard comes first, on its own');
    // Mum: 3 + 5 doubled. Nan: 3 + 4 doubled. Dad: 6 + 6 doubled. And five for the judge's choice.
    assert.deepStrictEqual(end.players.map((p) => p.score), [13, 11, 18].map((n, i) => n + (i === writers[0][2] ? 5 : 0)));
    host.send({ t: 'next' });
    const best = await dad.until((s) => s.finale === 'jokes');
    assert.deepStrictEqual(best.jokes.slice(0, 2).map((j) => [j.text, j.names]), [['BBQ', 'Nan 2'], ['Bloody everything + more', 'Nan 2']]);
    assert.strictEqual(best.whoSaid.length, 3);
    assert.deepStrictEqual(best.whoSaid[1].cards.map((c) => c.by[0]).sort(), writers.map((w) => w[1]).sort());
    host.send({ t: 'next' });
    const last = await dad.until((s) => s.finale === 'awards');
    const award = (title) => last.awards.find((a) => a.title === title);
    assert.strictEqual(award('Funniest answer of the game').names, 'Nan 2');
    assert.match(award('Funniest answer of the game').detail, /BBQ/);
    // Everybody put BBQ first, and Bloody everything.
    assert.strictEqual(award('Clean sweep').names, 'Nan 2');
    assert.strictEqual(award('Great minds').names, 'Mum and Nan');
    assert.ok(!award('Pass master'), 'judging is not passing');

    host.send({ t: 'next' });
    const again = await dad.until((s) => s.phase === 'lobby');
    assert.ok(again.players.every((p) => p.score === null), 'no scores in the waiting room');

    // The next game starts from nothing: everybody passes, so nobody has a point at the end.
    host.send({ t: 'start' });
    await host.until((s) => s.phase === 'rules');
    host.send({ t: 'next' });
    await host.until((s) => s.phase === 'playing');
    finishRound(host);
    await host.until((s) => s.phase !== 'playing');
    for (let i = 0; i < 30 && host.state.phase === 'review'; i++) {
      host.send({ t: 'next' });
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    const fresh = await dad.until((s) => s.phase === 'results');
    assert.deepStrictEqual(fresh.players.map((p) => p.score), [0, 0, 0], 'nothing carried over');

    for (const d of [host, nan2, dad]) d.ws.close();
  } finally {
    server.kill();
    server.once('exit', () => fs.rmSync(dir, {force:true, recursive:true}));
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
    dad.send({ t: 'create', name: 'Dad', mates: [{ name: ' DAD ' }] });
    dad.send({ t: 'settings', settings: { robot: false } });
    const { code } = await dad.until((s) => s.phase === 'lobby' && s.players.length === 1);
    nan.send({ t: 'join', code, name: 'Nan', mates: [{ name: 'nan' }] });
    await dad.until((s) => s.players.length === 2);
    dad.send({ t: 'addMate', name: 'Lydia' });
    dad.send({ t: 'addMate', name: '  ' }); // blank names are ignored
    dad.send({ t: 'addMate', name: ' dad ' });
    dad.send({ t: 'addMate', name: 'LYDIA' });
    dad.send({ t: 'addMate', name: 'Sam' });
    dad.send({ t: 'removeMate', name: 'Sam' });
    await nan.until((s) => s.players[0].label === 'Dad & Lydia');
    nan.send({ t: 'removeMate', name: 'Lydia' }); // only your own team
    const no = refused(nan);
    nan.send({ t: 'addMate', name: 'lydia' });
    assert.strictEqual((await no).taken, 'lydia');
    nan.send({ t: 'addMate', name: 'lydia 2' });
    const lobby = await dad.until((s) => s.players[1].mates.length === 1);
    assert.deepStrictEqual(lobby.players.map((p) => p.label), ['Dad & Lydia', 'Nan & lydia 2']);
    nan.send({ t: 'removeMate', name: 'lydia 2' });
    await dad.until((s) => s.players[1].mates.length === 0);
    dad.send({ t: 'settings', settings: { questions: 8, robot: false, packs: ['family'] } });
    dad.send({ t: 'start' });
    await dad.until((s) => s.phase === 'rules');
    dad.send({ t: 'next' });
    const round = await dad.until((s) => s.phase === 'playing');
    assert.deepStrictEqual(round.questions.map((q) => gaps(q) === 2), round.shows.map((x) => x === 'DOUBLE'), 'only Double Trouble has two gaps');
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
    const no = refused(dad);
    dad.send({ t: 'join', code, name: 'small-e' }); // nobody else can be Small-E
    assert.match((await no).msg, /only one Small-E/);
    dad.send({ t: 'join', code, name: 'small-e 2' });
    const lobby = await mam.until((s) => s.players.length === 3 && s.players.filter(p=>p.robot).length === 1);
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
    mam.send({ t: 'answers', answers: round.questions.map((q, i) => (i === two ? 'Sprouts + ' : gaps(q) === 2 ? 'Mam + chips' : 'Mam ' + i)) });
    dad.send({ t: 'answers', answers: round.questions.map((_, i) => (i === two ? 'Gravy + regret' : '')) });
    await new Promise((resolve) => setTimeout(resolve, 200));
    finishRound(mam);

    const bare = (t) => t.toLowerCase();
    const written = [...ROBOT_ANSWERS, ...Object.values(require('../styles').ANSWERS).flat(2)].map((x) => bare(x));
    const isHis = (t) => t.split(' + ').every((x) => written.includes(bare(x)));
    for (let q = 0; q < 5; q++) {
      const start = await mam.until((s) => s.phase === 'review' && s.q === q && s.stage === 'reveal');
      assert.strictEqual(start.cards.length, 2, 'one human answer and Small-E\'s on every question');
      for (let i = 0; i < 2; i++) mam.send({ t: 'next' });
      const vote = await dad.until((s) => s.q === q && s.stage === 'vote');
      await mam.until((s) => s.q === q && s.stage === 'vote');
      const theirs = vote.cards.map((c, i) => c.mine || mam.state.cards[i].mine);
      for (const d of [mam, dad]) d.send({ t: 'vote', card: theirs.indexOf(false) });
      // Whoever did not write the other answer has a second place to give it.
      for (const d of [mam, dad]) if (!d.state.cards[theirs.indexOf(true)].mine) d.send({ t: 'vote', card: theirs.indexOf(true) });
      const won = await mam.until((s) => s.q === q && s.stage === 'winner');
      assert.ok(won.winners[0].robot && won.winners[0].by[0] === 'Small-E');
      const his = vote.cards[theirs.indexOf(false)];
      assert.ok(isHis(his.text) || /^Mam \d$/.test(his.text),
        'his answer is one of his own or one brought back from earlier: ' + his.text);
      mam.send({ t: 'next' });
    }
    // Play again starts a fresh game: Small-E can only bring back answers from the game in hand.
    const end = await mam.until((s) => s.phase === 'results');
    assert.strictEqual(end.players[2].score, 18, 'a first from everybody on each of five questions counts once, the last double');
    assert.strictEqual(end.players[0].score + end.players[1].score, 12, 'and a second each time for the human who answered');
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
    mam.send({ t: 'answers', answers: ['Fresh 0', 'Fresh 1', 'Fresh 2 + chips'] });
    await new Promise((resolve) => setTimeout(resolve, 200));
    finishRound(mam);
    for (let q = 0; q < 3; q++) {
      await mam.until((s) => s.phase === 'review' && s.q === q && s.stage === 'reveal');
      for (let i = 0; i < 2; i++) mam.send({ t: 'next' });
      const vote = await mam.until((s) => s.q === q && s.stage === 'vote');
      assert.ok(vote.cards.every((c) => c.authors === undefined), 'no authors reach a device before scoring closes');
      const his = vote.cards.find((c) => !c.mine);
      assert.ok(isHis(his.text), 'nothing from the last game comes back: ' + his.text);
      await everyoneVotes([mam]);
      mam.send({ t: 'next' });
    }
    const second = await mam.until((s) => s.phase === 'results' || s.phase === 'scores');
    assert.strictEqual(second.players[2].score, 12, 'with Dad gone, one first each time');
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
    second.send({ t: 'join', code, name: 'Sis 2' });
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
    dad.send({ t: 'create', name: 'Dad', age: '44', mates: [{ name: 'Lydia', age: 7 }, { name: ' ' }, { name: ' DAD ' }, { name: 'lydia' }] }); // twice on one device counts once
    dad.send({ t: 'settings', settings: { robot: false, timer: 15, questions: 3 } });
    const { code } = await dad.until((s) => s.phase === 'lobby' && s.players.length === 1);
    const no = refused(nan);
    nan.send({ t: 'join', code, name: 'Nan', mates: [{ name: 'lydia', age: 80 }] });
    assert.strictEqual((await no).taken, 'lydia');
    nan.send({ t: 'join', code, name: 'Nan', age: 'old enough', mates: [{ name: 'lydia 2', age: 80 }] });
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
    // If the only one still answering loses connection, the game does not wait for long.
    dad.send({ t: 'at', at: 3 });
    nan.ws.close();
    await dad.until((s) => s.phase === 'review');
    assert.ok(older.endsAt > Date.now());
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
          await everyoneVotes([dad, nan]);
        } else if (dad.state.phase === 'review') dad.send({ t: 'next' });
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
    nan.send({ t: 'at', at: 3 });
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
    assert.ok(dad.state.at === 0 && dad.state.players[1].done);
    assert.ok(dad.state.endsAt >= before.endsAt && dad.state.endsAt - dad.state.now <= 93000);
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
    dad.send({ t: 'vote', card: mine });
    await dad.until((s) => s.myPicks && s.myPicks[0] === mine);
    await stop(server);
    server = await run();
    dad = await back(dad);
    assert.strictEqual(dad.state.stage, 'vote');
    assert.strictEqual(dad.state.myPicks[0], mine);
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
    const eligible = about.filter(q => !/[{}]/.test(q));
    const roasts = round.shows.filter((x) => x === 'ROAST').length;
    assert.strictEqual(round.questions.filter(q => eligible.includes(q)).length, Math.min(roasts, eligible.length), 'the roasts are about who is who, while there are any');
    assert.strictEqual(new Set(round.questions).size, 10, 'full distinct round even without relatives cards');
    assert.ok(!round.questions.some((q) => /sherry|driving|arrested/i.test(q) && /^(What )?Lydia/.test(q)), 'none of the grown-up ones are about a child');
    for (const d of [steven, peter]) d.ws.close();
  } finally {
    server.kill();
  }
});

test('solo practice expires on the timer, votes and scores three competitors', async () => {
  const port = PORT + 9;
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  try {
    const mam = device(port);
    await mam.open;
    mam.send({ t: 'create', name: 'Mam' });
    mam.send({ t: 'settings', settings: { rounds: 1, questions: 3, timer: 15 } });
    mam.send({ t: 'settings', settings: { timer: 90 } }); // longer than is allowed
    await mam.until((s) => s.settings && s.settings.timer === 15);
    mam.send({ t: 'start' });
    mam.send({ t: 'next' });
    const first = await mam.until((s) => s.phase === 'playing');
    mam.send({ t: 'answers', answers: ['Typed but never sent'] });
    await new Promise((resolve) => setTimeout(resolve, first.endsAt - Date.now() - 1000));
    assert.strictEqual(mam.state.phase, 'playing');
    await mam.until(s => s.current === 1);
    mam.send({ t: 'at', at: 2 });
    await mam.until(s => s.current === 2);
    mam.send({ t: 'at', at: 3 });
    await mam.until((s) => s.phase === 'review');
    assert.strictEqual(mam.state.cards.length, 3);
    assert.equal(mam.state.players.filter(p=>p.robot).length,2);
    for(let q=0;q<3;q++){
      const review=await mam.until(s=>s.q===q && s.stage==='reveal');
      for(const card of review.cards) mam.send({t:'next'});
      await everyoneVotes([mam]);
      await mam.until(s=>s.stage==='winner');
      mam.send({t:'next'});
    }
    const scores=await mam.until(s=>s.phase==='results');
    assert.ok(scores.players.every(p=>p.score>0));
    assert.equal(scores.players.reduce((n,p)=>n+p.score,0),48); // 15 then two passes worth 11 and 22
    mam.ws.close();
  } finally {
    server.kill();
  }
});

test('only one eligible pack is active, nobody is given cards, and a child locks the rude ones', async () => {
  const port = PORT + 10;
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  const packs = (d, list) => d.send({ t: 'settings', settings: { packs: list } });
  const are = (list) => (s) => s.settings.packs.join() === list;
  const questions = (s) => Object.entries(s).filter(([k]) => k !== 'CARDS').flatMap(([, l]) => l)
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
    await kev.until(are('x')); // even a legacy multi-pack request selects only one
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

    for (const [list, sets] of [[['kids'], [KIDS]], [['adult'], [ADULT]], [['x'], [X]], [['family'], []]]) {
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
        if (list.includes('x')) assert.ok(!first.questions.some((q) => /Kev|Jo\b/.test(q)), 'X-rated names nobody');
        else assert.ok(first.questions.filter((q) => /Kev|Jo\b/.test(q)).length <= 8, 'the people in the room are the surprise, not the whole game');
      }
      assert.ok(!('hand' in first), 'everybody writes their own');
      finishRound(kev);
      while (kev.state.phase !== 'lobby') {
        const was = JSON.stringify([kev.state.phase, kev.state.q, kev.state.stage, kev.state.revealed, kev.state.finale]);
        if (kev.state.stage === 'vote') {
          await everyoneVotes([kev, jo]);
        } else kev.send({ t: 'next' });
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
    kev.send({ t: 'settings', settings: { rounds: 1, questions: 3 } });
    kev.send({ t: 'start' });
    kev.send({ t: 'next' });
    const first = await kev.until((s) => s.phase === 'playing');
    await jo.until((s) => s.phase === 'playing');
    // Kev has finished when Jo bins the first question. It goes for both of them, and there is a
    // new one on the end for both.
    kev.send({ t: 'answers', answers: ['Binned', 'Two', 'Three'] });
    kev.send({ t: 'at', at: 3 });
    await jo.until((s) => s.players[0].done);
    jo.send({ t: 'scrap', q: 0 });
    const second = await kev.until((s) => s.questions.length === 4);
    assert.deepStrictEqual(second.live, [1, 2, 3]);
    assert.deepStrictEqual(second.questions.slice(0, 3), first.questions);
    assert.ok(!first.questions.includes(second.questions[3]));
    assert.ok(!second.players[0].done && second.players[0].answered === 2 && second.doubleQ === 2);
    assert.ok(second.endsAt > first.endsAt && second.scrappedBy === second.players[1].id);
    await jo.until((s) => s.questions.length === 4);
    assert.ok(second.canScrap && !jo.state.canScrap);
    jo.send({ t: 'scrap', q: 1 }); // only one each
    kev.send({ t: 'scrap', q: 1 }); // not one he has been past
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.strictEqual(kev.state.questions.length, 4);
    // The one for double points can be binned too: its replacement is worth double.
    kev.send({ t: 'answers', answers: ['Binned', 'Two', 'Three', 'Four'] });
    jo.send({ t: 'at', at: 4 });
    kev.send({ t: 'at', at: 4 });
    const review = await kev.until((s) => s.phase === 'review');
    assert.strictEqual(review.q, 1, 'the binned one is never read out');
    for (const d of [kev, jo]) d.ws.close();
  } finally {
    server.kill();
  }
});

test('the last question of the game is double trouble, for double points', async () => {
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
    const q5 = round.questions[4];
    assert.ok(gaps(q5) === 2 && round.shows[4] === 'DOUBLE' && round.doubleQ === 4);
    kev.send({ t: 'answers', answers: ['', '', '', '', 'A ladder + a trifle'] });
    kev.send({ t: 'at', at: 5 });
    jo.send({ t: 'at', at: 5 });
    await kev.until((s) => s.phase === 'review');
    while (kev.state.phase !== 'results') {
      const was = JSON.stringify([kev.state.q, kev.state.stage, kev.state.revealed]);
      if (kev.state.stage === 'vote') {
        await jo.until((s) => s.stage === 'vote');
        assert.ok(kev.state.double);
        jo.send({ t: 'vote', card: 0 });
      } else kev.send({ t: 'next' });
      await kev.until((s) => s.phase === 'results' || JSON.stringify([s.q, s.stage, s.revealed]) !== was);
    }
    assert.deepStrictEqual(kev.state.players.map((p) => p.score), [6, 0], 'one first, doubled');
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
    jo.send({ t: 'at', at: 4 });
    sam.send({ t: 'at', at: 5 });
    kev.send({ t: 'at', at: 1 });
    await jo.until((s) => s.players[0].answered === 1);
    jo.send({ t: 'at', at: 5 });
    await kev.until((s) => s.lastOne); // the red screen
    await jo.until((s) => s.players[2].done);
    assert.ok(!jo.state.lastOne);
    // The host, the only one still answering, leaves: Jo takes over and nobody waits.
    kev.send({ t: 'leave' });
    const on = await jo.until((s) => s.phase === 'review');
    assert.strictEqual(on.hostId, on.you);
    assert.ok(on.players[0].left && on.players.length === 4, 'his score stays for the ending');
    // Somebody else using his name, with no token or the wrong one, needs a nickname and is a new player.
    for (const [token, name] of [[undefined, 'Kev 2'], ['x'.repeat(32), 'Kev 3'], [jo.joined.token, 'Kev 4']]) {
      const fake = device(port);
      await fake.open;
      const no = refused(fake);
      fake.send({ t: 'join', code, name: 'Kev', token });
      assert.strictEqual((await no).taken, 'Kev');
      fake.send({ t: 'join', code, name, token });
      const got = await fake.until((s) => s.phase === 'review');
      const me = got.players.find((p) => p.id === got.you);
      assert.ok(me.name === name && me.score === null && got.you !== on.players[0].id && got.players[0].left);
      assert.notStrictEqual(fake.joined.token, kev.joined.token);
      assert.ok(!JSON.stringify(got).includes(kev.joined.token), 'nobody is sent his token');
      fake.send({ t: 'leave' });
      await jo.until((s) => s.players.find((p) => p.id === got.you)?.left);
      fake.ws.close();
    }
    // He changes his mind on his own device, and gets his place back.
    const kev2 = device(port);
    await kev2.open;
    kev2.send({ t: 'join', code, name: 'kev', token: kev.joined.token });
    const back = await kev2.until((s) => s.phase === 'review');
    assert.ok(back.you === on.players[0].id && back.players.length === 7 && !back.players[0].left);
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

test('a robot plays on for whoever leaves, and the admin picks the host at the intervals', async () => {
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
    // Play to the awards, with d as host and everybody voting.
    const play = async (d, all, during) => {
      d.send({ t: 'start' });
      d.send({ t: 'next' });
      await d.until((s) => s.phase === 'playing');
      if (during) await during();
      finishRound(d);
      const seen = [];
      await d.until((s) => s.phase === 'review');
      while (d.state.phase !== 'results' || d.state.finale !== 'awards') {
        const s = d.state;
        const was = JSON.stringify([s.phase, s.q, s.stage, s.revealed, s.finale]);
        if (s.stage === 'vote') {
          seen.push(s.cards.length);
          await everyoneVotes([d, ...all.filter((x) => x !== d)]);
        } else d.send({ t: 'next' });
        await d.until((y) => JSON.stringify([y.phase, y.q, y.stage, y.revealed, y.finale]) !== was);
        if (d.state.finale === 'jokes') seen.said = d.state.whoSaid;
      }
      return seen;
    };
    let roast = null;
    const first = await play(kev, [kev, jo], async () => {
      roast = kev.state.spots[1];
      sam.send({ t: 'leave' });
      const s = await kev.until((x) => x.players[2].left);
      assert.ok(s.players[2].label === 'SamBot' && s.players[2].done && s.gone.name === 'Sam' && s.gone.bot);
      kev.send({ t: 'setHost', id: joId }); // not in the middle of a round
      await new Promise((resolve) => setTimeout(resolve, 100));
      assert.strictEqual(kev.state.hostId, kevId);
    });
    // If the roast was about Sam, SamBot stays out of it and everybody picks.
    const about = kev.state.players[2].id === roast;
    assert.deepStrictEqual([...first], [2, about ? 1 : 2, 2], 'Small-E and SamBot answer when nobody else does');
    assert.ok(first.said.filter((q, i) => !(about && i === 1)).every((q) => q.cards.flatMap((c) => c.by).includes('SamBot')) && !JSON.stringify(first.said).includes('"Sam"'));
    // A first and a second from two people, then the judge's five (or two firsts), then the first again, doubled.
    // The robots' share of a top three is halved: two people can pick them, and only one anybody else.
    const [, , samBot, smallE] = kev.state.players;
    assert.strictEqual(samBot.score + smallE.score, 15 + (about ? 3 : 5));
    assert.ok(samBot.score > 0 || smallE.score > 0);
    assert.ok(!kev.state.awards.some((x) => /Sam\b/.test(x.names)));
    for (let g = 2; g <= 3; g++) {
      kev.send({ t: 'next' });
      const lobby = await kev.until((s) => s.phase === 'lobby');
      assert.ok(lobby.game === g && lobby.players.length === 3, 'the robot goes when the game is over');
      await play(kev, [kev, jo]);
    }
    jo.send({ t: 'setHost', id: joId }); // only the admin
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.strictEqual(kev.state.hostId, kevId);
    kev.send({ t: 'setHost', id: joId });
    await jo.until((s) => s.hostId === joId);
    assert.ok(jo.state.players[0].admin && !jo.state.players[1].admin, 'Kev is still the admin');
    jo.send({ t: 'next' });
    await jo.until((s) => s.phase === 'lobby' && s.game === 4);
    jo.send({ t: 'kick', id: kevId }); // nobody can remove the admin
    jo.send({ t: 'start' });
    await kev.until((s) => s.phase === 'rules');
    kev.send({ t: 'setHost', id: kevId }); // Jo is still there, so it waits for the interval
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

test('the running order, never repeated, shared fairly, and new ones on another night', async () => {
  const { GROWN_ONLY, ORDER } = require('../styles');
  const port = PORT + 15;
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  try {
    const team = ['Vinny', 'Sarah', 'James', 'Lucy'];
    const pattern = (q) => new RegExp('^' + q.split(/\{\w+\}/).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+') + '$');
    const grown = [...GROWN_ONLY].map(pattern);
    const night = async (seen) => {
      const [vinny, james] = [device(port), device(port)];
      await Promise.all([vinny.open, james.open]);
      vinny.send({ t: 'create', name: 'Vinny', mates: [{ name: 'Sarah' }], seen: [...seen, 'rubbish', 7] });
      const { code } = await vinny.until((s) => s.phase === 'lobby');
      james.send({ t: 'join', code, name: 'James', mates: [{ name: 'Lucy', age: 9 }] });
      await vinny.until((s) => s.players.length === 3);
      vinny.send({ t: 'settings', settings: { robot: false, rounds: 5, questions: 8 } });
      vinny.send({ t: 'start' });
      vinny.send({ t: 'next' });
      const all = [];
      const marks = [];
      const shows = [];
      for (let r = 1; r <= 5; r++) {
        const s = await vinny.until((x) => x.phase === 'playing' && x.round === r);
        all.push(...s.questions);
        shows.push(...s.shows);
        assert.ok(s.spots.every((x) => x === null), 'with two devices everybody picks');
        vinny.send({ t: 'bored', q: 0 });
        const boss = () => (vinny.state.hostId === vinny.state.you ? vinny : james);
        // It stays with Vinny until he passes it to James after round two, and takes it back after four.
        assert.strictEqual(boss(), r === 3 || r === 4 ? james : vinny);
        assert.strictEqual(s.newHost, r === 3 || r === 5);
        finishRound(boss()); // nobody answered, so the host goes straight through
        marks.push(...(await vinny.until((x) => x.phase === 'review')).marks);
        while (!['scores', 'results'].includes(vinny.state.phase)) {
          const at = vinny.state.phase + vinny.state.q;
          boss().send({ t: 'next' });
          await vinny.until((x) => x.phase + x.q !== at);
        }
        if (r === 2 || r === 4) {
          const to = vinny.state.players.find((p) => (p.name === 'James') === (r === 2)).id;
          james.send({ t: 'setHost', id: to }); // James is not the admin, so nothing happens
          vinny.send({ t: 'setHost', id: to });
          await vinny.until((x) => x.hostId === to);
          await james.until((x) => x.hostId === to);
        }
        if (r < 5) boss().send({ t: 'next' });
      }
      for (const d of [vinny, james]) d.ws.close();
      return { all, marks, shows };
    };
    const first = await night([]);
    assert.strictEqual(first.all.length, 40);
    assert.strictEqual(new Set(first.marks).size, 40, 'never the same question twice in a game');
    // Four times through the running order. Two suspects are too few for Who Said That?
    first.shows.forEach((show, i) => assert.ok(ORDER[i % 10] === 'WHO' ? show !== 'WHO' : show === ORDER[i % 10], i + ' ' + show));
    // Everybody gets it about as often as everybody else, and a child never gets a grown-up one.
    const times = team.map((n) => first.all.filter((q) => new RegExp('\\b' + n + '\\b').test(q)).length);
    assert.ok(Math.min(...times) >= 2 && Math.max(...times) - Math.min(...times) <= 4, team + ': ' + times);
    for (const q of first.all) if (grown.some((g) => g.test(q))) assert.ok(!q.includes('Lucy'), q);
    // Another night, Vinny's phone remembers what it has played.
    const second = await night(first.marks);
    const again = second.marks.filter((m) => first.marks.includes(m)).length;
    assert.ok(again <= 2, again + ' came back');
  } finally {
    server.kill();
  }
});

test('a game show of ten: the spotlight, the guessing, and carrying on without the judge', async () => {
  const { ORDER } = require('../styles');
  const port = PORT + 17;
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  try {
    const all = [device(port), device(port), device(port)];
    const [kev, jo, sam] = all;
    await Promise.all(all.map((d) => d.open));
    kev.send({ t: 'create', name: 'Kev' });
    const { code } = await kev.until((s) => s.phase === 'lobby');
    for (const [d, name, n] of [[jo, 'Jo', 3], [sam, 'Sam', 4]]) { d.send({ t: 'join', code, name }); await kev.until((s) => s.players.length === n); }
    kev.send({ t: 'settings', settings: { rounds: 1, questions: 10 } });
    kev.send({ t: 'start' });
    kev.send({ t: 'next' });
    const round = await kev.until((s) => s.phase === 'playing');
    assert.deepStrictEqual(round.shows, ORDER);
    const ids = round.players.map((p) => p.id);
    const byId = (id) => all[ids.indexOf(id)];
    round.shows.forEach((show, i) => assert.strictEqual(!!byId(round.spots[i]), ['ROAST', 'EXPLAIN'].includes(show), show));
    for (const [i, d] of all.entries()) {
      await d.until((s) => s.phase === 'playing');
      assert.deepStrictEqual(d.state.mine, round.live.filter((q) => round.spots[q] !== ids[i]));
      d.send({ t: 'answers', answers: round.questions.map((q, n) => 'KJS'[i] + n + (gaps(q) === 2 ? ' + chips' : '')) });
      d.send({ t: 'at', at: 10 });
    }
    await kev.until((s) => s.phase === 'review');
    const judged = [];
    let expected = 0;
    // What a top three is worth when each of these people picks in the order the answers come. All
    // of them can pick Small-E, and one fewer can pick anybody else, so his points are scaled down.
    const topThree = (voters, worth) => {
      const sums = kev.state.cards.map(() => 0);
      for (const d of voters) {
        d.state.cards.map((c, i) => i).filter((i) => !d.state.cards[i].mine).slice(0, 3)
          .forEach((i, place) => { sums[i] += 3 - place; });
      }
      kev.state.cards.forEach((c, i) => {
        const person = /^[KJS]\d+( \+ chips)?$/.test(c.text);
        expected += worth * (person ? sums[i] : Math.round(sums[i] * (voters.length - 1) / voters.length));
      });
    };
    for (let q = 0; q < 10; q++) {
      while (kev.state.stage !== 'vote') {
        const was = kev.state.q + kev.state.stage + kev.state.revealed;
        kev.send({ t: 'next' });
        await kev.until((s) => s.q + s.stage + s.revealed !== was);
      }
      for (const d of all) await d.until((s) => s.q === q && s.stage === 'vote');
      const s = kev.state;
      assert.ok(!/authors|"by"|unmasked|"right"/.test(JSON.stringify(s)), 'nothing gives away who wrote what');
      const show = round.shows[q];
      if (show === 'WHO') {
        assert.ok(s.mode === 'guess' && s.cards.length === 4 && s.need === 3);
        assert.deepStrictEqual(s.writers.map((w) => w.name), ['Jo', 'Sam', 'Small-E']);
        // Kev gets them all, Jo one, and Sam only thinks it was Small-E.
        const real = (text) => ({ K: ids[0], J: ids[1], S: ids[2] }[/^[KJS]\d+$/.test(text) ? text[0] : ''] || ids[3]);
        const guess = (d, who) => d.state.cards.forEach((c, card) => { if (!c.mine) d.send({ t: 'guess', card, id: who(c.text) }); });
        kev.send({ t: 'guess', card: s.cards.findIndex((c) => c.mine), id: ids[1] }); // not your own
        kev.send({ t: 'guess', card: s.cards.findIndex((c) => !c.mine), id: ids[0] }); // and not yourself
        kev.send({ t: 'vote', card: 0 });
        guess(kev, real);
        guess(jo, () => ids[0]);
        const almost = await kev.until((x) => x.waiting.join() === ids[2]);
        assert.ok(Object.keys(almost.myGuesses).length === 3 && almost.stage === 'vote');
        guess(sam, () => ids[3]);
        const out = await kev.until((x) => x.stage === 'winner');
        assert.ok(out.mode === 'guess' && !out.winners);
        assert.deepStrictEqual([out.myRight, out.sleuths, out.sleuthed], [3, ['Kev'], 3]);
        assert.ok(out.unmasked.every((c) => c.by.length === 1 && (/^[KJS]\d+$/.test(c.text) ? c.by[0][0] === c.text[0] : c.robot)));
      } else if (round.spots[q]) {
        const judge = byId(round.spots[q]);
        judged.push(q);
        assert.ok(s.mode === 'judge' && s.judge === round.spots[q] && s.cards.length === 3);
        if (judged.length === 2) {
          // The judge has wandered off, so the host carries on and everybody else decides.
          kev.send({ t: 'skip', id: round.spots[q] });
          await kev.until((x) => x.mode === 'top' && x.stage === 'vote');
          for (const d of all) await d.until((x) => x.mode === 'top');
          topThree(all.filter((d) => d !== judge), 1);
          for (const d of all) if (d !== judge) pickAll(d);
        } else {
          expected += 5;
          pickAll(judge);
        }
        const out = await kev.until((x) => x.q === q && x.stage === 'winner');
        assert.strictEqual(out.mode, judged.length === 2 ? 'top' : 'judge');
      } else {
        assert.ok(s.mode === 'top' && s.cards.length === 4 && s.need === 3);
        topThree(all, q === 9 ? 2 : 1);
        await everyoneVotes(all);
      }
      await kev.until((x) => x.q === q && x.stage === 'winner');
      kev.send({ t: 'next' });
      await kev.until((x) => x.q === q + 1 || x.phase === 'results');
    }
    assert.strictEqual(judged.length, 3);
    const total = kev.state.players.reduce((n, p) => n + p.score, 0);
    assert.strictEqual(total, expected + 5 * 2, 'every point is accounted for, with five right guesses');
    for (const d of all) d.ws.close();
  } finally {
    server.kill();
  }
});

test('ideas for anybody who is stuck, only if they ask, and the voting ends if the last voter goes', async () => {
  const { ANSWERS } = require('../styles');
  const port = PORT + 16;
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve) => server.stdout.once('data', resolve));
  try {
    const [kev, jo] = [device(port), device(port)];
    await Promise.all([kev.open, jo.open]);
    kev.send({ t: 'create', name: 'Kev' });
    const { code } = await kev.until((s) => s.phase === 'lobby');
    assert.deepStrictEqual([kev.state.settings.rounds, kev.state.settings.questions], [2, 5], 'ten questions a game');
    jo.send({ t: 'join', code, name: 'Jo' });
    await kev.until((s) => s.players.length === 3);
    kev.send({ t: 'settings', settings: { rounds: 1, questions: 3 } });
    kev.send({ t: 'start' });
    kev.send({ t: 'next' });
    const round = await kev.until((s) => s.phase === 'playing');
    await jo.until((s) => s.phase === 'playing');
    assert.ok(!round.stuck);
    for (const q of [0, 2]) {
      kev.send({ t: 'stuck', q });
      const { stuck } = await kev.until((s) => s.stuck && s.stuck.q === q);
      assert.ok(new Set(stuck.ideas).size === 3);
      const n = Math.max(1, gaps(round.questions[q]));
      assert.ok(stuck.ideas.every((x) => x.split(' + ').length === n), 'a part for each gap');
    }
    assert.ok(!jo.state.stuck, 'nobody else gets them');
    assert.ok(Object.keys(ANSWERS).length > 200);
    kev.send({ t: 'answers', answers: ['Kev 1', 'Kev 2'] });
    jo.send({ t: 'answers', answers: ['Jo 1', 'Jo 2'] });
    kev.send({ t: 'at', at: 3 });
    jo.send({ t: 'at', at: 3 });
    await kev.until((s) => s.phase === 'review');
    while (kev.state.stage !== 'vote') {
      const was = kev.state.revealed;
      kev.send({ t: 'next' });
      await kev.until((s) => s.stage === 'vote' || s.revealed !== was);
    }
    pickAll(kev);
    await kev.until((s) => s.waiting && s.waiting.length === 1 && s.myPicks.length === s.need);
    jo.send({ t: 'leave' });
    await kev.until((s) => s.stage === 'winner');
    kev.ws.close();
  } finally {
    server.kill();
  }
});

test('the last submission advances the shared minute and a child needs no age', async () => {
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(PORT) }
  });
  await new Promise(resolve => server.stdout.once('data', resolve));
  const a = device(), b = device();
  try {
    await Promise.all([a.open, b.open]);
    a.send({ t: 'create', name: 'Host' });
    const { code } = await a.until(s => s.phase === 'lobby');
    b.send({ t: 'join', name: 'Guest', age: 'child', code });
    await a.until(s => s.childIn);
    a.send({ t: 'settings', settings: { robot: false, timer: 0 } });
    a.send({ t: 'start' });
    a.send({ t: 'next' });
    const first = await a.until(s => s.phase === 'playing');
    assert.equal(first.current, 0);
    assert.equal(first.settings.timer, 60);
    assert.ok(first.endsAt - first.now > 59000 && first.endsAt - first.now <= 60000);
    a.send({ t: 'answers', q: 0, answers: ['First'] });
    a.send({ t: 'at', at: 1 });
    const waiting = await a.until(s => s.at === 1);
    assert.equal(waiting.current, 0);
    assert.equal(waiting.endsAt, first.endsAt);
    b.send({ t: 'at', at: 1 });
    const second = await a.until(s => s.current === 1);
    assert.equal(second.endsAt, (await b.until(s => s.current === 1)).endsAt);
    assert.equal(second.myAnswers[0], 'First');
  } finally {
    a.ws.close();
    b.ws.close();
    server.kill();
  }
});
