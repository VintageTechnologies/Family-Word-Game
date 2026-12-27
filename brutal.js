// The roast. Every question here has to pass the criteria in QUESTIONS.md. Each one has answers
// written for Small-E. An answer for more than one gap is a list, one part for each gap.
// The only names are those of the people playing, and nothing assumes who is related to whom, or
// anybody's age, sex or love life, so it works for friends and colleagues as well as families.
// A row starting with GROWN never names a child: it goes for things a child should not hear
// said about themselves.
const GROWN = Symbol('grown');
const BRUTAL = {
  NAMED: [
    ['{name} is flying the plane. What do they say over the tannoy?', '“Has anybody done this before?”', '“We’re stopping for chips.”'],
    ['{name} is your dentist. What do they say just before the drill?', '“I watched a video.”', '“Let’s see what this one does.”'],
    ['{name} is reading the news. What do they get told off for saying?', '“Boring. Next.”', '“And now, my own opinions.”'],
    ['{name} is giving a speech at a wedding. What’s the first line?', '“For those who don’t know me, sorry.”', '“I’ve been asked to keep it clean, so that’s it.”'],
    ['{name} is your driving instructor. What do they shout first?', '“That was a person!”', '“Other pedal!”'],
    ['{name} sits next to a stranger on a bus. What do they say?', '“Do you want to see my scar?”', '“Budge up, I’ve got a lasagne.”'],
    ['{name} is running a posh hotel. What do they say to the guests?', '“Towels are extra.”', '“You’re back early. I was in your bath.”'],
    ['{name} is a referee. What do they stop the match for?', '“Everybody look at this dog.”', 'Their tea'],
    ['{name} is working in a posh shop. What gets them sacked by lunch?', '“You’re never buying that.”', 'Trying everything on'],
    ['If the police arrested {name}, what would it be for?', 'Impersonating a competent adult', 'Crimes against karaoke'],
    ['Why has {name} been banned from the local supermarket?', 'Testing every single grape', 'Racing the trolleys'],
    ['What would {name} do for £20 and a packet of crisps?', 'Sell the lot of you', 'Things we’d have paid a tenner for'],
    ['What is {name} convinced they’re good at, but really isn’t?', 'Whispering', 'Karaoke'],
    ['What would {name} be caught doing on Google Street View?', 'Losing a fight with a bin', 'Eating chips out of a pocket'],
    ['What would {name}’s neighbours complain about?', 'The recorder practice', 'Everything after nine o’clock'],
    [GROWN, 'What is {name} desperately trying to delete from their phone?', 'Four hundred selfies with a sausage roll', '“How to seem normal”'],
    [GROWN, 'What is the most embarrassing thing {name} could have tattooed?', 'Their own name, spelt wrong', 'A QR code that doesn’t work'],
    [GROWN, 'What is {name}’s biggest red flag?', 'Claps when the plane lands', 'It’s more of a red marquee'],
    ['What does {name} do the second everybody else leaves the room?', 'Eats the good chocolates', 'A victory lap'],
    ['What would {name} blame for losing this game?', 'The chair', 'Everybody else’s sense of humour'],
    ['What would {name}’s one-star review say?', '“Arrived late. Ate everything. Would not have again.”', '“Louder than advertised.”'],
    ['What is {name} definitely going to ruin next?', 'Christmas. Again.', 'Whatever this is'],
    ['What has {name} never once said sorry for?', 'The singing', 'Last time'],
    ['What is the biggest lie {name} tells about themselves?', '“I’m actually very easy-going.”', '“I’m a good listener.”'],
    ['Which ridiculous sport would {name} win a gold medal in?', 'Competitive sulking', 'The hundred-metre snack'],
    ['What would {name} get sent off for in a friendly game of football?', 'Bringing a chair on', 'Arguing with the corner flag'],
    ['What would {name} get nought out of ten for?', 'Listening', 'Effort'],
    ['{name} is running the country. What goes wrong by lunchtime?', 'We’ve invaded Wales by accident', 'Bins every day. Riots.'],
    ['What should {name} be banned from ever doing again?', 'Telling that story', 'Helping'],
    ['What would {name} be the worst possible person to teach?', 'Reverse parking', 'Patience'],
    ['What does {name} always say just before it goes wrong?', '“How hard can it be?”', '“Hold my tea.”'],
    ['What is the real reason nobody lets {name} cook?', 'The fire brigade asked us not to', 'Even the smoke alarm’s given up'],
    ['Which animal is {name} most like, and why?', 'A pigeon. Confident, but lost.', 'A goose. You know why.'],
    ['What would {name} sell the rest of us for?', 'A meal deal', 'Nothing. They’d give us away.'],
    ['Which excuse has {name} used far too many times?', '“My phone died.”', '“I was just about to do it.”'],
    ['Why did {name}’s restaurant close after one day?', 'Beans, three ways', 'The chef ate everything'],
    ['What would make {name} go quiet for a whole hour?', 'A jigsaw and a bag of toffees', 'Losing the remote'],
    ['{name} was famous for five minutes. What ended it?', 'The singing', 'An interview. Any interview.'],
    ['What does {name} do that they think nobody has noticed?', 'Puts the empty carton back', 'Sings the wrong words, with confidence'],
    ['What would {name}’s school report say if the teacher were honest?', '“Loud. Sticky. Good luck.”', '“Has been moved to the corridor.”'],
    ['What would {name}’s rubbish superpower be?', 'Knowing when the kettle’s boiled', 'Turning invisible when it’s time to wash up'],
    ['What would {name} lose an argument with?', 'A sat nav', 'Their own reflection'],
    ['What would {name} turn into a competition?', 'Loading the dishwasher', 'Being tired'],
    ['Which three words would {name} use to describe themselves?', 'Calm, tidy, punctual. No.', 'Modest, brilliant, starving'],
    ['What is {name} still not over?', 'Losing at Monopoly in 2015', 'Being told no, once'],
    ['What would {name} try to sell at a car boot sale?', 'Half a trampoline', 'Somebody else’s car boot'],
    ['What should be announced before {name} walks into a room?', '“Hide the snacks.”', '“Brace.”'],
    ['What would {name} get told off for on a long car journey?', 'The commentary', 'Eating the whole picnic before the motorway'],
    ['What will {name} still be moaning about in ten years?', 'This game', 'Whoever used the last of the milk'],
    ['What would {name} be useless at in a zombie attack?', 'Being quiet', 'Everything after “run”'],
    [GROWN, 'What does {name} say on the phone to sound important?', '“Let’s circle back.”', '“Put it in an email.” There’s no email.'],
    [GROWN, 'What is the most embarrassing thing in {name}’s search history?', '“Is soup a drink”', '“How to look busy”'],
    [GROWN, 'What has {name} bought and used exactly once?', 'The exercise bike. It’s a clothes horse now.', 'A pasta machine'],
    [GROWN, 'What is the oldest thing still in {name}’s wardrobe?', 'A T-shirt from a fun run they didn’t run', 'Trousers they’re “keeping for decorating”'],
    [GROWN, 'What would a lawyer say about {name}?', '“I’d like to represent the other side.”', '“Ka-ching.”'],
    [GROWN, 'What would {name} write on their CV that isn’t strictly true?', '“Fluent in French.” Bonjour. That’s it.', '“Works well in the mornings.”'],
    [GROWN, 'What does {name} do now that they swore they’d never do?', 'Make a noise getting off the sofa', 'Get excited about a new sponge'],
    [GROWN, 'What does {name} do in a video meeting with the camera off?', 'The ironing. In a bath.', 'A full roast dinner']
  ],
  PAIRS: [
    ['{name} and {other} have been arrested together. What happened?', 'A disagreement with a swan', 'They were told not to touch it'],
    ['{name} and {other} have started a business. What are they selling?', 'Second-hand excuses', 'Each other’s stuff'],
    ['What would {name} and {other} get stuck in together?', 'A revolving door', 'A bouncy castle, halfway down'],
    [GROWN, '{name} borrowed {other}’s car. What’s that smell?', 'Regret, and a warm prawn', 'It was like that already'],
    [GROWN, 'What did {name} accidentally send to {other} at 3am?', 'A voice note of snoring', '“Are you awake? I’ve bought a goat.”'],
    [GROWN, '{name} has just walked in on {other} doing what?', 'Kissing the air fryer goodnight', 'A dance. With props.'],
    ['Why is {name} chasing {other} down the street?', 'One of them has the biscuits', 'It started as a hug'],
    ['Who would last longer without their phone, {name} or {other}, and what would the loser do?', 'Neither. We’d hear the crying.', 'Talk to a lamp'],
    ['What is the stupidest thing {name} and {other} have ever argued about?', 'Whether soup is a drink', 'Who said “left”'],
    ['What would {name} swap {other} for?', 'A decent sandwich', 'Ten minutes’ peace'],
    ['{name} is teaching {other} to dance. What does it look like?', 'Two deckchairs in a gale', 'A rescue'],
    ['What would {name} and {other} call their pop group?', 'Two Left Feet', 'The Lost Keys'],
    ['If {name} and {other} had a pillow fight, how would it end?', 'Both need a sit-down', 'Feathers in the gravy'],
    ['What would {name} do with {other}’s phone if it were left unlocked?', 'Change the language to Welsh', 'Order a hot tub'],
    ['What would {name} buy {other} for a joke, and end up keeping?', 'The singing fish', 'A gong'],
    ['What would {name} write in {other}’s birthday card at the last minute?', '“IOU one present.”', '“Happy Birthday.” Crossed out: “Get Well Soon.”'],
    ['How did {name} and {other} end up owning a goat?', 'They thought it was a big dog', 'Nobody read the small print'],
    ['How would {name} describe {other} to the police?', '“Officer, you’ll hear them first.”', '“Guilty. What’s the question?”'],
    ['How did {name} and {other} ruin a posh picnic?', 'A slow cooker and a long extension lead', 'They fought a swan and lost'],
    ['What have {name} and {other} promised never to talk about again?', 'The karaoke', 'What happened to the shed'],
    ['{name} and {other} are running the school disco. What goes wrong?', 'The smoke machine. It was toast.', 'Same song. Three hours.'],
    ['What would {name} borrow from {other} and never give back?', 'The big umbrella', 'Their password'],
    ['{name} and {other} are in charge for the day. What happens first?', 'Lunch', 'We used to have a shed'],
    ['Why are {name} and {other} never allowed to hire a van again?', 'It’s still under the bridge', 'They tried to iron in it'],
    [GROWN, 'What would {name} and {other} spend a whole evening building wrong?', 'A wardrobe. It’s a boat now.', 'The same flat-pack chair, twice']
  ],
  DOUBLES: [
    ['{name} drives a trolley like ________ and parks it like ________', ['a getaway driver', 'an abandoned sofa'], ['a racing pigeon', 'modern art']],
    ['{name} walks like ________ and talks like ________', ['a wardrobe on wheels', 'a broken hoover'], ['a penguin in heels', 'the shipping forecast']],
    ['{name} will do anything for ________, but never for ________', ['a sausage roll', 'exercise'], ['free parking', 'an early night']],
    ['{name} is all ________ and no ________', ['mouth', 'trousers'], ['gravy', 'potatoes']],
    ['Going on holiday with {name} means ________ every morning and ________ every night', ['a spreadsheet', 'crazy golf'], ['a towel race', 'the same story']],
    ['{name} has already ruined ________ and is about to ruin ________', ['the sofa', 'your evening'], ['Christmas', 'Easter']],
    ['{name} packed ________ for the weekend, but forgot ________', ['nine hats', 'any trousers'], ['a waffle maker', 'the tent']],
    ['{name} would sell {other} for ________ and still ask for ________', ['a pasty', 'change'], ['a used bus ticket', 'delivery']],
    ['{name} brings ________ to every party and ________ to every argument', ['no wine', 'a spreadsheet'], ['the mood down', 'a whistle']],
    ['{name} went out for ________ and came home with ________', ['milk', 'a kayak'], ['one lamp', 'six lamps']]
  ],
  TRIPLES: [
    ['{name}’s perfect day: ________, ________ and then ________', ['a lie-in', 'a bigger breakfast', 'a lie-down'], ['chips', 'a duck pond', 'more chips']],
    ['Mix ________ with ________, add ________, and you get {name}', ['a foghorn', 'a beanbag', 'no manners'], ['old gravy', 'false confidence', 'glitter']],
    ['{name} promised us ________, gave us ________ and blamed ________', ['dinner', 'smoke', 'the oven'], ['a quick game', 'a sulk', 'the robot']],
    [GROWN, '{name} walked into the pub quiz with ________, answered everything with ________ and left with ________', ['confidence', '“Paris”', 'the wooden spoon'], ['a flask', '“Is it a horse?”', 'somebody else’s coat']],
    [GROWN, '{name}’s first day in a new job: ________, ________ and ________', ['wrong building', 'free biscuits', 'promoted by accident'], ['a big speech', 'a small fire', 'an early lunch']]
  ]
};

// For adults only, as well as the ones in styles.js.
const ADULT = {
  NAMED: [
    ['How much does {name} tell the doctor they drink, and what’s the truth?', '“Two units.” Two units of what?', 'The doctor has started drinking'],
    ['What is the strangest thing in {name}’s bedside drawer?', 'Three corkscrews and a whistle', 'A single AAA battery'],
    ['What did {name} do to end a first date in ten minutes?', 'Showed them the air fryer photos', 'Ordered for the table. In a French accent.'],
    ['What does nobody tell {name} about their driving?', 'We’ve all written wills', 'The satnav is crying'],
    ['What would {name}’s dating profile say if it were honest?', '“Will cry. May bite.”', '“Photo is from 2009.”'],
    ['What is {name} like after a bottle of wine?', 'The same, but on the table', 'Fluent in crying'],
    ['What did {name} do drunk that they still think nobody saw?', 'Proposed to a kebab', 'Weed in the wardrobe'],
    ['What would get {name} sacked by lunchtime on the first day?', 'The photocopier. Trousers down.', 'The truth'],
    ['What is {name}’s most regrettable text message?', '“Ignore that. Wrong person.” It wasn’t.', '“u up?” To the vicar.'],
    ['What is {name}’s idea of foreplay?', '“Budge up.”', 'Taking the socks off. One of them.'],
    ['What should be written on {name}’s underpants as a warning?', '“Contents may have settled.”', '“Abandon hope.”'],
    ['What would {name} be wearing if the fire alarm went off at 3am?', 'One sock and a traffic cone', 'A towel. A small towel.']
  ],
  PAIRS: [
    ['What would {name} say about {other} after eight pints?', '“No, no. I love them. But what a bellend.”', 'All of it. With diagrams.'],
    ['What would {name} and {other} get thrown out of a spa for?', 'Cannonballs in the hot tub', 'Bringing a kebab into the sauna'],
    ['What happened to {name} and {other} in Magaluf?', 'They own part of a donkey now', 'Matching tattoos. Spelt differently.'],
    ['Whose hangover is worse, {name}’s or {other}’s, and how can you tell?', 'The one asleep in the bath', 'Both. The dog’s left.']
  ]
};

const LISTS = {};
const ANSWERS = {};
const GROWN_ONLY = new Set();
for (const [bank, sets] of [['kids', BRUTAL], ['adult', ADULT]]) {
  LISTS[bank] = {};
  for (const [kind, rows] of Object.entries(sets)) {
    LISTS[bank][kind] = rows.map((row) => {
      const grown = row[0] === GROWN || bank === 'adult';
      const [question, ...answers] = row[0] === GROWN ? row.slice(1) : row;
      ANSWERS[question] = answers;
      if (grown) GROWN_ONLY.add(question);
      return question;
    });
  }
}
module.exports = { LISTS, ANSWERS, GROWN_ONLY };
