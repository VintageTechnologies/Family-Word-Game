# Family Word Game

An original multiplayer family word game played in the browser on iPads, iPhones and computers. One letter, a list of categories, and no copying.

The agreed specification is in [SPEC.md](SPEC.md).

## What works now (first playable version)

- Create a game and join by four-letter code or shared link, no sign-up
- Up to 16 players, each on their own device
- Host settings: rounds, number of categories, timer, difficult letters, bonus points
- Rules explained on every device before the game starts
- Letter revealed to everyone at the same moment
- Questions one at a time with a Pass button, then all your answers on one page to fill in the ones you passed
- Typed answers, saved as you type, private until the round ends
- Automatic scoring: wrong letters, blanks, duplicates and bonus words
- Review one category at a time; the host can overrule any score
- Leaderboard after each round and final results
- A device that drops out can rejoin without losing its answers

## Not built yet

Teams, challenge voting, QR codes, extra time, further category packs and custom categories, and the Rev D additions (presets, wildcard category, anonymous reveals, funniest-answer vote). Each is a separate task listed in SPEC.md section 11.

## Running it

```
npm install
npm start
```

Then open http://localhost:3000. Run the checks with `npm test`.

## Hosting

The game is a single Node server (`server.js`) that serves the pages in `public/` and keeps devices in sync over a WebSocket. It listens on the `PORT` environment variable, so it runs on Railway with no extra configuration. Games are held in memory, so a redeploy ends any game in progress.
