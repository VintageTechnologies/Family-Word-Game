// The extra questions behind the host's "Type of questions" setting, grouped by the kind of
// answer each one wants. Written with gaps where possible, because every answer is read out
// as a whole sentence.
const STYLES = ['sweet', 'cheeky', 'adult'];

// Cheeky: a bit savage, safe for any age, and nothing a child would be hurt by.
const CHEEKY = {
  PROMPTS: {
    thing: [
      'We only invite Dad because of ________', 'The family secret nobody is allowed to mention: ________',
      'The neighbours moved house because of ________', 'The only thing holding this family together is ________',
      'The will has been changed. Everything goes to ________', 'The family therapist took one look at us and prescribed ________',
      'The family disappointment this year is ________', 'Christmas got awkward when somebody mentioned ________',
      'Nan knows about ________ and she is not afraid to use it', 'Somebody is sleeping on the sofa tonight because of ________',
      'The most insulting present you could wrap'],
    doing: ['Our family is best known for ________', 'Nan has been barred from the bingo for ________',
      'The pettiest reason to stop speaking to a relative', 'Every family argument starts with somebody ________'],
    title: ['The family WhatsApp group should be renamed ________'],
    said: ['Something you should never say to Mum before her first cup of tea', 'The least convincing apology ever given in this house',
      'If our family came with a warning label, it would say ________', 'The last thing you want to hear from Nan at the dinner table']
  },
  NAMED: {
    thing: [
      '{name} is not allowed near ________ any more', '{name} cried for an hour about ________',
      '{name} would lose a fight with ________', '{name} was replaced by ________ and nobody noticed',
      '{name}\'s brain is ninety per cent ________', '{name} would sell the whole family for ________',
      '{name} thinks nobody knows about ________', '{name}\'s singing sounds like ________',
      '{name}\'s fashion sense was inspired by ________', 'Scientists are studying {name} to understand ________',
      '{name} peaked when they discovered ________', '{name} blamed the smell on ________',
      'If {name} were a flavour of crisps, they would be ________', '{name} cheated at Monopoly using ________'],
    doing: ['{name} still owes everyone an apology for ________', '{name} got thrown out of the library for ________',
      '{name} would come last in a competition for ________', '{name} was voted most annoying for ________'],
    said: ['The warning sign on {name}\'s bedroom door says ________', '{name}\'s least convincing lie'],
    title: ['{name} was nearly named ________'],
    reason: ['The real reason nobody sits next to {name}']
  },
  PAIRS: {
    thing: [
      '{name} would trade {other} for ________', '{name} secretly thinks {other} looks like ________',
      '{name} beat {other} in a fight using ________', '{name} would save ________ from a fire before {other}',
      '{name} is only nice to {other} because of ________'],
    doing: ['{name} reported {other} to the police for ________', '{name} has never forgiven {other} for ________'],
    reason: ['{name} gave {other} one star because of ________', '{name} and {other} have not spoken since ________'],
    said: ['What {name} mutters when {other} starts singing'],
    place: ['{name} hid {other}\'s phone in ________']
  },
  DOUBLES: [
    'This family runs on ________ and ________', 'Dad came downstairs wearing ________ and holding ________',
    '{name} is ten per cent ________ and ninety per cent ________', '{name} traded their dignity for ________ and ________',
    'Christmas dinner was going well until ________ met ________']
};

// Adults only: rude, boozy and full of innuendo. Never offered while a child is playing.
// The ones about two players stay away from romance, because they are usually related.
const ADULT = {
  PROMPTS: {
    thing: [
      'The morning after, I woke up next to ________', 'The stripper turned up dressed as ________',
      'Nan\'s wild years mostly involved ________', 'The vicar was not expecting ________ at the christening',
      'My dating profile was taken down because of ________', 'The new aftershave smells of ________',
      'The worst thing to find in your partner\'s browser history', 'Never go through customs with ________',
      'The naked charity calendar was ruined by ________', 'Somebody left ________ on the nudist beach',
      'After six glasses of wine, everything looks like ________', 'The doctor said it was the worst case of ________ he had ever seen',
      'Something you should never send to the family WhatsApp by mistake'],
    doing: ['What happens in Magaluf stays in Magaluf, except ________', 'The divorce papers mention ________',
      'The hen do was cut short by somebody ________', 'The least sexy thing to do in the bedroom'],
    said: ['The worst thing to shout in the bedroom', 'The least sexy thing to whisper in somebody\'s ear',
      'The worst thing to say to a naked person', 'The worst excuse for having no trousers on', 'The worst chat-up line ever: ________'],
    title: ['A terrible name for a strip club', 'A rejected name for a brand of condoms', 'A terrible safe word'],
    place: ['The worst place to wake up with no trousers on is ________']
  },
  NAMED: {
    thing: [
      '{name}\'s browser history is mostly ________', '{name} keeps ________ in the bedside drawer',
      '{name} woke up in Benidorm with ________', '{name} has a tattoo of ________ somewhere private',
      '{name}\'s hangover cure is ________', '{name}\'s walk of shame involved ________',
      '{name} flashed the neighbours while reaching for ________', '{name} mistook ________ for the toilet after last orders',
      '{name}\'s midlife crisis involves ________', '{name} told the doctor it was an accident with ________',
      '{name}\'s worst ever date ended with ________', '{name} swears loudest at ________'],
    doing: ['After a bottle of wine, {name} always ends up ________', '{name} got barred from the pub for ________',
      '{name} was sacked for ________ at the works Christmas party', '{name} got sent home from the hen do for ________',
      '{name}\'s neighbours have complained about the noise of ________', '{name} is only ever naked for ________'],
    said: ['{name}\'s favourite chat-up line is ________', 'The filthiest thing {name} would shout in public', '{name}\'s dating profile opens with ________'],
    title: ['{name}\'s stripper name would be ________']
  },
  PAIRS: {
    thing: [
      '{name} found {other} asleep in the bath with ________', '{name} has video evidence of {other} and ________',
      '{name} drunkenly texted {other} about ________', '{name} owes {other} fifty quid and ________',
      '{name} called {other} a ________'],
    doing: ['{name} and {other} got thrown out of Wetherspoons for ________', '{name} will never forgive {other} for ________ at the wedding',
      '{name}\'s speech about {other} was going well until they mentioned ________', '{name} would bail {other} out of prison, but not for ________',
      '{name} told the whole pub that {other} is terrible at ________']
  },
  DOUBLES: [
    'Last night was all ________. This morning is all ________', '{name}\'s dating profile: likes ________, dislikes ________',
    'Come for ________, stay for ________', '{name} went out for one drink and came home with ________ and ________',
    'Never mix ________ with ________']
};

const flat = (groups) => Object.values(groups).flat();
const lists = (s) => ({ PROMPTS: flat(s.PROMPTS), NAMED: flat(s.NAMED), PAIRS: flat(s.PAIRS), DOUBLES: s.DOUBLES });
const SHAPES = {};
for (const s of [CHEEKY, ADULT]) {
  for (const kind of ['PROMPTS', 'NAMED', 'PAIRS']) {
    for (const [shape, list] of Object.entries(s[kind])) for (const q of list) SHAPES[q] = shape;
  }
}

// Small-E's pairs for the new two-gap questions, and his answers when it is adults only.
const DUETS = [
  [/family runs on/, ['tea', 'unresolved arguments'], ['leftovers', 'mild threats']],
  [/came downstairs wearing/, ['a bath towel', 'a leaf blower'], ['one sock', 'the moral high ground']],
  [/ten per cent/, ['charm', 'crumbs'], ['human', 'excuses']],
  [/dignity for/, ['a free pen', 'half a scotch egg'], ['a raffle ticket', 'a go on the karaoke']],
  [/going well until/, ['Uncle Keith', 'the sherry'], ['the gravy', 'the laptop']],
  [/Last night was all/, ['tequila', 'regret'], ['“one more”', '“never again”']],
  [/dating profile: likes/, ['long walks to the fridge', 'trousers'], ['candlelight', 'being seen']],
  [/^Come for/, ['the free bar', 'the fight'], ['the buffet', 'the police statement']],
  [/went out for one drink/, ['a traffic cone', 'somebody called Gary'], ['a kebab', 'the wrong coat']],
  [/^Never mix/, ['tequila', 'a trampoline'], ['chilli', 'a bidet']]
];
const RUDE = {
  thing: ['A novelty thong', 'Three men called Gary', 'A leopard-print mankini', 'A suspiciously warm courgette',
    'Half a kebab and no trousers', 'The big box marked “private”', 'An inflatable husband', 'A pair of crotchless wellies',
    'Somebody else’s bra', 'A very tired Viagra', 'Two bald men and a hosepipe', 'A gimp mask from Lidl', 'Handcuffs with no key',
    'A pint of regret', 'Nan’s naughty drawer'],
  doing: ['Twerking at a christening', 'Mooning the bowls club', 'Skinny dipping in the koi pond', 'Pole dancing on a bus',
    'Snogging a wheelie bin', 'Weeing in the airing cupboard', 'Photocopying a bare bum', 'Doing the conga with nothing on',
    'Vomiting into a handbag', 'Flirting with the breathalyser', 'Dropping trousers for the national anthem'],
  said: ['Does it normally bend that way?', 'My mum’s got one bigger than that.', 'Hold my pint and look away.', 'Is it in the recycling?',
    'Sorry, I’ve got cramp.', 'Smile, you’re on Ring doorbell.', 'I’ve kept my socks on for grip.', 'Can we be quick? Bake Off’s on.',
    'That’s not my knee.', 'It’s cold, all right?', 'I’ve had complaints, but never in writing.'],
  title: ['Dirty Deirdre', 'Knobbly Nick', 'The Slippery Vicar', 'Pants Down Abbey', 'Big Brenda’s Bouncy Barn', 'The Full Montague',
    'Naughty Nigel', 'Fifty Shades of Gravy', 'Willy Wanger’s', 'The Saggy Garter', 'Gary'],
  reason: ['A stripper called Uncle Keith', 'Eleven sambucas', 'A misunderstanding with a bidet', 'A thong emergency', 'A bad oyster and a white sofa',
    'Too much gin and one trampoline', 'The free bar', 'An unlocked bathroom door', 'A naked man in the shed', 'Wind at the worst possible moment'],
  place: ['A skip behind Spearmint Rhino', 'The neighbours’ hot tub', 'The window of a sofa shop', 'A police cell in Magaluf', 'The vicar’s sofa',
    'The back row of a christening', 'A roundabout near Swindon', 'Somebody else’s caravan', 'The loo at Greggs', 'Aisle nine']
};

module.exports = { STYLES, CHEEKY: lists(CHEEKY), ADULT: lists(ADULT), SHAPES, DUETS, RUDE };
