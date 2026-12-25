// The card game behind the host's switches: question cards with gaps, and
// answer cards that fit any of them. Every question reads as a whole sentence with an answer
// in it. Outrageous nonsense, and two questions in five roast somebody in the room.
const PACKS = ['kids', 'adult', 'x', 'family']; // each has its own switch
const OVER_18 = ['adult', 'x'];

// The main pack is the owner's Question Bank Rev A, kept in bank.js with Small-E's answers,
// and a second hundred with gaps in extra.js.
const bank = require('./bank');
const extra = require('./extra');

// Savage, but safe for any age, and nothing a child would be hurt by.
const KIDS = {
  ...Object.fromEntries(Object.keys(bank.LISTS).map((kind) => [kind, bank.LISTS[kind].concat(extra[kind])])),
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

module.exports = { PACKS, OVER_18, KIDS, ADULT, X, ANSWERS: bank.ANSWERS, BANK: bank.LISTS };
