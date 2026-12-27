# What makes a question

Agreed with the owner on 25 December 2026. Every question has to pass all of these, whoever wrote it. If it fails one, rewrite it or leave it out.

1. It sets up something ridiculous: a daft situation, a bad habit, or something going wrong.
2. It invites a ridiculous or ridiculing answer, and the players decide how far to go. The question never does the insulting itself, and never asks for insults.
3. It is about what somebody does, never what they are: not looks, age, brains or worth, and not being unloved or left out.
4. Nobody dies. No funerals, graves, last meals or afterlife. There is one exception, for adults only: "What shouldn't you say to your dad at a funeral?"
5. It names only people who are playing, about equally, and guesses nothing about who is related to whom, their age, sex or love life. Children are never named in a rude or grown-up one.
6. Anybody can think of an answer in a few seconds, and it is easy to beat a dull one.
7. Shorter is better, half a dozen words if possible, and never more than three lines of a phone. Say it with a straight face: an ordinary person puzzled, or something official. The question isn't the joke. The answer is.
8. It is our own. The style comes from games like Cards Against Humanity, but no card is copied or reworded. Their licence would let us use them only with credit, under the same licence, and never for money.

The models: "What did I just sit on?", "You're a pilot. What shouldn't you say over the tannoy?" and "What would Vinny smuggle into the cinema?"

Each question belongs to one of the seven challenges, and has to do that challenge's job:

- **Finish Me Off:** a sentence to finish, or what not to say.
- **Roast Me:** about one player, who judges the answers.
- **Bad Advice:** Small-E has a daft problem and asks for help.
- **Double Trouble:** two gaps that make one ridiculous statement.
- **Explain Yourself:** an accusation about a player. It ends "Explain yourself." and the player picks the best excuse.
- **The Missing Link:** "What do X and Y have in common?", where they have nothing in common.
- **Who Said That?:** a confession anybody could make, that gives a clue to who made it. Nothing painful or private.

The owner's questions (bank.js, and his later ones) and the short ones (short.js) are asked first; styles.js lists them as FIRST. The challenges' own questions are in challenges.js. The rest fill in when his have run out or have been played. Players do the sorting after that: questions that are passed, scrapped or called boring come up less.

npm test checks 4, 5 and 7, and catches the commonest failures of 2 and 3. The rest need somebody to read them.

Cards Small-E writes for a host from key words (ai.js) are given these criteria as their brief, and the machine checks for 4, 5 and 7 are run on every one before the host sees it. Nobody has read them, so they are asked only in the room that made them. To put a good one in a pack, the owner reads it and adds it to the source.
