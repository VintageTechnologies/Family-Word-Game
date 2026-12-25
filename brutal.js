// The roast. Clean enough for anyone to read out, but nobody gets off lightly. Each question has
// answers written for Small-E. An answer for more than one gap is a list, one part for each gap.
// The only names are those of the people playing, and nothing assumes who is related to whom, or
// anybody's age, sex or love life, so it works for friends and colleagues as well as families.
// A row starting with GROWN never names a child: it goes for things a child should not hear
// said about themselves.
const GROWN = Symbol('grown');
const BRUTAL = {
  NAMED: [
    ['If the police arrested {name}, what would it be for?', 'Impersonating a competent adult', 'Crimes against karaoke'],
    ['Why has {name} been banned from the local supermarket?', 'Testing every single grape', 'Racing the trolleys'],
    ['What would {name} do for £20 and a packet of crisps?', 'Sell the lot of you', 'Things we’d have paid a tenner for'],
    ['What is {name} convinced they’re good at, but really isn’t?', 'Whispering', 'Everything, sadly'],
    ['What would {name} be caught doing on Google Street View?', 'Losing a fight with a bin', 'Eating chips out of a pocket'],
    ['What would {name}’s neighbours complain about?', 'The recorder practice', 'Everything after nine o’clock'],
    [GROWN, 'What is {name} desperately trying to delete from their phone?', 'Four hundred selfies with a sausage roll', '“How to seem normal”'],
    [GROWN, 'What is the most embarrassing thing {name} could have tattooed?', 'Their own name, spelt wrong', 'A QR code that doesn’t work'],
    [GROWN, 'What is {name}’s biggest red flag?', 'Claps when the plane lands', 'It’s more of a red marquee'],
    ['What does everybody say about {name} the second they leave the room?', '“Finally.”', '“Count the biscuits.”'],
    ['What is the most annoying thing about {name}?', 'How long have you got?', 'The breathing'],
    ['What would {name}’s one-star review say?', '“Arrived late. Ate everything. Would not have again.”', '“Louder than advertised.”'],
    ['What is {name} definitely going to ruin next?', 'Christmas. Again.', 'Whatever this is'],
    ['What has {name} never once said sorry for?', 'The singing', 'Last time'],
    ['What is the biggest lie {name} tells about themselves?', '“I’m actually very easy-going.”', '“I’m a good listener.”'],
    ['What is the nicest thing you can honestly say about {name}?', '“They’re consistent.”', '“We’ve had worse.”'],
    ['Why was {name} picked last for the team?', 'There was a bin available', 'They’d already lost the ball'],
    ['What would {name} get nought out of ten for?', 'Listening', 'Effort'],
    ['What is {name}’s worst feature as a human being?', 'The opinions', 'You can hear them coming'],
    ['What should {name} be banned from ever doing again?', 'Telling that story', 'Helping'],
    ['Why do {name}’s friends really put up with them?', 'Guilt', 'They’ve got a trampoline'],
    ['What does {name} think they’re good at, when everybody knows the truth?', 'Directions', 'Being right'],
    ['What is the real reason nobody lets {name} cook?', 'The fire brigade asked us not to', 'Even the smoke alarm’s given up'],
    ['Which animal is {name} most like, and why?', 'A pigeon. Confident, but lost.', 'A goose. You know why.'],
    ['What would {name} sell the rest of us for?', 'A meal deal', 'Nothing. They’d give us away.'],
    ['Which excuse has {name} used far too many times?', '“My phone died.”', '“I was just about to do it.”'],
    ['If {name} were a smell, what would it be?', 'Damp confidence', 'Yesterday’s chips'],
    ['What would finally make {name} stop talking?', 'A power cut', 'Science has no answer'],
    ['What do strangers think when they first meet {name}?', '“Who let this one out?”', '“Oh no. It’s coming over.”'],
    ['When did {name} peak?', 'Breakfast', 'We’re still waiting'],
    ['What would {name}’s school report say if the teacher were honest?', '“Loud. Sticky. Good luck.”', '“Has been moved to the corridor.”'],
    ['What does {name} actually contribute to this group?', 'Washing up, for others to do', 'Noise'],
    ['What would {name} lose an argument with?', 'A sat nav', 'Their own reflection'],
    ['How does {name} ruin a perfectly nice day?', 'By getting up', '“I’ve had an idea.”'],
    ['Which three cruel words describe {name} best?', 'Loud, late, crumbs', 'Bless their heart'],
    ['What is {name} still not over?', 'Losing at Monopoly in 2015', 'Being told no, once'],
    ['How much would {name} go for at a car boot sale?', '50p, or nearest offer', 'You’d have to pay them to take it'],
    ['What should be announced before {name} walks into a room?', '“Hide the snacks.”', '“Brace.”'],
    ['What is the worst thing about sitting next to {name}?', 'The commentary', 'The elbows'],
    ['What will {name} still be moaning about in ten years?', 'This game', 'Whoever used the last of the milk'],
    ['What would {name} be useless at in a zombie attack?', 'Being quiet', 'Everything after “run”'],
    [GROWN, 'What will people really be saying at {name}’s funeral?', '“Is there a buffet?”', '“Who’s got the wifi password?”'],
    [GROWN, 'What is the most embarrassing thing in {name}’s search history?', '“Is soup a drink”', '“How to look busy”'],
    [GROWN, 'What has {name} completely given up on?', 'Trousers with buttons', 'Sucking it in'],
    [GROWN, 'What is {name}’s worst crime against fashion?', 'Those sandals. With those socks.', 'All of it'],
    [GROWN, 'What would a lawyer say about {name}?', '“I’d like to represent the other side.”', '“Ka-ching.”'],
    [GROWN, 'What did {name} want to be when they grew up, and what went wrong?', 'Astronaut. Then came crisps.', 'Tall'],
    [GROWN, 'How has {name} aged?', 'Like a banana in a gym bag', 'Loudly'],
    [GROWN, 'What do {name}’s workmates call them behind their back?', '“Not my problem.”', '“The meeting that could’ve been an email.”']
  ],
  PAIRS: [
    ['{name} and {other} have been arrested together. What happened?', 'A disagreement with a swan', 'They were told not to touch it'],
    ['{name} and {other} have started a business. What are they selling?', 'Second-hand excuses', 'Each other’s stuff'],
    [GROWN, 'Why has {name} taken out a restraining order against {other}?', 'The singing', 'Too many voice notes'],
    [GROWN, '{name} borrowed {other}’s car. What’s that smell?', 'Regret, and a warm prawn', 'It was like that already'],
    [GROWN, 'What did {name} accidentally send to {other} at 3am?', 'A voice note of snoring', '“Are you awake? I’ve bought a goat.”'],
    [GROWN, '{name} has just walked in on {other} doing what?', 'Kissing the air fryer goodnight', 'A dance. With props.'],
    ['Why is {name} chasing {other} down the street?', 'One of them has the biscuits', 'It started as a hug'],
    ['Who is the bigger disappointment, {name} or {other}, and why?', 'It’s a draw. A disappointing one.', 'Whoever answered this'],
    ['What does {name} really say about {other} behind their back?', '“They mean well.” They don’t.', 'Exactly what you’d hope they wouldn’t'],
    ['What would {name} swap {other} for?', 'A decent sandwich', 'Ten minutes’ peace'],
    ['Why did {name} get all the talent and leave none for {other}?', 'There was a queue', 'What talent?'],
    ['Which insult has {name} been saving up for {other}?', '“You’re the before photo.”', '“I’ve met brighter toast.”'],
    ['If {name} and {other} had a fight, how would it end?', 'Both need a sit-down', 'An ambulance and a biscuit'],
    ['How much would {name} pay to make {other} go away?', 'Everything. In coins.', 'They’ve started a collection'],
    ['What does {name} pretend to like about {other}?', 'The cooking', 'The company'],
    ['What is the most honest thing {name} could write in {other}’s birthday card?', '“You’re not getting any better.”', '“I kept the receipt.”'],
    ['What would {name} do first if {other} moved out?', 'Burn the slippers', 'Change the locks'],
    ['How would {name} describe {other} to the police?', '“Officer, you’ll hear them first.”', '“Guilty. What’s the question?”'],
    ['What would {name} save from a fire before {other}?', 'The air fryer', 'The other shoe'],
    ['What do {name} and {other} have in common that they should both be ashamed of?', 'Us', 'The dancing'],
    ['What is {name} better than {other} at, which isn’t saying much?', 'Breathing through the nose', 'Losing'],
    ['What is {name} secretly jealous of {other} for?', 'Not having to live with themselves', 'Nothing springs to mind'],
    ['Why should nobody ever leave {name} and {other} in charge?', 'We used to have a shed', 'Two brains, one battery'],
    [GROWN, 'What would {name} carve on {other}’s gravestone?', '“At last, some peace.”', '“Still late.”'],
    [GROWN, 'What did {name} say about {other} that can never be taken back?', '“I’ve seen better ankles on a table.”', '“It does make you look big.”']
  ],
  DOUBLES: [
    ['{name} has the brains of ________ and the charm of ________', ['a spoon', 'a parking fine'], ['a damp sock', 'a wasp']],
    ['{name} walks like ________ and talks like ________', ['a wardrobe on wheels', 'a broken hoover'], ['a penguin in heels', 'the shipping forecast']],
    ['{name}’s best quality is ________, and their worst is ________', ['leaving', 'coming back'], ['silence', 'theoretical silence']],
    ['{name} is all ________ and no ________', ['mouth', 'trousers'], ['gravy', 'potatoes']],
    ['Living with {name} is like living with ________, but with more ________', ['a goose', 'complaints'], ['a teenager', 'back pain']],
    ['{name} has already ruined ________ and is about to ruin ________', ['the sofa', 'your evening'], ['Christmas', 'Easter']],
    ['The only difference between {name} and ________ is ________', ['a wheelie bin', 'the bin gets taken out'], ['a toddler', 'the toddler improves']],
    ['{name} would sell {other} for ________ and still ask for ________', ['a pasty', 'change'], ['a used bus ticket', 'delivery']],
    ['{name} brings ________ to every party and ________ to every argument', ['no wine', 'a spreadsheet'], ['the mood down', 'a whistle']],
    ['We ordered ________, but we got {name} and ________', ['a genius', 'a strong smell'], ['a quiet life', 'their opinions']]
  ],
  TRIPLES: [
    ['The story of {name}’s life: ________, ________ and then ________', ['born', 'peaked at four', 'this'], ['big dreams', 'small effort', 'crisps']],
    ['Mix ________ with ________, add ________, and you get {name}', ['a foghorn', 'a beanbag', 'no manners'], ['old gravy', 'false confidence', 'glitter']],
    ['{name} promised us ________, gave us ________ and blamed ________', ['dinner', 'smoke', 'the oven'], ['a quick game', 'a sulk', 'the robot']],
    [GROWN, 'Here lies {name}, who loved ________, hated ________ and was finally finished off by ________', ['pies', 'stairs', 'pies'], ['moaning', 'being moaned at', 'an open window']],
    [GROWN, '{name} has the body of ________, the brain of ________ and the manners of ________', ['a sleeping bag', 'a satsuma', 'a seagull'], ['a deckchair', 'a slightly used sponge', 'a goose']]
  ]
};

// For adults only, as well as the ones in styles.js.
const ADULT = {
  NAMED: [
    ['How much does {name} tell the doctor they drink, and what’s the truth?', '“Two units.” Two units of what?', 'The doctor has started drinking'],
    ['What is the saddest thing in {name}’s bedside drawer?', 'Hope', 'A single AAA battery'],
    ['Why would a first date with {name} end at the toilet window?', 'The door was too slow', '“Let me tell you about my air fryer.”'],
    ['What does nobody tell {name} about their driving?', 'We’ve all written wills', 'The satnav is crying'],
    ['What would {name}’s dating profile say if it were honest?', '“Will cry. May bite.”', '“Photo is from 2009.”'],
    ['What is {name} like after a bottle of wine?', 'The same, but on the table', 'Fluent in crying'],
    ['What did {name} do drunk that they still think nobody saw?', 'Proposed to a kebab', 'Weed in the wardrobe'],
    ['What would get {name} sacked by lunchtime on the first day?', 'The photocopier. Trousers down.', 'The truth'],
    ['What is {name}’s most regrettable text message?', '“Ignore that. Wrong person.” It wasn’t.', '“u up?” To the vicar.'],
    ['What is {name}’s idea of foreplay?', '“Budge up.”', 'Taking the socks off. One of them.'],
    ['What should be written on {name}’s underpants as a warning?', '“Contents may have settled.”', '“Abandon hope.”'],
    ['What is the most disappointing thing about seeing {name} naked?', 'The apology', 'How long it goes on']
  ],
  PAIRS: [
    ['What would {name} say about {other} after eight pints?', '“No, no. I love them. But what a bellend.”', 'All of it. With diagrams.'],
    ['What would {name} leave {other} in the will, purely out of spite?', 'The debts', 'One slipper'],
    ['What does {name} know about {other} that would end a friendship?', 'The voicemail', 'What really happened in Magaluf'],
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
