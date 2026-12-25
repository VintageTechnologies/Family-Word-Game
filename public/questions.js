// The owner's private page: every question players have added, and who added it.
(() => {
  const app = document.getElementById('app');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let pass = '';
  let who = '';
  let questions = [];

  async function ask(action, id) {
    const res = await fetch('/api/added', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, pass, id }) });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error);
    return body;
  }

  function gate(claimed, error) {
    app.innerHTML = `
      <h1 class="title">Added questions</h1>
      <form class="card enter">
        <h2>${claimed ? 'Enter your passcode' : 'Choose a passcode'}</h2>
        <p class="muted">${claimed ? 'Only you can see who added what.' : 'This keeps the list private to you. Use at least 8 characters, and keep it somewhere safe.'}</p>
        <input type="password" id="pass" aria-label="Passcode" autocomplete="${claimed ? 'current-password' : 'new-password'}">
        ${error ? `<p role="alert" class="error">${esc(error)}</p>` : ''}
        <button class="green gap">${claimed ? 'Show the questions' : 'Set passcode'}</button>
      </form>`;
    app.querySelector('form').onsubmit = async (ev) => {
      ev.preventDefault();
      pass = document.getElementById('pass').value;
      try { questions = (await ask(claimed ? 'list' : 'claim')).questions; list(); } catch (err) { gate(claimed, err.message); }
    };
  }

  function list(error) {
    const people = [...new Set(questions.map((a) => a.by))].sort();
    if (!people.includes(who)) who = '';
    const shown = questions.filter((a) => !who || a.by === who).reverse();
    app.innerHTML = `
      <h1 class="title">Added questions</h1>
      <div class="card">
        <p class="muted">Every question players have written at the end of a game. Each one is only asked in that group's next game.</p>
        <label for="who">Added by</label>
        <select id="who"><option value="">Everyone (${questions.length})</option>${people.map((p) =>
    `<option value="${esc(p)}"${p === who ? ' selected' : ''}>${esc(p)} (${questions.filter((a) => a.by === p).length})</option>`).join('')}</select>
        ${error ? `<p role="alert" class="error">${esc(error)}</p>` : ''}
      </div>
      <div class="card">${shown.length ? `<ul class="added">${shown.map((a) => `
        <li>
          <strong>${esc(a.text)}</strong>
          <div>Added by <b>${esc(a.by)}</b></div>
          <div class="muted">${new Date(a.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} · game ${esc(a.game)}</div>
          <div class="row">
            <button class="ghost" data-do="remove" data-id="${a.id}">Delete</button>
          </div>
        </li>`).join('')}</ul>` : '<p class="muted">Nobody has added a question yet.</p>'}</div>`;
  }

  app.addEventListener('change', (ev) => { if (ev.target.id === 'who') { who = ev.target.value; list(); } });
  app.addEventListener('click', async (ev) => {
    const btn = ev.target.closest('[data-do]');
    if (!btn || (btn.dataset.do === 'remove' && !confirm('Delete this question for good?'))) return;
    try { questions = (await ask(btn.dataset.do, btn.dataset.id)).questions; list(); } catch (err) { list(err.message); }
  });

  ask('hello').then((r) => gate(r.claimed), () => { app.innerHTML = '<p class="card">Could not reach the game. Refresh to try again.</p>'; });
})();
