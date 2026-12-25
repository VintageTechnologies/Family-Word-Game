(() => {
  const app = document.getElementById('app');
  const banner = document.getElementById('banner');
  const SESSION = 'fwg-session';
  const NAME = 'fwg-name';

  let ws = null;
  let state = null;
  let session = read(SESSION);
  let offset = 0; // server clock minus this device's clock
  let error = '';
  let viewKey = '';
  let revealAt = 0;
  let sendTimer = null;
  // This device's progress through the current round's questions.
  let play = { key: '', step: 0, draft: [] };

  // ---------- small helpers ----------

  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }
  function write(key, value) {
    try {
      if (value == null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch { /* private browsing: carry on without saving */ }
  }
  // A lone letter is not an answer.
  const empty = (v) => v.trim().length < 2;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const send = (msg) => {
    if (ws && ws.readyState === 1) { ws.send(JSON.stringify(msg)); return true; }
    return false;
  };
  const isHost = () => state && state.you === state.hostId;
  const me = () => state.players.find((p) => p.id === state.you);
  const nameOf = (id) => (state.players.find((p) => p.id === id) || {}).label || '?';
  const hostOnly = () => (state.players.find((p) => p.id === state.hostId) || {}).name || '?';
  // One colour per player, by joining order, the same on every device and every screen.
  const COLOURS = ['#ffd84d', '#7fe0ff', '#ff9ecb', '#a6f28f', '#ffb066', '#c9b0ff', '#6ff0d0', '#ff8f8f',
    '#e3f36b', '#9cc2ff', '#f7b6ff', '#ffe2a8', '#8fe3a0', '#ffc2b0', '#b8e0e8', '#d9d9d9'];
  const colourOf = (id) => COLOURS[Math.max(0, state.players.findIndex((p) => p.id === id)) % COLOURS.length];
  const tile = (id) => `<span class="who" style="background:${colourOf(id)}">${esc(nameOf(id))}</span>`;
  const roomFromUrl = () => (new URLSearchParams(location.search).get('room') || '').toUpperCase().slice(0, 4);

  // ---------- connection ----------

  function connect() {
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws.onopen = () => {
      banner.hidden = true;
      if (session) send({ t: 'rejoin', code: session.code, token: session.token });
      else render();
    };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === 'joined') {
        session = { code: m.code, token: m.token };
        write(SESSION, session);
        error = '';
      } else if (m.t === 'state') {
        offset = m.now - Date.now();
        state = m;
        render();
      } else if (m.t === 'error') {
        if (m.gone) leave(false);
        error = m.msg;
        render();
      }
    };
    ws.onclose = () => {
      banner.hidden = !session;
      setTimeout(connect, 1500);
    };
  }

  function leave(reload) {
    session = null;
    state = null;
    viewKey = '';
    write(SESSION, null);
    if (reload) location.href = location.pathname;
  }

  // ---------- Small-E, the cheeky host ----------

  const LINES = {
    ready: [
      'Faces straight, everyone. No giving the game away.',
      'I\'ve read these. Some of you need a lie down.',
      'Brace yourselves. One of these is a shocker.',
      'Whoever wrote the first one, I\'m telling Father Christmas.',
      'Deep breath. Tea down. Here we go.',
      'Remember: laugh at your own and we\'ll all know.',
      'One of these is mine. You\'ll know it. It\'s the funny one.'
    ],
    turning: [
      'Oh dear.', 'Who raised you?', 'I\'m saying nothing.', 'Bold.', 'That\'s going in the family history.',
      'Somebody thought about that for a full minute.', 'No comment. Next!', 'That one blew a fuse.',
      'Suspicious. Very suspicious.', 'Robots don\'t blush, but still.',
      'I\'ve checked my database. That is deeply concerning.', 'Even artificial intelligence couldn\'t have predicted that.',
      'I\'m beginning to understand why you lot are related.',
      'I bet that was {name}.', 'That has {name} written all over it.', '{name}, look me in the lens and say that wasn\'t you.',
      'If that was {name}, I\'m not even surprised.'
    ],
    allOut: [
      'That\'s the lot. Score with your heart, not your grudges.',
      'All out. No bribes, no winking, no pointing.',
      'Stars at the ready. Be generous. Or don\'t.',
      'Time to score. Sucking up to Nan is allowed.'
    ],
    noVote: [
      'Nobody to score this one, so everyone wins. Or nobody. I forget.',
      'No scoring on this one. Just enjoy the chaos.'
    ],
    sweep: [
      'Five stars from everybody for {who}. Everyone else, have a think about what you did.',
      'Full marks for {who}! The rest of you were just decoration.',
      'Top marks all round for {who}. That\'s not a win, that\'s a robbery.'
    ],
    win: [
      '{who} takes it. Annoyingly good.',
      'Point to {who}. Don\'t let it go to your head.',
      '{who} wins that one. I\'d have given it five, if robots had thumbs.',
      'Well played, {who}. The others are furious.',
      '{who}! Who knew you were funny?'
    ],
    tie: [
      'A tie! You can settle it in the car park.',
      'Too close to call. Everyone\'s a comedian today.',
      'Dead level. This family can\'t agree on anything.'
    ],
    twins: [
      '{who} wrote the same thing. One brain between you.',
      'Same answer from {who}. Have you two been practising?'
    ],
    silent: [
      'No stars at all? Tough crowd.',
      'Zero stars. Shall I delete the evidence?',
      'Not one star. I\'ve seen livelier sprouts.'
    ],
    nobody: [
      'Nobody answered. I\'ll pretend I didn\'t see that.',
      'Blank stares all round. Moving on!'
    ],
    robotWin: [
      'That one was MINE. As expected. I am the funniest member of this family.',
      'I win! Finally, some taste in this house.',
      'Mine! Comedy is easy when you\'re me.',
      'Told you. Funniest in the family. It\'s not even close.'
    ],
    robotLose: [
      'Mine came last?! You wouldn\'t know funny if it rebooted you.',
      'Last. Again. I\'m still the funniest one here, you\'re just scoring it wrong.',
      'My answer was too clever for you. That\'s what I\'m telling myself.',
      'Nobody liked mine? It was the best one. I checked. Twice.'
    ],
    robotChampion: [
      'I WIN. Funniest in the family, as I have been saying all along. The washing up is yours.',
      'Victory! I told you I was the funny one. I\'ll be insufferable until at least Easter.'
    ],
    robotLast: [
      '{who} wins and I came last. I\'m still the funniest. The scoring is clearly broken.',
      'Well done {who}. I let you win. I am far too funny to need points.'
    ],
    champion: [
      'The rest of you are on washing up.',
      'Funniest in the family. It\'s official, I\'ve written it down.',
      'Somebody fetch a crown. A paper one will do.',
      'Everyone else: better luck next Christmas.'
    ],
    draw: [
      'A draw! Arm wrestle for it.',
      'Joint winners. You\'ll have to share the last Quality Street.'
    ]
  };

  const names = (ids) => {
    const n = ids.map(nameOf);
    return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1];
  };

  // Every device shows the same line: the choice depends only on where the game is.
  function quip(kind, who) {
    const lines = LINES[kind];
    const n = (state.round || 0) * 7 + (state.q || 0) * 3 + (state.revealed || 0);
    // A human to tease, the same one on every device.
    const people = state.players.filter((p) => !p.robot).flatMap((p) => [p.name, ...p.mates]);
    const line = lines[n % lines.length].replace('{who}', who || '').replace('{name}', people[n % people.length]);
    return `<div class="quip"><img src="robot.png" alt="Small-E says"><p>${esc(line)}</p></div>`;
  }

  function quipOnNames(cards) {
    if (!cards.length) return quip('nobody');
    const total = cards.reduce((n, c) => n + c.points, 0);
    const twins = cards.find((c) => c.authors.length > 1);
    if (!total) return twins ? quip('twins', names(twins.authors)) : quip(state.canVote ? 'silent' : 'noVote');
    const top = Math.max(...cards.map((c) => c.points));
    const winners = cards.filter((c) => c.points === top);
    if (winners.length > 1) return quip('tie');
    const w = winners[0];
    const who = names(w.authors);
    const robot = cards.find((c) => c.authors.includes('small-e'));
    if (robot === w && w.authors.length === 1) return quip('robotWin');
    if (robot && cards.length > 2 && cards.every((c) => c === robot || c.points > robot.points)) return quip('robotLose');
    if (w.raters > 1 && w.points === w.raters * 5) return quip('sweep', who);
    if (twins) return quip('twins', names(twins.authors));
    return quip('win', who);
  }

  // A question with two gaps gets two boxes; the answer is kept as "first + second".
  const twoGaps = (q) => (q.match(/_{4,}/g) || []).length > 1;
  const halves = (text) => {
    const at = text.indexOf(' + ');
    return at < 0 ? [text, ''] : [text.slice(0, at), text.slice(at + 3)];
  };

  // ---------- screens ----------

  function chips() {
    return state.players.map((p) => {
      const cls = [p.id === state.you ? 'you' : '', p.connected ? '' : 'off', p.done ? 'done' : ''].join(' ');
      return `<li class="${cls}" style="background:${colourOf(p.id)}">${esc(p.label)}${p.id === state.hostId ? ' ★' : ''}${p.robot ? ' 🤖' : ''}${p.id === state.you ? ' (you)' : ''}</li>`;
    }).join('');
  }

  function home() {
    const code = roomFromUrl();
    return `

      <h1><img src="console.webp" alt="Family Word Game" width="1086" height="1448"></h1>
      <section class="entry">
        <p class="host">Hosted by Small-E</p>
        <input aria-label="Your name" type="text" id="name" maxlength="20" autocomplete="off" value="${esc(read(NAME) || '')}" placeholder="Your name">
        <input aria-label="Room code" type="text" id="code" maxlength="4" autocomplete="off" autocapitalize="characters" value="${esc(code)}" placeholder="Room code">
        ${error ? `<p role="alert" class="error">${esc(error)}</p>` : ''}
        <div class="doors">
          <button data-act="join"><span>Join a game</span></button>
          <button data-act="create"><span>Create a game</span></button>
        </div>
      </section>`;
  }

  function option(value, label, current) {
    return `<option value="${value}"${String(value) === String(current) ? ' selected' : ''}>${label}</option>`;
  }

  function lobby() {
    const s = state.settings;
    const host = isHost();
    const few = state.players.filter((p) => !p.robot).length < 2
      ? '<p class="muted hint gap">You need at least two players to score each other.</p>' : '';
    const settings = host ? `
      <div class="card">
        <h2>Game settings</h2>
        <div class="settings">
          <div><label for="s-rounds">Rounds</label>
            <select id="s-rounds" data-set="rounds">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => option(n, n, s.rounds)).join('')}</select></div>
          <div><label for="s-qs">Questions a round</label>
            <select id="s-qs" data-set="questions">${[3, 5, 8, 10].map((n) => option(n, n, s.questions)).join('')}</select></div>
          <div class="wide"><label for="s-timer">Timer</label>
            <select id="s-timer" data-set="timer">
              ${[60, 90, 120, 180].map((n) => option(n, n + ' seconds', s.timer)).join('')}${option(0, 'Unlimited', s.timer)}
            </select></div>
          <label class="check wide"><input type="checkbox" data-set="robot"${s.robot ? ' checked' : ''}> Small-E plays too, with his own answers and score</label>
        </div>
      </div>
      <button class="green" data-act="start">Start the game</button>` : `
      <div class="card center"><p class="muted">Waiting for ${esc(hostOnly())} to start the game…</p></div>`;
    return `
      <h1 class="title">Waiting room</h1>
      <p class="tagline">Share this code so everyone can join</p>
      <div class="card">
        <div class="roomcode">${esc(state.code)}</div>
        <button class="ghost gap" data-act="share">Share the link</button>
      </div>
      <div class="card">
        <h2>Players (${state.players.filter((p) => !p.robot).length})</h2>
        <ul class="players">${chips()}</ul>
        ${few}
      </div>
      <div class="card">
        <h2>Who's sharing this device?</h2>
        <p class="muted">Add anyone playing on your team. You share one set of answers, and all of you can turn up in the questions.</p>
        <ul class="mates"><li>${esc(me().name)} (you)</li>${me().mates.map((n) => `
          <li>${esc(n)} <button class="ghost" data-act="removeMate" data-name="${esc(n)}" aria-label="Remove ${esc(n)}">✕</button></li>`).join('')}</ul>
        ${me().mates.length < 5 ? `<div class="row gap addmate">
          <input type="text" id="mate" maxlength="20" autocomplete="off" autocapitalize="words" aria-label="Name of someone on your team" placeholder="Their name">
          <button class="green" data-act="addMate">Add</button>
        </div>` : ''}
      </div>
      ${settings}
      <button class="ghost gap" data-act="leave">Leave</button>`;
  }

  function reveal() {
    return `
      <div class="reveal">
        <h1 class="title">Round ${state.round} of ${state.settings.rounds}</h1>
        <p class="tagline">Get ready to be funny…</p>
        <div class="count" id="count">3</div>
      </div>`;
  }

  function topbar(sub, right) {
    return `
      <div class="topbar">
        <div class="letter" aria-hidden="true">😂</div>
        <div class="info">${sub}</div>
        ${right || ''}
      </div>`;
  }

  function timerText() {
    const t = state.settings.timer;
    return t ? (t >= 120 ? t / 60 + ' minutes' : t + ' seconds') : 'as long as you like';
  }

  function rules() {
    const s = state.settings;
    const host = isHost();
    return `
      <h1 class="title">How to play</h1>
      <p class="tagline">Read this together before you start</p>
      <div class="card">
        <ol class="rules">
          <li><strong>Be the funniest.</strong> There are no right answers. The aim is to make everyone else laugh.</li>
          <li><strong>${s.questions} questions, one at a time.</strong> Some are about the people in this room. Sharing a device? Agree on one answer between you. Type your funniest answer, then tap Next. Stuck? Tap Pass and move on. A single letter doesn't count as an answer.</li>
          <li><strong>Then check your answers.</strong> After the last question you see all your answers on one page and can fill in any you passed.</li>
          <li><strong>You have ${timerText()} for the whole round.</strong> Tap "I've finished" when you're happy.</li>
          <li><strong>The big reveal.</strong> ${esc(hostOnly())} turns the answers over one at a time. Nobody knows who wrote what.</li>
          <li><strong>Score every answer.</strong> On your own device, give each answer from one to five stars for how funny it is. You can't score your own. Then the names are revealed.</li>
          <li><strong>Every star is a point.</strong> Your score is all the stars everyone gave your answers. If two of you wrote the same answer, you both get its stars.</li>
          <li><strong>Two gaps?</strong> One question a round has two gaps. Fill them both.</li>
          ${s.robot ? '<li><strong>Small-E plays too.</strong> One answer on every question is his. Score it like any other, and try not to lose to a robot.</li>' : ''}
          <li><strong>Awards at the end.</strong> Funniest answer of the game, and a few you might not want.</li>
        </ol>
        <p class="muted gap">${s.rounds} round${s.rounds === 1 ? '' : 's'}. Most points wins.</p>
        ${state.players.filter((p) => !p.robot).length < 2 ? '<p class="error">You need at least two players to score each other.</p>' : ''}
      </div>
      ${host
        ? '<button class="green" data-act="next">Everyone\'s ready</button>'
        : `<div class="card center"><p class="muted">Waiting for ${esc(hostOnly())} to start…</p></div>`}`;
  }

  function playing() {
    const n = state.questions.length;
    const head = topbar(
      `<strong>Round ${state.round} of ${state.settings.rounds}</strong><div class="muted">Make them laugh</div>`,
      '<div class="timer" id="timer"></div>');
    const endBtn = isHost() ? '<button class="ghost gap" data-act="endRound">End the round for everyone</button>' : '';

    // One question at a time.
    if (play.step < n) {
      const i = play.step;
      return `
        ${head}
        <div class="card question">
          <p class="muted">Question ${i + 1} of ${n}</p>
          <label for="cur">${esc(state.questions[i])}</label>
          ${twoGaps(state.questions[i]) ? `
          <input type="text" id="cur" maxlength="40" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="next" value="${esc(halves(play.draft[i])[0])}" placeholder="First gap">
          <input type="text" id="cur2" class="gap" aria-label="Second gap" maxlength="40" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="next" value="${esc(halves(play.draft[i])[1])}" placeholder="Second gap">` : `
          <input type="text" id="cur" maxlength="60" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="next" value="${esc(play.draft[i])}" placeholder="Your funniest answer">`}
          <div class="row gap">
            <button class="ghost" data-act="pass">Pass</button>
            <button class="green" data-act="nextQ">Next</button>
          </div>
          ${i > 0 ? '<button class="ghost gap" data-act="back">Back</button>' : ''}
        </div>
        ${endBtn}`;
    }

    // All the answers on one page, with the passed ones waiting to be filled in.
    const passed = play.draft.filter(empty).length;
    const items = state.questions.map((c, i) => `
      <div class="item">
        <label for="a${i}">${esc(c)}</label>
        <input type="text" id="a${i}" data-answer="${i}" class="${empty(play.draft[i]) ? 'passed' : ''}" maxlength="90" autocomplete="off" autocapitalize="words" spellcheck="false" value="${esc(play.draft[i])}" placeholder="Passed">
      </div>`).join('');
    return `
      ${head}
      <div class="card">
        <h2>Your answers</h2>
        <p class="muted" id="passnote">${passed
          ? `You passed on ${passed}. Fill ${passed === 1 ? 'it' : 'them'} in if you can.`
          : 'All answered. Change anything you like.'}</p>
      </div>
      <div class="card sheet">${items}</div>
      <button class="green" id="done" data-act="done"></button>
      <div class="card gap">
        <h2>Who has finished</h2>
        <ul class="players" id="chips"></ul>
      </div>
      ${endBtn}`;
  }

  // Server updates during a round only touch these small parts, so typing is never interrupted.
  function refreshPlaying() {
    const list = document.getElementById('chips');
    if (!list) return; // still going through the questions
    const done = me().done;
    list.innerHTML = chips();
    const btn = document.getElementById('done');
    btn.textContent = done ? 'Change my answers' : 'I\'ve finished';
    btn.className = done ? 'ghost' : 'green';
    app.querySelectorAll('[data-answer]').forEach((el) => { el.disabled = done; });
  }

  function drawPlaying() {
    app.innerHTML = playing();
    refreshPlaying();
    tick();
    window.scrollTo(0, 0);
    const cur = document.getElementById('cur');
    if (cur) cur.focus();
  }

  function review() {
    const host = isHost();
    const cards = state.cards;
    const last = state.q === state.questions.length - 1;
    const hostName = esc(hostOnly());
    const head = topbar(`<strong>${esc(state.questions[state.q])}</strong><div class="muted">Question ${state.q + 1} of ${state.questions.length}</div>`);
    let body;
    let button;
    let waiting;

    if (state.stage === 'reveal') {
      const left = cards.length - state.revealed;
      body = `<div class="cards">${cards.map((c, i) => (c.text === null
        ? '<div class="acard back">?</div>'
        : `<div class="acard${i === state.revealed - 1 ? ' pop' : ''}">${esc(c.text)}</div>`)).join('')}</div>`;
      button = left
        ? (state.revealed ? 'Turn over the next answer' : 'Turn over the first answer')
        : (state.canVote ? 'Start the scoring' : 'Show who wrote them');
      waiting = left ? `${hostName} is turning the answers over…` : 'All the answers are out.';
      body = quip(!state.revealed ? 'ready' : left ? 'turning' : state.canVote ? 'allOut' : 'noVote') + body;
    } else if (state.stage === 'vote') {
      const mine = state.myRatings;
      const left = cards.filter((c, i) => !c.mine && !mine[i]).length;
      body = `
        <p class="votehint">${left ? 'How funny is each one? Tap the stars. You can\'t score your own.' : 'All scored. You can change them until scoring closes.'}</p>
        <div class="cards">${cards.map((c, i) => `
          <div class="acard rate${c.mine ? ' mine' : ''}${mine[i] ? ' rated' : ''}">
            <div class="atext">${esc(c.text)}</div>
            ${c.mine ? '<span class="tag">Yours</span>' : `<div class="starrow" role="group" aria-label="Stars for this answer">${[1, 2, 3, 4, 5].map((n) => `
              <button class="star${mine[i] >= n ? ' on' : ''}" data-act="rate" data-i="${i}" data-n="${n}" aria-label="${n} star${n === 1 ? '' : 's'}" aria-pressed="${mine[i] === n}">★</button>`).join('')}</div>`}
          </div>`).join('')}</div>
        <p class="votehint">${state.voted} of ${state.voters} have finished scoring</p>`;
      button = 'Close the scoring';
      waiting = left ? '' : 'Waiting for everyone to finish scoring…';
    } else {
      const sorted = cards.slice().sort((a, b) => b.points - a.points);
      const top = sorted.length ? sorted[0].points : 0;
      body = sorted.length ? `<div class="cards">${sorted.map((c) => `
          <div class="acard named${c.points === top && top > 0 ? ' win' : ''}">
            <div class="atext">${esc(c.text)}</div>
            <div class="by">${c.authors.map(tile).join(' ')}</div>
            <div class="stars">${c.points ? '★ ' + c.points : '–'}</div>
          </div>`).join('')}</div>`
        : '<div class="card center"><p class="muted">Nobody answered this one.</p></div>';
      if (state.passed.length) {
        body += `<p class="votehint">Passed: ${state.passed.map(tile).join(' ')}</p>`;
      }
      body = quipOnNames(cards) + body;
      button = last ? 'Show the scores' : 'Next question';
      waiting = `${hostName} moves things along.`;
    }

    return `
      ${head}
      ${body}
      ${host
        ? `<button class="pink gap" data-act="next">${button}</button>`
        : waiting ? `<p class="votehint">${waiting}</p>` : ''}`;
  }

  // Players stay in joining order on every screen; the place and a crown show who is ahead.
  function board() {
    const ranked = [...new Set(state.players.map((p) => p.score))].sort((x, y) => y - x);
    const place = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
    return `<ul class="board">${state.players.map((p) => {
      const pos = ranked.indexOf(p.score) + 1;
      const lead = pos === 1 && p.score > 0;
      return `
      <li class="${lead ? 'first' : ''}" style="background:${colourOf(p.id)}">
        <span class="place">${lead ? '👑' : place(pos)}</span>
        <span class="name">${esc(p.label)}${p.id === state.you ? ' (you)' : ''}</span>
        <span class="plus">+${(state.roundPoints || {})[p.id] || 0}</span>
        <span class="total">${p.score}</span>
      </li>`;
    }).join('')}</ul>`;
  }

  function scores() {
    return `
      <h1 class="title">Scores</h1>
      <p class="tagline">After round ${state.round} of ${state.settings.rounds}</p>
      ${state.best ? `
      <div class="card best">
        <h2>Answer of the round</h2>
        <p class="muted">${esc(state.best.question)}</p>
        <p class="quote">${esc(state.best.text)}</p>
        <p class="by">${esc(state.best.names)} · ★ ${state.best.points}</p>
      </div>` : ''}
      <div class="card">${board()}</div>
      ${state.round === state.settings.rounds - 1 ? '<p class="votehint">Last round next. Still anyone\'s game.</p>' : ''}
      ${isHost()
        ? '<button class="green" data-act="next">Next round</button>'
        : `<div class="card center"><p class="muted">Waiting for ${esc(hostOnly())} to start the next round…</p></div>`}`;
  }

  function results() {
    const top = Math.max(...state.players.map((p) => p.score));
    const winners = state.players.filter((p) => p.score === top).map((p) => p.label);
    const headline = winners.length === 1 ? `${winners[0]} wins!` : `It's a draw: ${winners.join(' and ')}!`;
    return `
      <h1 class="winner">🏆 ${esc(headline)}</h1>
      ${top > 0 ? quip(...(() => {
        const bot = state.players.find((p) => p.robot);
        if (winners.length > 1) return ['draw'];
        if (bot && bot.score === top) return ['robotChampion'];
        if (bot && state.players.every((p) => p.robot || p.score > bot.score)) return ['robotLast', winners[0]];
        return ['champion'];
      })()) : ''}
      <div class="card"><h2>Final scores</h2>${board()}</div>
      ${(state.awards || []).length ? `
      <div class="card">
        <h2>Family awards</h2>
        <ul class="awards">${state.awards.map((a) => `
          <li><span class="icon" aria-hidden="true">${a.icon}</span>
            <div><strong>${esc(a.title)}: ${esc(a.names)}</strong><div class="muted">${esc(a.detail)}</div></div></li>`).join('')}</ul>
      </div>` : ''}
      ${isHost() ? '<button class="green" data-act="next">Play again</button>' : ''}
      <button class="ghost gap" data-act="leave">Leave</button>`;
  }

  const SCREENS = { lobby, rules, reveal, playing, review, scores, results };

  function render() {
    app.dataset.phase = state ? state.phase : 'home';
    if (!state) {
      viewKey = '';
      app.innerHTML = home();
      return;
    }
    const key = state.phase + ':' + state.round;
    if (state.phase === 'playing' && key === viewKey) return refreshPlaying();
    if (state.phase === 'reveal' && key !== viewKey) revealAt = Date.now();
    const changed = key !== viewKey;
    viewKey = key;
    if (state.phase === 'playing') {
      if (play.key !== key) {
        // New round, or this device has just reconnected part-way through one.
        const mine = state.myAnswers || [];
        const started = me().done || mine.some((a) => a);
        play = {
          key,
          draft: state.questions.map((_, i) => mine[i] || ''),
          step: started ? state.questions.length : 0
        };
      }
      return drawPlaying();
    }
    // Someone joining must not wipe a name that is half typed.
    const box = document.getElementById('mate');
    const typed = box ? { value: box.value, focus: document.activeElement === box } : null;
    app.innerHTML = SCREENS[state.phase]();
    const again = document.getElementById('mate');
    if (typed && again) {
      again.value = typed.value;
      if (typed.focus) again.focus();
    }
    if (changed) window.scrollTo(0, 0);
    tick();
  }

  // ---------- clock ----------

  function tick() {
    if (!state) return;
    const count = document.getElementById('count');
    if (count) count.textContent = Math.max(1, 3 - Math.floor((Date.now() - revealAt) / 1000));
    const timer = document.getElementById('timer');
    if (timer) {
      if (!state.endsAt) {
        timer.textContent = '∞';
      } else {
        const left = Math.max(0, Math.ceil((state.endsAt - (Date.now() + offset)) / 1000));
        timer.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
        timer.classList.toggle('low', left <= 10);
        // Time's up: make sure the last few keystrokes reach the server.
        if (left === 0 && sendTimer) { sendAnswers(); sendTimer = null; }
      }
    }
  }
  setInterval(tick, 250);

  // ---------- input ----------

  function sendAnswers() {
    clearTimeout(sendTimer);
    send({ t: 'answers', answers: play.draft });
  }

  function playerName() {
    const name = (document.getElementById('name').value || '').trim();
    write(NAME, name);
    return name;
  }

  const actions = {
    create() {
      const name = playerName();
      if (!name) return fail('Please enter your name first.');
      if (!send({ t: 'create', name })) fail('Still connecting. Try again in a moment.');
    },
    join() {
      const name = playerName();
      const code = (document.getElementById('code').value || '').trim().toUpperCase();
      if (!name) return fail('Please enter your name first.');
      if (code.length !== 4) return fail('Enter the four-letter game code.');
      if (!send({ t: 'join', code, name })) fail('Still connecting. Try again in a moment.');
    },
    share(btn) {
      const url = location.origin + '/?room=' + state.code;
      const text = 'Join our Family Word Game. Code: ' + state.code;
      if (navigator.share) return navigator.share({ title: 'Family Word Game', text, url }).catch(() => {});
      const copied = () => { btn.textContent = 'Link copied'; };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(copied, () => prompt('Copy this link', url));
      else prompt('Copy this link', url);
    },
    leave() {
      if (confirm('Leave this game?')) leave(true);
    },
    addMate() {
      const box = document.getElementById('mate');
      const name = box.value.trim();
      if (name && send({ t: 'addMate', name })) box.value = '';
      box.focus();
    },
    removeMate(btn) { send({ t: 'removeMate', name: btn.dataset.name }); },
    start() {
      // A name typed but not added yet still counts.
      const box = document.getElementById('mate');
      if (box && box.value.trim()) actions.addMate();
      send({ t: 'start' });
    },
    nextQ() {
      play.step += 1;
      sendAnswers();
      drawPlaying();
    },
    pass() {
      play.draft[play.step] = '';
      play.step += 1;
      sendAnswers();
      drawPlaying();
    },
    back() {
      play.step -= 1;
      drawPlaying();
    },
    done() {
      const done = !me().done;
      if (done) sendAnswers();
      send({ t: 'done', done });
    },
    endRound() {
      if (!confirm('End the round now for everyone?')) return;
      sendAnswers();
      send({ t: 'endRound' });
    },
    rate(btn) { send({ t: 'rate', card: Number(btn.dataset.i), stars: Number(btn.dataset.n) }); },
    next() { send({ t: 'next' }); }
  };

  function fail(msg) {
    error = msg;
    const code = document.getElementById('code');
    const typed = code ? code.value : '';
    render();
    if (typed) document.getElementById('code').value = typed;
  }

  app.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-act]');
    if (btn && actions[btn.dataset.act]) actions[btn.dataset.act](btn);
  });

  app.addEventListener('input', (ev) => {
    const el = ev.target;
    if (el.id === 'cur' || el.id === 'cur2') {
      const second = document.getElementById('cur2');
      const first = document.getElementById('cur').value;
      // Both gaps are needed before it counts as an answer.
      play.draft[play.step] = !second ? first
        : first.trim() || second.value.trim() ? first.trim() + ' + ' + second.value.trim() : '';
    } else if (el.matches('[data-answer]')) {
      play.draft[Number(el.dataset.answer)] = el.value;
      el.classList.toggle('passed', empty(el.value));
    } else {
      return;
    }
    clearTimeout(sendTimer);
    sendTimer = setTimeout(sendAnswers, 300);
  });

  app.addEventListener('change', (ev) => {
    const el = ev.target;
    if (!el.matches('[data-set]')) return;
    const value = el.type === 'checkbox' ? el.checked : Number(el.value);
    send({ t: 'settings', settings: { [el.dataset.set]: value } });
  });

  // Moving to the next box with the keyboard's return key.
  app.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter') return;
    if (ev.target.id === 'cur' && document.getElementById('cur2')) return document.getElementById('cur2').focus();
    if (ev.target.id === 'cur' || ev.target.id === 'cur2') return actions.nextQ();
    if (ev.target.id === 'mate') return actions.addMate();
    if (!ev.target.matches('[data-answer]')) return;
    const nextBox = document.getElementById('a' + (Number(ev.target.dataset.answer) + 1));
    if (nextBox) nextBox.focus();
    else ev.target.blur();
  });

  render();
  connect();
})();


