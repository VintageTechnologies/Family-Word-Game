# Family Word Game

Read [SPEC.md](SPEC.md) for the agreed rules and [README.md](README.md) for setup. Check the current code before treating a planned feature as playable. Keep the game in this repository.

## Family experience

Help players look up from their iPads and play together. Use British English, clear prompts and large touch targets. Preserve the rules screen, one question at a time, Pass and the final editable answer sheet. Keep answers private until review, and keep authors hidden until the vote on a question has closed.

## Artwork

Pip is the sky-blue baby dragon from Bernie Town. Keep his star pendant, lilac wings and gold markings. The original character is in public/pip.webp. Use public/village.webp behind gameplay and public/welcome.webp for the title and illustrated actions. The home layout crops that image in CSS. Check both orientations if its proportions change. Keep fields, buttons and scores as accessible HTML and respect reduced motion.

## Code and checks

- public/app.js renders the game phases. public/style.css controls layout and artwork.
- server.js serves static assets and owns room state, timers and WebSocket messages. scoring.js turns answers into anonymous cards and counts votes. prompts.js holds the questions, including the ones that name a player.
- Run npm ci, npm test and npm start. Open two independent browser sessions on port 3000. Voting needs three players, so open three for a full check. Create, join, pass, edit, reconnect, finish, reveal, vote and check scores.
- Check iPad portrait and landscape, the on-screen keyboard and narrow phones. Report simulated and physical device checks separately.

## Releases and handover

Check the latest main and open pull requests before editing. Record changes, tests and remaining questions in GitHub. For a production release check the Railway family-word-game service, deployed revision, /health and the actual game page. Restarting the server clears in-memory rooms. Keep secrets and player data out of logs and issues.
