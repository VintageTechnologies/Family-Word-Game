// Questions about nobody in particular, each with answers for Small-E. Easy to answer badly and
// easier to answer hilariously. A question with more than one gap has lists for answers, one part
// for each gap.
const FRESH = {
  // Exactly what not to say. The first two are the owner's, and set the style.
  SAY: [
    ['What shouldn’t you say to somebody on a bus?', '“Is this seat taken? It is now.”', '“I’ve been following your career.”'],
    ['You’re a pilot. What shouldn’t you say over the tannoy?', '“Who fancies a go?”', '“Which one’s the brake?”'],
    ['You’re a dentist. What shouldn’t you say with the drill in your hand?', '“I’ve been up all night.”', '“This’ll be a first for both of us.”'],
    ['You’re a waiter. What shouldn’t you say when you bring the food?', '“I had one of your chips. Seven.”', '“It was moving earlier.”'],
    ['You’re a hairdresser. What shouldn’t you say halfway through?', '“Do ears grow back?”', '“Which side did you like best?”'],
    ['You’re a lifeguard. What shouldn’t you shout?', '“Can anybody here swim?”', '“Not again, Keith!”'],
    ['You’re a teacher. What shouldn’t you say at parents’ evening?', '“Which one’s yours? Oh. Oh dear.”', '“We’ve started a sweepstake.”'],
    ['You’re a bus driver. What shouldn’t you say to the passengers?', '“Hold on. I want to try something.”', '“Is it left for the hospital?”'],
    ['You’re reading the news. What shouldn’t you say live on air?', '“I’m not reading that.”', '“Quick, tape this!”'],
    ['You’re a vet. What shouldn’t you say to the owner?', '“Good news. He’s bilingual.”', '“Remind me, was it a cat when it came in?”'],
    ['You’re a football referee. What shouldn’t you say before kick-off?', '“Which ones are the goalies?”', '“I’ve got forty quid on the reds.”'],
    ['You’re a tour guide. What shouldn’t you say at the castle?', '“I’m guessing here.”', '“This bit’s from B&Q.”'],
    ['You’re a shop’s Father Christmas. What shouldn’t you say to the queue?', '“Five minutes, I’m on a break.”', '“You were on the other list last year.”'],
    ['You’re judging a baking contest. What shouldn’t you say with your mouth full?', '“Is it meant to be crunchy?”', '“Who hurt you?”'],
    ['You’re a magician. What shouldn’t you say after the trick?', '“Well, he was here a minute ago.”', '“Does anybody have a saw? And a plaster?”'],
    ['You’re a train driver. What shouldn’t you announce?', '“We’re lost.”', '“This train is for wherever I fancy.”'],
    ['You’re a plumber. What shouldn’t you say from under the sink?', '“Do you like swimming?”', '“Hand me the other sticky tape.”'],
    ['You’re a driving instructor. What shouldn’t you say on the first lesson?', '“I walked here.”', '“Close your eyes and feel the road.”'],
    ['What shouldn’t you say to your new neighbours?', '“Don’t worry, the digging stops at four.”', '“I love your bedroom curtains.”'],
    ['What shouldn’t you say when somebody opens your present?', '“It was free with petrol.”', '“That’s yours, actually. I borrowed it.”'],
    ['What shouldn’t you say in a packed lift?', '“Who wants to hear my recorder?”', '“Oh. That’s come loose.”'],
    ['What shouldn’t you say to the person in front of you in the queue?', '“You smell like my old teacher.”', '“I’m going to need a leg-up.”'],
    ['What shouldn’t you say when you meet your boss’s partner?', '“So you’re the reason for the shouting.”', '“You’re not the one from the party.”'],
    ['What shouldn’t you say to a stranger in the changing rooms?', '“Swap?”', '“I’d give that a six.”']
  ],
  // Ridiculous situations
  SITUATIONS: [
    ['What’s the last thing you want to hear your surgeon say?', '“Has anyone seen my watch?”', '“Right. YouTube says cut here.”'],
    ['What’s the worst possible name for a children’s entertainer?', 'Sad Clive', 'The Magic Bailiff'],
    ['What shouldn’t you bring to a first date?', 'A list of your symptoms', 'Your last first date'],
    ['What’s the worst thing to say when the lift gets stuck?', '“I had the curry.”', '“At last. We can talk.”'],
    ['What’s the worst thing to say to a police officer who’s pulled you over?', '“Race you.”', '“Which one is this about?”'],
    ['What’s the worst thing to hear over the supermarket tannoy?', '“Whoever licked the cheese, we can see you.”', '“Mind the geese.”'],
    ['What’s the worst thing to blurt out in a job interview?', '“How soon is lunch?”', '“I’ve already stolen a stapler.”'],
    ['What’s the worst reason to ring 999?', 'The chippy’s shut', 'A strongly worded crossword'],
    ['What’s the worst thing to hear your taxi driver mutter?', '“Eeny, meeny…”', '“I miss having a licence.”'],
    ['What would get you thrown out of a zoo?', 'Bringing a menu', 'Starting a rumour among the meerkats'],
    ['What’s the worst thing to say just as the whole room goes quiet?', '“…and it’s still itchy.”', '“…so I buried it.”'],
    ['What’s the worst thing to be famous for?', 'A sneeze', 'Falling off a stage, sitting down'],
    ['What would ruin a relaxing massage?', 'Commentary', 'Cold gravy'],
    ['What’s the worst thing to write in a leaving card?', '“Finally.”', '“Who are you?”'],
    ['What should never be sold second-hand?', 'Toothbrushes', 'A half-used birthday cake'],
    ['What’s the worst thing to say after breaking something in a shop?', '“It’s modern art now.”', '“How much for the bits?”'],
    ['What’s the worst thing to find living in your shed?', 'A smaller shed', 'Three geese and a plan'],
    ['What’s the worst thing to hear a babysitter say?', '“How attached are you to the curtains?”', '“They were like that.”'],
    ['What’s the worst thing to bring to a barbecue?', 'A fire extinguisher, already empty', 'Soup'],
    ['What’s the worst thing to say when you’re handed a trophy?', '“About time.”', '“Is it edible?”'],
    ['Who in this room would get eaten first, and why?', 'The slow one. You know who you are.', 'Whoever’s got crisps in their pocket'],
    ['What would the neighbours tell the news about us?', '“We always knew.”', '“Honestly? Relieved.”'],
    ['What would a therapist write down after five minutes with us?', '“Raise my prices.”', '“Run.”'],
    ['What would make a stranger get up and leave our table?', 'The seating plan', 'The first four minutes'],
    ['Why can’t this lot have nice things?', 'Look at the carpet', 'We had a nice thing once'],
    ['Which one of us would sell the others out first, and for how much?', '£4.50', 'It’s already happened']
  ],
  // Finish the sentence
  FINISH: [
    ['I’ve just been sacked for ________', 'napping in the display bed', 'excessive whistling'],
    ['The wedding was going beautifully until ________', 'the doves came back angry', 'somebody opened the buffet early'],
    ['I’m no longer allowed in Tesco because ________', 'I challenged a self-checkout to a duel', 'of the melon incident'],
    ['The worst thing about being invisible is ________', 'the automatic doors', 'getting sat on'],
    ['The doctor took one look at me and said ________', '“Wow.”', '“Let’s start with the smell.”'],
    ['I knew the party was over when ________', 'the police asked for a slice', 'the piñata fought back'],
    ['My superpower is useless. I can ________', 'smell Wednesdays', 'fly, but only downwards'],
    ['The real reason I was late is ________', 'I stopped to argue with a pigeon', 'my trousers had other plans'],
    ['I will never again ________', 'iron a shirt while wearing it', 'trust a sausage'],
    ['Nobody at school believed me about ________', 'the haunted trombone', 'my pet tax inspector'],
    ['If I ruled the world, the first thing to go would be ________', 'mornings', 'people who clap when the plane lands'],
    ['The burglars broke in, looked around and left us ________', 'a sympathy card', 'a better telly'],
    ['My driving test ended with ________', 'the examiner walking home', 'a round of applause and a tow truck'],
    ['I opened the fridge and found ________', 'something with a pulse', 'a note that said “too late”'],
    ['You know you’re getting old when ________', 'you make a noise sitting down', 'a new sponge makes your day'],
    ['The aliens landed, met us and ________', 'locked their doors', 'asked for the last ten minutes back'],
    ['My autobiography opens with the words ________', '“It wasn’t me.”', '“Legally, I can’t discuss chapter two.”'],
    ['The hotel was so bad that ________', 'the bedbugs left a review', 'the towels stole me'],
    ['I went viral for ________', 'losing a fight with a deckchair', 'singing into a hairbrush, live, by mistake'],
    ['The dentist looked in my mouth and found ________', 'Tuesday’s lunch', 'a coach party of raisins'],
    ['The swimming pool was evacuated because of ________', 'one brave verruca', 'me, being graceful'],
    ['There’s a strange noise in the loft. It’s ________', 'the pigeons’ book club', 'the last tenant'],
    ['The bus driver refused to let ________ on', 'my emotional support wardrobe', 'a man and his canoe'],
    ['Everyone was enjoying the buffet until ________', 'the prawns moved', 'I got there'],
    ['The new boss’s first rule is ________', 'no laughing on the stairs', 'biscuits are now a privilege'],
    ['The magician’s final trick was ________', 'making the deposit disappear', 'finding the way out'],
    ['The weather forecast for tomorrow: ________', 'sideways gravy', 'smug, with a chance of geese'],
    ['I’d have won the talent show if it weren’t for ________', 'the lack of talent', 'the trapdoor'],
    ['Nothing scares me more than ________', 'a phone that rings', 'my own reflection in the oven door'],
    ['The best thing about this group is ________', 'the going home', 'the snacks'],
    ['I’ve been banned from karaoke for ________', 'the high notes', 'crimes against Abba']
  ],
  // Unexpected combinations
  COMBOS: [
    ['________ + ________ = Christmas ruined', ['A new trampoline', 'a low ceiling'], ['One sprout', 'a hand dryer']],
    ['Never mix ________ with ________', ['chilli', 'contact lenses'], ['roller skates', 'soup']],
    ['My new business sells ________ to ________', ['left shoes', 'people in a hurry'], ['snow', 'penguins']],
    ['I’ve replaced my partner with ________ because ________', ['a mop', 'it does more round the house'], ['a lamp', 'it’s brighter']],
    ['I went out for ________ and came home with ________', ['milk', 'a canoe'], ['one drink', 'a traffic cone']],
    ['The new drink that tastes of ________ with a hint of ________', ['pennies', 'shame'], ['swimming pool', 'mint']],
    ['Forget salt and pepper. Try ________ and ________', ['glitter', 'regret'], ['gravy', 'more gravy']],
    ['The worst double act in history: ________ and ________', ['a goose', 'a trombone'], ['Sad Clive', 'his ladder']],
    ['I’d rather eat ________ than sit next to ________', ['a warm prawn', 'a man with a recorder'], ['my own sock', 'the bins']],
    ['It looked like ________, but it tasted like ________', ['trifle', 'grout'], ['a pie', 'an apology']],
    ['In this year’s final, ________ takes on ________', ['a toddler', 'a wasp'], ['a pensioner', 'the self-checkout']],
    ['My flat has everything: ________ in the kitchen and ________ in the bath', ['smoke', 'the washing up'], ['a drum kit', 'a carp']]
  ],
  // Completely random chaos
  CHAOS: [
    ['Give a disappointing superhero a name.', 'Captain Eventually', 'The Mild Hulk'],
    ['Invent a new Olympic sport for lazy people.', 'The hundred metre sit', 'Synchronised yawning'],
    ['What would be the worst flavour of toothpaste?', 'Roast chicken', 'Previously used'],
    ['Give a really bad piece of marriage advice.', '“Always keep score. Out loud.”', '“Win every argument.”'],
    ['What’s the worst thing to put on a gravestone?', '“To be continued.”', 'A doorbell'],
    ['Invent a law nobody asked for.', 'Compulsory hats at breakfast', 'No walking faster than a duck'],
    ['Name a perfume that nobody would buy.', 'Eau de Bin', 'Damp, by Kevin'],
    ['Give a terrible name to a hairdresser’s.', 'Whoops', 'It’ll Grow Back'],
    ['Write a one-star review of the Moon.', '“No atmosphere.”', '“Closed when I got there.”'],
    ['Invent a phobia.', 'The fear of being handed a baby', 'Gravyphobia'],
    ['Name a boy band made up entirely of pensioners.', 'Hip Replacement', 'No Direction'],
    ['Give the worst possible answer to “How are you?”', '“Leaking.”', '“Legally, fine.”'],
    ['Invent a rubbish theme park ride.', 'The Queue', 'The Gentle Reversing Van'],
    ['Name a film about a very boring spy.', 'Licence to Queue', 'Tomorrow Never Matters Much'],
    ['Give a robot a really unhelpful feature.', 'It sighs', 'It only works if you clap'],
    ['Invent a sandwich that should be illegal.', 'Trifle and tuna', 'Toast, between bread, in denial'],
    ['Name a terrible new month.', 'Smarch', 'Moanuary'],
    ['Write a rubbish fortune cookie message.', '“That wasn’t chicken.”', '“You will soon be hungry.”'],
    ['Invent an excuse for not coming to work, using a vegetable.', '“The marrow’s gone in sideways.”', '“I’ve been sprouted.”'],
    ['What would a dog say if it could talk for ten seconds?', '“You throw it. YOU get it.”', '“I know what you did with the bin.”'],
    ['Give a pirate a completely unthreatening name.', 'Captain Tidy', 'Softbeard'],
    ['Invent a new ringtone that would clear a room.', 'A man saying “right then”', 'A wet cough'],
    ['Write the worst possible first line for a love poem.', '“You smell almost normal.”', '“O you. You’ll do.”']
  ]
};

const ADULT = {
  SAY: [
    ['You’re a stripper. What shouldn’t you say halfway through?', '“Can somebody hold my inhaler?”', '“Ooh. I remember you from school.”'],
    ['You’re a barman. What shouldn’t you say to the customers?', '“You again? With a different one?”', '“I just pour all the leftovers in.”'],
    ['You’re a doctor. What shouldn’t you say when the trousers come down?', '“I’ll get the others.”', '“Is it cold out?”'],
    ['What shouldn’t you say the morning after?', '“Which one were you?”', '“That’ll be forty quid.”'],
    ['What shouldn’t you say on a first date?', '“My ex is just parking the car.”', '“I’ve already told everyone we’re engaged.”'],
    ['You’re a masseur. What shouldn’t you say?', '“Oh, that’s where I left it.”', '“I normally do dogs.”']
  ],
  SITUATIONS: [
    ['What’s the worst thing to shout in the bedroom?', '“Bins!”', '“Next!”'],
    ['What’s the worst thing to find in a hotel’s lost property box?', 'A gimp mask, still warm', 'My teeth'],
    ['What’s the worst thing to say to a naked person?', '“Hang on, I’ll get my glasses.”', '“Is that it?”'],
    ['What’s the worst thing to wake up holding after a night out?', 'A bus driver’s hat', 'Somebody else’s hand']
  ],
  CHAOS: [
    ['Give a stripper a disappointing name.', 'Knobbly Nick', 'Sensible Sandra'],
    ['Invent a cocktail nobody would order twice.', 'Regret on the Beach', 'A Slow, Uncomfortable Kebab'],
    ['Name a dating app for people who’ve given up.', 'It’ll Do', 'Settle'],
    ['Write the worst chat-up line ever.', '“I’ve got my own bucket.”', '“You look like you’d understand.”'],
    ['Invent a rubbish superpower for a drunk person.', 'Instant crying', 'Finding kebabs in the dark'],
    ['Give a terrible name to a brand of condoms.', 'Whoopsie', 'Better Luck Next Time'],
    ['Write a one-star review of somebody’s sex life.', '“Brief. Parking was difficult.”', '“Would not have noticed.”'],
    ['Invent a safe word that would kill the mood.', '“Council tax”', '“Grouting”']
  ]
};

// The only joke about a funeral anywhere, and for adults only. Agreed with the owner.
const DARK = 'What shouldn’t you say to your dad at a funeral?';
const DARK_ANSWERS = ['“You’re next.”', '“Is there a loyalty card?”'];

const lists = (sets) => Object.fromEntries(Object.entries(sets).map(([kind, rows]) => [kind, rows.map((row) => row[0])]));
const answers = (sets) => Object.fromEntries(Object.values(sets).flat().map(([question, ...said]) => [question, said]));
module.exports = { DARK, FRESH: lists(FRESH), ADULT: lists(ADULT), ANSWERS: { ...answers(FRESH), ...answers(ADULT), [DARK]: DARK_ANSWERS } };
