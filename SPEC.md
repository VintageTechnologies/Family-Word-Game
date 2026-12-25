# Family Word Game — Specification Rev C

Status: agreed for planning, 25 December 2026. Nothing has been built or published.

Changes from Rev A: the six open decisions in Rev A section 10 are settled (see section 10), a Tie-breaker setting is added, teams are added, and handwriting entry is added in two phases.

Changes from Rev B: there is no separate team mode. Every game is played in teams of one or more players, and a team of one is a solo player. Host is confirmed as the default tie-breaker, the shared team answer sheet is confirmed, and two-step handwriting is confirmed.

## 1. Objective

Create an original multiplayer family word game inspired by category-and-letter games, designed for everyone to play together on their own iPads.

## 2. Game requirements

| Feature | Specification |
|---|---|
| Players | 2–16 |
| Devices | iPads, iPhones and computers |
| Access | Web browser, no installation |
| Registration | None |
| Joining | QR code, shared link or room code |
| Host | One family member controls the game |
| Connectivity | Same house or remotely |
| Video calling | Not included; remote players use FaceTime or similar alongside |
| Teams | Players are grouped into teams of one or more; a team of one is a solo player |
| Answer entry | Typing and handwriting |
| Answers | Private until the round finishes |
| Scoring | Automatic with family adjudication |
| Style | Colourful animated party game |
| Language | British English |

## 3. How to play

1. One person creates a game.
2. Everyone joins and enters their name.
3. The host selects the game settings, including the tie-breaker.
4. The host sets the number of teams and who is on each. By default every player is their own team.
5. A random letter is revealed simultaneously.
6. Everyone completes their category list before time expires.
7. Answers are revealed one category at a time.
8. Everyone reviews the answers and resolves disputes.
9. Scores are calculated and the leaderboard updates.
10. The next round begins.

## 4. Example round

Letter B · 120 seconds

| Category | Example answer |
|---|---|
| An animal | Badger |
| Something in the kitchen | Blender |
| A country | Belgium |
| A famous person | Bradley Walsh |
| Something you wear | Boots |
| A food | Banana |
| A job | Builder |
| Something in the garden | Birdbath |
| A film | Brave |
| Something that makes a noise | Bell |
| A vehicle | Bus |
| Something you take on holiday | Book |

## 5. Scoring

| Answer | Points |
|---|---|
| Valid unique answer | +1 |
| Same answer as another player or team | 0 |
| Incorrect answer | 0 |
| Blank answer | 0 |
| Two qualifying words, e.g. Bob Barker | +2 |
| Three qualifying words | +3 |

The game recognises capitalisation differences, minor spelling variations and potential duplicates, with the family having the final say.

Each team gives one answer per category and scores as a single entry on the leaderboard, whether it has one player or several.

## 6. Game settings

| Setting | Options | Default |
|---|---|---|
| Teams | Number of teams, and who is on each | Every player on their own |
| Rounds | 1–10 | 3 |
| Categories | 5, 8, 10, 12, 15 | 12 |
| Timer | 60, 90, 120, 180 seconds or unlimited | 120 seconds |
| Extra time | Off, or +30 / +60 seconds for chosen players | Off |
| Difficulty | Children, Family, Adults, Expert | Family |
| Difficult letters | Include or exclude | Exclude |
| Bonus points | On/off | On |
| Answer challenges | Host alone or majority vote | Majority vote |
| Tie-breaker | Host or AI | Host |
| Custom categories | On/off | On |

All settings are chosen by the host on the game setup screen before round one. The tie-breaker stays fixed for the whole game.

## 7. Category packs

- General knowledge
- Christmas
- Food and drink
- Animals and nature
- Films and television
- Music
- Sport
- Travel
- Children
- Silly and ridiculous
- Family memories
- Custom family categories

## 8. Features

### Family-specific questions

Personalised categories such as:

- Something Dad always says
- Something Nan would buy
- Somewhere we have been on holiday
- Something that annoys Mum
- An excuse for being late

### Adjudication

Players can challenge an answer and everyone votes anonymously. If the vote is tied, the tie-breaker chosen at the start of the game decides:

- **Host:** the host gives the casting vote.
- **AI:** an AI judge gives the casting vote, with a one-line reason shown to everyone.

The AI is only consulted on tied votes. With the tie-breaker set to Host, the game needs no AI service at all.

### Teams

- There is no separate team mode. The game only needs to know how many teams there are and who is on each.
- The host sets the number of teams and assigns players in the waiting room. A team of one is a solo player.
- A team of two or more shares one answer sheet that every team member can edit from their own device, updating live.
- Each team has one vote in a challenge.

### Younger players

Children play the same categories as everyone else. The host can give chosen players extra time.

### Family awards

At the end of the game, award titles including:

- Funniest answer
- Most original answer
- Fastest thinker
- Most controversial answer
- Comeback champion

### Accessibility

- Large touch-friendly controls
- Adjustable text size
- Extra time for chosen players
- Automatic answer saving
- Reconnection without losing answers
- Portrait and landscape support

## 9. Main screens

| Screen | Purpose |
|---|---|
| Home | Create or join a game |
| Waiting room | See who has joined; pick teams |
| Game setup | Configure the rules |
| Letter reveal | Reveal the round's letter |
| Answer sheet | Enter answers against the clock |
| Answer review | Compare and challenge answers |
| Leaderboard | Show cumulative scores |
| Results | Celebrate the winner and family awards |

## 10. Decisions agreed

| Decision | Agreed |
|---|---|
| Answer entry | Typing and handwriting |
| Answer checking | Family vote; tie-breaker is Host or AI, chosen at the start of the game |
| Game style | Colourful animated party game |
| Children | Same categories, optional extra time |
| Teams | No separate mode; host sets number of teams and who is on each, from the start |
| Team answers | One shared live sheet per team |
| Tie-breaker default | Host |
| Handwriting | Two steps: Scribble first, drawn answer sheet afterwards |
| Remote play | No built-in video calling |

## 11. Build phases

**Phase 1 — playable game**

- Create and join by QR code, link or room code
- Teams of one or more, with a shared live answer sheet
- Typed answers; Apple Pencil works through iPadOS Scribble
- Timer, reveal, duplicate detection, scoring, leaderboard
- Challenges with majority vote and Host tie-breaker
- Category packs and custom categories
- Reconnection and automatic saving

**Phase 2 — extras**

- AI tie-breaker
- Drawn handwriting answer sheet with its own recognition
- Family awards
- Animation and sound polish

## 12. Repository

The game lives in its own new private GitHub repository, separate from any other project, under the GitHub account connected to the Claude account used to build it.

## 13. Future direction

Treat this as the first game on a family party game platform, so that other original family games can be added later using the same multiplayer system.
