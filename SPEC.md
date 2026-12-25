# Family Word Game — Specification Rev E

Status: approved, 25 December 2026. The first playable version (the baseline in section 11) is built. The Rev D additions are not built yet.

Changes from Rev D, from the first family test: the rules are explained on screen before the game starts; questions are given one at a time with a Pass button; at the end of the questions all of a player's answers are shown on one page so the passed ones can be filled in.

Changes from Rev C: a design principle is added; answers are revealed anonymously; duplicates are shown once as "N teams said this"; one funniest-answer vote per round is added; every round includes one wildcard category; game presets are added; live reactions are added, with the flag reaction starting a challenge; the build plan is split into a working baseline and separate tasks; the second game is recorded in the platform roadmap as Phase 3.

## 1. Objective

Create an original multiplayer family word game inspired by category-and-letter games, designed for everyone to play together on their own iPads.

### Design principle

The game should encourage everyone to look up from their iPads, laugh, argue, discuss answers and interact with each other. The iPads facilitate the family entertainment; the family provides most of it.

When a feature is being weighed up, this principle decides.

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
| Answers | Private until the round finishes, then revealed anonymously |
| Scoring | Automatic with family adjudication |
| Style | Colourful animated party game |
| Language | British English |

## 3. How to play

1. One person creates a game.
2. Everyone joins and enters their name.
3. The host picks a preset or sets the game settings, including the tie-breaker.
4. The host sets the number of teams and who is on each. By default every player is their own team.
5. The rules are shown on every device. The host starts round one when everyone is ready.
6. A random letter is revealed simultaneously.
7. Each player is given the categories one at a time, and answers or passes each one.
8. After the last one, the player sees all their answers on one page and can fill in any they passed, until time expires or they finish.
9. Each category is revealed in turn: answers appear anonymously one at a time, then the names and points are shown.
10. On the wildcard category, everyone votes for the funniest answer before the names are shown.
11. Everyone reviews the answers and resolves any challenges.
12. Scores are calculated and the leaderboard updates.
13. The next round begins.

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
| Wildcard: something Dad would take on holiday | Britain's entire supply of biscuits |

## 5. Scoring

| Answer | Points |
|---|---|
| Valid unique answer | +1 |
| Same answer as another team | 0 |
| Incorrect answer | 0 |
| Blank answer | 0 |
| Two qualifying words, e.g. Bob Barker | +2 |
| Three qualifying words | +3 |
| Funniest answer of the round | +2 bonus |

The game recognises capitalisation differences, minor spelling variations and potential duplicates, with the family having the final say.

Each team gives one answer per category and scores as a single entry on the leaderboard, whether it has one player or several.

### Funniest-answer bonus

- There is one funniest-answer vote per round, held on the wildcard category.
- Each team has one vote and cannot vote for its own answer.
- Voting is anonymous, and team identities stay hidden until the vote has closed.
- The winning answer earns 2 bonus points on top of its normal score. Normal scoring is unchanged.
- The vote needs at least three teams; with fewer it is skipped.
- The host can switch the bonus off.
- Proposed, to confirm after play-testing: if the vote is tied, every tied answer earns the bonus.

## 6. Game settings

| Setting | Options | Default |
|---|---|---|
| Preset | See below, or Custom | Family classic |
| Teams | Number of teams, and who is on each | Every player on their own |
| Rounds | 1–10 | 3 |
| Categories | 5, 8, 10, 12, 15 | 12 |
| Timer | 60, 90, 120, 180 seconds or unlimited | 120 seconds |
| Extra time | Off, or +30 / +60 seconds for chosen players | Off |
| Difficulty | Children, Family, Adults, Expert | Family |
| Difficult letters | Include or exclude | Exclude |
| Bonus points | On/off | On |
| Funniest-answer bonus | On/off | On |
| Answer challenges | Host alone or majority vote | Majority vote |
| Tie-breaker | Host or AI | Host |
| Custom categories | On/off | On |

All settings are chosen by the host on the game setup screen before round one. The tie-breaker stays fixed for the whole game.

### Presets

A preset fills in the settings in one tap; the host can still change any of them afterwards.

| Preset | Categories | Timer | Rounds |
|---|---|---|---|
| Quick game | 5 | 60 seconds | 3 |
| Family classic | 12 | 120 seconds | 3 |
| Party game | 5 | 60 seconds | 5 |
| Children's game | 5 | 180 seconds | 3 |
| Expert | 15 | 120 seconds | 5 |
| Relaxed | 10 | Unlimited | 3 |

Party game favours humorous categories.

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
- Wildcards (one is added to every round, see section 8)

## 8. Features

### Anonymous answer reveals

For each category:

1. Answers appear one at a time with no names attached, so everyone can react before knowing who wrote what.
2. An answer given by more than one team is shown once, as "3 teams said this", and scores nothing.
3. On the wildcard category, the funniest-answer vote is held and closed.
4. The names and points are then revealed.

Team identities are never shown before the funniest-answer vote has closed.

### Wildcard category

Every round contains one deliberately ridiculous category. It is included within the selected category count, so a 12-category round contains 11 standard categories and one wildcard. Examples:

- Something you shouldn't say at a wedding
- Something you wouldn't want to find in your bed
- A terrible name for a baby
- Something Mum would confiscate
- An excuse for missing Christmas dinner
- Something you shouldn't put in a microwave

### Family-specific questions

Personalised categories such as:

- Something Dad always says
- Something Nan would buy
- Somewhere we have been on holiday
- Something that annoys Mum
- An excuse for being late

### Live reactions

During answer reveals anyone can react, and reactions appear briefly on everyone's screen without interrupting play:

- 😂 Hilarious
- ❤️ Brilliant
- 🤔 Really?
- 👏 Clever
- 🚩 Challenge

The flag is not a separate feature: tapping it is how a challenge is started.

### Adjudication

A player challenges an answer by tapping the flag, and every team votes anonymously. If the vote is tied, the tie-breaker chosen at the start of the game decides:

- **Host:** the host gives the casting vote.
- **AI:** an AI judge gives the casting vote, with a one-line reason shown to everyone.

The AI is only consulted on tied votes. With the tie-breaker set to Host, the game needs no AI service at all.

### Teams

- There is no separate team mode. The game only needs to know how many teams there are and who is on each.
- The host sets the number of teams and assigns players in the waiting room. A team of one is a solo player.
- A team of two or more shares one answer sheet that every team member can edit from their own device, updating live.
- Each team has one vote in a challenge and one vote for the funniest answer.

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
| Game setup | Choose a preset and configure the rules |
| Rules | Explain the game before round one |
| Letter reveal | Reveal the round's letter |
| Questions | Answer or pass one category at a time, against the clock |
| Your answers | See all your answers on one page and fill in the ones you passed |
| Answer reveal | Show answers anonymously, vote, then show names and points |
| Leaderboard | Show cumulative scores |
| Results | Celebrate the winner and family awards |

## 10. Decisions agreed

| Decision | Agreed |
|---|---|
| Answer entry | Typing and handwriting |
| Handwriting | Two steps: Scribble first, drawn answer sheet afterwards |
| Answer checking | Family vote; tie-breaker is Host or AI, chosen at the start of the game |
| Tie-breaker default | Host |
| Game style | Colourful animated party game |
| Children | Same categories, optional extra time |
| Teams | No separate mode; host sets number of teams and who is on each |
| Team answers | One shared live sheet per team |
| Remote play | No built-in video calling |
| Answer reveals | Anonymous, one at a time; names shown afterwards |
| Duplicates | Shown once as "N teams said this" |
| Funniest answer | One vote per round, on the wildcard category, +2 bonus |
| Voting anonymity | Team identities hidden until the funniest-answer vote has closed |
| Wildcard | One per round, counted within the selected number of categories |
| Challenges | Started with the flag reaction; one mechanism, not two |
| Question flow | Rules first; one question at a time with Pass; all answers on one page at the end |
| Hosting | Railway, deployed from the `main` branch of the GitHub repository |

## 11. Build plan

The immediate priority is getting the family playing together on their iPads. Gameplay feedback from real games then refines Rev D.

### Baseline — built

The first playable version, kept working on `main` at all times:

- Create and join by four-letter code or shared link
- Host settings: rounds, categories, timer, difficult letters, bonus points
- Rules explained on every device before round one
- Letter revealed to everyone together
- Questions one at a time with Pass, then all answers on one page to fill in the passed ones
- Typed answers, saved automatically, private until the round ends
- Automatic scoring: wrong letters, blanks, duplicates, bonus words
- Review one category at a time, with the host able to overrule any score
- Leaderboard and final results
- Reconnection without losing answers

### Phase 1 — Rev D additions

Each is a separate development task on its own branch, merged into `main` only when it works, so the baseline is never broken.

| Task | Addition |
|---|---|
| D1 | Game presets |
| D2 | Wildcard category in every round, within the category count |
| D3 | Anonymous answer reveal sequence, with "N teams said this" for duplicates |
| D4 | Funniest-answer vote and bonus (depends on D2 and D3) |

### Phase 1 — remaining Rev C items

| Task | Addition |
|---|---|
| C1 | Teams of one or more with a shared live answer sheet |
| C2 | QR code joining |
| C3 | Challenge voting with Host tie-breaker |
| C4 | Extra time for chosen players |
| C5 | Further category packs and custom categories |

### Phase 2

| Task | Addition |
|---|---|
| E1 | Live reactions, with the flag starting a challenge (depends on C3) |
| E2 | AI tie-breaker |
| E3 | Drawn handwriting answer sheet with its own recognition |
| E4 | Family awards |
| E5 | Animation and sound polish |

## 12. Repository and hosting

The game lives in its own private GitHub repository, `VintageTechnologies/family-word-game`, separate from any other project. It is hosted on Railway as its own project and deploys from `main`.

## 13. Platform roadmap

This word game is the first game on a family party game platform. Other original family games can be added later using the same rooms, teams, timers, voting, animations and leaderboard.

| Phase | Game | Status |
|---|---|---|
| 1–2 | The word game in this specification (working title: Letter Dash) | In progress |
| 3 | A comedy sentence game (working title: Blankety Bonkers) | Recorded only; not started |

### Phase 3 — comedy sentence game

Not to be started until the word game has been played and refined.

- The game presents one sentence with a gap, for example: "Christmas was going perfectly until Grandad arrived with ________."
- Everyone secretly writes an answer, as free text or from suggested cards.
- Answers are revealed anonymously, everyone votes, and the most popular answer wins the round.
- The objective is to make everyone laugh rather than to find unique answers.
