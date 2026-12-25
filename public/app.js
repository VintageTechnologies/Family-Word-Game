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
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const send = (msg) => {
    if (ws && ws.readyState === 1) { ws.send(JSON.stringify(msg)); return true; }
    return false;
  };
  const isHost = () => state && state.you === state.hostId;
  const me = () => state.players.find((p) => p.id === state.you);
  const nameOf = (id) => (state.players.find((p) => p.id === id) || {}).name || '?';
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

  // ---------- Pip, the cheeky host ----------

  const PIP = {
    ready: [
      'Faces straight, everyone. No giving the game away.',
      'I\'ve read these. Some of you need a lie down.',
      'Brace yourselves. One of these is a shocker.',
      'Whoever wrote the first one, I\'m telling Father Christmas.',
      'Deep breath. Tea down. Here we go.',
      'Remember: laugh at your own and we\'ll all know.'
    ],
    turning: [
      'Oh dear.', 'Who raised you?', 'I\'m saying nothing.', 'Bold.', 'That\'s going in the family history.',
      'Somebody thought about that for a full minute.', 'No comment. Next!', 'I felt that one in my wings.',
      'Suspicious. Very suspicious.', 'Dragons don\'t blush, but still.'
    ],
    allOut: [
      'That\'s the lot. Vote with your heart, not your grudges.',
      'All out. No bribes, no winking, no pointing.',
      'Pick your favourite. Yes, you have to pick one.',
      'Time to vote. Sucking up to Nan is allowed.'
    ],
    noVote: [
      'Not enough of you to vote, so everyone wins. Or nobody. I forget.',
      'No vote on this one. Just enjoy the chaos.'
    ],
    sweep: [
      '{who} took every single vote. Everyone else, have a think about what you did.',
      'A clean sweep for {who}! The rest of you were just decoration.',
      'Every vote to {who}. That\'s not a win, that\'s a robbery.'
    ],
    win: [
      '{who} takes it. Annoyingly good.',
      'Point to {who}. Don\'t let it go to your head.',
      '{who} wins that one. I\'d have voted for it too, if dragons had votes.',
      'Well played, {who}. The others are furious.',
      '{who}! Who knew you were funny?'
    ],
    tie: [
      'A tie! You can settle it in the car park.',
      'Too close to call. Everyone\'s a comedian today.',
      'Split vote. This family can\'t agree on anything.'
    ],
    twins: [
      '{who} wrote the same thing. One brain between you.',
      'Same answer from {who}. Have you two been practising?'
    ],
    offWin: [
      '{who} ignored the letter completely and STILL won. Outrageous.',
      'Wrong letter, most votes. {who}, you rebel.'
    ],
    silent: [
      'No votes at all? Tough crowd.',
      'Not one vote. I\'ve seen livelier sprouts.'
    ],
    nobody: [
      'Nobody answered. I\'ll pretend I didn\'t see that.',
      'Blank stares all round. Moving on!'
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
  function pip(kind, who) {
    const lines = PIP[kind];
    const n = (state.round || 0) * 7 + (state.q || 0) * 3 + (state.revealed || 0);
    const line = lines[n % lines.length].replace('{who}', who || '');
    return `<div class="pip"><img src="pip.webp" alt="Pip says"><p>${esc(line)}</p></div>`;
  }

  function pipOnNames(cards) {
    if (!cards.length) return pip('nobody');
    const total = cards.reduce((n, c) => n + c.votes, 0);
    const twins = cards.find((c) => c.authors.length > 1);
    if (!total) return twins ? pip('twins', names(twins.authors)) : pip(state.canVote ? 'silent' : 'noVote');
    const top = Math.max(...cards.map((c) => c.votes));
    const winners = cards.filter((c) => c.votes === top);
    if (winners.length > 1) return pip('tie');
    const w = winners[0];
    const who = names(w.authors);
    if (w.off) return pip('offWin', who);
    if (top === total && total > 1 && cards.length > 1) return pip('sweep', who);
    if (twins) return pip('twins', names(twins.authors));
    return pip('win', who);
  }

  // ---------- screens ----------

  function chips() {
    return state.players.map((p) => {
      const cls = [p.id === state.you ? 'you' : '', p.connected ? '' : 'off', p.done ? 'done' : ''].join(' ');
      return `<li class="${cls}">${esc(p.name)}${p.id === state.hostId ? ' ★' : ''}</li>`;
    }).join('');
  }

  function home() {
    const code = roomFromUrl();
    return `

      <h1><img src="welcome.webp" alt="Family Word Game" width="1086" height="1448"></h1>
      <section class="entry">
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
    const few = state.players.length < 3
      ? '<p class="muted hint gap">Voting needs at least three players.</p>' : '';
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
          <label class="check wide"><input type="checkbox" data-set="letter"${s.letter ? ' checked' : ''}> Answers must begin with the round's letter</label>
        </div>
      </div>
      <button class="green" data-act="start">Start the game</button>` : `
      <div class="card center"><p class="muted">Waiting for ${esc(nameOf(state.hostId))} to start the game…</p></div>`;
    return `
      <h1 class="title">Waiting room</h1>
      <p class="tagline">Share this code so everyone can join</p>
      <div class="card">
        <div class="roomcode">${esc(state.code)}</div>
        <button class="ghost gap" data-act="share">Share the link</button>
      </div>
      <div class="card">
        <h2>Players (${state.players.length})</h2>
        <ul class="players">${chips()}</ul>
        ${few}
      </div>
      ${settings}
      <button class="ghost gap" data-act="leave">Leave</button>`;
  }

  function reveal() {
    return `
      <div class="reveal">
        <h1 class="title">Round ${state.round} of ${state.settings.rounds}</h1>
        <p class="tagline">${state.settings.letter ? 'Your letter is coming…' : 'Get ready to be funny…'}</p>
        <div class="count" id="count">3</div>
      </div>`;
  }

  function topbar(sub, right) {
    return `
      <div class="topbar">
        <div class="letter">${state.letter ? esc(state.letter) : '😂'}</div>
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
          <li><strong>${s.questions} questions, one at a time.</strong> Some are about the people in this room. Type your funniest answer, then tap Next. Stuck? Tap Pass and move on.</li>
          ${s.letter ? '<li><strong>One letter for everyone.</strong> Each round has a letter, and every answer should begin with it. That\'s what makes it tricky.</li>' : ''}
          <li><strong>Then check your answers.</strong> After the last question you see all your answers on one page and can fill in any you passed.</li>
          <li><strong>You have ${timerText()} for the whole round.</strong> Tap "I've finished" when you're happy.</li>
          <li><strong>The big reveal.</strong> ${esc(nameOf(state.hostId))} turns the answers over one at a time. Nobody knows who wrote what.</li>
          <li><strong>Vote for your favourite.</strong> You can't vote for your own. Then the names are revealed.</li>
          <li><strong>Every vote is a point.</strong> If two of you wrote the same answer, you both get its votes.</li>
          <li><strong>Awards at the end.</strong> Funniest answer of the game, and a few you might not want.</li>
        </ol>
        <p class="muted gap">${s.rounds} round${s.rounds === 1 ? '' : 's'}. Most points wins.</p>
        ${state.players.length < 3 ? '<p class="error">Voting needs at least three players. With fewer, answers are revealed but nobody scores.</p>' : ''}
      </div>
      ${host
        ? '<button class="green" data-act="next">Everyone\'s ready</button>'
        : `<div class="card center"><p class="muted">Waiting for ${esc(nameOf(state.hostId))} to start…</p></div>`}`;
  }

  function playing() {
    const n = state.questions.length;
    const head = topbar(
      `<strong>Round ${state.round} of ${state.settings.rounds}</strong><div class="muted">${state.letter ? 'Everything starts with ' + esc(state.letter) : 'Make them laugh'}</div>`,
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
          <input type="text" id="cur" maxlength="60" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="next" value="${esc(play.draft[i])}" placeholder="${state.letter ? 'Begins with ' + esc(state.letter) : 'Your funniest answer'}">
          <div class="row gap">
            <button class="ghost" data-act="pass">Pass</button>
            <button class="green" data-act="nextQ">Next</button>
          </div>
          ${i > 0 ? '<button class="ghost gap" data-act="back">Back</button>' : ''}
        </div>
        ${endBtn}`;
    }

    // All the answers on one page, with the passed ones waiting to be filled in.
    const passed = play.draft.filter((a) => !a.trim()).length;
    const items = state.questions.map((c, i) => `
      <div class="item">
        <label for="a${i}">${esc(c)}</label>
        <input type="text" id="a${i}" data-answer="${i}" class="${play.draft[i].trim() ? '' : 'passed'}" maxlength="60" autocomplete="off" autocapitalize="words" spellcheck="false" value="${esc(play.draft[i])}" placeholder="Passed">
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
    const hostName = esc(nameOf(state.hostId));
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
        : (state.canVote ? 'Start the vote' : 'Show who wrote them');
      waiting = left ? `${hostName} is turning the answers over…` : 'All the answers are out.';
      body = pip(!state.revealed ? 'ready' : left ? 'turning' : state.canVote ? 'allOut' : 'noVote') + body;
    } else if (state.stage === 'vote') {
      body = `
        <p class="votehint">${state.myVote === null ? 'Tap your favourite. You can\'t pick your own.' : 'Vote in. You can change it until voting closes.'}</p>
        <div class="cards">${cards.map((c, i) => `
          <button class="acard pick${state.myVote === i ? ' chosen' : ''}" data-act="vote" data-i="${i}"${c.mine ? ' disabled' : ''}>
            ${esc(c.text)}${c.mine ? '<span class="tag">Yours</span>' : ''}
          </button>`).join('')}</div>
        <p class="votehint">${state.voted} of ${state.voters} have voted</p>`;
      button = 'Close the vote';
      waiting = 'Waiting for everyone to vote…';
    } else {
      const sorted = cards.slice().sort((a, b) => b.votes - a.votes);
      const top = sorted.length ? sorted[0].votes : 0;
      body = sorted.length ? `<div class="cards">${sorted.map((c) => `
          <div class="acard named${c.votes === top && top > 0 ? ' win' : ''}">
            <div class="atext">${esc(c.text)}</div>
            <div class="by">${c.authors.map((id) => esc(nameOf(id))).join(' and ')}${c.off ? ` <span class="tag">Not a ${esc(state.letter)}!</span>` : ''}</div>
            <div class="stars">${c.votes ? '★ ' + c.votes : '–'}</div>
          </div>`).join('')}</div>`
        : '<div class="card center"><p class="muted">Nobody answered this one.</p></div>';
      if (state.passed.length) {
        body += `<p class="votehint">Passed: ${state.passed.map((id) => esc(nameOf(id))).join(', ')}</p>`;
      }
      body = pipOnNames(cards) + body;
      button = last ? 'Show the scores' : 'Next question';
      waiting = `${hostName} moves things along.`;
    }

    return `
      ${head}
      ${body}
      ${host
        ? `<button class="pink gap" data-act="next">${button}</button>`
        : `<p class="votehint">${waiting}</p>`}`;
  }

  function board() {
    const sorted = state.players.slice().sort((a, b) => b.score - a.score);
    const top = sorted.length ? sorted[0].score : 0;
    return `<ol class="board">${sorted.map((p) => `
      <li class="${p.score === top && top > 0 ? 'first' : ''}">
        <span class="name">${esc(p.name)}</span>
        <span class="plus">+${(state.roundPoints || {})[p.id] || 0}</span>
        <span class="total">${p.score}</span>
      </li>`).join('')}</ol>`;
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
        <p class="by">${esc(state.best.names)} · ★ ${state.best.votes}</p>
      </div>` : ''}
      <div class="card">${board()}</div>
      ${state.round === state.settings.rounds - 1 ? '<p class="votehint">Last round next. Still anyone\'s game.</p>' : ''}
      ${isHost()
        ? '<button class="green" data-act="next">Next round</button>'
        : `<div class="card center"><p class="muted">Waiting for ${esc(nameOf(state.hostId))} to start the next round…</p></div>`}`;
  }

  function results() {
    const top = Math.max(...state.players.map((p) => p.score));
    const winners = state.players.filter((p) => p.score === top).map((p) => p.name);
    const headline = winners.length === 1 ? `${winners[0]} wins!` : `It's a draw: ${winners.join(' and ')}!`;
    return `
      <h1 class="winner">🏆 ${esc(headline)}</h1>
      ${top > 0 ? pip(winners.length === 1 ? 'champion' : 'draw') : ''}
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
    app.innerHTML = SCREENS[state.phase]();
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
    start() { send({ t: 'start' }); },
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
    vote(btn) { send({ t: 'vote', card: Number(btn.dataset.i) }); },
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
    if (el.id === 'cur') {
      play.draft[play.step] = el.value;
    } else if (el.matches('[data-answer]')) {
      play.draft[Number(el.dataset.answer)] = el.value;
      el.classList.toggle('passed', !el.value.trim());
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
    if (ev.target.id === 'cur') return actions.nextQ();
    if (!ev.target.matches('[data-answer]')) return;
    const nextBox = document.getElementById('a' + (Number(ev.target.dataset.answer) + 1));
    if (nextBox) nextBox.focus();
    else ev.target.blur();
  });

  render();
  connect();
})();

