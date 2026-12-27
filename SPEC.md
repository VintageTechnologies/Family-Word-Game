# Fun Vs Fam — Specification Rev AB

Status: Rev Z approved, 25 December 2026. Rev AA and Rev AB are built, awaiting the owner's check. The first playable version (the baseline in section 11) is built. The Rev D additions are not built yet.

Changes from Rev AA: the game show, requested 25 December 2026, and fairer scoring, requested 27 December 2026. A comedy game show hosted by Small-E. The players are the comedians. Tagline: "You know these people. Use it against them." Where this differs from anything below, this takes precedence.

- An invitation link opens one screen: your name, adult or child, your team, and Join the game. There is no room code to type and no choice between joining and creating. A device already in that game goes straight back in. If the game has ended, the code box appears. Requested 27 December 2026.
- Seven challenges, in this order for a game of ten: Finish Me Off, Roast Me, Bad Advice, Double Trouble, Explain Yourself; then The Missing Link, Roast Me, Who Said That?, Bad Advice, Double Trouble. A longer game goes round again, and the last question of any game is Double Trouble, for double points. Questions written by players come first, as From the audience.
- Everybody still goes straight through the round at their own speed. The show is the reviewing.
- Roast Me and Explain Yourself are judged by whoever they name, who does not answer that one. The judge picks one winner, for five points. With two devices, or if the judge's device has gone or the host skips them, everybody picks a top three instead. A question about two people is judged by the first one named.
- Who Said That? has no funniest answer. Everybody guesses who wrote each one, for two points a right guess, and then everybody is unmasked. It needs three suspects, counting Small-E; with fewer, another challenge takes its place.
- Curtains open on each answer, a golden spotlight falls on the winner, and the champion gets a golden microphone. Sounds are made on the device (sound.js). They play on the host's device only, unless somebody switches theirs on, and there is a switch at the top of every screen.
- Left out on purpose, by the golden rule: a spinning wheel and animated podiums. They take time or space without getting a laugh.
- The Kids switch is now called Cheeky. Triple trouble is no longer asked.
- The cards coming up (Rev AA) follow the running order and show which challenge each one is for. Binning or scrapping one brings another for the same challenge. Cards Small-E writes for a host still go first: one about a player is a Roast Me, one with two gaps is Double Trouble, and the rest are Finish Me Off.
- Small-E does not vote, so one more person can pick him than can pick anybody who does. His points are scaled down to match: with two people voting he used to beat a first place with two seconds. On a tie with a person, the person is shown as the winner.
- The voting screen shows what each pick is worth, before and after it is made, and the winner's screen says how it was decided.

Changes from Rev Z, requested 26 December 2026. Where they differ from the lists below, these take precedence.

- Cards coming up. In the waiting room every host can look through the questions for the game, one at a time, and swipe: left keeps a card, right bins it. A binned card never comes back in that room and another of the same kind takes its place. Only the host sees them, and the names go in when the game starts. The game then asks those questions in that order, with the finale last. Changing the pack, the rounds or the questions a round deals again.
- One pack at a time. Choosing Kids, Adults, X-rated or Family switches the others off. This replaces "in any mixture" in Rev R. The server still accepts a mixture, so nothing else changes if this is reversed.
- A score for every question, out of 100: how many of the people asked wrote an answer, less a share each time a host bins it, a player scraps it or somebody calls it boring. A question that has never come up counts as 70. High scores come up more often and low ones less; the rules for resting a question are unchanged. The owner's page at /review shows the master ranking, best or worst first, with the numbers behind each score.
- New cards from key words. The host types a key word or two and Small-E writes ten new question cards with Claude (Anthropic). The host picks any number and they go to the front of the cards coming up. Only the key words and the pack are sent: no names, answers or room codes. A card may say {name}, which the game fills in, except with X-rated on. Cards that break a rule a machine can check (QUESTIONS.md 4, 5 and 7) are dropped before the host sees them. They are asked only in that room, are marked as written by Small-E, are ranked like the game's own, and are listed for the owner at /questions and under AI-made at /review. Cards written with Adults or X-rated on go if that pack is switched off or a child joins. Six lots an hour for a game and 150 a day in all (AI_DAILY_LIMIT). Needs ANTHROPIC_API_KEY on the game service; without it the host is told it is not switched on.

Changes from Rev Y, requested 25 December 2026, after playing it.

- Every question has to pass the criteria in QUESTIONS.md. About forty roasts were rewritten to suit, and questions about funerals, graves, last meals and heaven are no longer asked, including four from Question Bank Rev A. The one exception is behind the Adults switch.
- Short, straight-faced questions in the style of Cards Against Humanity, all our own (short.js). They and the owner's own questions are asked first. The rest fill in when his have run out or have been played.
- A new style, exactly what not to say ("You're a pilot. What shouldn't you say over the tannoy?"), takes one of the two places for ridiculous situations in every ten. Some of the roasts work the same way, with a player in the job.

Changes from Rev X, requested 25 December 2026. Where they differ from the Rev W list below, these take precedence.

- Top three instead of one vote. Everybody picks the funniest, then second, then third, from the answers that are not their own: three points, two and one. With fewer than three to choose from they pick as many as there are. Tapping a pick again takes it back; the last pick from the last person ends the voting. The answer with the most points is the winner on every screen.
- The host stays the host. At every interval, between rounds and between games, the admin can pass the hosting to any connected player, or take it back. This replaces being asked after every three games. Small-E announces a new host at the start of the round.
- Whoever has a name first keeps it. Anybody else, on another device, is asked for a nickname before they can join, and so is a team-mate; nobody is numbered any more. Small-E's name is his. A name put down twice on one device counts once.
- Clean sweep now means everybody who could put the answer first.

Changes from Rev W, requested 25 December 2026. The golden rule: every feature has to make people laugh, make answering easier or keep the game moving. If it does none of those it comes out.

- Ten questions a game: two rounds of five. Everybody goes straight through the five at their own speed, 30 seconds each at most, without waiting; then the host reads the answers out, a question at a time. The last one still going gets the red screen, and the host can start without the stragglers.
- People write their own answers. "I'm stuck" offers three ideas, only to whoever asks: answers written for that question, then odds and ends. An idea can be changed before it goes in.
- One vote each, for the funniest, not for your own. There are no star ratings. A vote can be changed until the last one is in; the last vote ends the voting. The host can carry on without somebody who has wandered off.
- The funniest answer fills every screen, then two seconds later who wrote it, then a remark from Small-E. This replaces keeping authors secret until the end. Who wrote the other answers still comes out at the end.
- Every vote is a point, and the last question of the game counts double. The scores are not sent to anybody's device until the leaderboard at the end.
- In every ten questions: four roast somebody by name, four are random (two ridiculous situations, one sentence to finish, one bit of chaos), one has two gaps and one sets two players against each other. They come in any order. The roasts are in brutal.js, the rest in fresh.js, with nearly all of Question Bank Rev A (bank.js), whose questions about "our family" are asked of whoever is in the room. X-rated names nobody, so other kinds take the place of those. The finale has three gaps.
- The only names in the Kids, Adults and X-rated questions are those of people playing. They mention no invented relatives and assume nothing about who is related to whom, or anybody's age, sex or love life. Everybody is named about as often as everybody else. Questions about looks, age, phones, tattoos and the like never name a child. Relatives appear only with the Family switch on.
- A question is never repeated in a game. Each device remembers the last 600 it has played, as fingerprints, and a game starts with ones that nobody there has seen. "Boring? Tell me quietly" makes a question come up less often, and nobody is told. One that most people pass on, or that keeps being scrapped, is rested. Now and then Small-E brings back one of the best jokes of the night in a completely different question.
- Scrapping a question takes it out for everybody, whoever had answered it, and puts a new one on the end.
- Small-E introduces himself on the rules screen: "I've learnt all your names. That was your first mistake."

Changes from Rev V, requested 25 December 2026:

- The person who creates a room is its admin, as well as its first host. After every block of three games the admin is asked, on the awards screen and in the waiting room, who hosts the next three, and it comes back to the admin after that. The host cannot remove the admin. If the host's device loses connection the admin can take over at any time. If the host leaves, the admin takes over; if the admin leaves, the next player becomes admin.
- When somebody leaves a game, a robot plays on in their place, named after them (StevenBot), from the question being asked. It adds to their score, plays cards or Small-E's written answers, does not score anybody, and its jokes are credited to it and not to the person. It goes at the end of the game, or when they come back.
- Small-E announces anybody who leaves, and nags the last one still to answer or score with a new line every five seconds. The lines are the owner's, with four more for leaving.
- Small-E guides people through setting up, one bubble at a time beside the thing it is about: five steps for the host (share, who's in, how rude, settings, start) and two for players. Each device sees it once, can skip it, and can bring it back with Help. The joining and creating screens and the first question each have one bubble too.
- The opening screen offers to clear the name saved on the device. The name is only ever saved on that device and is not part of the link.
- The reading out starts with the first answer already showing, on every device at once, instead of a face-down card. The top of the screen tells the host to read it out loud and tells everybody else who is reading.

Changes from Rev U, requested 25 December 2026:

- Every screen is blue: navy panels, white writing and gold rims. Gold buttons are the main thing to tap and blue ones everything else. Only boxes to type in are cream. The words on the answer cards are centred.
- The last player still to answer gets the pulsing red screen, as the last one to score already did.
- "Leave, I'm scared" is at the top right of every screen in a game and goes back to the main menu. The game carries on without them; their score and jokes stay for the ending; if they were the host, the next player takes over. Joining again under the same name, on the device they left on, gives them their score back; the device proves it with the private token it was given when it first joined. Anybody else using that name joins as a new player. When the last player leaves, the game ends.
- The bar with the question and clock no longer sticks to the top, because Safari coloured the strip behind the clock to match its rim. The time left is also shown beside the answer cards.

Changes from Rev S, requested 25 December 2026: the Kids pack, which is the main game, is the owner's Question Bank Rev A, in bank.js: 25 everyday madness, 25 naming one player, 15 family rivalries naming two, 15 family secrets, 15 with two gaps and 5 with three. One two-gap question was reworded because it resembled a published card. A second hundred, written with gaps so that any card fits, is in extra.js and is asked alongside; Small-E plays a card on those.

- A round of the card game asks one of each kind in this order: everyday, one player, two players, family secret, two gaps; longer rounds go round again. Packs without a kind use an everyday question instead. Questions written by players still come first.
- The very last question of the game is triple trouble, with three gaps, and every star on it counts double. Small-E introduces it. With Kids switched off it has two gaps.
- Small-E has two answers written for each of the hundred questions and uses those before playing a card, so his answer fits the question.
- A question with three gaps takes three cards or three typed answers; a gap left empty makes it a pass.
- Questions about arrest, prison, police, last meals, heaven or gravestones never name a child.
- The game keeps count of how its own questions go down, by their wording before any names go in: one that is scrapped half the times it comes up (after five showings), or averages under a star and a half (after four games and twelve scores), is rested while there are others to ask. Questions written by players are not counted.

Changes from Rev R, requested 25 December 2026: the game plays like a cross between a card game of outrageous answers and a family roast.

- Four switches for the host, in any mixture, with at least one on: Kids (the default: daft and savage, safe for any age), Adults (rude, boozy, innuendo), X-rated (filthy and sweary) and Family (the original questions). Questions come evenly from what is on, and answer cards only from what is on, except that a single over-18s pack is topped up with some Kids cards. Adults and X-rated need the host to confirm that everybody is 18 or over, are marked on every device, and are switched off and locked by the server while a child under 16 is playing.
- Each device holds six answer cards. A player plays one, or types their own. A card fills the first empty gap; tapping it again takes it back. After each question the cards played and the oldest one are replaced. Nobody holds the same card as anybody else until the pack runs out. With only Family on there are no cards.
- Most questions are nonsense about nothing in particular; about one in four roasts somebody playing. With X-rated on nobody is ever named, because players are usually related. Who is who is only asked when Family is the only switch on.
- Each player can scrap one question a game. Everybody gets a new one with a fresh clock, and sees who scrapped it.
- How an answer scored is never shown. After the scoring the game goes straight to the next question. The end shows the best five jokes in order, without their stars. Players' totals are still shown after each round.

Changes from Rev Q, requested 25 December 2026:

- The opening screen is one illustrated stage with no cream panel, from the owner's picture. It has one of Small-E's 40 opening lines, written by the owner (a different one each time, none repeated until all have been seen; tap for another), your name, Adult or Child, and picture buttons to join or create a game. The next screen has the room code (when joining), a child's age, and anyone else on the team. Only the boxes to fill in are cream.
- Everyone answers the same question at the same time, for 30 seconds at most (or 15, 20 or no limit). The next question comes up as soon as everybody has answered or passed, or when the time is up; what has been typed by then counts. This replaces the pooled timer, the page of all your answers at the end of the round, and the extra time for under-10s. The host can still give 30 more seconds or move on without waiting. A device that has lost connection is waited for, for five seconds. After the last question the reading out begins, and the host controls every step from there.
- Answers are shown as whole sentences wherever they appear, with the player's words picked out. The host taps Next to bring up each one, on its own and large, to read out.
- The host chooses the type of questions: silly and sweet (the originals), cheeky and savage (the default, mixing new short savage ones with the originals), or rude, for adults only. The rude ones are full of innuendo and drink but not explicit, and the ones about two players avoid romance because players are usually related. They need the host to confirm that everybody is 18 or over, are marked on every device before the game starts, and are locked by the server while a child under 16 is playing: if a child joins, the game goes back to cheeky. Small-E has his own rude answers for them.
- Small-E starts every game with his catchphrase, "May the funniest human come second.", on the countdown to round one.
- At the bottom of the opening screen is the release number and the date and time it went live, in UK time. The number goes up by one each time a new commit goes live, starting from 10.
- The layout fits an iPhone with Safari's bars showing. Added to the Home Screen, the artwork runs to the very top.

Changes from Rev P, requested 25 December 2026: the game knows who everybody is, relative to the youngest player, so somebody who is both a dad and a son is described once. Each person is set as an adult or a child under 16, adult to begin with. Only a child gives an age; adults are never asked. The youngest is worked out from the children's ages; the host can correct it, or choose if there are no children. In the waiting room each person except the youngest is asked one question, "Who are you to Lydia?", answered with one tap: Mam, Dad, Sister, Brother, Nan, Grandad, Auntie, Uncle, Cousin or Somebody else. Names such as Mam or Auntie Jean answer it by themselves, it can be left unanswered, and the device remembers it. One or two questions a round are then about the youngest and a relative who is playing; ordinary questions about Dad, Mum, Nan or Grandad use the real one's name; and a few grown-up questions are never about a child. Ages are still never sent to other devices or saved, though everyone sees who the youngest is.

Changes from Rev O, requested 25 December 2026, from a family game:

- The host controls every step. A round does not end by itself when everyone finishes or the time runs out, and scoring does not close by itself: the host is told everyone is ready and moves on.
- Scoring is compulsory. The host has a list that ticks each player once they have scored every joke, and cannot move on until all are ticked. Players who have lost connection are not waited for, and the host can skip somebody who has wandered off, for that question.
- The last player still to score has a background that pulses from bright to dark red saying everyone is waiting for them.
- Small-E heads every scoring screen with just "SCORE THE JOKES NOW!". The rules screen explains how and why.
- The thumbs-down means no points. Its wording changes with every joke, starting from "Nul pwaa!", and is the same on every device.
- Nobody is told who wrote what until the end. After each question, and after each round, answers are shown with their stars but no names, and Small-E gives no clues.
- The ending has three steps: the leaderboard, the top five jokes with who wrote them and a full list of who said what, then the awards and the question for the next game.
- Both leaderboards run from first to last. Players keep their own colour; every other screen keeps joining order.
- Answers are up to 80 letters, or 38 for each gap, which fits ordinary sentences in three lines on a phone. They are shown in sentence case.
- Everyone is asked for a question after every round as well as at the end of a game, and can pass. It is asked in the very next round.
- The timer is set per question (20, 30, 45, 60 or 90 seconds, or unlimited; 45 by default) and pooled over the round, so time saved on one question can be spent on another. The host can give everyone 30 more seconds, as often as needed, even after the time is up. Under-10s still get half as long again.
- Pages reload themselves when a new version is released.

Changes from Rev N, requested 25 December 2026: on an iPhone the stage artwork is part of the page and runs under Safari's toolbar to the bottom of the screen. Safari fills the strip behind the clock with one plain colour, so that is matched to the arch. Added to the Home Screen, the artwork fills the whole screen.

Also in Rev O: with DATA_DIR set, a game in progress is saved every few seconds and carries on after a release or restart, answers and scores included; devices rejoin by themselves and the timer is not charged for the gap. The saved copy, which includes that game's answers, goes when the game is forgotten, about three hours after it was last used. Ages are not written down.

Changes from Rev M, requested 25 December 2026: at the end of a full game each player is asked whether they want to add a question for the next game. They can say no, or write one with up to two gaps, and add more. The host sees who is deciding, writing, done or not adding one, and is warned before moving on while somebody is still deciding. In the next game with the same room, player questions are asked before the game's own, taking turns between devices when there are more than fit in a round, and show who wrote them when asked. Nobody else sees one before it is asked, and it is never used by another group. Each is recorded with who wrote it, when and in which game. The owner's private page at /questions, behind a passcode the owner chooses on first visit, lists them all. Players are told the owner can see what they add. Needs DATA_DIR on a Railway volume to last between releases.

Changes from Rev L, requested 25 December 2026: joining is two steps. Step 1, "Who's playing?": your name, your age (optional), anyone else on your team with their ages, then Join a game or Host a new game. Step 2: enter the game code. An invitation link fills the code in. The host sees each team arrive in the waiting room and starts when everyone is in. The device remembers step 1 for next time. Ages are optional, are kept only in memory for the game (never saved), and are never sent to other devices. A device with anyone under 10 gets half as long again on the timer; other devices lock when their own time is up.

Changes from Rev K, requested 25 December 2026, from the first family game with Small-E:

- Small-E works out what kind of answer each question wants (something said, a place, a reason, something done, a food, a name or title, or a thing) and answers with a line of that kind. He only brings back a family answer where a thing fits.
- Every answer being scored has a thumbs-down, "Doesn't fit". It is worth no points and counts as that device's score. It is on every card, so it does not show which answer is Small-E's, and for his it is what he learns relevance from. Stars can be tapped or slid along.
- Small-E learns across games. For each of his lines he keeps the stars it received and the thumbs-downs for each kind of question. A line most of the room thumbs down is not used for that kind of question again; lines that score well are chosen more often; a line scored often and poorly is nearly retired.
- What his learning keeps: his own line, the kind of question, star totals and thumbs-down counts. No names, no questions, and nothing a player wrote.
- The learning is saved to DATA_DIR when that is set (a Railway volume). Without it, it lasts only until the next release or restart.

Changes from Rev J, requested 25 December 2026: the waiting room lists every device in joining order as it arrives, with its connection state, and the host confirms that list before the game starts. The host can remove a player from the waiting room. Joining retries by itself, ignores spaces and capitals in the code, accepts a pasted link, and keeps what was typed. A link to a new game overrides the last game a device played. Codes use only letters that are hard to confuse.

Changes from Rev I, agreed 25 December 2026:

- Small-E can play as a competitor (a host setting, on by default). He puts one anonymous answer into every question, from his own list or, now and then, an answer the family liked earlier in the game. He has his own colour and place on the scores, celebrates when he wins and sulks when he loses, and teases players by name during reveals. He gives no stars. Because every device scores his card, one more than scores anyone else's, his stars are scaled down to match.
- One question a round has two gaps, when the round has five or more questions. It gets two answer boxes; filling only one counts as a pass.
- A single letter or digit is not an answer and counts as a pass.
- /status reports how many games are being played, so a release can wait until nobody is playing.
- Agreed for later, not built: rotating judge as an optional mode, ready-made answer cards, double-points finale, hall of fame, quick-fire rounds, photo rounds, audience reactions, family and adults question banks. Star scoring stays the default.

Changes from Rev H, agreed 25 December 2026: a player can add the people sharing their device (up to five more) in the waiting room. A team such as "Dad & Lydia" has one answer sheet, one set of scores to give, one colour and one total, but every person on it can be named in the questions. Everybody is named once before anybody is named again, carrying on from round to round.

Changes from Rev G, agreed 25 December 2026: the letter is removed altogether, so the only aim is to be funny. The single favourite vote is replaced by scoring: on their own device every player gives every answer except their own one to five stars, and a player's score is all the stars their answers receive. Scoring closes when everyone has scored every answer, or when the host closes it. Two players are now enough. Players stay in joining order on every screen, scores included, and each has their own colour tile. The awards become: funniest answer of the game, full marks, great minds, hardest to please, soft touch and pass master. Where sections 3 to 6 still mention the letter or a favourite vote, this paragraph takes precedence.

Changes from Rev F, to make the game funnier: the question list grows from 82 to 175; each round includes one or two questions that set two players against each other ("What Mam really thinks of Dad's cooking"); the host character (now Small-E) comments on every reveal and result, with the same line on every device; the scores screen shows the answer of the round; the final screen gives family awards (funniest answer of the game, clean sweep, great minds, ahead of their time, pass master). Rules and scoring are unchanged.

Changes from Rev E, from the first family test: the game is now about being funny, not about unique answers. Every question is a funny prompt, about half of them name the people playing, every question is voted on, and votes are the points. Uniqueness scoring, bonus words, wrong-letter marking and host overrules are removed. The letter becomes an optional constraint, on by default. Sections 3 to 6 are rewritten; where later sections still describe the old scoring, sections 3 to 6 take precedence.

Changes from Rev D, also from the first family test: the rules are explained on screen before the game starts; questions are given one at a time with a Pass button; at the end of the questions all of a player's answers are shown on one page so the passed ones can be filled in.

Changes from Rev C: a design principle is added; answers are revealed anonymously; duplicates are shown once as "N teams said this"; one funniest-answer vote per round is added; every round includes one wildcard category; game presets are added; live reactions are added, with the flag reaction starting a challenge; the build plan is split into a working baseline and separate tasks; the second game is recorded in the platform roadmap as Phase 3.

## 1. Objective

Create an original multiplayer family party game inspired by category-and-letter games, designed for everyone to play together on their own iPads.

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
2. Everyone joins and enters the name the family knows them by, such as Mam, Dad or Nan.
3. The host sets the game settings.
4. The rules are shown on every device. The host starts round one when everyone is ready.
5. If the letter is switched on, a random letter is revealed simultaneously.
6. Each player is given the questions one at a time, and answers or passes each one.
7. After the last one, the player sees all their answers on one page and can fill in any they passed, until time expires or they finish.
8. For each question, the host turns the answers over one at a time with no names attached.
9. Everyone votes for their favourite answer. Nobody can vote for their own.
10. The names are revealed, with the votes each answer received.
11. The leaderboard updates and the next round begins.

## 4. Example round

Letter B · 5 questions · 120 seconds

| Question | Example answer |
|---|---|
| Something Mam would say in the kitchen | "Bloody hell, who moved my good knife?" |
| Something Dad would get wrong on the supermarket shopping list | Bin bags instead of bagels |
| A terrible name for a baby | Brian the Third |
| Christmas was going perfectly until Grandad arrived with ________ | Bagpipes |
| Something you shouldn't put in a microwave | Budgie |

## 5. Scoring

| Answer | Points |
|---|---|
| Each vote an answer receives | +1 |
| Passed or blank | 0 |

- Every question is voted on. Each player has one vote per question and cannot vote for their own answer.
- If two or more players wrote the same answer, it is shown once and each of them scores its votes.
- The vote closes by itself when everyone has voted, or when the host closes it.
- Names are never shown before the vote on that question has closed.
- Voting needs at least three players. With fewer, answers are revealed but nobody scores.
- With the letter on, an answer that does not begin with the letter is flagged when names are revealed, but still counts. The family decides with its votes.

## 6. Game settings

| Setting | Options | Default |
|---|---|---|
| Rounds | 1–10 | 3 |
| Questions a round | 3, 5, 8, 10 | 5 |
| Timer | 60, 90, 120, 180 seconds or unlimited | 120 seconds |
| Letter | On: answers must begin with the round's letter. Off: anything goes | On |

All settings are chosen by the host before round one.

### Questions

- Every question is written to invite a funny answer. Some are fill-in-the-blank sentences.
- About half the questions in each round are about the people playing, using the names they joined with, shared round fairly. Examples: "Something Mam would say in the kitchen", "Something Dad would get wrong on the supermarket shopping list".
- No question repeats within a game until the list runs out.

Still to come from earlier revisions: presets, teams, extra time, challenge flags, the AI tie-breaker and saved family packs. These will be revisited against how the game now plays.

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
| Game style of play | Funniest answer wins; every question voted on; votes are points |
| Personal questions | About half the questions name the people playing |
| Question flow | Rules first; one question at a time with Pass; all answers on one page at the end |
| Hosting | Railway, deployed from the `main` branch of the GitHub repository |

## 11. Build plan

The immediate priority is getting the family playing together on their iPads. Gameplay feedback from real games then refines Rev D.

### Baseline — built

Kept working on `main` at all times:

- Create and join by four-letter code or shared link
- Host settings: rounds, questions a round, timer, letter on or off
- Rules explained on every device before round one
- Questions one at a time with Pass, then all answers on one page to fill in the passed ones
- Funny questions, about half of them naming the people playing
- Host turns answers over one at a time, anonymously
- A vote on every question, then names and votes revealed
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
