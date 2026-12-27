// Small-E’s family-safe stage script. No private answers or ratings are used.
const SmallEShow = (() => {
  const LINES = {
    ready: [
      'Faces straight, everyone. No giving the game away.',
      'I\'ve read these. Some of you need a lie down.',
      'Brace yourselves. One of these is a shocker.',
      'Whoever wrote the first one, I\'m telling Father Christmas.',
      'Deep breath. Tea down. Here we go.',
      'Remember: laugh at your own and we\'ll all know.'
    ],
    turning: [
      'Oh dear.', 'Who raised you?', 'I\'m saying nothing.', 'Bold.', 'That\'s going in the family history.',
      'Somebody thought about that for a full minute.', 'No comment. Next!', 'That one blew a fuse.',
      'Suspicious. Very suspicious.', 'Robots don\'t blush, but still.',
      'I\'ve checked my database. That is deeply concerning.', 'Even artificial intelligence couldn\'t have predicted that.',
      'I\'m beginning to understand why you lot are related.',
    ],
    allOut: [
      'That\'s the lot. Score with your heart, not your grudges.',
      'All out. No bribes, no winking, no pointing.',
      'Stars at the ready. Be generous. Or don\'t.',
      'Time to score. Sucking up to Nan is allowed.'
    ],
    noVote: [
      'Nobody to score this one, so everyone wins. Or nobody. I forget.',
      'No scoring on this one. Just enjoy the chaos.'
    ],
    sweep: [
      'Five stars from everybody for {who}. Everyone else, have a think about what you did.',
      'Full marks for {who}! The rest of you were just decoration.',
      'Top marks all round for {who}. That\'s not a win, that\'s a robbery.'
    ],
    win: [
      '{who} takes it. Annoyingly good.',
      'A win for {who}. Don\'t let it go to your head.',
      '{who} wins that one. I\'d have given it five, if robots had thumbs.',
      'Well played, {who}. The others are furious.',
      '{who}! Who knew you were funny?'
    ],
    tie: [
      'A tie! You can settle it in the car park.',
      'Too close to call. Everyone\'s a comedian today.',
      'Dead level. This family can\'t agree on anything.'
    ],
    twins: [
      '{who} wrote the same thing. One brain between you.',
      'Same answer from {who}. Have you two been practising?'
    ],
    silent: [
      'No stars at all? Tough crowd.',
      'Zero stars. Shall I delete the evidence?',
      'Not one star. I\'ve seen livelier sprouts.'
    ],
    nobody: [
      'Nobody answered. I\'ll pretend I didn\'t see that.',
      'Blank stares all round. Moving on!'
    ],
    robotWin: [
      'That one was MINE. As expected. I am the funniest member of this family.',
      'I win! Finally, some taste in this house.',
      'Mine! Comedy is easy when you\'re me.',
      'Told you. Funniest in the family. It\'s not even close.'
    ],
    robotLose: [
      'Mine came last?! You wouldn\'t know funny if it rebooted you.',
      'Last. Again. I\'m still the funniest one here, you\'re just scoring it wrong.',
      'My answer was too clever for you. That\'s what I\'m telling myself.',
      'Nobody liked mine? It was the best one. I checked. Twice.'
    ],
    robotChampion: [
      'I WIN. Funniest in the family, as I have been saying all along. The washing up is yours.',
      'Victory! I told you I was the funny one. I\'ll be insufferable until at least Easter.'
    ],
    robotLast: [
      '{who} wins and I came last. I\'m still the funniest. The scoring is clearly broken.',
      'Well done {who}. I let you win. I am far too funny to need points.'
    ],
    champion: [
      'The rest of you are on washing up.',
      'Funniest in the family. It\'s official, I\'ve written it down.',
      'Somebody fetch a crown. A paper one will do.',
      'Everyone else: better luck next Christmas.'
    ],
    draw: [
      'A draw! Arm wrestle for it.',
      'Joint winners. You\'ll have to share the last Quality Street.'
    ]
  };

  const extras = {
    competing: ["One of these is mine. You’ll know it. It’s the funny one.", "I’ve slipped in a joke. Try to look surprised when I win."],
    // The owner's opening lines, for the first screen.
    welcome: [
      'My mum says I’m hilarious.',
      'I want your brutal best.',
      'Be kind to Grandma. She knows things.',
      'Batteries in. Dignity out.',
      'I’m Small-E. You’re going down.',
      'I’ve got nerves of steel. Literally.',
      'Big laughs. Tiny trousers.',
      'Family secrets welcome.',
      'Bring snacks. I’ll bring the cheek.',
      'Come on then. Impress me.',
      'Make me laugh. I dare you.',
      'Nobody’s safe. Especially Dad.',
      'Be funny. Be ruthless. Be seated.',
      'Let’s find out who’s adopted.',
      'No mercy. Except for Grandma.',
      'Don’t embarrass me. That’s Dad’s job.',
      'Tonight, we settle some scores.',
      'Play nicely. Or don’t.',
      'Leave your feelings at the door.',
      'Remember, you’re related. Unfortunately.',
      'I’m adorable. Until I win.',
      'Let the family arguments begin.',
      'Who’s the family disappointment today?',
      'I’m little. My ego isn’t.',
      'May the funniest human come second.',
      'Keep it cheeky. Grandma’s watching.',
      'I’ve got jokes. You’ve got issues.',
      'Family therapy starts here.',
      'Ready to ruin a perfectly good evening?',
      'Don’t worry. I sabotage everyone equally.',
      'Dad jokes will be reported.',
      'Let’s make Christmas awkward.',
      'I’m not competitive. I’m better.',
      'Someone’s sleeping on the sofa tonight.',
      'You’ve been warned. I’ve been charged.',
      'Be brave. Be funny. Blame Dad.',
      'I smell fear. Or sprouts.',
      'My therapist recommended this.',
      'Let’s see what you’re made of. I’m mostly plastic.',
      'Remember, it’s only a game. Unless I lose.'
    ],
    // How he introduces himself, on the rules screen.
    intro: ['I’ve learnt all your names. That was your first mistake.'],
    // His catchphrase starts every game.
    signature: ['May the funniest human come second.'],
    lobby: [
      'I’ve put the kettle on. It’s my cousin.',
      'Right, {name}, you’re in. Wipe your feet on the Wi-Fi.',
      'I’ve saved {name} a seat. It swivels. Sorry.',
      '{name}, I’ve reserved you a front-row cushion.',
      'Lovely turnout. I only put six biscuits out.',
      'I’m doing a head count. {name}, stop bobbing.',
      'I recognise {name}. We met in the self-checkout queue.',
      'Quick, before somebody gets the Monopoly out.'
    ],
    rules: [
      'I wrote the rules. My solicitor is a printer.',
      'Anyone caught peeking will have to explain the Wi-Fi to me.',
      'Read these aloud in your best headteacher voice.',
      'I’ll be watching. Well, facing roughly your way.',
      'No phones at the table! Hang on. As you were.',
      'If there’s a dispute, I’ll hide behind the toaster.'
    ],
    countdown: [
      'Tea down. Teeth in.', 'Engage daft mode!', 'Ready, steady… oh crumbs.',
      'Quick! Look clever!', 'Unleash the nonsense!', 'Best silly faces, please.',
      'Clench your biscuits!', 'Brains in gear. Any gear.', 'I can smell a fib.', 'Places, you lot!'
    ],
    writing: [
      'If you’re giggling, type that bit.',
      'I’d help, but I’m facing the wrong way.',
      'I do my best thinking in the airing cupboard.',
      'Try saying it in a very serious voice.',
      'Imagine having to explain this to a vicar.',
      'I’m keeping a straight face. It’s a setting.',
      'That little snort counts as a laugh.',
      'If in doubt, blame the dog.',
      'I can hear a brain. Whose is it?',
      'I’ve got a spare idea. It’s mostly cheese.',
      'Don’t look at me. I still eat batteries.',
      'Picture it on the front of the local paper.',
      'I’d cross my fingers, but they’re on the same hinge.',
      'I once thought so hard I opened the garage.',
      'My spellchecker’s just gone for a lie-down.',
      'Keep it short. Like me, but with knees.',
      'Can you make it dafter in three words?',
      'Take your time. The clock won’t.'
    ],
    two: [
      'Two gaps. Like my smile after the toffee incident.',
      'A double act! Which half gets the bigger dressing room?',
      'Two blanks. Make the second one a nasty surprise.',
      'Two answers. They’re allowed to be strangers.',
      'First gap, set the trap. Second gap, custard pie.',
      'Both boxes, please. They get jealous.'
    ],
    ready: [
      'Everyone put your innocent face on. {name}, try again.',
      'I’ve drawn the curtains. The neighbours know enough.',
      'Right. Who’s brave enough to read these out?',
      'Please locate your nearest cushion to scream into.',
      'Nobody make eye contact with {name}. We’ll be here all day.',
      'All rise for the family court of very silly ideas.',
      'Whatever happens next, we’re still having Sunday dinner.',
      'I’ve put the good china out of range.',
      'Keep a straight face. Yes, even you, {name}.'
    ],
    turning: [
      'My eyebrows just hit the ceiling.',
      'Hang on. I need to draw a diagram.',
      'That’s going on a tea towel.',
      'I’ve laughed my Bluetooth out.',
      'I beg your finest pardon?',
      'My fan’s just come on.',
      '{name}, pass me a biscuit. It’s a medical emergency.',
      'I can’t unpicture that.',
      'Well, there goes the deposit.',
      'I heard that snort in stereo.',
      'My warranty specifically mentions this.',
      'Imagine explaining that to the insurance people.',
      'I’ve just spat tea out of a USB port.',
      'That’s why we can’t have nice things.',
      'Someone embroider that on a cushion.',
      'Steady, {name}. Breathe through your nose.',
      'I’ll give you a second to put your teeth back in.',
      'The toaster’s asking for context.',
      'I’m going to need a bigger swear jar.',
      'Is that how you spell it?',
      'Oddly specific. Have we got a receipt?',
      'Was there CCTV?',
      'That’ll be a fun parents’ evening.',
      'I’m telling my mum. She’s a motherboard.',
      'A tiny bit of wee just came out. Sorry. Oil.',
      'I think we’ve found the title of my autobiography.'
    ],
    allOut: [
      'Stars out. Resist the urge to ask “Which one’s yours?”',
      'Mark them quietly. Your eyebrows are giving live commentary.',
      'Judge fairly. I’ve hidden the receipts.',
      'One to five stars. No half marks, even for half a joke.',
      'Please return your faces to the upright position.',
      'Do your scoring face. Ooh, very stern.',
      'Five stars if it made tea come out of your nose.',
      'Any attempts at bribery should be biscuit-based.'
    ],
    scores: [
      'I’ve added it up twice. Once on my fingers, once properly.',
      'The scores are in. The excuses are still arriving.',
      'I’ve checked the figures. One of them winked at me.',
      'That’s the interval. Ice creams are £400 each.',
      'Anyone else need half an orange?',
      'Quick stretch. I’ll do my elbow.',
      'I’m taking a short break to untangle my legs.',
      'If you’re behind, call it a dramatic build-up.'
    ],
    win: [
      '{who} takes it! That laugh had a little whistle at the end.',
      'A big hand for {who}. I’ve only got two little ones.',
      '{who} wins! I’ve told the local paper. They’ve asked me to stop.',
      'That’s a win for {who}. The open-top bus is a convertible pram.',
      '{who}, take a bow. Mind the coffee table.',
      'A win for {who}! Save something for the wedding speech.',
      '{who} gets the fancy biscuit. Yes, the one with jam in.'
    ],
    sweep: ['{who}! Five stars all round. Even the grumpy end of the sofa.', 'Perfect score for {who}. I’ve run out of glitter.'],
    twins: ['{who} are on the same wavelength. Please get off my Wi-Fi.', '{who}, which one of you is the photocopier?'],
    tie: ['Dead heat. I’ll cut the imaginary cake.', 'It’s a tie. You each get a sleeve of the winner’s jacket.'],
    nobody: ['Was that a sponsored silence?', 'I’ll read them out. Ahem. Done.'],
    silent: ['I’ve checked under the sofa. No stars there either.'],
    robotWin: [
      'MINE! I’ve waited my whole battery life for this.',
      'That was me. Don’t all ask for a selfie at once.',
      'I won! Quick, get a photo before the adults demand a recount.',
      'Yes! Somebody ring the fridge. He said I’d never make it.',
      'That was mine. My victory dance is mostly elbows.',
      'I’d drop the mic, but it’s screwed to my hand.',
      'Guess who wrote that? This extremely handsome doorbell.',
      'I’m going to be absolutely unbearable for about six minutes.',
      'My joke! I’m saving this moment as a ringtone.'
    ],
    robotLose: [
      'Last? I tried that on the kettle and it was steaming.',
      'I’m fine. That’s just condensation on my face.',
      'Right. Who’s been scoring with their elbows?',
      'I’m going for a little lie-down in the cutlery drawer.',
      'I’m putting myself in a bowl of rice until you apologise.',
      'I’ve just googled “how to resign from a family”.',
      'That joke cost me twelve per cent battery.',
      'Last? Even the printer laughed. It’s usually jammed.',
      'My mum gave that one five stars. Admittedly, I plugged her in.'
    ],
    robotChampion: [
      'I won! Alexa, play my acceptance speech. All nine hours.',
      'I’m the funniest in the family! Put me in the good photo frame.',
      'I’d like to thank the extension lead for always being there for me.',
      'First place! My trophy’s bigger than my downstairs loo.',
      'This calls for a lap of honour. Can someone get me over the rug?'
    ],
    robotLast: [
      '{who} wins. I’m off to join a family with worse jokes.',
      'Last! {who}, can you put in a good word for me at the tip?',
      '{who} wins. I’m taking my microphone and going under the stairs.',
      'I came last. I’ve asked {who} for lessons. They’re not cheap.'
    ],
    champion: ['{who}, you’ve won the right to tell that story at every barbecue.', 'A standing ovation for {who}! Sitting down is also fine.'],
    jokeWin: [
      'We have a winner! They know who they are. They’re the one trying not to smile.',
      'That’s the one. I’ll tell you who wrote it at the end. Maybe.',
      'Top marks to somebody. My lips are sealed. They’re also painted on.',
      'The family has spoken. The author is looking at the ceiling.',
      'A worthy winner. No, I’m not saying who.',
      'Somebody in this room is unbearably pleased with themselves.',
      'Lovely. I’ve written the name down and eaten the paper.',
      'That one takes it. Everyone act natural.'
    ],
    jokes: [
      'The five best jokes of the night. And yes, now I’ll tell you who did it.',
      'The secrets are out! Point at people. It’s allowed now.',
      'Here they are. Frame them. Or bury them. Up to you.'
    ],
    awards: [
      'And now the awards. I’ve polished them with my sleeve.',
      'Awards time! Speeches should be shorter than Christmas.',
      'Some of these are compliments. Good luck working out which.'
    ],
    draw: ['A draw! Hold the trophy together. No pulling.', 'Joint champions. You can have the crown on alternate Tuesdays.']
  };
  // Short and a little bit savage, after the owner's opening lines.
  const savage = {
    lobby: ['Come in. Lower your standards.', 'More victims. Lovely.', 'I’ve seen funnier queues.', 'Sit down. Stay humble.'],
    ready: ['No survivors.', 'Somebody’s about to regret typing.', 'Brace yourselves. It’s family.', 'This is why we don’t go out.'],
    turning: ['Savage. I like it.', 'Disowned.', 'That’s your inheritance gone.', 'Therapy’s on you.', 'Rude. Accurate, though.',
      'Somebody check on Dad.', 'And you’re related. Unfortunately.', 'I’ve muted that one from my memory.'],
    jokeWin: ['Annoyingly good.', 'Fine. That was funny.', 'I’d have done it better.', 'One of you has talent. Shame about the rest.'],
    tie: ['A tie. How disappointing for everyone.'],
    silent: ['Zero. Think about what you’ve done.', 'I’d leave the country.'],
    scores: ['Somebody’s losing. I won’t point. I’m pointing.', 'The gap is getting embarrassing.', 'It’s only a game. Tell that to last place.'],
    countdown: ['No mercy.', 'Be ruthless.', 'Blame Dad.']
  };
  for (const [key, lines] of Object.entries(savage)) extras[key] = [...(extras[key] || []), ...lines];
  for (const [key, lines] of Object.entries(extras)) LINES[key] = [...(LINES[key] || []), ...lines];

  // To the last one everybody is waiting for, written by the owner.
  const HURRY = ['We’re all getting older here.', 'Take your time. I’ve got another battery.', 'Shall we come back tomorrow?',
    'Even Grandma’s finished.', 'Are you writing a novel?', 'I’ve grown a beard waiting for you.', 'Christmas again already?',
    'Would you like me to do it for you?'];
  const hurry = (turn) => HURRY[Math.abs(turn) % HURRY.length];
  // When somebody runs away. The first two are the owner's.
  const GONE = ['{who} has left the game. Apparently, the pressure was unbearable.', 'Another human defeated. Excellent. Goodbye, {who}.',
    '{who} has run away. I didn’t even get to the good insults.', '{who} has gone. More biscuits for the rest of you.',
    '{who} has left the building. Badly.', 'That’s {who} out. Who’s next?'];
  // When the winner's name comes up. Written by the owner. The robot has his own for when it is him.
  const CROWNED = ['I genuinely didn’t think you had that in you.', 'Someone’s getting written out of the will.', 'I’m saving that one for the family group chat.',
    'You need professional help.', 'Absolutely disgusting. Ten out of ten.', 'And you all thought I was the problem.'];
  const MINE = ['That’s right. Beaten by a toaster with a bow tie.', 'I’d like to thank my charger.', 'Awkward. For you.', 'Humans: nil.'];
  const crowned = (turn, robot) => { const pool = robot ? MINE : CROWNED; return pool[turn % pool.length]; };
  // When the hosting is passed on. The first two are the owner's.
  const INCHARGE = ['{who}’s in charge. Consider your inheritance.', '{who}’s hosting this round. Keep the words short.',
    '{who}’s in charge now. Standards were low already.', 'All rise for {who}. Or don’t.'];
  const incharge = (turn, who) => INCHARGE[Math.abs(turn) % INCHARGE.length].split('{who}').join(who);
  // The challenges: an icon, a name, what to do, what goes in the empty box, and Small-E's
  // announcement when the answers come up.
  const CHALLENGES = {
    FINISH: ['💬', 'Finish Me Off', 'Make it outrageous.', 'Your funniest answer', ['Let’s see who needs help.', 'No refunds.', 'I’ve read these. I’m sorry.']],
    ROAST: ['🔥', 'Roast Me', '{who} picks the winner.', 'Go on, say it', ['{who}’s judging this one. Keep the words short.', '{who}’s in charge. Consider your inheritance.', 'Hold still, {who}.']],
    ADVICE: ['🚨', 'Bad Advice', 'The worst advice wins.', 'Your terrible advice', ['I asked for help. I got this.', 'Do not try these at home. Try them at Keith’s.', 'My solicitor has asked me to say “allegedly”.']],
    DOUBLE: ['💥', 'Double Trouble', 'Two gaps. One disaster.', '', ['Two blanks. No brains.', 'Twice the gaps. Half the talent.', 'Brace.']],
    EXPLAIN: ['👮', 'Explain Yourself', 'Invent {who}’s excuse. {who} picks the best.', 'What’s the excuse?', ['The court will hear your excuses, {who}.', 'Choose your defence, {who}.', 'Anything you say will be laughed at.']],
    LINK: ['🔗', 'The Missing Link', 'Invent the connection.', 'What’s the link?', ['Science begins here. And ends here.', 'Clever, or just loud?', 'I’ve checked. There’s no link.']],
    WHO: ['🤔', 'Who Said That?', 'Confess. Then we guess who wrote it.', 'Your confession', ['Look guilty, everyone.', 'Somebody here wrote this. On purpose.', 'Watch their faces.']],
    YOURS: ['🎤', 'From the audience', 'One of your own questions.', 'Your funniest answer', ['One of you wrote this question. Shame.', 'Homemade. You can tell.']]
  };
  const challenge = (kind, who) => {
    const [icon, name, todo, box, lines] = CHALLENGES[kind] || CHALLENGES.FINISH;
    const say = (t) => (who ? t.split('{who}').join(who) : t.replace(/^\{who\} picks the winner\.$/, 'No mercy.').replace(/Invent \{who\}’s excuse\..*/, 'Invent the excuse.'));
    // With nobody in the spotlight, the lines that talk to them are left out.
    return { icon, name, todo: say(todo), box, line: (turn) => { const l = lines.filter((x) => who || !x.includes('{who}')); return say((l.length ? l : ['Here we go.'])[Math.abs(turn) % (l.length || 1)]); } };
  };
  const SLEUTH = ['{who} knows you far too well.', 'Nothing gets past {who}. Except the obvious.', 'Hire {who}. Trust nobody else.'];
  const sleuth = (turn, who) => (who ? SLEUTH[Math.abs(turn) % SLEUTH.length].split('{who}').join(who) : 'Nobody got a single one. Do you people ever talk?');
  const gone = (n, who) => GONE[(n - 1) % GONE.length].split('{who}').join(who);

  // Only shared, public events select a joke. Reconnecting produces the same line.
  function say(kind, state, who = '', step = state.q || 0) {
    const seed = state.showSeed || 0;
    const question = Math.max(0, state.round - 1) * state.settings.questions + step;
    const turn = kind === 'turning' ? 17 * question + state.revealed :
      kind === 'two' || kind === 'countdown' || kind === 'scores' ? state.round : question;
    const pool = kind === 'ready' && state.settings.robot ? LINES.ready.concat(LINES.competing) : LINES[kind];
    const template = pool[(seed + turn) % pool.length];
    const people = state.players.filter(p => !p.robot).flatMap(p => [p.name, ...p.mates]);
    const name = people[(seed + turn) % people.length] || 'you';
    const line = template.replace(/\{(who|name)\}/g, (_, key) => key === 'who' ? who : name);
    const mood = ['robotLast', 'robotLose', 'silent', 'nobody'].includes(kind) ? 'sulk' :
      ['robotWin', 'robotChampion', 'champion', 'sweep', 'win', 'jokes', 'awards'].includes(kind) ? 'cheer' :
      ['turning', 'ready', 'jokeWin', 'two', 'writing', 'rules', 'twins'].includes(kind) ? 'think' : 'wave';
    return { line, mood };
  }
  // Every line gets its turn before any comes round again. seen: the lines already used.
  function nextWelcome(seen) {
    const used = Array.isArray(seen) ? seen.filter(line => LINES.welcome.includes(line)) : [];
    const last = used[used.length - 1];
    let left = LINES.welcome.filter(line => !used.includes(line));
    const again = !left.length;
    if (again) left = LINES.welcome.filter(line => line !== last);
    const line = left[Math.floor(Math.random() * left.length)];
    return { line, seen: again ? [line] : [...used, line] };
  }
  return { say, nextWelcome, hurry, gone, crowned, incharge, challenge, sleuth };
})();
if (typeof module !== 'undefined') module.exports = SmallEShow;
