# Fun Vs Fam

[Play Fun Vs Fam](https://funvsfam.com/)

An original multiplayer family party game played in the browser on iPads, iPhones and computers. Funny questions, anonymous answers, and everyone gives the other answers one to five stars.

The agreed specification is in [SPEC.md](SPEC.md).

## What works now

- Create a game and join by four-letter code or shared link, no sign-up
- Up to 16 players, each on their own device
- Host settings: rounds, questions a round, timer, and a choice of Kids, Adults, X-rated or Family questions, one pack at a time (the rude ones lock while a child is playing)
- The host can look through the cards coming up before the game, swipe away the ones they don't want, and have Small-E write ten new ones from key words
- Every question has a score out of 100 from how it goes down; the best come up more often, and the owner sees the ranking at /review
- Everybody writes their own answers, with three ideas for anybody who is stuck; each player can scrap one question a game
- A game show of seven challenges in a set running order (challenges.js, with questions from bank.js, brutal.js, fresh.js and short.js); devices remember what they have played, and dull questions come up less
- Whoever a question is about judges it; Who Said That? is a guessing game
- Curtains, a spotlight and sounds made on the device, with a switch
- Rules explained on every device before the game starts
- Funny questions, about half of them about the people playing ("Something Mam would say in the kitchen")
- Five questions together, up to 60 seconds each, advancing as soon as everyone answers or passes, then everybody reviews them together
- The host taps Next to bring up each answer as a whole sentence to read out, with no names
- Everybody picks their top three (3, 2 and 1 points); the winner fills every screen, then who wrote it
- The admin can pass the hosting on between rounds and between games
- One of each name: the second person picks a nickname
- The host controls every step and sees who has scored; scoring is compulsory
- The scores stay secret until the end: leaderboard, top five jokes, who said what, then awards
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

## Owner visit report

Open /visits.html and use VISITS_KEY from the game service in Railway (random, at least 24 characters). Keep it private. Without it the API fails closed. DATA_DIR holds visits.json. The rolling window is 30 days or 10,000 device entries, whichever comes first. Offline time is excluded. A disconnected phone can take until the heartbeat timeout to register. A resume reuses the earlier entry. A fresh join starts another. Nicknames are self-reported and cannot identify unique people.

The join screen explains the recording. Only unshared adult entries include a nickname and approximate IP-derived city. No addresses, coordinates, answers or room codes in the report. Age selection is self-declared. Forwarded addresses and network estimates can be wrong. IP Geolocation by DB-IP (https://db-ip.com, City Lite, CC BY 4.0). The packaged June 2026 snapshot is frozen, so replace it with a maintained source for future updates.

## Solo practice

Leave Small-E enabled and start with one device. Small-E and Small-E Junior each play an answer and randomly rank eligible answers. Normal timers, passes, scoring and double points apply. A second device joining in the lobby restores normal multiplayer. The practice line-up is fixed at Start. Practice votes do not train Small-E.

## New cards from key words

Set ANTHROPIC_API_KEY on the game service (a key from the Claude Console; keep it out of the repository, logs and issues). The host's key words and the pack go to the Claude API and nothing else does. ai.js holds the brief, the checks and the limits: six lots an hour for a game, and AI_DAILY_LIMIT lots a day in all (150 unless set). AI_MODEL changes the model from claude-opus-5-6, which needs 30-day data retention on the Anthropic account. Without a key the game plays as before and the host is told new cards are not switched on.

## Ranking

rated.js gives each question a score out of 100: the share of people asked who wrote an answer, less a share for each time a host binned it, a player scrapped it or somebody called it boring. Unplayed questions count as 70. The score sets how often a question is drawn. /review shows it on every question card, with Ranking: best first and worst first in the order menu, and the cards Small-E wrote under AI-made. The numbers are in DATA_DIR/question-ratings.json.

## Owner deck review

Open /review with REVIEW_PIN (four digits, editor only) or VISITS_KEY, or follow Review the cards under the host's pack switches. Swipe left to keep or right to remove across the packs shown. Undo the latest removal for eight seconds. Family opens first. Search applies to the selected pack and tab. Switch to All packs for the complete list.

The server stores decisions by SHA-256 of type and lower-case wording in DATA_DIR/deck-review.json. Back this file up with the volume. Removals edit the running selection pools and apply again at boot, independent of soft ratings. Existing rounds, user submissions, and the historical Git source are outside the editor. Download removal IDs for source cleanup. Never give the web server a GitHub write token. Compare exported hashes with review.js before pruning literals across source banks, keeping array pairs intact. Run npm test and verify clean startup with the persisted decisions.

## Game history

Open /visits.html with the existing owner key. Search by room code or team, then select Show history. Refresh to see newly closed questions. History starts with games started on this release. An interrupted game includes only questions whose scoring closed. Shared devices play as a team. The results screen shows participants their own game once it ends.

The owner archive uses DATA_DIR/recaps, separately from visits. It retains the newest 1,000 games for up to 30 days, pruning hourly and on access. No record is created from an unfinished draft. No IP address, session token or town is included in a recap.
