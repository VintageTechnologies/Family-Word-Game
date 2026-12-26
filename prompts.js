// Original, family-friendly questions written to invite funny answers.
// A row of underscores marks a gap to fill in.
const PROMPTS = [
  'Something Dad would take on holiday',
  'A terrible name for a baby',
  'An excuse for missing Christmas dinner',
  'Something you shouldn\'t say at a wedding',
  'Something you wouldn\'t want to find in your bed',
  'Something Mum would confiscate',
  'Something you shouldn\'t put in a microwave',
  'The worst thing to say to a police officer',
  'A rubbish superpower',
  'Something Nan keeps in her handbag',
  'A terrible flavour of crisps',
  'The worst present to unwrap on Christmas morning',
  'A bad name for a dog',
  'Something you shouldn\'t shout in a library',
  'An excuse for being late to school',
  'Something that would ruin a picnic',
  'A terrible thing to hear from your dentist',
  'The worst possible pizza topping',
  'Something you should never lick',
  'A bad thing to say on a first date',
  'Something Grandad blames on the dog',
  'A job nobody would want',
  'The worst thing to forget on holiday',
  'Something you wouldn\'t want to step on in the dark',
  'A terrible name for a boat',
  'Something that should never be a sandwich filling',
  'The real reason the dinosaurs died out',
  'A bad idea for a school trip',
  'Something you\'d find down the back of our sofa',
  'A new and terrible Olympic sport',
  'The worst thing to say to the King',
  'Something a pirate would be embarrassed to own',
  'A rejected name for a chocolate bar',
  'A terrible thing to keep as a pet',
  'Something you shouldn\'t do in a lift',
  'The worst thing to find in your Christmas stocking',
  'Christmas was going perfectly until Grandad arrived with ________',
  'The family holiday was ruined by ________',
  'Nobody expected the school play to feature ________',
  'This year Father Christmas is replacing the reindeer with ________',
  'The secret ingredient in Nan\'s gravy is ________',
  'Dad finally admitted he is scared of ________',
  'The car broke down because of ________',
  'Scientists have discovered that the moon is made of ________',
  'I can\'t come to school today because of ________',
  'The dog has been hiding ________ under the stairs',
  'The new family rule: no ________ at the dinner table',
  'Mum\'s New Year\'s resolution is to give up ________',
  'Breaking news: local man arrested for ________',
  'The neighbours complained about our ________',
  'A terrible thing to say when opening a present',
  'The worst thing to shout on a rollercoaster',
  'A rubbish name for a superhero',
  'Something you shouldn\'t bring to show and tell',
  'A terrible slogan for a toothpaste',
  'The worst thing to hear from the pilot',
  'A bad thing to find in your sandwich',
  'Something the dog would say if it could talk',
  'A terrible name for a pub',
  'The worst thing to say when meeting your hero',
  'Something you should never teach a parrot to say',
  'A rejected Christmas cracker toy',
  'The worst excuse for not doing your homework',
  'A terrible thing to write in a birthday card',
  'Something a snowman would complain about',
  'The worst song to sing in a job interview',
  'A bad name for a football team',
  'Something you shouldn\'t say to the hairdresser',
  'The least scary monster ever',
  'A terrible theme for a birthday party',
  'Something Father Christmas mutters when nobody is listening',
  'The worst thing to get stuck in your teeth',
  'A sign you have eaten too many mince pies',
  'A terrible thing to hear from the next toilet cubicle',
  'Something the cat is secretly plotting',
  'The worst possible fancy dress costume',
  'A bad thing to say to the lollipop lady',
  'Something aliens would find confusing about our house',
  'A terrible new flavour of ice cream',
  'The worst thing to say during a game of hide and seek',
  'The first rule of our house is: never ________',
  'The turkey was ruined by ________',
  'Under the Christmas tree this year: a beautifully wrapped ________',
  'The Queen of the house has banned ________',
  'The school dinner today is ________ with custard',
  'I\'m sorry I\'m late, I was attacked by ________',
  'The smell in the car turned out to be ________',
  'Next year we are spending Christmas in ________',
  'The elves went on strike because of ________',
  'The satnav took us straight into ________',
  'Our family motto should be: ________',
  'Never trust a person who likes ________',
  'The wifi stopped working because of ________',
  'The tooth fairy has started leaving ________',
  'There is no room in the fridge because of ________',
  'The family WhatsApp group was permanently closed after ________'
];

// Questions about the people playing. {name} is replaced with a player's name.
const NAMED = [
  'Something {name} would say in the kitchen',
  'Something {name} would get wrong on the supermarket shopping list',
  'Something {name} always says',
  'The real reason {name} is always late',
  'Something {name} would take to a desert island',
  '{name}\'s secret talent',
  'Something {name} would buy and never use',
  'What {name} is really doing when they say they\'re busy',
  'Something {name} would shout at the television',
  'The title of {name}\'s autobiography',
  'Something {name} would get told off for',
  'What {name} would do with a million pounds',
  'Something you\'d find in {name}\'s pockets',
  '{name}\'s worst habit',
  'Something {name} would say on a long car journey',
  'A job {name} would be terrible at',
  'What {name} dreams about',
  'Something {name} can\'t leave the house without',
  '{name}\'s excuse for not doing the washing up',
  'What {name} would be famous for',
  'Something {name} would smuggle into the cinema',
  'The thing {name} is most likely to lose',
  'The name of {name}\'s signature dance move',
  'If {name} were a superhero, their power would be',
  'What {name} wants for Christmas but won\'t admit',
  'Something {name} would say to a traffic warden',
  'Something {name} would forget to pack for a holiday',
  'What {name} would cook to impress a guest',
  '{name} was late because of ________',
  'Nobody tell {name} about ________',
  '{name} has been banned from the supermarket for ________',
  '{name}\'s cooking tastes like ________',
  'The first thing {name} would do as Prime Minister',
  'Something {name} would say in their sleep',
  'What {name} is like before breakfast',
  'The password to {name}\'s phone',
  'Something {name} would get stuck in',
  'What {name} would name a pet dragon',
  '{name}\'s catchphrase if they were a wrestler',
  'The reason {name} would be sent home from a school trip',
  'Something {name} thinks they are good at',
  'What {name} really wants to say when the phone rings',
  'The crime {name} is most likely to be arrested for',
  'Something {name} would put on a pizza',
  'What {name} would say if they met the King',
  '{name}\'s tactic for winning this game',
  'The world record {name} could actually break',
  'Something {name} would say to the referee',
  'What {name} does when nobody is watching',
  'The last thing {name} searched for on the internet',
  'The name of {name}\'s rock band',
  'What {name} would be like as a teacher',
  'Something {name} pretends to like',
  '{name}\'s job at the North Pole',
  '{name} was found asleep in ________',
  '{name}\'s room smells of ________',
  '{name} has just spent the food shop money on ________',
  '{name} cannot be trusted with ________',
  'For Christmas, {name} has knitted everyone ________',
  '{name} is one sherry away from ________',
  '{name} accidentally ordered 400 ________',
  '{name}\'s secret job is ________',
  '{name} has been arrested for attempting to ________'
];

// Questions about two of the people playing. {name} and {other} are different players.
const PAIRS = [
  'What {name} really thinks of {other}\'s cooking',
  'What {name} bought {other} for Christmas',
  'Something {name} would whisper to {other} at a wedding',
  'What {name} and {other} argue about in the car',
  'What {name} says about {other}\'s driving',
  'The secret plan {name} and {other} are hatching',
  'A film starring {name} and {other}',
  'Why {name} should never share a tent with {other}',
  'What {name} would steal from {other}\'s plate',
  'The name of {name} and {other}\'s detective agency',
  'What {name} wrote in {other}\'s birthday card',
  'The dance {name} and {other} do when nobody is looking',
  'What {name} would text {other} from the moon',
  'The business {name} and {other} should never start',
  '{name} dared {other} to ________',
  '{name} swapped {other} for ________',
  '{name} and {other} got lost on the way to ________',
  '{name} blames {other} for ________',
  '{name} and {other} have been caught hiding ________',
  '{name} taught {other} everything they know about ________'
];

// Questions with two gaps. Some name a player.
const DOUBLES = [
  '________ + ________ = Christmas ruined',
  'I would swap ________ for ________ any day',
  'The secret to a happy family: more ________ and less ________',
  'Step one: ________. Step two: ________. Step three: world domination',
  'Roses are red, ________ is blue, I got you ________',
  'This year I am giving up ________ and taking up ________',
  'The new family crest shows ________ fighting ________',
  '________ is just ________ for grown-ups',
  'Breaking news: ________ has been replaced by ________',
  'Our next holiday: ________ with a side of ________',
  '{name} + ________ = ________',
  '{name} would swap ________ for ________',
  '{name}\'s new invention: ________ that doubles as ________',
  '{name}\'s perfect day: ________ followed by ________',
  '{name} tried to pay for ________ with ________',
  'In the film of {name}\'s life, ________ is played by ________'
];

// Small-E's own answers, daft enough to fit almost any question.
const ROBOT_ANSWERS = [
  'A suspiciously large cucumber',
  'Seventeen angry geese',
  'Grandad\'s other teeth',
  'A sprout in a tiny hat',
  'The wrong trousers entirely',
  'Lukewarm gravy',
  'A haunted air fryer',
  'One sad sausage roll',
  'Nan\'s emergency sherry',
  'A trifle with a secret',
  'The last purple Quality Street',
  'An owl with a clipboard',
  'Socks. Again',
  'A wheelie bin full of custard',
  'The good scissors',
  'Somebody else\'s verruca sock',
  'A badly behaved llama',
  'Dad dancing',
  'A cheese nobody ordered',
  'Forty-one loose batteries',
  'The big light',
  'A motivational pigeon',
  'Bin day',
  'A hamster with a mortgage',
  'The drawer of mystery cables',
  'An uninvited trombone',
  'Soup, but furious',
  'A lifetime supply of beige',
  'My cousin the toaster',
  'A slightly damp cardigan',
  'The remote, missing since 2019',
  'Unlimited pigs in blankets',
  'A recorder solo',
  'An inflatable vicar',
  'A very judgemental cat',
  'Sellotape with no visible end',
  'A turkey the size of a hatchback',
  'The neighbours\' trampoline',
  'A sandwich left in a school bag since June',
  'An apology written in gravy',
  'A karaoke machine stuck on one song',
  'The cold tap of doom',
  'A bag for life, full of bags for life',
  'Three wise men and a satnav',
  'A robot uprising, but polite',
  'Fourteen tins of chopped tomatoes',
  'A caravan in the fast lane',
  'Brussels sprout ice cream',
  'A snowman with ambitions',
  'Error 404: answer not found',
  'Jumpers for goalposts',
  'A fart in a lift',
  'The cheese board\'s revenge',
  'A suspicious puddle',
  'Elf and safety',
  'An emotional support parsnip',
  'A flat-pack wardrobe with one screw left over',
  'The world\'s smallest violin',
  'Wind. Not the weather kind',
  'A tin of biscuits that is actually a sewing kit'
];

// Questions about the youngest player and somebody in the family, by who they are to them.
// Each role is replaced with the name of a player who has it, so only fitting ones are asked.
const FAMILY = [
  'Something {dad} does that embarrasses {youngest}',
  'The worst advice {dad} has ever given {youngest}',
  'What {dad} says when {youngest} asks for money',
  '{dad} tried to impress {youngest} by ________',
  'Something {mam} has told {youngest} a thousand times',
  'What {mam} really does while {youngest} is out',
  'The one thing {mam} will never let {youngest} have',
  '{mam} found ________ in {youngest}\'s room',
  'Something {nan} lets {youngest} do that nobody else would',
  'What {nan} secretly slips into {youngest}\'s hand',
  '{nan} has knitted {youngest} ________',
  'A story {grandad} has told {youngest} far too many times',
  'What {grandad} would teach {youngest} if nobody stopped him',
  '{grandad} let {youngest} have a go on ________',
  'What {brother} always blames on {youngest}',
  'The best way for {youngest} to annoy {brother}',
  '{brother} would swap {youngest} for ________',
  'What {sister} always blames on {youngest}',
  'The best way for {youngest} to annoy {sister}',
  '{sister} would swap {youngest} for ________',
  'The worst present {auntie} has ever bought {youngest}',
  'Something {auntie} says every time she sees {youngest}',
  '{auntie} took {youngest} out for the day and came back with ________',
  'Why {uncle} is not allowed to babysit {youngest}',
  'The joke {uncle} tells {youngest} every single time',
  '{uncle} promised {youngest} ________',
  'What {cousin} and {youngest} get up to at family parties',
  'The secret {cousin} is keeping for {youngest}'
];
const ROLES = ['mam', 'dad', 'sister', 'brother', 'nan', 'grandad', 'auntie', 'uncle', 'cousin'];
// Ordinary questions that mention a relative use the real one, when they are playing.
const RELATIVES = { Mum: 'mam', Dad: 'dad', Nan: 'nan', Grandad: 'grandad' };
// Names that say who somebody is.
const ROLE_NAMES = [
  ['mam', /^(mam|mum|mom|ma|mammy|mummy|mama)$/i], ['dad', /^(dad|da|daddy|papa|pops)$/i],
  ['nan', /^(nan|nana|nanna|nanny|gran|granny|grandma|grandmother)\b/i], ['grandad', /^(grandad|granddad|grandpa|gramps|grampa|grandfather)\b/i],
  ['auntie', /^(auntie|aunty|aunt)\b/i], ['uncle', /^uncle\b/i]
];
const roleFromName = (name) => (ROLE_NAMES.find(([, pattern]) => pattern.test(name)) || [null])[0];
// Not for children to be the butt of.
const GROWN_UP = /sherry|driving|traffic warden|arrested|food shop money|prison|police|gravestone|last meal|heaven/i;

// Too grim or too cruel for a party, whoever wrote it: nobody dies, and nobody is asked for insults.
const GRIM = /funeral|grave(stone)?\b|last meal|in heaven|here lies|obituary|cruel|insult|disappointment, \{|put up with|behind their back|worst feature|picked last/i;

module.exports = { GRIM, PROMPTS, NAMED, PAIRS, DOUBLES, ROBOT_ANSWERS, FAMILY, ROLES, RELATIVES, GROWN_UP, roleFromName };

// The order of the two halves matters. Match prompt wording, never player answers.
const DUETS = [
  [/Christmas ruined/, ['A new trampoline', 'a low ceiling'], ['A gravy fountain', 'a white sofa']],
  [/swap /, ['my little brother', 'the receipt'], ['a year of peace', 'a louder kazoo']],
  [/happy family/, ['doors', 'recorders'], ['roast potatoes', 'people counting them']],
  [/world domination/, ['Buy a hi-vis vest', 'Carry a clipboard'], ['Join the PTA', 'Control the biscuits']],
  [/Roses are red/, ['the cheese', 'a slightly smaller cheese'], ['the loo', 'a brush. Guess what to do']],
  [/giving up/, ['running', 'taking the car to the fridge'], ['telling fibs', 'writing estate agent adverts']],
  [/crest shows/, ['a knight in fluffy slippers', 'a fitted sheet'], ['two aunties', 'the last Yorkshire pudding']],
  [/for grown-ups/, ['A garden centre', 'soft play'], ['A loft', 'a naughty step']],
  [/replaced by/, ['the Prime Minister', 'a bag for life'], ['the school bell', 'a man shouting “oi”']],
  [/holiday:/, ['a caravan in a puddle', 'indoor rain'], ['a lay-by near Leeds', 'some lovely traffic']],
  [/\+ ________ = ________/, ['a glue gun', 'permanent jazz hands'], ['one espresso', 'a noise complaint']],
  [/invention:/, ['a trouser press', 'a toastie maker'], ['a baby monitor', 'a karaoke machine']],
  [/perfect day:/, ['a lie-in', 'a well-earned nap'], ['an all-you-can-eat buffet', 'a new belt']],
  [/tried to pay/, ['a facelift', 'Clubcard points'], ['the gas bill', 'a really convincing wink']],
  [/film of/, ['the family dog', 'Dad on all fours'], ['the romantic lead', 'a jacket potato']]
];

// What kind of answer a question wants, worked out from its wording. First match wins.
// Anything else wants a thing, which is what Small-E's own list is made of.
const SHAPE_RULES = [
  ['verb', /attempting to|dared|: never/i],
  ['doing', /really doing/i],
  ['place', /asleep in|Christmas in|straight into|on the way to|get stuck in$/i],
  ['said', /\bsay|shout|yell|motto|catchphrase|excuse|slogan|mutters|whisper|\btext\b|wrote|to write|to hear|really thinks|says about/i],
  ['title', /title|pet dragon|name for|name of|called|autobiography|film starring|\bsong\b|theme for|password/i],
  ['doing', /talent|power|record|banned|doing|arrest|famous|habit|crime|\bjob\b|dared|first thing|would do|does when|tactic|told off|good at|Olympic sport|school trip|do in a lift|secret plan|business|a sign you|: never|sherry away|plotting|\bdance\b|closed after/i],
  ['reason', /\blate\b|reason|because|blames|stopped working|ruined|^Why|argue about|scared of/i],
  ['food', /cook|flavour|pizza|smell|tastes|sandwich|gravy|ingredient|crisps|ice cream|school dinner|plate/i],
  ['said', /advice|told|story|\bjoke\b|secret .* keeping/i],
  ['doing', /embarrass|to impress|really does|lets|would teach|best way|get up to/i]
];
const shapeOf = (question) => {
  if ((question.match(/_{4,}/g) || []).length === 2) return 'pair';
  const rule = SHAPE_RULES.find(([, pattern]) => pattern.test(question));
  return rule ? rule[0] : 'thing';
};

const COMEBACKS = {
  said: [
    'It was like that when I married into it.', 'Have you tried turning Nan off and on again?',
    'That’s not smoke. It’s flavour.', 'It’s only illegal on the way back.',
    'Who put the good scissors in the jelly?', 'No, the OTHER emergency trousers.',
    'Yes, I know it says “serves six”.', 'I’ve got a cousin who can do it cheaper.',
    'Technically, it’s still a gazebo.', 'Quick, look normal. The vicar’s reversing.',
    'Is it meant to be making that noise?', 'Don’t panic, but where do we keep the mop?',
    'I’ve started, so you’ll have to finish.', 'Nobody move. I’ve dropped a sprout.',
    'It’s fine. It’s only a small fire.', 'Can you see the bins from there?',
    'I’m not lost. I’m exploring loudly.', 'Whose turn is it to be the adult?'],
  place: [
    'The big Tesco, in the bit with the lightbulbs', 'A bouncy castle at somebody else’s wedding',
    'The lay-by with the burger van', 'Nan’s airing cupboard', 'The middle aisle of Lidl',
    'A soft play ball pit, uninvited', 'The back of a mobile library', 'A garden centre café at closing time',
    'A wheelie bin with a lovely view', 'Row Z, behind a pillar', 'The lost property box at the swimming baths',
    'A caravan that isn’t ours'],
  reason: [
    'A very slow high-speed chase', 'An argument with a door marked pull',
    'A queue for a queue', 'A sheep in a hi-vis vest directing traffic',
    'A twelve-minute voice note that just said “OK”', 'An unexpectedly competitive funeral buffet',
    'A disagreement with a self-checkout', 'One rogue sprout', 'A swan with a grudge',
    'Somebody replying all', 'A strongly worded note from next door', 'A wasp at exactly the wrong moment'],
  doing: [
    'Reversing a caravan through a wedding', 'Getting a refund on a haircut',
    'Folding a fitted sheet without swearing', 'Clapping at the end of a driving test',
    'Selling the same raffle ticket twice', 'Peeling a grape with a pressure washer',
    'Arguing with a pigeon and losing', 'Synchronised napping', 'Waving back at someone who wasn’t waving at them',
    'Licking the lid in a meeting', 'Doing the big shop in slippers', 'Competitive queueing',
    'Pretending to understand the offside rule', 'Putting the empty carton back in the fridge'],
  verb: [
    'reverse a caravan through a wedding', 'lick the lid in a meeting', 'iron a cheese sandwich',
    'teach the dog to drive', 'return the Christmas tree in March', 'hug a traffic warden',
    'start a conga at the dentist’s', 'wallpaper the cat flap', 'argue with the sat nav and lose',
    'clap when the plane lands'],
  food: [
    'Gravy with a skin you can bounce a coin off', 'A single pea on a bed of other peas',
    'A lasagne with the corners already eaten', 'A Viennetta with the candles still in',
    'A sausage roll in its own little sleeping bag', 'Yesterday’s trifle, now in slices',
    'Boiled lettuce', 'Marmite and regret', 'A kebab from a previous holiday', 'Toothpaste and orange juice'],
  title: [
    'Lord Crumb of Underthesofa', 'Fifty Shades of Beige Carpet', 'Strictly Come Grouting',
    'Sir Loin of Beef', 'The Last of the Summer Teeth', 'Live, Laugh, Landfill',
    'The Gravy Boat Mutiny', 'Dave, But Louder', 'Two Sheds and a Funeral', 'Now That’s What I Call Beige',
    'Password123ButAngry', 'Fast and Curious']
};

const ORIGINALS = ROBOT_ANSWERS.slice();
ROBOT_ANSWERS.push(...Object.values(COMEBACKS).flat(),
  ...DUETS.flatMap(([, ...pairs]) => pairs.flat()));

// Small-E's answers that suit a question, leaving out the ones he has used. A question that
// wants a thing gets none here and falls back to his own list.
function materialFor(question, used) {
  const shape = shapeOf(question);
  const options = shape === 'pair'
    ? (DUETS.find(([pattern]) => pattern.test(question)) || []).slice(1)
    : COMEBACKS[shape] || [];
  return options.filter((option) => [].concat(option).every((part) => !used.includes(part)));
}
module.exports.shapeOf = shapeOf;
module.exports.materialFor = materialFor;
module.exports.ORIGINALS = ORIGINALS;

// The owner editor removes individual answers from these pools as well as the flat index.
module.exports.answerPools = Object.values(COMEBACKS);
module.exports.duets = DUETS;
