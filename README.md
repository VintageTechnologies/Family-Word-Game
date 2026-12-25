# Funny Vs Family

An original multiplayer family party game played in the browser on iPads, iPhones and computers. Funny questions, anonymous answers, and everyone gives the other answers one to five stars.

The agreed specification is in [SPEC.md](SPEC.md).

## What works now

- Create a game and join by four-letter code or shared link, no sign-up
- Up to 16 players, each on their own device
- Host settings: rounds, questions a round, timer, and a switch each for Kids, Adults, X-rated and Family questions (the rude ones lock while a child is playing)
- A hand of six answer cards to play, or type your own; each player can scrap one question a game
- The main pack is the owner's hundred questions (bank.js), one of each kind a round, with Small-E's own answers; the last question of the game has three gaps for double points; questions that keep falling flat are rested
- Rules explained on every device before the game starts
- Funny questions, about half of them about the people playing ("Something Mam would say in the kitchen")
- Everyone on the same question together, 30 seconds at most, moving on as soon as everybody has answered or passed
- The host taps Next to bring up each answer as a whole sentence to read out, with no names
- Everyone scores every answer but their own out of five stars on their own device; every star is a point
- The host controls every step and sees who has scored; scoring is compulsory
- Authors stay secret until the end: leaderboard, top five jokes, who said what, then family awards
- Add the people sharing your device; you answer as a team and all of you can be named in the questions
- Small-E can play too, with his own answers and score; rounds of five or more questions include a two-gap challenge
- One tap in the waiting room says who each person is to the youngest player, and the questions use it
- The opening screen shows the release number and when it went live, also at /version
- /status shows how many games are in play
- After every round, and at the end, each player can write a question for the next one or pass; the owner sees who wrote what at /questions
- Small-E learns from stars and thumbs-downs. Set DATA_DIR to a folder on a volume to keep what he learns between releases
- Players keep their own colour on every screen; leaderboards run from first to last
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
