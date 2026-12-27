// The questions behind the host's switches. CARDS are Small-E's stock of answers for a question
// with gaps that has none written for it. Nobody else sees them: people write their own.
const PACKS = ['kids', 'adult', 'x', 'family']; // each has its own switch
const OVER_18 = ['adult', 'x'];

const bank = require('./bank');
const brutal = require('./brutal');
const fresh = require('./fresh');
const { ADULT: shortAdult, ...short } = require('./short');
const ask = (rows) => (rows || []).map((row) => row[0]);

const challenges = require('./challenges');

// The running order: one game of ten, by challenge. A longer game goes round again, and the last
// question of any game is Double Trouble, for double points.
const ORDER = ['FINISH', 'ROAST', 'ADVICE', 'DOUBLE', 'EXPLAIN', 'LINK', 'ROAST', 'WHO', 'ADVICE', 'DOUBLE'];
// The kinds of question each challenge can use, and how often.
const CHALLENGES = {
  FINISH: { FINISH: 3, SAY: 2, SITUATIONS: 2, CHAOS: 1 },
  ROAST: { NAMED: 3, PAIRS: 1, KIN: 1 }, // KIN is the Family pack's, about who is who
  ADVICE: { ADVICE: 1 },
  DOUBLE: { COMBOS: 1 },
  EXPLAIN: { EXPLAIN: 1 },
  LINK: { LINK: 1 },
  WHO: { WHO: 1 }
};

// People who are not playing, and guesses about who is related to whom, are left out: it has to
// work for friends and colleagues too.
const MADE_UP = /\b(famil(y|ies)|relatives?|mum|mam|dad|nan|nana|gran(dma|dad|ny)?|uncle|auntie?|cousin|brother|sister|husband|wife|in-laws|son|daughter)\b/i;
// Too grim or too cruel for a party, whoever wrote it: nobody dies, and nobody is asked for insults.
const { GRIM } = require('./prompts');
const plain = (list) => list.filter((q) => !MADE_UP.test(q) && !GRIM.test(q));
// The owner's own later versions of these are in brutal.js and fresh.js.
const TWICE = /banned from Tesco|arrested tomorrow|brilliant at|started a business|useless superpower|terrible Olympic|lottery|everyone was safe|pilot announce/;
const bite = (kind) => bank.LISTS[kind].filter((q) => !TWICE.test(q));
const named = (q) => q.includes('{');
// The bank's questions about "our family" are asked of whoever is in the room.
const anybody = (q) => q.replace('this family', 'this group').replace('a reality TV programme about our family', 'a reality TV programme about us')
  .replace('an immediate family argument', 'an immediate argument in this room').replace('if our family ran', 'if we ran').replace('introducing our family', 'introducing this lot')
  .replace('a weekend with our family', 'a weekend with this lot').replace('underneath our family photograph', 'underneath a photograph of us')
  .replace('is our family most', 'is this group most').replace('embarrassing family tradition', 'embarrassing tradition').replace('our family reunion', 'our next get-together')
  .replace('motto of our family', 'motto of this group').replace('to the family WhatsApp group', 'to the group chat');

// The main pack: the roast in brutal.js, everything in fresh.js, and the best of the owner's
// Question Bank Rev A (bank.js).
const KIDS = {
  NAMED: [...brutal.LISTS.kids.NAMED, ...bite('NAMED')],
  PAIRS: [...brutal.LISTS.kids.PAIRS, ...bite('PAIRS')],
  SAY: fresh.FRESH.SAY,
  SITUATIONS: [...fresh.FRESH.SITUATIONS, ...bite('PROMPTS').map(anybody), ...bite('SECRETS').map(anybody)],
  FINISH: fresh.FRESH.FINISH,
  COMBOS: [...fresh.FRESH.COMBOS, ...brutal.LISTS.kids.DOUBLES, ...bite('DOUBLES')],
  ADVICE: [], LINK: [], EXPLAIN: [], WHO: [],
  CHAOS: fresh.FRESH.CHAOS,
  TRIPLES: [...brutal.LISTS.kids.TRIPLES, ...bite('TRIPLES')],
  CARDS: [
    'A haunted air fryer', 'Nan’s other teeth', 'Seventeen angry geese', 'An inflatable vicar', 'A wheelie bin full of custard',
    'Grandad’s big toe', 'A fart in a lift', 'The good scissors', 'Aggressive line dancing', 'Dad’s homemade trousers',
    'A trifle with a pulse', 'Wind, but not the weather kind', 'An unwashed PE kit from 2009', 'Crying in the big Tesco', 'A suspiciously moist handshake',
    'A bucket of teeth', 'Being chased by a swan', 'A toupee in the gravy', 'Weeing in the shower', 'Uncle Keith',
    'One long toenail', 'A hamster with a mortgage', 'Licking the lid', 'A seagull with your chips', 'Emotional damage',
    'A lukewarm sausage', 'Clapping when the plane lands', 'Forty-one loose batteries', 'A nosebleed at a wedding', 'Verrucas',
    'The wrong funeral', 'A naked mole rat', 'Unexplained stickiness', 'Mum’s phone voice', 'A bouncy castle at a funeral',
    'An egg sandwich on a coach', 'The last pig in blanket', 'A robot uprising, but polite', 'Biting the postman', 'Silent, deadly revenge',
    'A clown who won’t leave', 'Hairy soap', 'Three wise men and a satnav', 'A public apology', 'Screaming into a cushion',
    'Bin juice', 'A drawer of mystery cables', 'Belly button fluff', 'The neighbours’ hot tub', 'Trouser failure',
    'A recorder solo', 'Pretending to be dead', 'A poo that won’t flush', 'Doing the conga alone', 'A very judgemental cat',
    'Man flu', 'An owl with a clipboard', 'Sneezing with a mouthful', 'A caravan in the fast lane', 'Selling Grandad on eBay',
    'Compulsory fun', 'A wet sock', 'The big light', 'A stolen traffic cone', 'Emergency gravy',
    'Sprout breath', 'A fight in a garden centre', 'Replying to all', 'Knowing too much', 'A ghost with admin to do',
    'The smell of somebody else’s house', 'A llama with road rage', 'Twelve years of silence', 'Cheese before bed', 'Armpits',
    'A PowerPoint about feelings', 'Losing to a toddler', 'A turkey with unfinished business', 'Aunties', 'Ear wax',
    'Getting stuck in a toddler swing', 'A cursed Furby', 'Reversing over the presents', 'The slow death of hope', 'A stranger’s chewing gum',
    'Soup, but furious', 'Vigorous dusting', 'An unlicensed magician', 'Beige food', 'Somebody else’s plaster in the pool',
    'A badly timed burp', 'Running out of loo roll', 'Knees that click', 'Rage-quitting Monopoly', 'A pigeon with inside information',
    'Total lack of rhythm', 'The horrors', 'A tattoo of a potato', 'Bathing in beans', 'Mild peril',
    'Grandad’s swimming trunks', 'An eyebrow accident', 'A dead wasp', 'Our cousin’s mixtape', 'Eating the evidence',
    'Ghosting your own mum', 'A child with a drum kit', 'Falling asleep on the toilet', 'Passive aggression', 'A lifetime ban from Wilko'
  ]
};

// The owner's own questions (the bank, and his later ones) and the short ones in the style he
// asked for. They are asked before anybody else's,
// which only fill in when his have run out, or when somebody has already played them.
const FIRST = new Set([...challenges.EVERYONE.FINISH, ...challenges.EVERYONE.COMBOS, ...Object.values(short).flatMap(ask), ...Object.values(shortAdult).flatMap(ask), ...Object.values(bank.LISTS).flat().map(anybody),
  'What shouldn’t you say to somebody on a bus?', 'You’re a pilot. What shouldn’t you say over the tannoy?', fresh.DARK,
  ...brutal.LISTS.kids.NAMED.filter((q) => /police arrested|the local supermarket|convinced they’re good at/.test(q))]);

for (const [kind, rows] of Object.entries(short)) KIDS[kind].push(...ask(rows));
for (const [kind, list] of Object.entries(challenges.EVERYONE)) KIDS[kind].push(...list);

// Adults only: rude, boozy and full of innuendo. Never offered while a child is playing.
// The ones about two players stay away from romance, because they are usually related.
const ADULT = {
  PROMPTS: [
    'The morning after, I woke up next to ________', 'The stripper turned up dressed as ________',
    'Nan\'s wild years mostly involved ________', 'The vicar was not expecting ________ at the christening',
    'My dating profile was taken down because of ________', 'The new aftershave smells of ________',
    'The bouncer found ________ in my handbag', 'The naked charity calendar was ruined by ________',
    'Somebody left ________ on the nudist beach', 'After six glasses of wine, everything looks like ________',
    'The doctor said it was the worst case of ________ he had ever seen', 'What happens in Magaluf stays in Magaluf, except ________',
    'The divorce papers mention ________', 'The hen do was cut short by ________', 'What ruined the mood in the bedroom? ________',
    'What is really in the bottom drawer? ________', 'What did the plumber walk in on? ________', 'What got me sacked? ________',
    'What do posh people do behind closed doors? ________', 'What is the worst thing to find in the hotel bed? ________',
    'What would make a first date unforgettable, for the wrong reasons? ________', 'Why am I standing here with no trousers on? ________',
    'What is that stain? ________', 'What did the works Christmas party do to my reputation? ________', 'My safe word is ________',
    'The most disappointing thing about being naked is ________', 'Only on Channel 5 after midnight: ________',
    'The sex education lesson was mostly about ________', 'Date night at ours means a takeaway and ________',
    'I am not proud of it, but I once paid good money for ________', 'The vasectomy was ruined by ________',
    'It is not cheating if it is with ________', 'The clinic called. It is ________', 'The Kama Sutra has a whole chapter on ________',
    'The marriage counsellor had never heard of ________', 'I have been faking ________ for years'
  ],
  NAMED: [
    '{name}\'s browser history is mostly ________', '{name} keeps ________ in the bedside drawer',
    '{name} woke up in Benidorm with ________', '{name} has a tattoo of ________ somewhere private',
    '{name}\'s hangover cure is ________', '{name}\'s walk of shame involved ________',
    '{name} mistook ________ for the toilet after last orders', '{name}\'s midlife crisis involves ________',
    '{name} told the doctor it was an accident with ________', '{name}\'s worst ever date ended with ________',
    'After a bottle of wine, {name} always ends up with ________', '{name} got barred from the pub for ________',
    '{name} got sent home from the hen do for ________', '{name}\'s neighbours have complained about ________',
    '{name} only gets naked for ________', '{name} was asked to leave the sauna because of ________', '{name}\'s dating profile mentions ________ twice'
  ],
  PAIRS: [
    '{name} found {other} asleep in the bath with ________', '{name} has video evidence of {other} and ________',
    '{name} drunkenly texted {other} about ________', '{name} owes {other} fifty quid and ________',
    '{name} and {other} got thrown out of Wetherspoons for ________', '{name} ruined {other}\'s wedding with ________',
    '{name} would bail {other} out of prison, but not for ________', '{name} told the whole pub about {other} and ________'
  ],
  DOUBLES: [
    'Last night was all ________. This morning is all ________', '{name}\'s dating profile: likes ________, dislikes ________',
    'Come for ________, stay for ________', '{name} went out for one drink and came home with ________ and ________',
    'Never mix ________ with ________', 'My marriage survived ________ but not ________'
  ],
  CARDS: [
    'A novelty thong', 'Three men called Gary', 'A leopard-print mankini', 'A suspiciously warm courgette', 'An inflatable husband',
    'Crotchless wellies', 'Somebody else’s bra', 'A very tired Viagra', 'Two bald men and a hosepipe', 'A gimp mask from Lidl',
    'Handcuffs with no key', 'A pint of regret', 'Nan’s naughty drawer', 'Twerking at a christening', 'Mooning the bowls club',
    'Skinny dipping in the koi pond', 'Pole dancing on a bus', 'Photocopying a bare bum', 'Vomiting into a handbag', 'Flirting with the breathalyser',
    'Eleven sambucas', 'A misunderstanding with a bidet', 'A thong emergency', 'The free bar', 'A naked man in the shed',
    'Big Brenda', 'Erectile disappointment', 'A swingers’ night at the bowls club', 'Pubes in the soap', 'Moist wipes and shame',
    'The walk of shame', 'Kinky vicars', 'A bra full of chips', 'Dogging near Swindon', 'Saggy bits',
    'A stripper with a bad knee', 'Nipples like coat hooks', 'Drunk texting your boss', 'A bum tattoo, spelt wrong', 'Thirty seconds of passion',
    'Keeping your socks on', 'The menopause', 'A wax gone wrong', 'Whisky willy', 'Arse cramp',
    'A threesome with two cancellations', 'Sexy accountants', 'A bald patch in the wrong place', 'Bumping into your ex, naked', 'Haemorrhoids',
    'Grinding on a hatstand', 'A dirty weekend in Hull', 'Being tied up and forgotten', 'A cold hand down the trousers', 'Two pints and a cry',
    'Chafing', 'An unsolicited picture of a marrow', 'Falling off the bed', 'A hickey from a hoover',
    'A mirror on the ceiling', 'A lap dance from a lollipop man', 'Beer goggles', 'A sausage in the wrong bun', 'Flashing the Ring doorbell',
    'Pulling a muscle, not a person', 'A very public divorce', 'Your boss in a kilt and no pants', 'The wrong kind of massage', 'A box of wine and no shame',
    'Snogging the tax man', 'A naughty vicar costume', 'Boob sweat', 'Trapped wind on a first date', 'A husband with a man bun',
    'Regrettable piercings', 'Losing your knickers in Lidl', 'A cougar with a bus pass', 'Strip poker with the in-laws', 'An empty bottle of sambuca',
    'Sexy talk in a Brummie accent', 'A pole dance on a lamp post', 'Hairy cleavage', 'Waking up in a skip', 'An erotic poem about gravy'
  ]
};

// X-rated: filthy and sweary. These never name a player, because the players are usually related.
const X = {
  PROMPTS: [
    'The orgy was going well until ________', 'Pornhub has a whole new category for ________', 'I faked an orgasm because of ________',
    'My sex life is best described as ________', 'The dominatrix charges extra for ________', 'Nobody warned me that anal involved ________',
    'Fuck Christmas. I want ________', 'I would give up sex for ________', 'The sex shop has stopped selling ________',
    'For the last fucking time, stop ________', 'The hotel porn bill came to forty quid, all of it ________', 'I shit you not, the vicar was into ________',
    'What a load of bollocks. It was only ________', 'The nudes leaked. Mostly they showed ________', 'The swingers put their keys in the bowl and got ________',
    'My OnlyFans is mainly ________', 'The honeymoon was ruined by ________', 'Tinder has banned me for ________',
    'The worst thing to shout mid-orgasm is ________', 'A&E asked how it got up there. I blamed ________', 'Lube is no match for ________',
    'The couples therapist said to spice things up with ________', 'The morning wood was no match for ________', 'The glory hole was closed because of ________',
    'My biggest turn-on is ________', 'The condom broke because of ________', 'The erotic novel ends with ________', 'Foreplay in Yorkshire is mostly ________'
  ],
  DOUBLES: [
    'I came for ________ and finished with ________', 'Shag, marry, avoid: ________, ________ and the vicar', 'First came ________, then came ________, then nobody came at all',
    'My porn name is ________ and my signature move is ________', 'Less ________, more fucking ________'
  ],
  CARDS: [
    'A bucket of lube', 'A dildo with a dead battery', 'Wanking into a sock', 'A blowjob with a mouthful of crisps', 'Shagging in a Vauxhall Corsa',
    'Queefing in yoga', 'Sweaty bollocks', 'A massive throbbing mortgage', 'Coming too soon', 'A butt plug shaped like Big Ben',
    'Angry make-up sex', 'A half-hearted handjob', 'Two in the pink, one in the sink', 'An arsehole like a wizard’s sleeve', 'Nipple clamps from Poundland',
    'Dry humping the sofa', 'A premature apology', 'Sexting the wrong Dave', 'Fanny farts', 'A cock ring stuck on a thumb',
    'Shitting the bed', 'A fully erect Teletubby', 'Tits out in Aldi', 'Spitting, swallowing or gargling', 'A gangbang with no snacks',
    'Hate-shagging an accountant', 'A vibrator that plays the Archers', 'Being pegged on bin day', 'A knob like a button mushroom', 'Whipped cream and thrush',
    'The clap', 'A fuckload of glitter', 'Sitting on it by accident', 'Crying after a wank', 'A sex swing with one screw missing',
    'Cunnilingus and hay fever', 'Edible pants, half eaten', 'A minge like a badger', 'Doing it doggy style on a bad hip', 'Pissing in the sink',
    'A dirty talk script from ChatGPT', 'Flaccid excuses', 'A bum full of bath bomb', 'Morris dancers covered in lube', 'Sixty-nining with a slipped disc',
    'Absolutely fuck all', 'A blow-up doll with a puncture', 'Balls in the zip', 'Latex and talc', 'A moan like a broken hoover',
    'Shouting your own name', 'A sex tape in portrait', 'Getting caught by the milkman', 'Reverse cowgirl with vertigo', 'A bastard hangover',
    'A shag in a caravan with thin walls', 'Knob cheese on toast', 'A twatting great hangover', 'Bondage with bungee cords', 'A porn star with asthma',
    'The world’s saddest orgy', 'A wank in a wheelie bin', 'Tea-bagging', 'An erection at a funeral', 'Spunk on the good curtains',
    'A bikini wax with parcel tape', 'Fisting a Pringles tube', 'A complete and utter bellend', 'Pornographic knitting', 'Shitfaced karaoke',
    'A nine-inch disappointment', 'The money shot', 'A strap-on with a wonky strap', 'Two vicars in a hot tub', 'Tossing it off',
    'A sticky keyboard', 'Naked Twister with the neighbours', 'Bum fun', 'A dickhead in a Tesla', 'A gimp called Colin'
  ]
};

// The questions above are written as sentences to finish, or as a question with a gap after it.
function byStyle(pack) {
  const asks = /\?\s*_{4,}$/;
  return {
    ...pack,
    SITUATIONS: pack.PROMPTS.filter((q) => asks.test(q)).map((q) => q.replace(/\s*_{4,}$/, '')),
    FINISH: pack.PROMPTS.filter((q) => !asks.test(q)),
    COMBOS: pack.DOUBLES,
    PROMPTS: undefined,
    DOUBLES: undefined
  };
}
const adult = byStyle(ADULT);
adult.NAMED.push(...brutal.LISTS.adult.NAMED);
adult.PAIRS = adult.PAIRS.concat(brutal.LISTS.adult.PAIRS);
adult.SITUATIONS.push(...fresh.ADULT.SITUATIONS);
adult.CHAOS = fresh.ADULT.CHAOS;
adult.SAY = [...fresh.ADULT.SAY];
const tidy = (pack) => Object.fromEntries(Object.entries(pack).filter(([, list]) => list && list.length).map(([kind, list]) => [kind, plain(list)]));

for (const [kind, rows] of Object.entries(shortAdult)) adult[kind].push(...ask(rows));
const shortAnswers = Object.fromEntries([short, shortAdult].flatMap((s) => Object.values(s).flat()).map(([q, ...said]) => [q, said]));
const adultPack = tidy(adult);
adultPack.SAY.push(fresh.DARK); // the one exception to the criteria, at the owner's request
// The game show's challenges for grown-ups are behind both of the over-18s switches.
const xPack = tidy(byStyle(X));
for (const [kind, list] of Object.entries(challenges.ADULT)) for (const pack of [adultPack, xPack]) pack[kind] = plain(list).filter((q) => pack !== xPack || !named(q));

for (const kind of Object.keys(xPack)) if (!xPack[kind].length) delete xPack[kind];

module.exports = {
  PACKS, OVER_18, ORDER, CHALLENGES, SHARED: challenges.EVERYONE, KIDS: tidy(KIDS), ADULT: adultPack, X: xPack,
  ANSWERS: { ...bank.ANSWERS, ...Object.fromEntries(Object.entries(bank.ANSWERS).map(([q, said]) => [anybody(q), said])), ...brutal.ANSWERS, ...fresh.ANSWERS, ...shortAnswers, ...challenges.ANSWERS }, BANK: bank.LISTS, GROWN_ONLY: brutal.GROWN_ONLY, MADE_UP, GRIM, FIRST, DARK: fresh.DARK
};
