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
  let play = { round: '', q: -1, draft: [], sent: false };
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
        render();
        // Anything typed while the connection was down goes up now.
        if (rejoined && m.phase === 'playing' && play.draft.some((t) => t)) sendAnswers();
        rejoined = false;
      } else if (m.t === 'error') {
        answered();
        if (m.gone) leave(false);
        error = m.msg;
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
    return state.players.filter((p) => !p.left).map((p) => {
      const cls = [p.id === state.you ? 'you' : '', p.connected ? '' : 'off', p.done && state.phase === 'playing' ? 'done' : ''].join(' ');
      return `<li class="${cls}" style="background:${colourOf(p.id)}">${esc(p.label)}${p.id === state.hostId ? ' ★' : ''}${p.robot ? ' 🤖' : ''}${p.id === state.you ? ' (you)' : ''}</li>`;
    }).join('');
  }

  // What is typed lives here, so redrawing the screen never loses it.
  // Adults say only that; a child under 16 gives an age, so the game knows who is young.
  const childAge = (age) => (Number(age) >= 1 && Number(age) < 16 ? String(Number(age)) : '');
  const person = (m) => ({ name: m.name, child: 'child' in m ? !!m.child : !!childAge(m.age), age: childAge(m.age) });
  const nameKey = (name) => name.trim().replace(/\s+/g, ' ').slice(0, 20).toLowerCase();
  const duplicateName = 'That name is already on your team. Try a nickname.';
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
    code: roomFromUrl()
  };
  const extra = { child: false, age: '' }; // somebody being added in the waiting room
  const forms = { you: [entry, 'child', 'age'], mate: [entry, 'mateChild', 'mateAge'], extra: [extra, 'child', 'age'] };
  const remember = () => write(NAME, { name: entry.name, child: entry.child, age: entry.age, mates: entry.mates });
  const ageOf = (m) => (m.child ? m.age : '');
  const whoAmI = () => ({ name: entry.name.trim(), age: ageOf(entry), mates: entry.mates.map((m) => ({ name: m.name, age: ageOf(m) })) });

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
      <h1><img src="marquee.webp" alt="Funny Vs Family" width="1536" height="1024"></h1>
      <section class="entry" aria-label="Play Funny Vs Family">
        <button class="host" data-act="quip" title="Tap for another joke" aria-live="polite">${esc(greeting)}</button>
        <input type="text" id="name" data-entry="name" maxlength="20" autocomplete="off" autocorrect="off"
          spellcheck="false" autocapitalize="words" enterkeyhint="done" aria-label="Your name"
          value="${esc(entry.name)}" placeholder="Your name">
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
    return `
      <section class="card enter">
        <h2>${joining ? 'Join a game' : 'Create a game'}</h2>
        ${joining ? `<label for="code">Room code</label>
        <input type="text" id="code" data-entry="code" maxlength="200" autocomplete="off" autocorrect="off"
          spellcheck="false" autocapitalize="characters" enterkeyhint="done" value="${esc(entry.code)}" placeholder="ABCD"${locked}>` : ''}
        ${entry.child ? agePick('you', 'You', `How old are you, ${esc(entry.name.trim())}?`) : ''}
        <h3>Anyone else on your team?</h3>
        <p class="muted hint">Sharing this device? Tap “Add to my team” for each extra player.</p>
        ${entry.mates.length ? `<ul class="mates">${entry.mates.map((m, i) => `
          <li>${esc(m.name)}${m.child ? ', ' + esc(m.age) : ''} <button class="ghost" data-act="dropMate" data-i="${i}" aria-label="Remove ${esc(m.name)}">✕</button></li>`).join('')}</ul>` : ''}
        ${entry.mates.length < 5 ? `<div class="teamadd">
          <input type="text" id="mate" data-entry="mate" maxlength="20" autocomplete="off" autocorrect="off" spellcheck="false" autocapitalize="words" aria-label="Team-mate's name" value="${esc(entry.mate)}" placeholder="Their name">
          ${grownPick('mate', 'Team-mate')}
          <button class="ghost" data-act="keepMate">Add to my team</button>
        </div>` : ''}
        ${error ? `<p role="alert" class="error">${esc(error)}</p>` : ''}
        <button class="yellow gap" data-act="${joining ? 'join' : 'create'}"${locked}>${status || (joining ? 'Join the game' : 'Create the game')}</button>
        <button class="ghost" data-act="toHome"${locked}>Back</button>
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
        <ul class="roster">${people().map((p) => `
          <li style="background:${colourOf(p.id)}"><span class="rname">${esc(p.label)}</span>
            <span class="rstate">${p.connected ? words[state.questionChoice[p.id]] : 'Left'}</span></li>`).join('')}</ul>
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
          <span class="rstate">${p.robot ? '🤖 Playing' : !p.connected ? '⚠️ Lost connection' : p.id === state.hostId ? '★ Host' : '✓ In'}</span>
          ${isHost() && !p.robot && p.id !== state.you ? `<button class="ghost" data-act="kick" data-id="${p.id}" aria-label="Remove ${esc(p.label)}">✕</button>` : ''}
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

  // A switch for each pack of questions and cards. They can be mixed.
  const PACKS = [['kids', '🧒 Kids', 'Daft and savage, safe for everyone'], ['adult', '🔞 Adults', 'Rude, boozy and full of innuendo'],
    ['x', '🔥 X-rated', 'Filthy and sweary. Nobody gets named'], ['family', '🏠 Family', 'The original questions, about all of you']];
  const packsCard = () => `
      <div class="card">
        <h2>What's in the game?</h2>
        <div class="packs">${PACKS.map(([k, name, about]) => `
          <button class="pack" role="switch" data-act="pack" data-pack="${k}" aria-checked="${on(k)}"${state.childIn && ['adult', 'x'].includes(k) ? ' disabled' : ''}>
            <span><strong>${name}</strong><small>${about}</small></span><i aria-hidden="true"></i></button>`).join('')}</div>
        <p class="muted hint" id="packnote">${state.childIn ? 'Adults and X-rated are locked while a child is playing.' : 'Switch on as many as you like.'}</p>
      </div>`;

  function lobby() {
    const s = state.settings;
    const host = isHost();
    const few = state.players.filter((p) => !p.robot).length < 2
      ? '<p class="muted hint gap">You need at least two players to score each other.</p>' : '';
    const settings = host ? `
      ${packsCard()}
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
          <label class="check wide"><input type="checkbox" data-set="robot"${s.robot ? ' checked' : ''}> Small-E plays too, with his own answers and score</label>
        </div>
      </div>
      ${startPanel()}` : `
      <div class="card center"><p class="muted">Waiting for ${esc(hostOnly())} to start the game…</p></div>`;
    return `
      <h1 class="title">Waiting room</h1>
      ${quip('lobby')}
      ${rudeNote()}
      <div class="card">
        <div class="roomcode"><small>Share your room code</small>${esc(state.code)}</div>
        <button class="ghost gap" data-act="share">Share the link</button>
      </div>
      <div class="card">
        <h2>Who's in (${people().length})</h2>
        ${roster()}
        ${state.addedCount ? `<p class="muted hint gap">${state.addedCount} question${state.addedCount === 1 ? '' : 's'} written by players will be asked first.</p>` : ''}
        ${few}
      </div>
      ${familyCard()}
      <div class="card">
        <h2>Your team</h2>
        <p class="muted">Forgotten someone? Add them here before the game starts.</p>
        <ul class="mates"><li>${esc(me().name)} (you)</li>${me().mates.map((n) => `
          <li>${esc(n)} <button class="ghost" data-act="removeMate" data-name="${esc(n)}" aria-label="Remove ${esc(n)}">✕</button></li>`).join('')}</ul>
        ${me().mates.length < 5 ? `<div class="teamadd gap">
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
        ${quip(state.round === 1 ? 'signature' : 'countdown')}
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
      ${quip('rules')}
      ${rudeNote()}
      <div class="card">
        <ol class="rules">
          <li><strong>Be the funniest.</strong> There are no right answers. The aim is to make everyone else laugh.</li>
          <li><strong>${s.questions} questions, one at a time, all together.</strong> ${s.timer ? `You get up to ${s.timer} seconds for each.` : 'Take as long as you like.'} ${onlyFamily() ? 'Type your funniest answer and tap Send.' : 'Play one of your six cards, or type something worse, then tap Send. You get fresh cards every time.'} As soon as everyone's answered, the next question comes up. Stuck? Tap Pass. Hate the question? Scrap it, and everyone gets a new one, but you can only do that once a game.</li>
          <li>${on('x') ? '<strong>Nobody is named in X-rated games,</strong> but you can' : '<strong>Some are about the people in this room,</strong> and you can'} add your own after every round. Sharing a device? Agree on one answer between you.</li>
          <li><strong>The big reveal.</strong> ${esc(hostOnly())} taps Next and reads each answer out as a whole sentence. Nobody knows who wrote what until the very end.</li>
          <li><strong>Score the jokes!</strong> Give every answer one to five stars for how funny it is: tap, or slide your finger along. Not funny? Hit the 👎, whatever it says: that's nul pwaa, no points. Everyone has to score, because the stars decide who wins and the game can't carry on without yours. You can't score your own.</li>
          <li><strong>Every star is a point.</strong> If two of you wrote the same answer, you both get its stars.</li>
          ${s.questions >= 5 ? '<li><strong>More than one gap?</strong> Fill them all or it counts as a pass.</li>' : ''}
          ${onlyFamily() ? '' : '<li><strong>Triple trouble.</strong> The very last question of the game has three gaps and is worth double points.</li>'}
          ${s.robot ? '<li><strong>Small-E plays too.</strong> One answer on every question is his. Score it like any other, and try not to lose to a robot. He learns from your scores.</li>' : ''}
          <li><strong>The big finish.</strong> The leaderboard, then the five best jokes and who wrote them, then the awards. After every round you can each add a question of your own for the next one, or pass.</li>
        </ol>
        <p class="muted gap">${s.rounds} round${s.rounds === 1 ? '' : 's'}. Most points wins.</p>
        ${state.players.filter((p) => !p.robot).length < 2 ? '<p class="error">You need at least two players to score each other.</p>' : ''}
      </div>
      ${host
        ? '<button class="green" data-act="next">Everyone\'s ready</button>'
        : `<div class="card center"><p class="muted">Waiting for ${esc(hostOnly())} to start…</p></div>`}`;
  }

  // Everyone is on the same question. It moves on when everybody has answered or the time is up.
  function playing() {
    const n = state.questions.length;
    const i = play.q;
    const q = state.questions[i];
    const text = play.draft[i];
    const card = play.sent ? `
        <div class="card question center">
          <p class="cue">Question ${i + 1} of ${n}</p><progress value="${i + 1}" max="${n}" aria-label="Question progress"></progress>
          <h2>${isAnswer(q, text) ? 'You said' : 'You passed'}</h2>
          <p class="readout mini">${isAnswer(q, text) ? whole(q, text) : esc(q)}</p>
          <button class="ghost gap" data-act="change">Change it</button>
        </div>` : `
        <div class="card question">
          <p class="cue">Question ${i + 1} of ${n}${credit(i)}</p><progress value="${i + 1}" max="${n}" aria-label="Question progress"></progress>
          ${state.scrappedBy ? `<p class="binned">🗑️ ${esc(nameOf(state.scrappedBy))} scrapped the last one.</p>` : ''}
          ${state.double ? `<div class="quip">${face('cheer')}<p><b>Small-E</b>${['', '', 'Two blanks. ', 'Three blanks. '][gapsIn(q)] || ''}Double points. One last chance to disappoint me.</p></div>` : ''}
          <label for="cur">${esc(q)}</label>
          ${twoGaps(q) ? halves(text, gapsIn(q)).map((part, g, all) => `
          <input type="text" id="cur${g ? g + 1 : ''}"${g ? ' class="gap"' : ''} aria-label="${['First', 'Second', 'Third'][g]} gap" maxlength="38" autocomplete="off" autocapitalize="${g ? 'none' : 'sentences'}" spellcheck="false" enterkeyhint="${g < all.length - 1 ? 'next' : 'send'}" value="${esc(part)}" placeholder="${['First', 'Second', 'Third'][g]} gap">`).join('') : `
          <input type="text" id="cur" maxlength="80" autocomplete="off" autocapitalize="sentences" spellcheck="false" enterkeyhint="send" value="${esc(text)}" placeholder="Your funniest answer">`}
          <p class="muted hint" id="space" aria-live="polite"></p>
          <div class="row gap">
            <button class="ghost" data-act="pass">Pass</button>
            <button class="green" data-act="sendIt">Send</button>
          </div>
          ${state.hand && state.hand.length ? `<p class="cue gap handhead">Or play a card <span class="timer" aria-hidden="true"></span></p>
          <div class="hand">${state.hand.map((c) => `<button class="playcard" data-act="playCard" data-text="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
          ${state.canScrap ? '<button class="ghost gap scrap" data-act="scrap">🗑️ Scrap this question <small>one a game</small></button>' : ''}
        </div>`;
    return `
      ${topbar(`<strong>Round ${state.round} of ${state.settings.rounds}</strong><div class="muted">Make them laugh</div>`, '<div class="timer" id="timer"></div>')}
      <p class="votehint" id="waitnote" role="status" hidden>Everyone is waiting for you!</p>
      ${card}
      <div class="card gap">
        <h2>Who's answered</h2>
        <ul class="players" id="chips"></ul>
      </div>
      ${isHost() ? `
      ${state.endsAt ? '<button class="ghost gap" data-act="moreTime">Give everyone 30 more seconds</button>' : ''}
      <button class="ghost gap" data-act="moveOn">Move on without waiting</button>` : ''}`;
  }

  // Server updates during a question only touch the list, so typing is never interrupted.
  function refreshPlaying() {
    const list = document.getElementById('chips');
    if (list) list.innerHTML = chips();
    const note = document.getElementById('waitnote');
    if (note) note.hidden = !state.lastOne;
  }

  // Cards already in the answer stand out.
  function markCards() {
    const said = [...app.querySelectorAll(BOXES)].map((el) => el.value);
    app.querySelectorAll('.playcard').forEach((b) => b.setAttribute('aria-pressed', said.includes(b.dataset.text)));
  }

  // The way out, at the top right of every screen in a game.
  const wayOut = '<div class="wayout"><button class="ghost" data-act="leave">Leave, I\'m scared</button></div>';

  function drawPlaying() {
    app.innerHTML = wayOut + playing();
    refreshPlaying();
    tick();
    window.scrollTo(0, 0);
    const cur = document.getElementById('cur');
    if (cur && !state.hand) cur.focus(); // the keyboard would cover the cards
    markCards();
  }

  // What the thumbs-down says. It always means no points. The lines move on with every joke and
  // question, and every device shows the same one, so nothing is given away.
  const NIL = ['Nul pwaa!', 'Tumbleweed', 'Get your coat', 'Not even a smirk', 'Straight in the bin', 'My nan’s funnier',
    'Is that it?', 'Crickets', 'Back to school', 'Cracker joke', 'Phone a friend', 'Oh dear, oh dear',
    'I want a refund', 'Who let you in?', 'Computer says no', 'Bless you for trying'];
  const nil = (i) => {
    const n = (state.round - 1) * state.settings.questions + state.q;
    return NIL[(n * 5 + i) % NIL.length];
  };

  // At the top of every scoring screen. Short on purpose: the rules explain the rest.
  const scoreCall = (left) => `<div class="quip shout">${face(left ? 'cheer' : 'wave')}<p role="status"><b>Small-E</b><strong>${left ? 'Score the jokes now!' : 'Scores in!'}</strong></p></div>`;

  // The host's list: everybody is ticked once they have scored every joke.
  function scoringList() {
    return `
      <div class="card scoring">
        <h2>Who has scored (${state.voted} of ${state.voters})</h2>
        <ul class="roster">${people().filter((p) => !p.left).map((p) => {
          const s = state.scoring[p.id];
          const waiting = p.connected && !s.skipped && s.left;
          return `
          <li class="${waiting ? 'waiting' : ''}" style="background:${colourOf(p.id)}">
            <span class="rname">${esc(p.label)}${p.id === state.you ? ' (you)' : ''}</span>
            <span class="rstate">${!s.left ? '✅ Scored' : s.skipped ? 'Skipped' : !p.connected ? '⚠️ Lost connection' : `⏳ ${s.left} to go`}</span>
            ${waiting && p.id !== state.you ? `<button class="ghost skip" data-act="skip" data-id="${p.id}">Skip</button>` : ''}
          </li>`;
        }).join('')}</ul>
      </div>`;
  }

  function review() {
    const host = isHost();
    const cards = state.cards;
    const last = state.q === state.questions.length - 1;
    const hostName = esc(hostOnly());
    const head = topbar(`<strong>${esc(state.questions[state.q])}</strong><div class="muted">Question ${state.q + 1} of ${state.questions.length}${credit(state.q)}${state.double ? ' · double points' : ''}</div>`);
    // No stars are shown: the best jokes come out at the end.
    const onward = !last ? 'Next question' : state.round >= state.settings.rounds ? 'Show the final leaderboard' : 'Show the scores';
    let body;
    let button;
    let waiting;
    let locked = false;

    if (state.stage === 'reveal') {
      // One whole sentence at a time, for the host to read out.
      const left = cards.length - state.revealed;
      const now = state.revealed ? cards[state.revealed - 1] : null;
      body = `${quip(!now ? 'ready' : 'turning')}
        ${now ? `<div class="acard pop big"><p class="cue">Answer ${state.revealed} of ${cards.length}${host ? ' · read it out' : ''}</p><div class="atext">${whole(state.questions[state.q], now.text)}</div></div>`
          : `<div class="acard back big"><span>?</span></div>
          <p class="votehint">${host ? `Read out the question, then tap Next for the first of ${cards.length} answers.` : `${cards.length} answers to come`}</p>`}`;
      button = left ? 'Next' : state.canVote ? 'Score the jokes' : onward;
      waiting = left ? `${hostName} is reading them out…` : `Get ready to score. Waiting for ${hostName}…`;
    } else if (state.stage === 'vote') {
      const mine = state.myRatings;
      const left = cards.filter((c, i) => !c.mine && mine[i] === undefined).length;
      body = `
        ${scoreCall(left)}
        <div class="cards">${cards.map((c, i) => `
          <div class="acard rate${c.mine ? ' mine' : mine[i] === undefined ? ' todo' : ' rated'}">
            <div class="atext">${whole(state.questions[state.q], c.text)}</div>
            ${c.mine ? '<span class="tag">Yours</span>' : `<div class="starrow" role="group" aria-label="Stars for this joke">${[1, 2, 3, 4, 5].map((n) => `
              <button class="star${mine[i] >= n ? ' on' : ''}" data-act="rate" data-i="${i}" data-n="${n}" aria-label="${n} star${n === 1 ? '' : 's'}" aria-pressed="${mine[i] === n}">★</button>`).join('')}</div>
            <button class="down${mine[i] === 0 ? ' on' : ''}" data-act="rate" data-i="${i}" data-n="0" aria-label="${nil(i)} No points" aria-pressed="${mine[i] === 0}">👎 ${nil(i)}</button>`}
          </div>`).join('')}</div>
        ${host ? scoringList() : `<p class="votehint">${state.lastOne ? 'Everyone is waiting for you!' : `${state.voted} of ${state.voters} have finished scoring`}</p>`}`;
      button = onward;
      locked = !state.allScored;
      waiting = left ? '' : state.allScored ? `All in. Waiting for ${hostName}…` : 'You\'re done. Waiting for the others…';
    } else {
      body = quip('nobody') + '<div class="card center"><p class="muted">Nobody answered this one.</p></div>';
      button = onward;
      waiting = `Waiting for ${hostName}…`;
    }

    return `
      ${head}
      ${body}
      ${host
        ? `<button class="pink gap" data-act="next"${locked ? ' disabled' : ''}>${locked ? `Waiting for ${state.voters - state.voted} to score` : button}</button>`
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
        <span class="name">${esc(p.label)}${p.id === state.you ? ' (you)' : ''}${p.left ? ' <small>ran away</small>' : ''}</span>
        <span class="plus">+${(state.roundPoints || {})[p.id] || 0}</span>
        <span class="total">${p.score}</span>
      </li>`;
    }).join('')}</ul>`;
  }

  function scores() {
    return `
      <h1 class="title">Scores</h1>
      ${quip('scores')}
      <p class="tagline">After round ${state.round} of ${state.settings.rounds}</p>
      <div class="card">${board()}</div>
      ${state.round === state.settings.rounds - 1 ? '<p class="votehint">Last round next. Still anyone\'s game.</p>' : ''}
      ${questionCard()}
      ${isHost()
        ? questionStatus() + '<button class="green" data-act="again">Next round</button>'
        : `<div class="card center"><p class="muted">Waiting for ${esc(hostOnly())} to start the next round…</p></div>`}`;
  }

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
          </li>`).join('')}</ol>` : '<div class="card center"><p class="muted">Not a single star all game. Tough family.</p></div>'}
        <details class="card" id="whosaid"${whoSaidOpen ? ' open' : ''}>
          <summary>Who said what: every answer</summary>
          ${state.whoSaid.map((q) => `<h3>${esc(q.question)}</h3><ul>${q.cards.map((c) => `
            <li>${whole(q.question, c.text)} <span class="muted">${c.by.map(esc).join(' and ')}</span></li>`).join('')}</ul>`).join('')}
        </details>
        ${isHost() ? '<button class="pink gap" data-act="next">Show the awards</button>' : wait(`Waiting for ${hostName}…`)}`;
    }
    if (state.finale === 'awards') {
      return `
        <h1 class="title">Family awards</h1>
        ${quip('awards')}
        ${state.awards.length ? `
        <div class="card">
          <ul class="awards">${state.awards.map((a) => `
            <li><span class="icon" aria-hidden="true">${a.icon}</span>
              <div><strong>${esc(a.title)}: ${esc(a.names)}</strong><div class="muted">${esc(a.detail)}</div></div></li>`).join('')}</ul>
        </div>` : ''}
        ${questionCard()}
        ${isHost() ? questionStatus() + '<button class="green" data-act="again">Play again</button>' : wait(`${hostName} can start another game.`)}
  `;
    }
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
        return ['champion', winners[0]];
      })()) : ''}
      <div class="card"><h2>Final leaderboard</h2>${board()}</div>
      ${isHost() ? '<button class="pink gap" data-act="next">Show the top jokes</button>' : wait(`The best jokes are next. Waiting for ${hostName}…`)}`;
  }

  const SCREENS = { lobby, rules, reveal, playing, review, scores, results };

  // Sliding a finger along the stars sets the score, like a slider. Nothing is sent until
  // the finger lifts, and the screen is not redrawn under it.
  let slide = null;
  const starAt = (x) => {
    const stars = [...slide.row.children];
    return Math.max(1, stars.filter((s) => s.getBoundingClientRect().left <= x).length);
  };
  const paint = (n) => [...slide.row.children].forEach((s, i) => s.classList.toggle('on', i < n));
  app.addEventListener('pointerdown', (ev) => {
    const row = ev.target.closest('.starrow');
    if (row && ev.isPrimary) slide = { row, x: ev.clientX, moved: false, late: false };
  });
  window.addEventListener('pointermove', (ev) => {
    if (!slide || !ev.isPrimary || (!slide.moved && Math.abs(ev.clientX - slide.x) < 8)) return;
    slide.moved = true;
    slide.n = starAt(ev.clientX);
    paint(slide.n);
  });
  const endSlide = (ev) => {
    if (!slide || !ev.isPrimary) return;
    const { moved, n, row, late } = slide;
    slide = null;
    if (moved && ev.type === 'pointerup') {
      const i = Number(row.firstElementChild.dataset.i);
      slid = Date.now();
      if (state && state.stage === 'vote') send({ t: 'rate', card: i, stars: n });
    }
    // Leave a plain tap's button in place until its click has landed.
    if (late || moved) setTimeout(render, moved ? 0 : 60);
  };
  let slid = 0;
  window.addEventListener('pointerup', endSlide);
  window.addEventListener('pointercancel', endSlide);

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

  function render() {
    if (slide) { slide.late = true; return; }
    app.dataset.phase = state ? state.phase : entry.step ? 'enter' : 'home';
    document.body.classList.toggle('hurry', !!(state && ['playing', 'review'].includes(state.phase) && state.lastOne));
    if (!state) {
      viewKey = '';
      app.innerHTML = home();
      return;
    }
    const key = state.phase + ':' + state.round + (state.phase === 'playing' ? ':' + state.ask + ':' + state.swaps : '');
    if (state.phase === 'playing' && key === viewKey) return refreshPlaying();
    if (state.phase === 'reveal' && key !== viewKey) revealAt = Date.now();
    const changed = key !== viewKey;
    viewKey = key;
    if (state.phase === 'playing') {
      const round = state.code + state.round + state.questions.join();
      if (play.round !== round) {
        // A new round, or this device has just reconnected part-way through one.
        const mine = state.myAnswers || [];
        play = { round, draft: state.questions.map((_, i) => mine[i] || '') };
      }
      play.q = state.ask;
      play.sent = me().done;
      return drawPlaying();
    }
    // Someone joining must not wipe a name that is half typed.
    const at = document.activeElement;
    const active = at && at.id;
    const caret = at && (at.type === 'text' || at.type === 'textarea') ? [at.selectionStart, at.selectionEnd] : null;
    const box = document.getElementById('mate');
    const typed = box && !changed ? { value: box.value, focus: false } : null;
    if (state.phase !== 'lobby') { confirming = false; seen = null; news = ''; }
    app.innerHTML = wayOut + SCREENS[state.phase]();
    threeLines();
    const again = document.getElementById('mate');
    if (typed && again) {
      again.value = typed.value;
    }
    if (['mate', 'gtext'].includes(active) && document.getElementById(active)) {
      document.getElementById(active).focus();
      if (caret) document.getElementById(active).setSelectionRange(...caret);
    }
    if (changed || (state.phase === 'review' && app.dataset.turn !== state.q + ':' + state.stage) || (state.phase === 'results' && app.dataset.turn !== state.finale)) {
      window.scrollTo(0, 0);
    }
    app.dataset.turn = state.phase === 'results' ? state.finale : state.q + ':' + state.stage;
    tick();
  }

  // ---------- clock ----------

  function tick() {
    if (!state) return;
    const count = document.getElementById('count');
    if (count) count.textContent = Math.max(1, 3 - Math.floor((Date.now() - revealAt) / 1000));
    const timer = document.getElementById('timer');
    if (timer) {
      const show = (text, low) => app.querySelectorAll('.timer').forEach((el) => {
        el.textContent = text;
        el.classList.toggle('low', low);
      });
      if (!state.endsAt) {
        show('∞', false);
      } else {
        const left = Math.max(0, Math.ceil((state.endsAt - (Date.now() + offset)) / 1000));
        show(Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'), left <= 10);
        // Time's up: what has been typed so far goes in, and the server moves everyone on.
        if (left === 0 && sendTimer) sendAnswers();
      }
    }
  }
  setInterval(tick, 250);

  // ---------- input ----------

  function sendAnswers() {
    clearTimeout(sendTimer);
    sendTimer = null;
    send({ t: 'answers', answers: play.draft, swaps: state.swaps });
  }

  // Only confirmed names belong to the team. Browsers can fill a draft automatically.
  function whoReady() {
    if (entry.child && !entry.age) { fail('How old are you? Choose your age.'); return false; }
    Object.assign(entry, { mate: '', mateChild: false, mateAge: '' });
    remember();
    return true;
  }
  function goTo(step) {
    if (step && !entry.name.trim()) { fail('What shall I call you?'); document.getElementById('name').focus(); return; }
    if (step) {
      // Repair old saved teams and recheck after changing the main name.
      const seen = new Set([nameKey(entry.name)]);
      entry.mates = entry.mates.filter(({ name }) => {
        const key = nameKey(name);
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }
    entry.step = step;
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
      if ([entry.name, ...entry.mates.map((m) => m.name)].some((n) => nameKey(n) === nameKey(name))) {
        fail(duplicateName);
        return false;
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
      const text = 'Join us for Funny Vs Family! Room code: ' + state.code;
      if (navigator.share) return navigator.share({ title: 'Funny Vs Family', text, url }).catch(() => {});
      const copied = () => { btn.textContent = 'Link copied'; };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(copied, () => prompt('Copy this link', url));
      else prompt('Copy this link', url);
    },
    leave() {
      const next = isHost() && people().find((p) => p.id !== state.you && !p.left && p.connected);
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
      if (mine().some((n) => nameKey(n) === nameKey(name))) {
        box.setCustomValidity(duplicateName);
        box.reportValidity();
        box.oninput = () => box.setCustomValidity('');
        return;
      }
      if (extra.child && !extra.age) return app.querySelector('[data-age=extra]').focus();
      if (send({ t: 'addMate', name, age: ageOf(extra) })) {
        box.value = '';
        Object.assign(extra, { child: false, age: '' });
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
      const { pack } = btn.dataset;
      const packs = state.settings.packs;
      if (on(pack) && packs.length === 1) {
        document.getElementById('packnote').textContent = 'At least one has to stay on.';
        return;
      }
      const about = { adult: 'Adults is rude.', x: 'X-rated is filthy and sweary.' }[pack];
      if (about && !on(pack) && !confirm(about + ' Is everyone playing 18 or over?')) return;
      send({ t: 'settings', settings: { packs: on(pack) ? packs.filter((k) => k !== pack) : [...packs, pack] } });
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
      if (confirm('Carry on without ' + nameOf(btn.dataset.id) + '\'s scores for this question?')) send({ t: 'skip', id: btn.dataset.id });
    },
    kick(btn) {
      if (confirm('Remove ' + nameOf(btn.dataset.id) + ' from the game?')) send({ t: 'kick', id: btn.dataset.id });
    },
    // A card fills the first empty gap. Tapping it again takes it back.
    playCard(btn) {
      const boxes = [...app.querySelectorAll(BOXES)];
      const text = btn.dataset.text;
      const box = boxes.find((el) => el.value === text) || boxes.find((el) => !el.value.trim()) || boxes[boxes.length - 1];
      box.value = box.value === text ? '' : text;
      box.dispatchEvent(new Event('input', { bubbles: true }));
    },
    sendIt() {
      if (!isAnswer(state.questions[play.q], play.draft[play.q])) {
        document.getElementById('space').textContent = twoGaps(state.questions[play.q]) ? 'Fill every gap, or tap Pass.' : 'Type an answer, or tap Pass.';
        return;
      }
      sendAnswers();
      play.sent = true;
      drawPlaying();
      send({ t: 'done', q: play.q, swaps: state.swaps });
    },
    pass() {
      play.draft[play.q] = '';
      sendAnswers();
      play.sent = true;
      drawPlaying();
      send({ t: 'done', q: play.q, swaps: state.swaps });
    },
    scrap() {
      if (confirm('Scrap this question for everyone? You only get one a game.')) send({ t: 'scrap', q: play.q, swaps: state.swaps });
    },
    change() {
      play.sent = false;
      send({ t: 'done', q: play.q, swaps: state.swaps, done: false });
      drawPlaying();
    },
    moreTime() { send({ t: 'moreTime' }); },
    moveOn() {
      if (confirm('Not everyone has answered. Move on anyway?')) send({ t: 'moveOn', q: play.q });
    },
    rate(btn) {
      if (Date.now() - slid < 300) return; // the click that follows a slide
      send({ t: 'rate', card: Number(btn.dataset.i), stars: Number(btn.dataset.n) });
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
      markCards();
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

  // Moving to the next box with the keyboard's return key.
  app.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter') return;
    if (ev.target.matches(BOXES)) {
      const boxes = [...app.querySelectorAll(BOXES)];
      const nextBox = boxes[boxes.indexOf(ev.target) + 1];
      return nextBox ? nextBox.focus() : actions.sendIt();
    }
    if (ev.target.id === 'gtext') { ev.preventDefault(); return actions.addQuestion(); }
    if (ev.target.id === 'code') return ev.target.blur();
    if (ev.target.id === 'name') return ev.target.blur();
    if (ev.target.dataset.entry === 'mate') return actions.keepMate();
    if (ev.target.id === 'mate') return actions.addMate();
  });

  render();
  connect();
  checkVersion();
})();
