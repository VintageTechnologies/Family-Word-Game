(() => {
  const app = document.getElementById('app');
  const banner = document.getElementById('banner');
  const SESSION = 'fwg-session';
  const LEFT = 'fvf-left'; // the last game this device left, so that only it can go back to that score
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
  let play = { round: '', q: -1, draft: [], until: 0 };
  let pending = null;       // a join or create that the server has not answered yet
  let tries = 0;
  let replyTimer = null;
  let retryTimer = null;
  let hiddenAt = 0;
  let confirming = false;   // the host is checking that everyone is in
  let seen = null;          // players already shown in the waiting room
  let build = '';
  let whoSaidOpen = false;
  let news = '';            // the latest arrival
  let peek = null;          // the host is looking through the cards coming up
  let peekTimer = null;
  let drag = null;          // a card being swiped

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
  const isAnswer = (q, text) => !empty(text) && (!twoGaps(q) || halves(text, gapsIn(q)).every((t) => t.trim()));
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
  // Accepts "NLRT", "n l r t", "N-L-R-T" or the whole pasted link.
  const cleanCode = (raw) => {
    const link = /room=([a-z]{4})/i.exec(raw);
    return (link ? link[1] : String(raw).replace(/[^a-z]/gi, '')).toUpperCase();
  };
  // A link to a different game beats whatever this device played last.
  if (session && roomFromUrl() && roomFromUrl() !== session.code) session = null;

  // ---------- connection ----------

  function connect() {
    clearTimeout(retryTimer);
    const sock = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws = sock;
    let rejoined = false;
    sock.onopen = () => {
      banner.hidden = true;
      if (pending) request(pending);
      else if (session) send({ t: 'rejoin', code: session.code, token: session.token });
      else render();
    };
    sock.onmessage = (ev) => {
      if (ws !== sock) return;
      const m = JSON.parse(ev.data);
      if (m.t === 'joined') {
        answered();
        rejoined = true;
        session = { code: m.code, token: m.token };
        write(SESSION, session);
        // Keep the address on the current game, so a refresh never reopens an old one.
        history.replaceState(null, '', location.pathname + '?room=' + m.code);
        error = '';
      } else if (m.t === 'state') {
        // A new version was released: load it. The game carries on where it was.
        if (build && m.build !== build) return location.reload();
        build = m.build;
        offset = m.now - Date.now();
        state = m;
        rememberFamily();
        rememberQuestions();
        // Got further than the server heard about while the connection was down.
        if (rejoined && m.phase === 'playing' && play.round === playKey() && play.at > m.at) { m.at = play.at; send({ t: 'at', at: play.at }); }
        render();
        // Anything typed while the connection was down goes up now.
        if (rejoined && m.phase === 'playing' && play.draft.some((t) => t)) sendAnswers();
        rejoined = false;
      } else if (m.t === 'ideas') {
        // Ten new cards from Small-E, for the host to choose from.
        clearTimeout(peekTimer);
        if (peek) { Object.assign(peek, { busy: false, cards: m.cards, picked: [], problem: m.problem, note: '' }); render(); }
      } else if (m.t === 'error') {
        answered();
        if (m.gone) leave(false);
        if (m.again) invite(); // the game is still on: straight back to the invitation
        if (m.lost) entry.invited = false; // no such game: let them type another code
        if (m.taken && state) extra.problem = m.msg; // adding somebody in the waiting room
        else error = m.msg;
        if (m.taken && !state) pickNickname(m.taken);
        render();
      }
    };
    sock.onclose = () => {
      if (ws !== sock) return;
      banner.hidden = !session && !pending;
      clearTimeout(retryTimer);
      retryTimer = setTimeout(connect, 1500);
    };
  }

  function reconnect() {
    const old = ws;
    ws = null;
    if (old) old.close();
    connect();
  }

  // Somebody else has the name. Theirs to change if it is their own; a team-mate goes back in the box.
  function pickNickname(name) {
    const same = (n) => n.trim().replace(/\s+/g, ' ').toLowerCase() === name.toLowerCase();
    if (same(entry.name)) { entry.taken = true; return; }
    const i = entry.mates.findIndex((x) => same(x.name));
    if (i < 0) return;
    const [mate] = entry.mates.splice(i, 1);
    Object.assign(entry, { mate: mate.name, mateChild: mate.child, mateAge: mate.age });
  }

  // Joining or creating: keep trying until the server answers, on a new connection if need be.
  function ask(msg) {
    if (pending) return;
    pending = msg;
    tries = 0;
    error = '';
    render();
    if (ws && ws.readyState === 1) request(msg);
    else {
      replyTimer = setTimeout(noReply, 4000);
      if (!ws || ws.readyState > 1) reconnect();
    }
  }
  function request(msg) {
    clearTimeout(replyTimer);
    send(msg);
    replyTimer = setTimeout(noReply, 4000);
  }
  function noReply() {
    tries += 1;
    if (tries < 4) {
      replyTimer = setTimeout(noReply, 4000);
      return reconnect();
    }
    answered();
    error = 'Couldn\'t reach the game. Check your internet connection, then tap again.';
    render();
  }
  function answered() {
    clearTimeout(replyTimer);
    pending = null;
  }

  // iPhones quietly drop the connection when you switch to Messages and back.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (!state) checkVersion(); // an opening screen left open picks up a new release
    if (!pending && (!ws || ws.readyState !== 1 || Date.now() - hiddenAt > 3000)) reconnect();
  });

  // A page left behind in the browser's memory must not look as if it is still playing.
  window.addEventListener('pagehide', () => {
    clearTimeout(retryTimer);
    const old = ws;
    ws = null;
    if (old) old.close();
  });
  window.addEventListener('pageshow', (ev) => { if (ev.persisted && !ws) connect(); });

  function leave(reload) {
    session = null;
    state = null;
    viewKey = '';
    confirming = false;
    seen = null;
    news = '';
    entry.step = '';
    write(SESSION, null);
    if (reload) location.href = location.pathname;
  }

  // ---------- Small-E, the cheeky host ----------

  const names = (ids) => {
    const n = ids.map(nameOf);
    return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1];
  };


  function face(mood) {
    return '<span aria-hidden="true" class="face ' + mood + '"></span>';
  }

  function quip(kind, who, step) {
    const { line, mood } = SmallEShow.say(kind, state, who, step);
    return '<div class="quip">' + face(mood) + '<p><b>Small-E</b>' + esc(line) + '</p></div>';
  }

  // A question with two or three gaps gets a box for each; the answer is kept as "first + second".
  const gapsIn = (q) => (q.match(/_{4,}/g) || []).length;
  const twoGaps = (q) => gapsIn(q) > 1;
  const BOXES = '#cur,#cur2,#cur3';
  // The whole sentence, with the player's words picked out.
  const whole = (q, text) => {
    const everyone = state.players.flatMap((p) => [p.name, ...p.mates]);
    return Sentence.sentence(q, text, everyone).map((p) => (p.answer ? `<b class="ans">${esc(p.text)}</b>` : esc(p.text))).join('');
  };
  // One part for each gap; anything left over stays with the last.
  const halves = (text, n = 2) => {
    const bits = text ? text.split(' + ') : [];
    return Array.from({ length: n }, (_, i) => (i < n - 1 ? bits[i] || '' : bits.slice(i).join(' + ')));
  };

  // ---------- screens ----------

  function chips() {
    return state.players.map((p) => {
      const cls = [p.id === state.you ? 'you' : '', p.connected || p.left ? '' : 'off', p.done && state.phase === 'playing' ? 'done' : ''].join(' ');
      return `<li class="${cls}" style="background:${colourOf(p.id)}">${esc(p.label)}${p.id === state.hostId ? ' ★' : ''}${p.robot || p.left ? ' 🤖' : ''}${p.id === state.you ? ' (you)' : ''}${state.phase === 'playing' && !p.done ? ` ${p.answered}/${p.of}` : ''}</li>`;
    }).join('');
  }

  // What is typed lives here, so redrawing the screen never loses it.
  // Adults say only that; a child under 16 gives an age, so the game knows who is young.
  const childAge = (age) => (Number(age) >= 1 && Number(age) < 16 ? String(Number(age)) : '');
  const person = (m) => ({ name: m.name, child: 'child' in m ? !!m.child : !!childAge(m.age), age: childAge(m.age) });
  const nameKey = (name) => name.trim().replace(/\s+/g, ' ').slice(0, 20).toLowerCase();
  const saved = read(NAME);
  const entry = {
    step: '', // '', 'join' or 'create'
    name: (saved && saved.name) || (typeof saved === 'string' ? saved : ''),
    child: !!saved && typeof saved === "object" && person(saved).child,
    age: saved ? childAge(saved.age) : '',
    mates: (saved && Array.isArray(saved.mates)) ? saved.mates.map(person) : [],
    mate: '',
    mateChild: false,
    mateAge: '',
    code: roomFromUrl(),
    invited: false // came by a link, so there is only a name and a team to give
  };
  function invite() {
    if (!/^[A-Z]{4}$/.test(roomFromUrl())) return;
    Object.assign(entry, { code: roomFromUrl(), invited: true, step: 'join' });
  }
  if (!session) invite();
  const extra = { child: false, age: '', problem: '' }; // somebody being added in the waiting room
  const forms = { you: [entry, 'child', 'age'], mate: [entry, 'mateChild', 'mateAge'], extra: [extra, 'child', 'age'] };
  const remember = () => write(NAME, { name: entry.name, child: entry.child, age: entry.age, mates: entry.mates });
  const ageOf = (m) => (m.child ? m.age : '');
  // Fingerprints of the questions this device has played, so another night starts with new ones.
  const SEEN = 'fvf-seen';
  let seenMarks = read(SEEN) || [];
  function rememberQuestions() {
    if (!state || state.phase !== 'review' || !state.marks || state.marks.every((x) => seenMarks.includes(x))) return;
    seenMarks = [...new Set([...seenMarks, ...state.marks])].slice(-600);
    write(SEEN, seenMarks);
  }
  const whoAmI = () => ({ soloAdult: !entry.child && !entry.mates.length, seen: seenMarks, name: entry.name.trim(), age: ageOf(entry), mates: entry.mates.map((m) => ({ name: m.name, age: ageOf(m) })) });

  // Adult or Child, and the age if it is a child.
  function grownPick(form, whose) {
    const [data, child] = forms[form];
    const btn = (value, word) => `<button class="ghost" data-act="grown" data-form="${form}" data-child="${value ? 1 : ''}" aria-pressed="${data[child] === value}">${word}</button>`;
    return `
        <div class="grown" role="group" aria-label="${esc(whose)}: adult or child">${btn(false, 'Adult')}${btn(true, form === 'you' ? 'Child' : 'Child under 16')}</div>
        ${data[child] && form !== 'you' ? agePick(form, whose, 'How old?') : ''}`;
  }
  function agePick(form, whose, words) {
    const [data, , age] = forms[form];
    return `<label class="agepick">${words} <select data-age="${form}" aria-label="${esc(whose)}: age">
          <option value="">Choose…</option>${Array.from({ length: 13 }, (_, i) => option(i + 3, i + 3, data[age])).join('')}</select></label>`;
  }

  // The release number and when it went live, in UK time.
  let version = null;
  function releaseLine() {
    if (!version) return '';
    if (!version.number) return '<p class="release">Test version</p>';
    const when = new Date(version.at).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    return `<p class="release">Release ${version.number} · ${esc(when)}</p>`;
  }
  function checkVersion() {
    fetch('/version').then((r) => r.json()).then((v) => {
      const stale = version && version.build !== v.build;
      version = v;
      if (state) return;
      const untouched = !entry.mate && entry.name === ((read(NAME) || {}).name || '');
      if (stale && untouched && !pending) return location.reload();
      const old = app.querySelector('.release');
      const box = app.querySelector('.entry');
      if (old) old.outerHTML = releaseLine(); else if (box) box.insertAdjacentHTML('beforeend', releaseLine());
    }).catch(() => {});
  }

  // A different opening line each time, remembered so that none repeats until all have been seen.
  const WELCOMES = 'fvf-welcomes';
  let heard = read(WELCOMES);
  function nextGreeting() {
    const { line, seen } = SmallEShow.nextWelcome(heard);
    heard = seen;
    write(WELCOMES, seen);
    return line;
  }
  let greeting = nextGreeting();
  function home() {
    const locked = pending ? ' disabled' : '';
    const status = pending ? (pending.t === 'join' ? 'Joining…' : 'Creating…') : '';
    if (!entry.step) return `
      <h1><img src="marquee.webp?v=funvsfam" alt="Fun Vs Fam" width="1536" height="1024"></h1>
      <p class="strap">You know these people. Use it against them.</p>
      <section class="entry" aria-label="Play Fun Vs Fam">
        <button class="host" data-act="quip" title="Tap for another joke" aria-live="polite">${esc(greeting)}</button>
        <input type="text" id="name" data-entry="name" maxlength="20" autocomplete="off" autocorrect="off"
          spellcheck="false" autocapitalize="words" enterkeyhint="done" aria-label="Your name"
          value="${esc(entry.name)}" placeholder="Your name">
        ${saved && saved.name && entry.name === saved.name ? `<button class="notme" data-act="notMe">Not ${esc(entry.name)}? Tap to clear</button>` : ''}
        <div class="whoami">${grownPick('you', 'You')}</div>
        ${error ? `<p role="alert" class="error">${esc(error)}</p>` : ''}
        <div class="doors">
          <button data-act="toJoin"><span>Join a game</span></button>
          <button data-act="toCreate"><span>Create a game</span></button>
        </div>
        ${releaseLine()}
      </section>`;
    // The next screen: the room code, a child's age, and anyone sharing the device.
    const joining = entry.step === 'join';
    const invited = joining && entry.invited;
    const sharing = 'Sharing this phone? Add them below. If not, just tap ';
    return `
      ${guide(invited ? 'You\'re invited! Tell me your name, add anyone sharing this phone, and you\'re in.' : joining
        ? `${cleanCode(entry.code).length === 4 ? 'Your room code\'s in.' : 'Type the four letters from your host.'} ${sharing}Join the game.`
        : `${sharing}Create the game, then invite everyone.`)}
      <section class="card enter">
        <h2>${invited ? `Join game ${esc(entry.code)}` : joining ? 'Join a game' : 'Create a game'}</h2>
        ${entry.taken || invited ? `${error ? `<p role="alert" class="error">${esc(error)}</p>` : ''}
        <label for="name">${entry.taken ? 'Your nickname' : 'Your name'}</label>
        <input type="text" id="name" data-entry="name" maxlength="20" autocomplete="off" autocorrect="off"
          spellcheck="false" autocapitalize="words" enterkeyhint="done" value="${esc(entry.name)}" placeholder="${entry.taken ? 'Your nickname' : 'Your name'}">` : ''}
        ${invited ? grownPick('you', 'You') : ''}
        ${joining && !invited ? `<label for="code">Room code</label>
        <input type="text" id="code" data-entry="code" maxlength="200" autocomplete="off" autocorrect="off"
          spellcheck="false" autocapitalize="characters" enterkeyhint="done" value="${esc(entry.code)}" placeholder="ABCD"${locked}>` : ''}
        ${entry.child ? agePick('you', 'You', `How old are you${entry.name.trim() ? ', ' + esc(entry.name.trim()) : ''}?`) : ''}
        <h3>Anyone else on your team?</h3>
        <p class="muted hint">Sharing this device? Tap “Add to my team” for each extra player.</p>
        ${entry.mates.length ? `<ul class="mates">${entry.mates.map((m, i) => `
          <li>${esc(m.name)}${m.child ? ', ' + esc(m.age) : ''} <button class="ghost" data-act="dropMate" data-i="${i}" aria-label="Remove ${esc(m.name)}">✕</button></li>`).join('')}</ul>` : ''}
        ${entry.mates.length < 5 ? `<div class="teamadd">
          <input type="text" id="mate" data-entry="mate" maxlength="20" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="words" aria-label="Team-mate's name" value="${esc(entry.mate)}" placeholder="Their name">
          ${grownPick('mate', 'Team-mate')}
          <button class="ghost" data-act="keepMate">Add to my team</button>
        </div>` : ''}
        ${error && !entry.taken && !invited ? `<p role="alert" class="error">${esc(error)}</p>` : ''}
        <p class="muted hint">The owner records join times and duration for 30 days. Solo adult entries also include your nickname and an approximate town from your IP. No IP is saved in the report.</p>
        <button class="yellow gap" data-act="${joining ? 'join' : 'create'}"${locked}>${status || (joining ? 'Join the game' : 'Create the game')}</button>
        <button class="ghost" data-act="toHome"${locked}>${invited ? 'Not this game? Go to the start' : 'Back'}</button>
      </section>`;
  }

  // After every round, and at the end, each player is asked for a question for the next one, or can pass.
  const upNext = () => (state.phase === 'scores' ? 'next round' : 'next game');
  const mineToAdd = { text: '', by: '', problem: '' };
  function questionCard() {
    const team = [me().name, ...me().mates];
    if (!team.includes(mineToAdd.by)) mineToAdd.by = team[0];
    const mine = state.myAdded;
    const choice = state.questionChoice[state.you];
    const list = mine.length ? `<ul class="given">${mine.map((g) => `<li>${esc(g.text)} <span class="muted">· ${esc(g.by)}</span></li>`).join('')}</ul>` : '';
    if (choice === 'asked') {
      return `
      <div class="card gift">
        <h2>Add a question for the ${upNext()}!</h2>
        <p class="muted">Make up something funny for everyone to answer.</p>
        <button class="green" data-act="wantQuestion">Yes, I've got one</button>
        <button class="ghost" data-act="noQuestion">Pass</button>
      </div>`;
    }
    if (choice !== 'writing') {
      return `
      <div class="card gift">
        <h2>${mine.length ? 'Your question is in!' : 'You passed'}</h2>
        ${mine.length ? `<p class="muted">It'll be asked in the ${upNext()}. Keep it secret.</p>${list}` : ''}
        <button class="ghost" data-act="wantQuestion">${mine.length ? 'Add another' : 'Changed your mind? Add one'}</button>
      </div>`;
    }
    return `
      <div class="card gift">
        <h2>Your question for the ${upNext()}</h2>
        <p class="muted">Nobody sees it until it's asked. Tap Add a gap to leave a blank to fill in.</p>
        <label for="gtext">Your question</label>
        <textarea id="gtext" data-gift="text" rows="2" maxlength="140" placeholder="Something Grandad keeps in his shed">${esc(mineToAdd.text)}</textarea>
        <button class="ghost" data-act="addGap">Add a gap ____</button>
        ${team.length > 1 ? `<label for="gby">Who wrote it?</label>
        <select id="gby" data-gift="by">${team.map((n) => option(esc(n), esc(n), esc(mineToAdd.by))).join('')}</select>` : ''}
        <p role="alert" class="error" id="gproblem"${mineToAdd.problem ? '' : ' hidden'}>${esc(mineToAdd.problem)}</p>
        <button class="green" data-act="addQuestion">Add question</button>
        <button class="ghost" data-act="noQuestion">Cancel</button>
        ${list}
        <p class="muted hint">The game's owner can see what you add and who wrote it.</p>
      </div>`;
  }

  // The host can see who is still deciding before starting the next game.
  const deciding = () => people().filter((p) => p.connected && p.id !== state.you && ['asked', 'writing'].includes(state.questionChoice[p.id]));
  function questionStatus() {
    const words = { asked: 'Deciding…', writing: '✍️ Writing…', added: '✓ Question in', no: 'Passed' };
    return `
      <div class="card">
        <h2>Questions for the ${upNext()}${state.addedCount ? ` (${state.addedCount})` : ''}</h2>
        <ul class="roster">${people().filter((p) => !p.left).map((p) => `
          <li style="background:${colourOf(p.id)}"><span class="rname">${esc(p.label)}</span>
            <span class="rstate">${p.connected ? words[state.questionChoice[p.id]] : '⚠️ Lost connection'}</span></li>`).join('')}</ul>
      </div>`;
  }

  function option(value, label, current) {
    return `<option value="${value}"${String(value) === String(current) ? ' selected' : ''}>${label}</option>`;
  }

  const credit = (i) => (state.questionBy && state.questionBy[i] ? ' · written by ' + esc(state.questionBy[i]) : '');

  const people = () => state.players.filter((p) => !p.robot);

  // Who everybody is to the youngest player: one tap each, remembered for next time.
  const ROLES = [['mam', 'Mam'], ['dad', 'Dad'], ['sister', 'Sister'], ['brother', 'Brother'], ['nan', 'Nan'], ['grandad', 'Grandad'],
    ['auntie', 'Auntie'], ['uncle', 'Uncle'], ['cousin', 'Cousin'], ['other', 'Somebody else']];
  const roleWord = (r) => (ROLES.find(([k]) => k === r) || [])[1];
  const poss = (n) => n + (/s$/i.test(n) ? "'" : "'s");
  const KNOWN = 'fvf-family';
  let changing = null; // the person whose answer is being changed
  const mine = () => [me().name, ...me().mates];

  // Fill in what this device was told in an earlier game.
  const offered = new Set();
  function rememberFamily() {
    if (!state || state.phase !== 'lobby' || !state.youngest || !onlyFamily()) return;
    const known = (read(KNOWN) || {})[state.youngest.toLowerCase()] || {};
    for (const name of mine()) {
      const role = known[name.toLowerCase()];
      const key = state.code + state.youngest + name;
      if (!role || name === state.youngest || state.roles[name] || offered.has(key)) continue;
      offered.add(key);
      send({ t: 'role', name, role, to: state.youngest });
    }
  }

  function familyCard() {
    if (!onlyFamily()) return ''; // the card game never asks who is who
    const everyone = people().flatMap((p) => [p.name, ...p.mates]);
    if (everyone.length < 2) return '';
    const y = state.youngest;
    const ask = y ? mine().filter((n) => n !== y) : [];
    const who = (n) => (n === me().name ? 'you' : n);
    const chooser = isHost() ? `
        <label for="youngest">Who's the youngest player?</label>
        <select id="youngest" data-youngest>${y ? '' : '<option value="" selected>Choose…</option>'}${everyone.map((n) => option(esc(n), esc(n), esc(y))).join('')}</select>` : '';
    if (!chooser && !ask.length) return '';
    return `
      <div class="card kin">
        <h2>Who's who?</h2>
        ${chooser}
        ${ask.map((n) => {
          const role = state.roles[n];
          if (role && changing !== n) {
            return `<p class="said"><span><strong>${esc(n)}</strong>: ${role === 'other' ? 'not in the list' : `${esc(poss(y))} ${roleWord(role).toLowerCase()}`}</span>
              <button class="ghost" data-act="changeRole" data-name="${esc(n)}">Change</button></p>`;
          }
          return `<p class="ask">Who ${n === me().name ? 'are' : 'is'} <strong>${esc(who(n))}</strong> to <strong>${esc(y)}</strong>?</p>
            <div class="rolepick">${ROLES.map(([k, word]) => `<button class="ghost" data-act="role" data-name="${esc(n)}" data-role="${k}">${word}</button>`).join('')}</div>`;
        }).join('')}
      </div>`;
  }

  // "Lydia's dad", under a name in the list.
  function kinOf(p) {
    if (!state.youngest || p.robot) return '';
    const words = [p.name, ...p.mates].map((n) => {
      const role = state.roles[n];
      const word = n === state.youngest ? 'the youngest' : role && role !== 'other' ? `${poss(state.youngest)} ${roleWord(role).toLowerCase()}` : '';
      return word && (p.mates.length ? `${n}: ${word}` : word);
    }).filter(Boolean);
    return words.length ? `<small>${esc(words.join(' · '))}</small>` : '';
  }

  // Who is in, one row each, in joining order. New arrivals pop in and are announced.
  function roster() {
    const fresh = seen ? people().filter((p) => !seen.has(p.id)) : [];
    if (fresh.length) news = names(fresh.map((p) => p.id)) + (fresh.length > 1 ? ' are in!' : ' is in!');
    seen = new Set(people().map((p) => p.id));
    return `
      <p class="news" role="status">${esc(news)}</p>
      <ol class="roster">${state.players.map((p) => `
        <li class="${fresh.includes(p) ? 'new' : ''}${p.connected ? '' : ' lost'}" style="background:${colourOf(p.id)}">
          <span class="rname">${esc(p.label)}${p.id === state.you ? ' (you)' : ''}${kinOf(p)}</span>
          <span class="rstate">${p.robot ? '🤖 Playing' : !p.connected ? '⚠️ Lost connection' : p.id === state.hostId ? `★ Host${p.admin ? ' and admin' : ''}` : p.admin ? '✓ Admin' : '✓ In'}</span>
          ${isHost() && !p.robot && p.id !== state.you && !p.admin ? `<button class="ghost" data-act="kick" data-id="${p.id}" aria-label="Remove ${esc(p.label)}">✕</button>` : ''}
        </li>`).join('')}</ol>`;
  }

  // The host checks the list before anything starts.
  function startPanel() {
    const all = people();
    const lost = all.filter((p) => !p.connected);
    if (!confirming) return '<button class="green" data-act="start">Everyone\'s here</button>';
    return `
      <div class="card confirm" id="confirm">
        <h2>Is everyone in?</h2>
        <p>${all.length} ${all.length === 1 ? 'device' : 'devices'}: <strong>${esc(names(all.map((p) => p.id)))}</strong></p>
        ${lost.length ? `<p class="error">${esc(names(lost.map((p) => p.id)))} lost connection. Ask them to open the game again.</p>` : ''}
        <button class="green" data-act="go">Yes, start the game</button>
        <button class="ghost gap" data-act="wait">No, keep waiting</button>
      </div>`;
  }

  const on = (pack) => state.settings.packs.includes(pack);
  const onlyFamily = () => state.settings.packs.join() === 'family';
  const rudeNote = () => (on('x') ? '<p class="votehint">🔥 X-rated is on: filthy and sweary. Over-18s only.</p>'
    : on('adult') ? '<p class="votehint">🔞 Adults is on: rude questions. Over-18s only.</p>' : '');

  // A choice of packs of questions and cards: one at a time.
  const PACKS = [['kids', '😜 Cheeky', 'For everyone, kids included'], ['adult', '🔞 Adults', 'Rude, boozy and full of innuendo'],
    ['x', '🔥 X-rated', 'Filthy and sweary. Nobody gets named'], ['family', '🏠 Family', 'The original questions, for relatives']];
  const packsCard = () => `
      <div class="card">
        <h2>What's in the game?</h2>
        <div class="packs" role="radiogroup" aria-label="Pack">${PACKS.map(([k, name, about]) => `
          <button class="pack" role="radio" data-act="pack" data-pack="${k}" aria-checked="${on(k)}"${state.childIn && ['adult', 'x'].includes(k) ? ' disabled' : ''}>
            <span><strong>${name}</strong><small>${about}</small></span><i aria-hidden="true"></i></button>`).join('')}</div>
        <p class="muted hint" id="packnote">${state.childIn ? 'Adults and X-rated are locked while a child is playing.' : 'One pack at a time. Tap another to change.'}</p>
      </div>`;

  // A question as the host sees it before the game: the names go in when it is asked.
  const blanks = (q) => esc(q).replace(/\{name\}/g, '<span class="slot">a player</span>').replace(/\{other\}/g, '<span class="slot">another player</span>')
    .replace(/\{(\w+)\}/g, '<span class="slot">$1</span>').replace(/_{4,}/g, '<span class="blank"></span>');

  // The host looks through the cards coming up, bins any, and has Small-E write new ones.
  function deck() {
    const cards = state.lineup || [];
    const c = cards[peek.i];
    const about = !c ? '' : c.finale ? 'The finale: double points' : c.ai ? 'Small-E wrote this one' : c.score === null ? 'Not played yet' : `Score ${c.score} out of 100`;
    const pile = !state.drawn ? '<div class="card center"><p class="muted">Shuffling…</p></div>' : c ? `
      <div class="card">
        ${(() => { const s = SmallEShow.challenge(c.show); return `<p class="badge"><span aria-hidden="true">${s.icon}</span> ${s.name}</p>`; })()}
        <p class="muted hint">Card ${peek.i + 1} of ${cards.length} · ${about}</p>
        <div class="swipe" id="swipe"><p>${blanks(c.text)}</p></div>
        <div class="two">
          <button class="ghost" data-act="keepCard">← Keep</button>
          <button class="pink" data-act="binCard">Bin it →</button>
        </div>
        <p class="muted hint gap">Swipe left to keep it, or right to bin it. A binned card never comes back in this room, and another takes its place.</p>
      </div>` : `
      <div class="card center">
        <h2>That's all ${cards.length}</h2>
        <p class="muted">These are the questions for this game, unless somebody scraps one.</p>
        <button class="ghost gap" data-act="againDeck">Look through them again</button>
        <button class="ghost gap" data-act="reDeal">Deal a whole new lot</button>
      </div>`;
    const ideas = peek.cards.length ? `
        <div class="packs gap">${peek.cards.map((text, i) => `
          <button class="pack" role="checkbox" data-act="pickIdea" data-i="${i}" aria-checked="${peek.picked.includes(i)}">
            <span><strong>${blanks(text)}</strong></span><i aria-hidden="true"></i></button>`).join('')}</div>
        <button class="green gap" data-act="addCards"${peek.picked.length ? '' : ' disabled'}>${peek.picked.length ? `Add ${peek.picked.length} to my game` : 'Tap the ones you like'}</button>` : '';
    const maker = state.canMake ? `
        <p class="muted">Type a key word or two and Small-E writes ten new cards. Add as many as you like.</p>
        <label for="words">Key words</label>
        <input id="words" type="text" maxlength="80" data-peek="words" value="${esc(peek.words)}" placeholder="Camping, the school run, Christmas dinner" autocomplete="off" enterkeyhint="go">
        <button class="pink gap" data-act="makeCards"${peek.busy ? ' disabled' : ''}>${peek.busy ? 'Small-E is writing…' : peek.cards.length ? 'Write ten more' : 'Write ten cards'}</button>
        ${peek.problem ? `<p class="error" role="alert">${esc(peek.problem)}</p>` : ''}
        ${peek.note ? `<p class="muted gap" role="status">${esc(peek.note)}</p>` : ''}
        ${ideas}
        <p class="muted hint gap">Your key words go to Claude, an AI made by Anthropic, to write the cards, so leave out anything private. The game's owner can see the cards you add.</p>`
      : '<p class="muted">Small-E can\'t write new cards yet. The game\'s owner needs to switch it on.</p>';
    return `
      <h1 class="title">Cards coming up</h1>
      <p class="tagline">Only you can see these.</p>
      ${pile}
      <div class="card">
        <h2>Make new cards</h2>${maker}
      </div>
      <button class="green gap" data-act="closeDeck">Back to the waiting room</button>
      <p class="center gap"><a class="quietlink" href="/review" target="_blank" rel="noopener">Owner's ranking and cutting room</a></p>`;
  }

  function lobby() {
    if (peek && isHost()) return deck();
    const s = state.settings;
    const host = isHost();
    const few = state.players.filter(p => p.robot).length === 2 ? '<p class="muted hint gap">Solo practice · Both robots answer and vote at random. Invite someone before starting for normal play.</p>' : state.players.filter((p) => !p.robot).length < 2
      ? '<p class="muted hint gap">Turn on Small-E for solo practice with two opponents.</p>' : '';
    const settings = host ? `
      ${tip('packs')}
      ${packsCard()}
      <button class="ghost gap" data-act="peekDeck">See the cards coming up</button>
      ${tip('settings')}
      <div class="card">
        <h2>Game settings</h2>
        <div class="settings">
          <div><label for="s-rounds">Rounds</label>
            <select id="s-rounds" data-set="rounds">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => option(n, n, s.rounds)).join('')}</select></div>
          <div><label for="s-qs">Questions a round</label>
            <select id="s-qs" data-set="questions">${[3, 5, 8, 10].map((n) => option(n, n, s.questions)).join('')}</select></div>
          <div class="wide"><label for="s-timer">Longest time for each question</label>
            <select id="s-timer" data-set="timer">
              ${[15, 20, 30].map((n) => option(n, n + ' seconds', s.timer)).join('')}${option(0, 'No limit', s.timer)}
            </select></div>
          <label class="check wide"><input type="checkbox" data-set="robot"${s.robot ? ' checked' : ''}> Small-E plays too (two robots when solo)</label>
        </div>
      </div>
      ${tip('start')}
      ${startPanel()}` : `
      <div class="card center"><p class="muted">Waiting for ${esc(hostOnly())} to start the game…</p></div>`;
    return `
      <h1 class="title">Waiting room</h1>
      <p class="tagline">Game ${state.game}. ${isHost() ? 'You\'re hosting.' : `${esc(hostOnly())} is hosting.`}</p>
      ${tip('share') || (tipsOn() ? '' : quip('lobby'))}
      ${rudeNote()}
      <div class="card">
        <div class="roomcode"><small>Share your room code</small>${esc(state.code)}</div>
        <button class="ghost gap" data-act="share">Share the link</button>
      </div>
      ${tip('people')}
      <div class="card">
        <h2>Who's in (${people().length})</h2>
        ${roster()}
        ${state.addedCount ? `<p class="muted hint gap">${state.addedCount} question${state.addedCount === 1 ? '' : 's'} written by players will be asked first.</p>` : ''}
        ${few}
      </div>
      ${state.game > 1 ? hostCard() : ''}
      ${familyCard()}
      ${tip('team')}
      <div class="card">
        <h2>Your team</h2>
        <p class="muted">Forgotten someone? Add them here before the game starts.</p>
        <ul class="mates"><li>${esc(me().name)} (you)</li>${me().mates.map((n) => `
          <li>${esc(n)} <button class="ghost" data-act="removeMate" data-name="${esc(n)}" aria-label="Remove ${esc(n)}">✕</button></li>`).join('')}</ul>
        ${me().mates.length < 5 ? `<div class="teamadd gap">
          ${extra.problem ? `<p role="alert" class="error">${esc(extra.problem)}</p>` : ''}
          <input type="text" id="mate" maxlength="20" autocomplete="off" autocapitalize="words" aria-label="Name of someone on your team" placeholder="Their name">
          ${grownPick('extra', 'Team-mate')}
          <button class="green" data-act="addMate">Add to my team</button>
        </div>` : ''}
      </div>
      ${settings}
`;
  }

  function reveal() {
    return `
      <div class="reveal">
        <h1 class="title">Round ${state.round} of ${state.settings.rounds}</h1>
        ${!state.newHost ? quip(state.round === 1 ? 'signature' : 'countdown') : `<div class="quip">${face('cheer')}<p><b>Small-E</b>${esc(SmallEShow.incharge(state.round + (state.game || 0), hostOnly()))}</p></div>`}
        <div class="count" id="count">3</div>
      </div>`;
  }

  function topbar(sub, right) {
    return `
      <div class="topbar">
        ${face(state.stage === 'nobody' ? 'wave' : 'think')}
        <div class="info">${sub}</div>
        ${right || ''}
      </div>`;
  }

  function rules() {
    const s = state.settings;
    const host = isHost();
    return `
      <h1 class="title">How to play</h1>
      ${quip(on('x') ? 'rules' : 'intro')}
      ${rudeNote()}
      <div class="card">
        <ol class="rules">
          <li><strong>Answer.</strong> ${s.questions} challenges, straight through. Type whatever makes you laugh. Don't wait for anybody.${s.timer ? ` You get ${s.timer} seconds each.` : ''}</li>
          <li><strong>Curtain up.</strong> ${esc(hostOnly())} reads the answers out. Nobody knows who wrote what.</li>
          <li><strong>Vote.</strong> Tap the funniest answer first for 3 points, then your second for 2 and your third for 1. You can't pick your own.</li>
          ${people().length > 2 ? '<li><strong>In the spotlight?</strong> When it\'s about you, you\'re the judge. Your one winner gets 5.</li>' : ''}
          ${state.players.length > 2 ? '<li><strong>Who said that?</strong> Guess who wrote each one. 2 points a time.</li>' : ''}
          <li><strong>Find out who won.</strong> The last one counts double. The scores stay secret until the end.</li>
        </ol>
        <p class="muted gap">${s.rounds} round${s.rounds === 1 ? '' : 's'}. Most points wins.</p>
        ${state.players.filter(p => p.robot).length === 2 ? '<p class="muted">Solo practice · Small-E and Small-E Junior both answer and cast random votes.</p>' : state.players.filter((p) => !p.robot).length < 2 ? '<p class="error">You need at least two players to score each other.</p>' : ''}
      </div>
      ${host
        ? '<button class="green" data-act="next">Everyone\'s ready</button>'
        : `<div class="card center"><p class="muted">Waiting for ${esc(hostOnly())} to start…</p></div>`}`;
  }

  // Five questions, straight through, at your own speed. Nobody waits for anybody until the end.
  // Whoever a question is about does not answer it: they judge it later.
  const mineNow = () => (state.phase === 'playing' ? state.mine : state.live);
  const place = (i) => mineNow().indexOf(i) + 1;
  const showFor = (i) => {
    const who = state.spots && state.spots[i] ? spotName(i) : '';
    return SmallEShow.challenge((state.shows || [])[i], who);
  };
  // The person the question names, not everybody on their device.
  const spotName = (i) => {
    const p = state.players.find((x) => x.id === state.spots[i]);
    if (!p) return '';
    return [p.name, ...p.mates].map((n) => [state.questions[i].indexOf(n), n]).filter(([at]) => at >= 0).sort((x, y) => x[0] - y[0]).map(([, n]) => n)[0] || p.name;
  };
  function playing() {
    const n = mineNow().length;
    const judging = state.live.length - n;
    const i = play.q;
    const head = topbar(`<strong>Round ${state.round} of ${state.settings.rounds}</strong><div class="muted">${i < 0 ? 'All done' : judging ? `You're judging ${judging === 1 ? 'one' : 'two'} later` : 'Make them laugh'}</div>`, i < 0 ? '' : '<div class="timer" id="timer"></div>');
    const others = `
      <div class="card gap">
        <h2>Who's finished</h2>
        <ul class="players" id="chips"></ul>
      </div>
      ${isHost() && i < 0 ? '<button class="ghost gap" data-act="finish">Start without the slow ones</button>' : ''}`;
    if (i < 0) return `
      ${head}
      <div class="card center">
        <h2>That's you done</h2>
        <p>As soon as everyone's finished, ${isHost() ? 'you read' : `${esc(hostOnly())} reads`} them all out.</p>
      </div>
      ${others}`;
    const q = state.questions[i];
    const text = play.draft[i] || '';
    const show = showFor(i);
    const last = place(i) === n;
    return `
      ${head}
      <div id="waitnote" hidden>${nagging()}</div>
      ${!guided.play ? guide('Type whatever makes you laugh, tap Next, and keep going. No waiting.') : ''}
      <div class="card question">
        <p class="badge"><span aria-hidden="true">${show.icon}</span> ${show.name}</p>
        <p class="cue">${place(i)} of ${n}${credit(i)} · <span class="todo">${esc(show.todo)}</span></p><progress value="${place(i)}" max="${n}" aria-label="Question progress"></progress>
        ${i === state.doubleQ ? `<div class="quip">${face('cheer')}<p><b>Small-E</b>Double points. One last chance to disappoint me.</p></div>` : ''}
        <label for="cur">${esc(q)}</label>
        ${twoGaps(q) ? halves(text, gapsIn(q)).map((part, g, all) => `
        <input type="text" id="cur${g ? g + 1 : ''}"${g ? ' class="gap"' : ''} aria-label="${['First', 'Second', 'Third'][g]} gap" maxlength="38" autocomplete="off" autocapitalize="${g ? 'none' : 'sentences'}" spellcheck="false" enterkeyhint="${g < all.length - 1 ? 'next' : 'send'}" value="${esc(part)}" placeholder="${['First', 'Second', 'Third'][g]} gap">`).join('') : `
        <input type="text" id="cur" maxlength="80" autocomplete="off" autocapitalize="sentences" spellcheck="false" enterkeyhint="send" value="${esc(text)}" placeholder="${esc(show.box || 'Your funniest answer')}">`}
        <p class="muted hint" id="space" aria-live="polite"></p>
        <div class="row gap">
          <button class="ghost" data-act="pass">Pass</button>
          <button class="green" data-act="sendIt">${last ? 'Finish' : 'Next'}</button>
        </div>
        <div id="stuck">${stuckBox()}</div>
        <div class="quiet">
          ${state.canScrap ? '<button class="dull" data-act="scrap">Scrap it (one a game)</button>' : ''}
          ${state.questionBy && state.questionBy[i] ? '' : '<button class="dull" data-act="bored">Boring? Tell me quietly</button>'}
        </div>
      </div>
      ${others}`;
  }

  // Nothing to say? Three ideas, but only if asked.
  function stuckBox() {
    if (!state.stuck || state.stuck.q !== play.q) return '<button class="ghost gap" data-act="stuck">I\'m stuck</button>';
    return `<div class="ideas">${state.stuck.ideas.map((t) => `<button class="ghost" data-act="idea" data-text="${esc(t)}">${esc(t.split(' + ').join(' / '))}</button>`).join('')}</div>`;
  }

  // The next question this device has not been through, or -1 when there are none.
  const upNextQ = (from) => { const i = state.mine.find((x) => x >= from); return i === undefined ? -1 : i; };
  function showQuestion(from) {
    play.q = upNextQ(from);
    play.until = state.endsAt && play.q >= 0 ? Date.now() + state.settings.timer * 1000 : 0;
    drawPlaying();
  }
  // Answered, passed or out of time: straight on to the next one.
  function onward() {
    const next = play.q + 1;
    sendAnswers();
    if (!guided.play) doneWithTips('play');
    play.at = next;
    send({ t: 'at', at: next });
    showQuestion(next);
  }

  // Server updates during a question only touch the list, so typing is never interrupted.
  function refreshPlaying() {
    refreshTop();
    const list = document.getElementById('chips');
    if (list) list.innerHTML = chips();
    const box = document.getElementById('stuck');
    if (box && state.stuck && state.stuck.q === play.q && !box.querySelector('.ideas')) box.innerHTML = stuckBox();
    const note = document.getElementById('waitnote');
    if (note) note.hidden = !state.lastOne;
  }

  // Small-E announces anybody who has just left, for a few seconds.
  function goneNote() {
    const g = state.gone;
    if (!g || Date.now() + offset - g.at > 9000) return '';
    return `<div class="quip">${face('cheer')}<p><b>Small-E</b>${esc(SmallEShow.gone(g.n, g.name))}${g.bot ? ` ${esc(g.name)}Bot is taking over.` : ''}</p></div>`;
  }
  // If the host's device has vanished, the admin can take over so nobody is stuck.
  const hostGone = () => me().admin && !isHost() && !(state.players.find((p) => p.id === state.hostId) || {}).connected;
  function refreshTop() {
    for (const [id, html] of [['gone', goneNote()], ['rescue', hostGone()
      ? `<div class="card center"><p>${esc(hostOnly())} has lost connection.</p><button class="green gap" data-act="setHost" data-id="${state.you}">Take over as host</button></div>` : '']]) {
      const box = document.getElementById(id);
      if (box && box.dataset.was !== html) { box.innerHTML = html; box.dataset.was = html; }
    }
  }
  // Small-E's guide to setting up: one bubble at a time, beside the thing it is about. Each device
  // sees it until it has been through once; Help brings it back.
  const TIPS = 'fvf-tips';
  let guided = read(TIPS) || {};
  let tipAt = 0;
  let tipRole = '';
  const tipList = () => (isHost() ? [
    ['share', `${me().admin ? 'You\'re the admin, so you run the show.' : 'You\'re hosting this one.'} First, tap Share the link and send it to everyone.`],
    ['people', 'Everyone appears here as they join. Wrong person? Tap the ✕.'],
    ['packs', 'Pick how rude it gets: one pack at a time. Then have a look at the cards coming up.'],
    ['settings', 'Change the rounds and time here, or leave them. They\'re fine.'],
    ['start', `All in? Tap this and we're off.${me().admin ? ' At the intervals you can pass the hosting on.' : ''}`]
  ] : [
    ['share', `You're in! ${hostOnly()} starts the game when everyone's here.`],
    ['team', 'Someone sharing your phone? Add them here. If not, sit back.']
  ]);
  const tipsOn = () => !guided[isHost() ? 'host' : 'player'];
  function tip(spot) {
    const role = isHost() ? 'host' : 'player';
    if (role !== tipRole) { tipRole = role; tipAt = 0; }
    const list = tipList();
    if (!tipsOn() || !list[tipAt] || list[tipAt][0] !== spot) return '';
    const last = tipAt === list.length - 1;
    return `
      <div class="quip tip" id="tip">${face('wave')}<div><p><b>Step ${tipAt + 1} of ${list.length}</b>${esc(list[tipAt][1])}</p>
        <div class="row"><button class="ghost" data-act="skipTips">${last ? 'Back to the start' : 'Skip'}</button><button class="yellow" data-act="nextTip">${last ? 'Got it' : 'Next'}</button></div></div></div>`;
  }
  function doneWithTips(kind) {
    guided = { ...guided, [kind]: true };
    write(TIPS, guided);
  }
  const showTip = () => { const el = document.getElementById('tip'); if (el) el.scrollIntoView({ block: 'center' }); };
  // A plain word from Small-E about what to do on this screen.
  const guide = (text) => `<div class="quip tip">${face('wave')}<p><b>Small-E</b>${esc(text)}</p></div>`;

  // At the top of every screen in a game: help while setting up, and the way out.
  const wayOut = () => `<div class="wayout">${state.phase === 'lobby' ? '<button class="ghost" data-act="help">Help</button>' : ''}<button class="ghost sound" data-act="sound" aria-pressed="${Sound.on(isHost())}" aria-label="Sound">${Sound.on(isHost()) ? '🔊' : '🔇'}</button><button class="ghost" data-act="leave">Leave, I'm scared</button></div><div id="gone" role="status"></div><div id="rescue"></div>`;

  // Small-E nags the last one in, with a new line every few seconds.
  const nagTurn = () => Math.floor(Date.now() / 5000);
  const nagging = () => `<div class="quip">${face('sulk')}<p><b>Everyone is waiting for you</b><span class="nag">${esc(SmallEShow.hurry(nagTurn()))}</span></p></div>`;

  // At every interval the admin can pass the hosting on.
  function hostCard() {
    const here = people().filter((p) => p.connected && !p.left);
    if (!me().admin || here.length < 2) return '';
    return `
      <div class="card">
        <h2>Who's hosting next?</h2>
        <div class="hosts">${here.map((p) => `
          <button class="ghost" data-act="setHost" data-id="${p.id}" aria-pressed="${p.id === state.hostId}">${esc(p.label)}${p.id === state.you ? ' (me)' : ''}</button>`).join('')}</div>
        <p class="muted hint">Only you can see this. Leave it as it is, or pass it on. You can change it again at the next interval.</p>
      </div>`;
  }

  function drawPlaying() {
    app.innerHTML = wayOut() + playing();
    refreshPlaying();
    tick();
    window.scrollTo(0, 0);
    const cur = document.getElementById('cur');
    if (cur) cur.focus();
  }

  // The host can carry on without somebody who has wandered off.
  const stragglers = () => state.waiting.filter((id) => id !== state.you).map((id) => `
      <button class="ghost gap" data-act="skip" data-id="${id}">Carry on without ${esc(nameOf(id))}</button>`).join('');

  // The funniest answer on every screen, a pause, then who wrote it.
  const PAUSE = 2;
  function winner() {
    const gone = (Date.now() + offset - state.wonAt) / 1000;
    const after = (s) => `style="animation-delay:${(s - gone).toFixed(2)}s"`;
    if (state.mode === 'guess') return unmasking(after);
    const several = state.winners.length > 1;
    const turn = state.showSeed + (state.round - 1) * state.settings.questions + state.q;
    return `
      <div class="crown">
        <div class="beam" aria-hidden="true"></div>
        <div class="confetti" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${((i % 6) * 0.15 + PAUSE - gone).toFixed(2)}s"></i>`).join('')}</div>
        <p class="cue">${several ? 'It\'s a tie' : state.judge ? `${esc(spotName(state.q))}'s winner` : 'Most points from everyone\'s votes'}${state.double ? ' · double points' : ''}</p>
        ${state.winners.map((w) => `
        <div class="atext">${whole(state.questions[state.q], w.text)}</div>
        <p class="author later" ${after(PAUSE)}>${esc(w.by.join(' and '))}!</p>`).join('')}
        <div class="later" ${after(PAUSE + 0.8)}><div class="quip">${face('cheer')}<p><b>Small-E</b>${esc(SmallEShow.crowned(turn, state.winners.every((w) => w.robot)))}</p></div></div>
      </div>`;
  }

  // Who Said That?: every answer again, each with whoever wrote it, one after another.
  function unmasking(after) {
    const turn = state.showSeed + state.q;
    const mine = state.cards.filter((c) => !c.mine).length;
    return `
      <div class="crown masks">
        <div class="beam" aria-hidden="true"></div>
        <p class="cue">🤔 Who Said That?${state.double ? ' · double points' : ''}</p>
        <ul class="unmask">${state.unmasked.map((c, i) => `
          <li><span class="atext">${esc(c.text)}</span><b class="later" ${after(0.8 + i * 0.7)}>${esc(c.by.join(' and '))}</b></li>`).join('')}</ul>
        <div class="later" ${after(1.2 + state.unmasked.length * 0.7)}>
          <p class="right">You got ${state.myRight} of ${mine}.</p>
          <div class="quip">${face('cheer')}<p><b>Small-E</b>${esc(SmallEShow.sleuth(turn, state.sleuths.join(' and ')))}</p></div>
        </div>
      </div>`;
  }

  // Tap who you think wrote each one.
  function guessing() {
    const mine = state.myGuesses || {};
    const left = state.need - Object.keys(mine).length;
    return `
      <div class="quip shout">${face(left ? 'think' : 'wave')}<p role="status"><b>Small-E</b><strong>${left ? 'Who wrote it?' : 'Got it!'}</strong></p></div>
      <p class="votehint">Tap a name under each answer. ${state.double ? 4 : 2} points for every one you get right.</p>
      <div class="cards">${state.cards.map((c, i) => `
        <div class="acard guess"><span class="atext">${esc(c.text)}</span>${c.mine ? '<span class="tag">Yours</span>' : `
          <div class="suspects" role="group" aria-label="Who wrote it?">${state.writers.map((w) => `
            <button class="ghost" data-act="guess" data-i="${i}" data-id="${w.id}" aria-pressed="${mine[i] === w.id}">${esc(w.name)}</button>`).join('')}</div>`}</div>`).join('')}</div>`;
  }

  let curtain = ''; // the answer the curtains last opened on, so they only open once
  function review() {
    const host = isHost();
    const cards = state.cards;
    const last = state.q === state.live[state.live.length - 1];
    const where = `Question ${place(state.q)} of ${state.live.length}`;
    const hostName = esc(hostOnly());
    const show = showFor(state.q);
    const judge = state.judge ? esc(spotName(state.q)) : '';
    const imJudge = state.judge === state.you;
    const badge = `<div class="badge"><span aria-hidden="true">${show.icon}</span> ${show.name}</div>`;
    let head = topbar(`${badge}<strong>${esc(state.questions[state.q])}</strong><div class="muted">${where}${credit(state.q)}${state.double ? ' · double points' : ''}</div>`);
    const onward = !last ? 'Next question' : state.round >= state.settings.rounds ? 'Show the final leaderboard' : 'Carry on';
    let body;
    let button;
    let waiting;

    if (state.stage === 'reveal') {
      // One whole sentence at a time, for the host to read out.
      const left = cards.length - state.revealed;
      const now = cards[state.revealed - 1];
      head = topbar(`${badge}<strong>${host ? 'Read this out loud' : `${hostName} is reading the answers out`}</strong><div class="muted">${where}${host ? '. Everyone can see it too' : ''}</div>`);
      const spot = [state.showSeed, state.round, state.q, state.revealed].join(':');
      const opening = spot !== curtain;
      curtain = spot;
      const line = state.revealed === 1 ? `<div class="quip">${face('cheer')}<p><b>Small-E</b>${esc(show.line(state.showSeed + state.q))}</p></div>` : quip('turning');
      body = `<div class="acard big theatre"><p class="cue">Answer ${state.revealed} of ${cards.length}</p><div class="atext">${whole(state.questions[state.q], now.text)}</div>
          ${opening ? '<div class="drapes" aria-hidden="true"><i></i><i></i></div>' : ''}</div>
        ${line}`;
      button = left ? 'Next answer' : !state.canVote ? onward : state.mode === 'guess' ? 'Guess who wrote them' : judge ? (imJudge ? 'Pick your winner' : `Over to ${spotName(state.q)}`) : 'Vote for the funniest';
      waiting = left ? '' : imJudge ? 'You\'re the judge. Get ready.' : 'Get ready.';
    } else if (state.stage === 'vote' && state.mode === 'guess') {
      const voted = Object.keys(state.myGuesses || {}).length >= state.need;
      return head + guessing() + (state.lastOne ? nagging() : voted ? `<p class="votehint">Waiting for ${esc(names(state.waiting))}…</p>` : '') + (host && voted ? stragglers() : '');
    } else if (state.stage === 'vote' && judge && !imJudge) {
      // One person decides. Everybody else can only watch.
      return `${head}
        <div class="quip shout">${face('think')}<p role="status"><b>Small-E</b><strong>${judge} is deciding</strong></p></div>
        <div class="cards">${cards.map((c) => `<div class="acard watch"><span class="atext">${whole(state.questions[state.q], c.text)}</span>${c.mine ? '<span class="tag">Yours</span>' : ''}</div>`).join('')}</div>
        ${host ? stragglers() : ''}`;
    } else if (state.stage === 'vote') {
      const picks = state.myPicks || [];
      const voted = picks.length >= state.need;
      const ask = judge ? 'Pick your winner!' : state.need === 1 ? 'Tap the funniest!' : ['Tap the funniest!', 'Now your second!', 'And your third!'][picks.length];
      const medal = judge ? ['Your winner'] : ['1st', '2nd', '3rd'];
      const worth = (n) => { const p = (judge ? 5 : 3 - n) * (state.double ? 2 : 1); return `${p} point${p === 1 ? '' : 's'}`; };
      // What to do and what each tap is worth, filling in as they go.
      const steps = `<ol class="steps" aria-label="Your votes">${medal.slice(0, state.need).map((m, n) => `
        <li class="${n < picks.length ? 'given' : n === picks.length ? 'now' : ''}"><b>${m}</b><span>${n < picks.length ? '✓ ' : ''}${worth(n)}</span></li>`).join('')}</ol>`;
      body = `
        <div class="quip shout">${face(voted ? 'wave' : 'cheer')}<p role="status"><b>Small-E</b><strong>${voted ? 'Got it!' : ask}</strong></p></div>
        ${steps}
        <div class="cards">${cards.map((c, i) => {
          const at = picks.indexOf(i);
          return `
          <button class="acard pick${at >= 0 ? ' chosen' : ''}" data-act="vote" data-i="${i}" aria-pressed="${at >= 0}"${c.mine || (voted && at < 0) ? ' disabled' : ''}>
            <span class="atext">${whole(state.questions[state.q], c.text)}</span>${c.mine ? '<span class="tag">Yours: you can\'t pick it</span>' : at >= 0 ? `<span class="tag place">${medal[at]} · ${worth(at)}</span>` : voted ? '' : `<span class="give">Tap to give ${worth(picks.length)}</span>`}</button>`;
        }).join('')}</div>
        ${picks.length && !voted ? '<p class="votehint">Tap one again to take it back.</p>' : ''}
        ${state.lastOne ? nagging() : voted ? `<p class="votehint">Waiting for ${esc(names(state.waiting))}…</p>` : ''}
        ${host && voted ? stragglers() : ''}`;
      return head + body;
    } else if (state.stage === 'winner') {
      head = '';
      body = winner();
      button = onward;
    } else {
      body = quip('nobody') + '<div class="card center"><p class="muted">Nobody answered this one.</p></div>';
      button = onward;
      waiting = `Waiting for ${hostName}…`;
    }

    return `
      ${head}
      ${body}
      ${host
        ? `<button class="pink gap" data-act="next">${button}</button>`
        : waiting ? `<p class="votehint">${waiting}</p>` : ''}`;
  }

  // The leader goes at the top. Everyone keeps their own colour.
  function board() {
    const ranked = [...new Set(state.players.map((p) => p.score))].sort((x, y) => y - x);
    const place = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
    return `<ul class="board">${state.players.slice().sort((x, y) => y.score - x.score).map((p) => {
      const pos = ranked.indexOf(p.score) + 1;
      const lead = pos === 1 && p.score > 0;
      return `
      <li class="${lead ? 'first' : ''}" style="background:${colourOf(p.id)}">
        <span class="place">${lead ? '👑' : place(pos)}</span>
        <span class="name">${esc(p.label)}${p.id === state.you ? ' (you)' : ''}${p.left ? ` <small>${esc(p.name)} ran away</small>` : ''}</span>
        <span class="total">${p.score}</span>
      </li>`;
    }).join('')}</ul>`;
  }

  function scores() {
    return `
      <h1 class="title">${state.round === state.settings.rounds - 1 ? 'Last round next' : `Round ${state.round} done`}</h1>
      ${quip('scores')}
      <p class="tagline">Who's winning? You'll find out at the end.</p>
      ${hostCard()}
      ${questionCard()}
      ${isHost()
        ? questionStatus() + '<button class="green" data-act="again">Next round</button>'
        : `<div class="card center"><p class="muted">Waiting for ${esc(hostOnly())} to start the next round…</p></div>`}`;
  }

  // The golden microphone, for the champion.
  const MIC = `<svg class="mic" viewBox="0 0 120 150" role="img" aria-label="The golden microphone"><defs><linearGradient id="gold" x1="0" x2="1"><stop offset="0" stop-color="#a8660c"/><stop offset=".35" stop-color="#ffe9a0"/><stop offset=".65" stop-color="#ffc93c"/><stop offset="1" stop-color="#9a5a08"/></linearGradient></defs>
    <g fill="url(#gold)" stroke="#5e3103" stroke-width="3"><path d="M49 66h22l-6 58H55z"/><rect x="43" y="57" width="34" height="12" rx="4"/><circle cx="60" cy="33" r="26"/><rect x="28" y="124" width="64" height="16" rx="5"/></g>
    <g fill="none" stroke="#8a5208" stroke-width="2.5" opacity=".7"><path d="M36 24c14 7 34 7 48 0M34 34c16 8 36 8 52 0M38 45c13 6 31 6 44 0M60 8v50M47 11c-5 15-5 31 0 45M73 11c5 15 5 31 0 45"/></g></svg>`;

  // The ending, one step at a time: the leaderboard, the best jokes, then the awards.
  function results() {
    const wait = (words) => `<p class="votehint">${words}</p>`;
    const hostName = esc(hostOnly());
    if (state.finale === 'jokes') {
      return `
        <h1 class="title">Top ${state.jokes.length > 1 ? state.jokes.length + ' jokes' : 'joke'}</h1>
        ${quip('jokes')}
        ${state.jokes.length ? `<ol class="jokes">${state.jokes.map((j, i) => `
          <li class="acard${i ? '' : ' win'}">
            <span class="rank">${i ? i + 1 : '🏆'}</span>
            <div><div class="atext">${whole(j.question, j.text)}</div>
            <p class="by">${esc(j.names)}</p></div>
          </li>`).join('')}</ol>` : '<div class="card center"><p class="muted">Nobody laughed all game. Tough crowd.</p></div>'}
        <details class="card" id="whosaid"${whoSaidOpen ? ' open' : ''}>
          <summary>Who said what: every answer</summary>
          ${state.whoSaid.map((q) => `<h3>${esc(q.question)}</h3><ul>${q.cards.map((c) => `
            <li>${whole(q.question, c.text)} <span class="muted">${c.by.map(esc).join(' and ')}</span></li>`).join('')}</ul>`).join('')}
        </details>
        ${isHost() ? '<button class="pink gap" data-act="next">Show the awards</button>' : wait(`Waiting for ${hostName}…`)}`;
    }
    if (state.finale === 'awards') {
      return `
        <h1 class="title">The awards</h1>
        ${quip('awards')}
        ${state.awards.length ? `
        <div class="card">
          <ul class="awards">${state.awards.map((a) => `
            <li><span class="icon" aria-hidden="true">${a.icon}</span>
              <div><strong>${esc(a.title)}: ${esc(a.names)}</strong><div class="muted">${esc(a.detail)}</div></div></li>`).join('')}</ul>
        </div>` : ''}
        ${hostCard()}
        ${questionCard()}
        ${isHost() ? questionStatus() + '<button class="green" data-act="again">Play again</button>' : wait(`${hostName} can start another game.`)}
  `;
    }
    const top = Math.max(...state.players.map((p) => p.score));
    const winners = state.players.filter((p) => p.score === top).map((p) => p.label);
    const headline = winners.length === 1 ? `${winners[0]} wins!` : `It's a draw: ${winners.join(' and ')}!`;
    return `
      ${MIC}
      <h1 class="winner">${esc(headline)}</h1>
      ${top > 0 ? quip(...(() => {
        const bot = state.players.find((p) => p.robot);
        if (winners.length > 1) return ['draw'];
        if (bot && bot.score === top) return ['robotChampion'];
        if (bot && state.players.every((p) => p.robot || p.score > bot.score)) return ['robotLast', winners[0]];
        return ['champion', winners[0]];
      })()) : ''}
      <div class="card"><h2>Final leaderboard</h2>${board()}</div>
      ${isHost() ? '<button class="pink gap" data-act="next">Show the top jokes</button>' : wait(`The best jokes are next. Waiting for ${hostName}…`)}`;
  }

  const SCREENS = { lobby, rules, reveal, playing, review, scores, results };

  // Every answer fits in three lines: an unusually wide one is set a little smaller.
  function threeLines() {
    app.querySelectorAll('.atext,.quote').forEach((el) => {
      el.style.fontSize = '';
      for (let size = parseFloat(getComputedStyle(el).fontSize); size > 15; size -= 1) {
        if (el.offsetHeight <= parseFloat(getComputedStyle(el).lineHeight) * 3.4) break;
        el.style.fontSize = size - 1 + 'px';
      }
    });
  }
  window.addEventListener('resize', threeLines);
  app.addEventListener('toggle', (ev) => { if (ev.target.id === 'whosaid') whoSaidOpen = ev.target.open; }, true);

  // The sound for what has just come up, once each.
  let heardLast = '';
  function noises() {
    if (!state || !Sound.on(isHost())) return;
    const at = [state.showSeed, state.phase, state.round, state.phase === 'results' ? state.finale : [state.q, state.stage, state.revealed].join()].join(':');
    if (at === heardLast) return;
    heardLast = at;
    if (state.phase === 'review' && state.stage === 'reveal') return Sound.play('curtain');
    if (state.phase === 'review' && state.stage === 'winner') {
      const gone = (Date.now() + offset - state.wonAt) / 1000;
      if (gone > 1) return; // somebody coming back to it
      const end = state.mode === 'guess' ? 0.8 + state.unmasked.length * 0.7 : PAUSE;
      if (state.mode !== 'guess') Sound.play('drum', 0, end - 0.15 - gone);
      Sound.play('sting', end - gone);
      Sound.play('laugh', end + 0.45 - gone);
      return Sound.play('applause', end + 0.9 - gone);
    }
    if (state.phase === 'results' && state.finale === 'board') { Sound.play('fanfare'); Sound.play('applause', 0.8, 3.5); }
  }
  document.addEventListener('pointerdown', () => { if (Sound.on(state && isHost())) Sound.unlock(); }, true);

  const playKey = () => 'playing:' + state.round + ':' + state.questions[0];
  function render() {
    app.dataset.phase = state ? state.phase : entry.step ? 'enter' : 'home';
    document.body.classList.toggle('hurry', !!(state && ['playing', 'review'].includes(state.phase) && state.lastOne));
    if (!state) {
      viewKey = '';
      app.innerHTML = home();
      return;
    }
    const key = state.phase === 'playing' ? playKey() : state.phase + ':' + state.round;
    if (state.phase === 'playing' && key === viewKey) {
      // Somebody scrapped the question this device is on, or added one after it had finished.
      if (play.q < 0 ? upNextQ(state.at) >= 0 : !state.mine.includes(play.q)) {
        if (play.q >= 0) send({ t: 'at', at: play.q + 1 });
        return showQuestion(play.q < 0 ? state.at : play.q + 1);
      }
      return refreshPlaying();
    }
    if (state.phase === 'reveal' && key !== viewKey) revealAt = Date.now();
    const changed = key !== viewKey;
    viewKey = key;
    if (state.phase === 'playing') {
      const mine = state.myAnswers || [];
      play = { round: key, draft: state.questions.map((_, i) => mine[i] || '') };
      return showQuestion(state.at);
    }
    // Someone joining must not wipe a name that is half typed.
    const at = document.activeElement;
    const active = at && at.id;
    const caret = at && (at.type === 'text' || at.type === 'textarea') ? [at.selectionStart, at.selectionEnd] : null;
    const box = document.getElementById('mate');
    const typed = box && !changed ? { value: box.value, focus: false } : null;
    if (state.phase !== 'lobby') { confirming = false; seen = null; news = ''; }
    if (state.phase !== 'lobby' || !isHost()) peek = null;
    if (peek) peek.i = Math.min(peek.i, (state.lineup || []).length);
    app.innerHTML = wayOut() + SCREENS[state.phase]();
    refreshTop();
    threeLines();
    const again = document.getElementById('mate');
    if (typed && again) {
      again.value = typed.value;
    }
    if (['mate', 'gtext', 'words'].includes(active) && document.getElementById(active)) {
      document.getElementById(active).focus();
      if (caret) document.getElementById(active).setSelectionRange(...caret);
    }
    if (changed || (state.phase === 'review' && app.dataset.turn !== state.q + ':' + state.stage) || (state.phase === 'results' && app.dataset.turn !== state.finale)) {
      window.scrollTo(0, 0);
    }
    noises();
    app.dataset.turn = state.phase === 'results' ? state.finale : state.q + ':' + state.stage;
    tick();
  }

  // ---------- clock ----------

  function tick() {
    if (!state) return;
    refreshTop();
    app.querySelectorAll('.nag').forEach((el) => {
      const line = SmallEShow.hurry(nagTurn());
      if (el.textContent !== line) el.textContent = line;
    });
    const count = document.getElementById('count');
    if (count) count.textContent = Math.max(1, 3 - Math.floor((Date.now() - revealAt) / 1000));
    const timer = document.getElementById('timer');
    if (timer) {
      const show = (text, low) => app.querySelectorAll('.timer').forEach((el) => {
        el.textContent = text;
        el.classList.toggle('low', low);
      });
      if (!play.until) {
        show('∞', false);
      } else {
        const now = Date.now();
        const left = Math.max(0, Math.ceil((Math.min(play.until, state.endsAt - offset) - now) / 1000));
        show('0:' + String(left).padStart(2, '0'), left <= 10);
        // Out of time: whatever has been typed counts.
        if (left === 0) onward();
      }
    }
  }
  setInterval(tick, 250);

  // ---------- input ----------

  function sendAnswers() {
    clearTimeout(sendTimer);
    sendTimer = null;
    send({ t: 'answers', answers: play.draft });
  }

  // Only confirmed names belong to the team. Browsers can fill a draft automatically.
  function whoReady() {
    if (!entry.name.trim()) { fail('What shall I call you?'); const box = document.getElementById('name'); if (box) box.focus(); return false; }
    if (entry.child && !entry.age) { fail('How old are you? Choose your age.'); return false; }
    Object.assign(entry, { mate: '', mateChild: false, mateAge: '' });
    tidyTeam();
    remember();
    return true;
  }
  // Repair old saved teams and recheck after changing the main name.
  function tidyTeam() {
    const seen = new Set([nameKey(entry.name)]);
    entry.mates = entry.mates.filter(({ name }) => {
      const key = nameKey(name);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  function goTo(step) {
    if (step && !entry.name.trim()) { fail('What shall I call you?'); document.getElementById('name').focus(); return; }
    if (step) tidyTeam();
    entry.step = step;
    if (!step) Object.assign(entry, { taken: false, invited: false });
    error = '';
    render();
    window.scrollTo(0, 0);
  }

  const actions = {
    grown(btn) {
      const [data, child] = forms[btn.dataset.form];
      data[child] = !!btn.dataset.child;
      error = '';
      render();
    },
    keepMate() {
      const name = entry.mate.trim();
      if (!name || entry.mates.length >= 5) return true;
      const same = (n) => nameKey(n) === nameKey(name);
      // Already on the team, often because the phone filled the box in by itself.
      if ([entry.name, ...entry.mates.map((m) => m.name)].some(same)) {
        Object.assign(entry, { mate: '', mateChild: false, mateAge: '' });
        render();
        return true;
      }
      if (entry.mateChild && !entry.mateAge) { fail(`How old is ${name}? Choose an age.`); return false; }
      entry.mates.push({ name, child: entry.mateChild, age: entry.mateChild ? entry.mateAge : '' });
      Object.assign(entry, { mate: '', mateChild: false, mateAge: '' });
      error = '';
      render();
      return true;
    },
    dropMate(btn) {
      entry.mates.splice(Number(btn.dataset.i), 1);
      render();
    },
    quip(btn) {
      greeting = nextGreeting();
      btn.textContent = greeting;
    },
    toJoin() {
      goTo('join');
      const code = document.getElementById('code');
      if (code && !code.value) code.focus();
    },
    toCreate() { goTo('create'); },
    toHome() { goTo(''); },
    create() {
      if (whoReady()) ask({ t: 'create', ...whoAmI() });
    },
    join() {
      if (!whoReady()) return;
      entry.code = cleanCode(entry.code);
      if (entry.code.length !== 4) {
        fail('Enter the four letters from your host.');
        document.getElementById('code').focus();
        return;
      }
      const left = read(LEFT);
      ask({ t: 'join', code: entry.code, ...whoAmI(), ...(left && left.code === entry.code ? { token: left.token } : {}) });
    },
    share(btn) {
      const url = location.origin + '/?room=' + state.code;
      const text = 'Fun Vs Fam: you know these people. Use it against them. Room code: ' + state.code;
      if (navigator.share) return navigator.share({ title: 'Fun Vs Fam', text, url }).catch(() => {});
      const copied = () => { btn.textContent = 'Link copied'; };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(copied, () => prompt('Copy this link', url));
      else prompt('Copy this link', url);
    },
    leave() {
      const others = people().filter((p) => p.id !== state.you && !p.left && p.connected);
      const next = isHost() && (others.find((p) => p.admin) || others[0]);
      if (!confirm('Leave this game and go back to the main menu?' + (next ? ` ${next.name} will be the host.` : ''))) return;
      send({ t: 'leave' });
      write(LEFT, session);
      leave(false);
      render();
      setTimeout(() => { location.href = location.pathname; }, 250); // long enough for the message to go
    },
    addMate() {
      const box = document.getElementById('mate');
      const name = box.value.trim();
      if (!name) return box.focus();
      if (extra.child && !extra.age) return app.querySelector('[data-age=extra]').focus();
      const has = state.players.some((p) => [p.name, ...p.mates].some((n) => n.toLowerCase() === name.replace(/\s+/g, ' ').toLowerCase()));
      extra.problem = has ? `Somebody's already called ${name}. Pick a nickname.` : '';
      if (has) return render();
      if (send({ t: 'addMate', name, age: ageOf(extra) })) {
        box.value = '';
        Object.assign(extra, { child: false, age: '' });
        render();
      }
    },
    removeMate(btn) {
      const name = btn.dataset.name;
      if (send({ t: 'removeMate', name })) {
        entry.mates = entry.mates.filter((m) => nameKey(m.name) !== nameKey(name));
        remember();
      }
    },
    pack(btn) {
      // One pack at a time: choosing one switches the others off.
      const { pack } = btn.dataset;
      if (on(pack) && state.settings.packs.length === 1) {
        document.getElementById('packnote').textContent = 'That one is on. Tap another to change.';
        return;
      }
      const about = { adult: 'Adults is rude.', x: 'X-rated is filthy and sweary.' }[pack];
      if (about && !on(pack) && !confirm(about + ' Is everyone playing 18 or over?')) return;
      send({ t: 'settings', settings: { packs: [pack] } });
    },
    peekDeck() {
      peek = { i: 0, words: '', cards: [], picked: [], busy: false, problem: '', note: '' };
      send({ t: 'lineup' });
      render();
      window.scrollTo(0, 0);
    },
    closeDeck() { peek = null; render(); window.scrollTo(0, 0); },
    keepCard() { peek.i += 1; render(); },
    binCard() {
      const c = (state.lineup || [])[peek.i];
      if (c) send({ t: 'cut', q: c.text });
    },
    againDeck() { peek.i = 0; render(); },
    reDeal() { peek.i = 0; send({ t: 'lineup', again: true }); },
    makeCards() {
      if (peek.busy) return;
      const words = peek.words.trim();
      if (words.length < 2) { peek.problem = 'Type a key word or two first.'; return render(); }
      if (!send({ t: 'ideas', words })) { peek.problem = 'No connection. Try again in a moment.'; return render(); }
      Object.assign(peek, { busy: true, problem: '', note: '' });
      clearTimeout(peekTimer);
      peekTimer = setTimeout(() => { if (peek && peek.busy) { Object.assign(peek, { busy: false, problem: 'That took too long. Try again.' }); render(); } }, 75000);
      render();
    },
    pickIdea(btn) {
      const i = Number(btn.dataset.i);
      peek.picked = peek.picked.includes(i) ? peek.picked.filter((x) => x !== i) : [...peek.picked, i];
      render();
    },
    addCards() {
      if (!peek.picked.length || !send({ t: 'addIdeas', picks: peek.picked })) return;
      const n = peek.picked.length;
      Object.assign(peek, { i: 0, cards: [], picked: [], note: `Added ${n}. ${n === 1 ? 'It\'s' : 'They\'re'} first up.` });
      render();
      window.scrollTo(0, 0);
    },
    start() {
      confirming = true;
      render();
      document.getElementById('confirm').scrollIntoView({ block: 'center' });
    },
    go() { send({ t: 'start' }); },
    wantQuestion() { send({ t: 'wantQuestion', want: true }); },
    noQuestion() {
      mineToAdd.text = '';
      mineToAdd.problem = '';
      send({ t: 'wantQuestion', want: false });
    },
    again() {
      const busy = names(deciding().map((p) => p.id));
      if (busy && !confirm('Still thinking about a question: ' + busy + '. Carry on anyway?')) return;
      send({ t: 'next' });
    },
    addGap() {
      const box = document.getElementById('gtext');
      const before = box.value.slice(0, box.selectionStart).trimEnd();
      const after = box.value.slice(box.selectionEnd).trimStart();
      const start = (before ? before + ' ' : '') + '________';
      box.value = start + (after && !/^[.,!?]/.test(after) ? ' ' : '') + after;
      mineToAdd.text = box.value;
      box.focus();
      box.setSelectionRange(start.length, start.length);
    },
    addQuestion() {
      const text = mineToAdd.text.trim();
      const same = (state.myAdded || []).some((g) => g.text.toLowerCase() === text.toLowerCase());
      mineToAdd.problem = text.length < 4 ? 'Write your question first.'
        : (text.match(/_{2,}/g) || []).length > 2 ? 'Two gaps is the most a question can have.'
          : same ? 'You\'ve already added that one.'
            : (state.myAdded || []).length >= 20 ? 'That\'s 20 from this device, which is the most for one game.' : '';
      if (!mineToAdd.problem && send({ t: 'addQuestion', text, by: mineToAdd.by })) {
        mineToAdd.text = '';
        document.getElementById('gtext').value = '';
      }
      const note = document.getElementById('gproblem');
      note.textContent = mineToAdd.problem;
      note.hidden = !mineToAdd.problem;
    },
    role(btn) {
      const { name, role } = btn.dataset;
      const known = read(KNOWN) || {};
      const y = state.youngest.toLowerCase();
      known[y] = { ...known[y], [name.toLowerCase()]: role };
      write(KNOWN, known);
      changing = null;
      send({ t: 'role', name, role, to: state.youngest });
    },
    changeRole(btn) { changing = btn.dataset.name; render(); },
    wait() { confirming = false; render(); },
    skip(btn) {
      if (confirm('Carry on without ' + nameOf(btn.dataset.id) + ' on this one?')) send({ t: 'skip', id: btn.dataset.id });
    },
    kick(btn) {
      if (confirm('Remove ' + nameOf(btn.dataset.id) + ' from the game?')) send({ t: 'kick', id: btn.dataset.id });
    },
    sendIt() {
      if (!isAnswer(state.questions[play.q], play.draft[play.q] || '')) {
        document.getElementById('space').textContent = twoGaps(state.questions[play.q]) ? 'Fill every gap, or tap Pass.' : 'Type an answer, or tap Pass.';
        return;
      }
      onward();
    },
    pass() {
      play.draft[play.q] = '';
      onward();
    },
    help() {
      guided = {};
      tipAt = 0;
      write(TIPS, null);
      render();
      showTip();
    },
    nextTip() {
      tipAt += 1;
      if (tipAt >= tipList().length) { tipAt = 0; doneWithTips(tipRole); return render(); }
      render();
      showTip();
    },
    skipTips() {
      if (tipAt === tipList().length - 1) tipAt = 0;
      else doneWithTips(tipRole);
      render();
      showTip();
    },
    notMe() {
      Object.assign(entry, { name: '', child: false, age: '', mates: [], mate: '', mateChild: false, mateAge: '' });
      write(NAME, null);
      render();
      document.getElementById('name').focus();
    },
    setHost(btn) { send({ t: 'setHost', id: btn.dataset.id }); },
    scrap() {
      if (confirm('Scrap this question for everyone? A new one goes on the end. You only get one a game.')) send({ t: 'scrap', q: play.q });
    },
    bored(btn) {
      send({ t: 'bored', q: play.q });
      btn.textContent = 'Noted. It\'ll come up less.';
      btn.disabled = true;
    },
    finish() {
      if (confirm('Not everyone has finished. Start anyway?')) send({ t: 'finish' });
    },
    vote(btn) { send({ t: 'vote', card: Number(btn.dataset.i) }); },
    stuck() { send({ t: 'stuck', q: play.q }); },
    // An idea fills in the boxes, and can still be changed before it goes in.
    idea(btn) {
      const boxes = [...app.querySelectorAll(BOXES)];
      halves(btn.dataset.text, boxes.length).forEach((part, i) => { boxes[i].value = boxes.length > 1 ? part : btn.dataset.text; });
      boxes[0].dispatchEvent(new Event('input', { bubbles: true }));
    },
    guess(btn) { send({ t: 'guess', card: Number(btn.dataset.i), id: btn.dataset.id }); },
    sound(btn) {
      const yes = Sound.toggle(isHost());
      btn.textContent = yes ? '🔊' : '🔇';
      btn.setAttribute('aria-pressed', yes);
      if (yes) setTimeout(() => Sound.play('sting'), 120);
    },
    next() { send({ t: 'next' }); }
  };

  function fail(msg) {
    error = msg;
    render();
  }

  app.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-act]');
    if (btn && actions[btn.dataset.act]) actions[btn.dataset.act](btn);
  });

  app.addEventListener('input', (ev) => {
    const el = ev.target;
    if (el.dataset.gift) { mineToAdd[el.dataset.gift] = el.value; return; }
    if (el.dataset.peek && peek) { peek[el.dataset.peek] = el.value; return; }
    if (el.dataset.entry) {
      entry[el.dataset.entry] = el.value;
      if (el.dataset.entry === 'code' && cleanCode(el.value).length === 4) el.value = entry.code = cleanCode(el.value);
      // An old warning goes as soon as they start correcting it.
      const warning = app.querySelector('.entry .error, .enter .error');
      if (warning) { error = ''; warning.remove(); }
      return;
    }
    if (el.matches(BOXES)) {
      const space = el.maxLength - el.value.length;
      document.getElementById('space').textContent = space > 15 ? '' : space ? `${space} letter${space === 1 ? '' : 's'} left` : 'That\'s as long as it can be.';
      // Every gap is needed before it counts as an answer.
      const boxes = [...app.querySelectorAll(BOXES)];
      play.draft[play.q] = boxes.length === 1 ? boxes[0].value
        : boxes.some((b) => b.value.trim()) ? boxes.map((b) => b.value.trim()).join(' + ') : '';
    } else {
      return;
    }
    clearTimeout(sendTimer);
    sendTimer = setTimeout(sendAnswers, 300);
  });

  app.addEventListener('change', (ev) => {
    const el = ev.target;
    if (el.dataset.age) { const [data, , age] = forms[el.dataset.age]; data[age] = el.value; if (error) { error = ''; render(); } return; }
    if ('youngest' in el.dataset) { send({ t: 'youngest', name: el.value }); return; }
    if (!el.matches('[data-set]')) return;
    const value = el.type === 'checkbox' ? el.checked : Number(el.value);
    send({ t: 'settings', settings: { [el.dataset.set]: value } });
  });

  // Swiping the card on top of the cards coming up: left keeps it, right bins it.
  const letGo = () => { if (drag) drag.el.style.transform = ''; drag = null; };
  app.addEventListener('pointerdown', (ev) => {
    const el = ev.target.closest('#swipe');
    if (!el || !ev.isPrimary || ev.button !== 0) return;
    drag = { el, x: ev.clientX, y: ev.clientY };
    el.setPointerCapture(ev.pointerId);
  });
  app.addEventListener('pointermove', (ev) => {
    if (!drag || !ev.isPrimary) return;
    const dx = ev.clientX - drag.x;
    if (Math.abs(ev.clientY - drag.y) > Math.abs(dx) + 8) return letGo(); // scrolling, not swiping
    drag.el.style.transform = `translateX(${Math.max(-140, Math.min(140, dx))}px)`;
    drag.el.dataset.way = dx < -40 ? 'keep' : dx > 40 ? 'bin' : '';
  });
  app.addEventListener('pointerup', (ev) => {
    if (!drag || !ev.isPrimary) return;
    const dx = ev.clientX - drag.x;
    const dy = ev.clientY - drag.y;
    drag.el.dataset.way = '';
    letGo();
    if (Math.abs(dx) > Math.max(72, Math.abs(dy) * 1.6)) actions[dx < 0 ? 'keepCard' : 'binCard']();
  });
  app.addEventListener('pointercancel', letGo);

  // Moving to the next box with the keyboard's return key.
  app.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter') return;
    if (ev.target.matches(BOXES)) {
      const boxes = [...app.querySelectorAll(BOXES)];
      const nextBox = boxes[boxes.indexOf(ev.target) + 1];
      return nextBox ? nextBox.focus() : actions.sendIt();
    }
    if (ev.target.id === 'gtext') { ev.preventDefault(); return actions.addQuestion(); }
    if (ev.target.id === 'words') { ev.target.blur(); return actions.makeCards(); }
    if (ev.target.id === 'code') return ev.target.blur();
    if (ev.target.id === 'name') return ev.target.blur();
    if (ev.target.dataset.entry === 'mate') return actions.keepMate();
    if (ev.target.id === 'mate') return actions.addMate();
  });

  render();
  connect();
  checkVersion();
})();
