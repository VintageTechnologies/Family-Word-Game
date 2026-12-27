# Fun Vs Fam

Read [SPEC.md](SPEC.md) for the agreed rules, [QUESTIONS.md](QUESTIONS.md) before writing or changing any question, and [README.md](README.md) for setup. Check the current code before treating a planned feature as playable. Keep the game in this repository.

## Family experience

Help players look up from their iPads and play together. Use British English, clear prompts and large touch targets. Preserve the rules screen, one question at a time, Pass and the final editable answer sheet. Keep answers private until review, and keep authors hidden until the vote on a question has closed.

## Artwork

Small-E is the yellow robot host with a star antenna, cyan smile and blue bow tie. public/stage.webp is the theatre, public/marquee.webp the title, public/icon-180.png, icon-512.png and icon-mask-512.png the app icon and public/console.webp the source for the two illustrated buttons. The four quadrants in public/expressions.webp are wave, think, cheer and sulk. Keep controls in HTML and respect reduced motion. Use public/show.js for commentary. Only public events may select jokes. Never hint at the author or react to a private rating before scoring closes.

## Code and checks

- public/app.js renders the game phases. public/sound.js makes the sounds. public/style.css controls layout and artwork.
- server.js serves static assets and owns room state, timers and WebSocket messages. scoring.js turns answers into anonymous cards and counts votes. prompts.js holds the questions, including the ones that name a player. styles.js holds the running order and challenges.js its own questions. rated.js scores how each question goes down. ai.js has Claude write new cards from a host's key words: send it nothing but the key words and the pack.
- Run npm ci, npm test and npm start. Open two independent browser sessions on port 3000. Scoring needs two human devices. Check three devices with Small-E as well. Create, join, pass, edit, reconnect, finish, reveal, vote and check scores.
- Check iPad portrait and landscape, the on-screen keyboard and narrow phones. Report simulated and physical device checks separately.

## Releases and handover

Check the latest main and open pull requests before editing. Record changes, tests and remaining questions in GitHub. For a production release check the Railway family-word-game service, deployed revision, /health and the actual game page. Restarting the server clears in-memory rooms. Keep secrets and player data out of logs and issues.
