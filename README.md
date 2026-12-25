# Family Word Game

An original multiplayer family party game played in the browser on iPads, iPhones and computers. Funny questions, anonymous answers, and everyone votes for their favourite.

The agreed specification is in [SPEC.md](SPEC.md).

## What works now

- Create a game and join by four-letter code or shared link, no sign-up
- Up to 16 players, each on their own device
- Host settings: rounds, questions a round, timer, and whether answers must begin with the round's letter
- Rules explained on every device before the game starts
- Funny questions, about half of them about the people playing ("Something Mam would say in the kitchen")
- Questions one at a time with a Pass button, then all your answers on one page to fill in the ones you passed
- The host turns the answers over one at a time, with no names
- Everyone votes for their favourite, never their own; every vote is a point
- Names revealed after each vote, leaderboard after each round, final results
- A device that drops out can rejoin without losing its answers

## Not built yet

A TV stage screen, the host character, game-show styling, saved family packs, teams, QR codes and presets. See SPEC.md.

## Running it

```
npm install
npm start
```

Then open http://localhost:3000. Run the checks with `npm test`.

## Hosting

The game is a single Node server (`server.js`) that serves the pages in `public/` and keeps devices in sync over a WebSocket. It listens on the `PORT` environment variable and is deployed on Railway from `main`. Games are held in memory, so a redeploy ends any game in progress.
