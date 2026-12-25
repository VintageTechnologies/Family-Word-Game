// The owner's private page: every answer people have added, and who added it.
(() => {
  const app = document.getElementById('app');
  const KINDS = { thing: 'A thing', said: 'Something said', place: 'A place', reason: 'A reason', doing: 'Something done', food: 'A food', title: 'A name or title' };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let pass = '';
  let who = '';
  let answers = [];

  async function ask(action, id) {
    const res = await fetch('/api/added', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, pass, id }) });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error);
    return body;
  }

  function gate(claimed, error) {
    app.innerHTML = `
      <h1 class="title">Added answers</h1>
      <form class="card enter">
        <h2>${claimed ? 'Enter your passcode' : 'Choose a passcode'}</h2>
        <p class="muted">${claimed ? 'Only you can see who added what.' : 'This keeps the list private to you. Use at least 8 characters, and keep it somewhere safe.'}</p>
        <input type="password" id="pass" aria-label="Passcode" autocomplete="${claimed ? 'current-password' : 'new-password'}">
        ${error ? `<p role="alert" class="error">${esc(error)}</p>` : ''}
        <button class="green gap">${claimed ? 'Show the answers' : 'Set passcode'}</button>
      </form>`;
    app.querySelector('form').onsubmit = async (ev) => {
      ev.preventDefault();
      pass = document.getElementById('pass').value;
      try { answers = (await ask(claimed ? 'list' : 'claim')).answers; list(); } catch (err) { gate(claimed, err.message); }
    };
  }

  function list(error) {
    const people = [...new Set(answers.map((a) => a.by))].sort();
    if (!people.includes(who)) who = '';
    const shown = answers.filter((a) => !who || a.by === who).reverse();
    app.innerHTML = `
      <h1 class="title">Added answers</h1>
      <div class="card">
        <p class="muted">Each answer is already used in the game it was added in. Approve it and Small-E can use it in every game.</p>
        <label for="who">Added by</label>
        <select id="who"><option value="">Everyone (${answers.length})</option>${people.map((p) =>
    `<option value="${esc(p)}"${p === who ? ' selected' : ''}>${esc(p)} (${answers.filter((a) => a.by === p).length})</option>`).join('')}</select>
        ${error ? `<p role="alert" class="error">${esc(error)}</p>` : ''}
      </div>
      <div class="card">${shown.length ? `<ul class="added">${shown.map((a) => `
        <li class="${a.approved ? 'ok' : ''}">
          <strong>${esc(a.text)}</strong>
          <div>Added by <b>${esc(a.by)}</b></div>
          <div class="muted">${KINDS[a.kind]} · ${new Date(a.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} · game ${esc(a.game)}</div>
          <div class="row">
            <button class="${a.approved ? 'ghost' : 'green'}" data-do="${a.approved ? 'unapprove' : 'approve'}" data-id="${a.id}">${a.approved ? 'Stop using' : 'Approve'}</button>
            <button class="ghost" data-do="remove" data-id="${a.id}">Delete</button>
          </div>
        </li>`).join('')}</ul>` : '<p class="muted">Nobody has added an answer yet.</p>'}</div>`;
  }

  app.addEventListener('change', (ev) => { if (ev.target.id === 'who') { who = ev.target.value; list(); } });
  app.addEventListener('click', async (ev) => {
    const btn = ev.target.closest('[data-do]');
    if (!btn || (btn.dataset.do === 'remove' && !confirm('Delete this answer for good?'))) return;
    try { answers = (await ask(btn.dataset.do, btn.dataset.id)).answers; list(); } catch (err) { list(err.message); }
  });

  ask('hello').then((r) => gate(r.claimed), () => { app.innerHTML = '<p class="card">Could not reach the game. Refresh to try again.</p>'; });
})();
