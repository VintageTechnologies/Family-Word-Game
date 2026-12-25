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
      <h1 class="title">Family Word Game</h1>
      <p class="tagline">One letter. Lots of categories. No copying.</p>
      <div class="card">
        <label for="name">Your name</label>
        <input type="text" id="name" maxlength="20" autocomplete="off" value="${esc(read(NAME) || '')}" placeholder="e.g. Nan">
        ${error ? `<p class="error">${esc(error)}</p>` : ''}
      </div>
      <div class="card">
        <h2>Join a game</h2>
        <input type="text" id="code" class="code" maxlength="4" autocomplete="off" autocapitalize="characters" value="${esc(code)}" placeholder="CODE">
        <button class="pink gap" data-act="join">Join</button>
      </div>
      <div class="card">
        <h2>Start a new game</h2>
        <button data-act="create">Create a game</button>
      </div>`;
  }

  function option(value, label, current) {
    return `<option value="${value}"${String(value) === String(current) ? ' selected' : ''}>${label}</option>`;
  }

  function lobby() {
    const s = state.settings;
    const host = isHost();
    const settings = host ? `
      <div class="card">
        <h2>Game settings</h2>
        <div class="settings">
          <div><label for="s-rounds">Rounds</label>
            <select id="s-rounds" data-set="rounds">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => option(n, n, s.rounds)).join('')}</select></div>
          <div><label for="s-cats">Categories</label>
            <select id="s-cats" data-set="categories">${[5, 8, 10, 12, 15].map((n) => option(n, n, s.categories)).join('')}</select></div>
          <div class="wide"><label for="s-timer">Timer</label>
            <select id="s-timer" data-set="timer">
              ${[60, 90, 120, 180].map((n) => option(n, n + ' seconds', s.timer)).join('')}${option(0, 'Unlimited', s.timer)}
            </select></div>
          <label class="check wide"><input type="checkbox" data-set="difficultLetters"${s.difficultLetters ? ' checked' : ''}> Include difficult letters</label>
          <label class="check wide"><input type="checkbox" data-set="bonus"${s.bonus ? ' checked' : ''}> Bonus points for extra words</label>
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
      </div>
      ${settings}
      <button class="ghost gap" data-act="leave">Leave</button>`;
  }

  function reveal() {
    return `
      <div class="reveal">
        <h1 class="title">Round ${state.round} of ${state.settings.rounds}</h1>
        <p class="tagline">Your letter is coming…</p>
        <div class="count" id="count">3</div>
      </div>`;
  }

  function topbar(sub, right) {
    return `
      <div class="topbar">
        <div class="letter">${esc(state.letter)}</div>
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
          <li><strong>One letter for everyone.</strong> Each round a letter is revealed to all of you at the same moment.</li>
          <li><strong>${s.categories} questions, one at a time.</strong> Type an answer that begins with the letter, then tap Next. Stuck? Tap Pass and move on.</li>
          <li><strong>Then check your answers.</strong> After the last question you see all your answers on one page and can fill in any you passed.</li>
          <li><strong>You have ${timerText()} for the whole round</strong>, questions and checking included. Tap "I've finished" when you're happy.</li>
          <li><strong>Be original.</strong> An answer nobody else gave scores 1 point. If someone else wrote the same thing, you both score nothing. Blanks and wrong letters score nothing.</li>
          ${s.bonus ? '<li><strong>Bonus points.</strong> Every extra word that starts with the letter earns another point, so "Bob Barker" scores 2 for B.</li>' : ''}
          <li><strong>The family decides.</strong> Answers are shown one category at a time. Argue about them out loud; ${esc(nameOf(state.hostId))} has the final say.</li>
        </ol>
        <p class="muted gap">${s.rounds} round${s.rounds === 1 ? '' : 's'}. Highest total wins.</p>
      </div>
      ${host
        ? '<button class="green" data-act="next">Everyone\'s ready</button>'
        : `<div class="card center"><p class="muted">Waiting for ${esc(nameOf(state.hostId))} to start…</p></div>`}`;
  }

  function playing() {
    const n = state.categories.length;
    const head = topbar(
      `<strong>Round ${state.round} of ${state.settings.rounds}</strong><div class="muted">Everything starts with ${esc(state.letter)}</div>`,
      '<div class="timer" id="timer"></div>');
    const endBtn = isHost() ? '<button class="ghost gap" data-act="endRound">End the round for everyone</button>' : '';

    // One question at a time.
    if (play.step < n) {
      const i = play.step;
      return `
        ${head}
        <div class="card question">
          <p class="muted">Question ${i + 1} of ${n}</p>
          <label for="cur">${esc(state.categories[i])}</label>
          <input type="text" id="cur" maxlength="60" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="next" value="${esc(play.draft[i])}" placeholder="Begins with ${esc(state.letter)}">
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
    const items = state.categories.map((c, i) => `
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

  const BADGE = { blank: '—', invalid: '✗', rejected: '✗', duplicate: 'Same' };

  function review() {
    const host = isHost();
    const last = state.catIndex === state.categories.length - 1;
    const rows = state.entries.map((e) => {
      const label = BADGE[e.status] || '+' + e.points;
      const text = e.status === 'blank'
        ? '<span class="what none">No answer</span>'
        : `<span class="what${e.points ? '' : ' struck'}">${esc(e.text)}</span>`;
      const badge = host && e.status !== 'blank'
        ? `<button class="badge ${e.status}" data-act="mark" data-id="${e.id}">${label}</button>`
        : `<span class="badge ${e.status}">${label}</span>`;
      return `<li><span class="who">${esc(nameOf(e.id))}</span>${text}${badge}</li>`;
    }).join('');
    return `
      ${topbar(`<strong>${esc(state.categories[state.catIndex])}</strong><div class="muted">Category ${state.catIndex + 1} of ${state.categories.length}</div>`)}
      <div class="card">
        <ul class="answers">${rows}</ul>
        ${host ? '<p class="muted hint gap">Tap a score to overrule it: reject, accept, or back to automatic.</p>' : ''}
      </div>
      ${host
        ? `<button class="pink" data-act="next">${last ? 'Show the scores' : 'Next category'}</button>`
        : `<div class="card center"><p class="muted">${esc(nameOf(state.hostId))} moves things along.</p></div>`}`;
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
      <div class="card">${board()}</div>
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
      <div class="card"><h2>Final scores</h2>${board()}</div>
      ${isHost() ? '<button class="green" data-act="next">Play again</button>' : ''}
      <button class="ghost gap" data-act="leave">Leave</button>`;
  }

  const SCREENS = { lobby, rules, reveal, playing, review, scores, results };

  function render() {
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
          draft: state.categories.map((_, i) => mine[i] || ''),
          step: started ? state.categories.length : 0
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
    mark(btn) { send({ t: 'mark', id: btn.dataset.id }); },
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
