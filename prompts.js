// Original, family-friendly questions written to invite funny answers.
// A row of underscores marks a gap to fill in.
const PROMPTS = [
  'A terrible name for a baby',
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
  'Something that would ruin a picnic',
  'Something you should never lick',
  'A bad thing to say on a first date',
  'The worst thing to forget on holiday',
  'Something you wouldn\'t want to step on in the dark',
  'A bad idea for a school trip',
  'Something you\'d find down the back of our sofa',
  'A new and terrible Olympic sport',
  'Something a pirate would be embarrassed to own',
  'A rejected name for a chocolate bar',
  'A terrible thing to keep as a pet',
  'Something you shouldn\'t do in a lift',
  'The worst thing to find in your Christmas stocking',
  'A terrible thing to say when opening a present',
  'A rubbish name for a superhero',
  'Something you shouldn\'t bring to show and tell',
  'The worst thing to hear from the pilot',
  'A bad thing to find in your sandwich',
  'Something the dog would say if it could talk',
  'A terrible name for a pub',
  'Something you should never teach a parrot to say',
  'A terrible thing to write in a birthday card',
  'Something a snowman would complain about',
  'The worst song to sing in a job interview',
  'A bad name for a football team',
  'Something you shouldn\'t say to the hairdresser',
  'A terrible theme for a birthday party',
  'Something Father Christmas mutters when nobody is listening',
  'The worst thing to get stuck in your teeth',
  'A terrible thing to hear from the next toilet cubicle',
  'Something the cat is secretly plotting',
  'The worst possible fancy dress costume',
  'A bad thing to say to the lollipop lady',
  'Something aliens would find confusing about our house',
  'A terrible new flavour of ice cream',
  'The worst thing to say during a game of hide and seek',
  'The first rule of our house is: never ________',
  'The elves went on strike because of ________',
  'Our family motto should be: ________',
  'There is no room in the fridge because of ________',
  'The family WhatsApp group was permanently closed after ________'
];

// Questions about the people playing. {name} is replaced with a player's name.
const NAMED = [
  'Something {name} would say in the kitchen',
  'Something {name} always says',
  'The real reason {name} is always late',
  '{name}\'s secret talent',
  'Something {name} would buy and never use',
  'The title of {name}\'s autobiography',
  'Something {name} would get told off for',
  'Something you\'d find in {name}\'s pockets',
  'Something {name} would say on a long car journey',
  'A job {name} would be terrible at',
  'What {name} dreams about',
  'Something {name} can\'t leave the house without',
  'What {name} would be famous for',
  'If {name} were a superhero, their power would be',
  'What {name} wants for Christmas but won\'t admit',
  'Something {name} would say to a traffic warden',
  '{name} has been banned from the supermarket for ________',
  '{name}\'s cooking tastes like ________',
  'The crime {name} is most likely to be arrested for',
  'The world record {name} could actually break',
  'The last thing {name} searched for on the internet',
  'The name of {name}\'s rock band',
  '{name} has been arrested for attempting to ________'
];

// Questions about two of the people playing. {name} and {other} are different players.
const PAIRS = [
  'Something {name} would whisper to {other} at a wedding',
  'What {name} and {other} argue about in the car',
  'The secret plan {name} and {other} are hatching',
  'A film starring {name} and {other}',
  'What {name} would text {other} from the moon',
  '{name} dared {other} to ________',
  '{name} swapped {other} for ________',
];

// Questions with two gaps. Some name a player.
const DOUBLES = [
  '________ + ________ = Christmas ruined',
  'I would swap ________ for ________ any day',
  'The secret to a happy family: more ________ and less ________',
  'This year I am giving up ________ and taking up ________',
  '{name}\'s perfect day: ________ followed by ________',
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
