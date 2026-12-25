// Question Bank Rev A: the owner's one hundred questions for the main pack, each with two
// answers written for Small-E so that his jokes fit the question. An answer for a question
// with more than one gap is a list, one part for each gap.
const BANK = {
  // Everyday madness
  PROMPTS: [
    ['What’s the worst thing to hear your dentist say?', '“Ooh. I’ve only seen that in books.”', '“Right, who wants to see something disgusting?”'],
    ['What’s the real reason the neighbours moved out?', 'Dad’s garden karaoke', 'The trampoline incident of 2019'],
    ['What’s the worst thing to find in a hotel bed?', 'The previous guest', 'A warm patch'],
    ['What’s the most embarrassing thing to shout in a supermarket?', '“Mum! They’ve got your cream!”', '“Clean-up in aisle me!”'],
    ['What shouldn’t you bring to a funeral?', 'A karaoke machine', 'A plus one you met in the car park'],
    ['What’s the worst possible name for a baby?', 'Gary the Fourth', 'Dishwasher'],
    ['What’s the worst thing to hear halfway through a haircut?', '“Oops.”', '“Do you own a hat?”'],
    ['What would get you banned from an all-you-can-eat buffet?', 'Bringing your own wheelbarrow', 'Pitching a tent by the carvery'],
    ['What’s the most ridiculous excuse for being late to work?', '“My horoscope said no.”', '“I got stuck behind a parade I started.”'],
    ['What shouldn’t you say when someone shows you their newborn baby?', '“Did you keep the receipt?”', '“He’s got your dad’s forehead. All of it.”'],
    ['What’s the worst thing to discover inside a birthday cake?', 'Last year’s candles', 'A second, sadder cake'],
    ['What would make a terrible Olympic sport?', 'Synchronised queueing', 'Competitive tutting'],
    ['What’s the last thing you want to hear your pilot announce?', '“Does anyone know what this light means?”', '“Right, I’m off. Good luck, everyone.”'],
    ['What’s the worst thing to accidentally send to the family WhatsApp group?', 'Your honest review of Christmas dinner', 'A voice note of you on the toilet'],
    ['What’s the strangest thing to take through airport security?', 'A fully inflated paddling pool', 'Nan, in the suitcase, to save on the fare'],
    ['What would make a terrible flavour of ice cream?', 'Raspberry ripple and gravy', 'Wet dog'],
    ['What’s the most inappropriate thing to say during a wedding ceremony?', '“Best of three?”', '“Objection! Sorry, wrong room.”'],
    ['What’s the worst thing to hear from inside a locked toilet?', '“Well, that’s the plunger snapped.”', '“Does anyone own a ladder?”'],
    ['What shouldn’t come with an instruction manual?', 'A spoon', 'Your own nan'],
    ['What’s the worst possible thing to win in a raffle?', 'A weekend with the organiser', 'Second prize: two weekends with the organiser'],
    ['What would you never want to hear a plumber say?', '“Is it meant to be that colour?”', '“Have you got wellies? Taller ones?”'],
    ['What’s the most embarrassing thing to have delivered to the wrong house?', 'A life-size cardboard cutout of yourself', 'Eighty tins of beans and a snorkel'],
    ['What would be the world’s most useless superpower?', 'Being able to smell Wednesdays', 'Invisibility, but only when nobody is looking'],
    ['What should never be available in a vending machine?', 'Soup, loose', 'Live crabs'],
    ['What’s the worst thing to hear immediately after someone says, “Trust me”?', '“I saw it on YouTube.”', '“I’ve done this once before, in a dream.”']
  ],
  // It's getting personal
  NAMED: [
    ['What’s the real reason {name} has been banned from Tesco?', 'Testing every single grape', 'Riding the trolley like a chariot'],
    ['If {name} were arrested tomorrow, what would it be for?', 'Impersonating a competent adult', 'Aggressive parallel parking'],
    ['What’s the one thing {name} would save from a burning house, after everyone was safe?', 'The good biscuits', 'The telly remote'],
    ['What does {name} secretly practise in front of the mirror?', 'An Oscar acceptance speech', 'Looking surprised at their own party'],
    ['What would {name} spend their lottery winnings on first?', 'A gold wheelie bin', 'A bigger sofa for the same telly'],
    ['What would be the title of {name}’s autobiography?', 'Wrong Again: A Life', 'It Was Like That When I Got Here'],
    ['What would {name} take to a desert island that would be absolutely useless?', 'A doorbell', 'The big bag of other bags'],
    ['What would {name} accidentally buy 500 of online?', 'Novelty tea towels', 'Left-footed slippers'],
    ['What would {name}’s warning label say?', '“Do not feed after six o’clock.”', '“May contain opinions.”'],
    ['What’s the first law {name} would introduce as Prime Minister?', 'Compulsory naps', 'Free chips on a Tuesday'],
    ['What does {name} think they’re brilliant at but really shouldn’t do in public?', 'Singing', 'The worm'],
    ['What’s the most believable excuse for {name} being late?', 'A long argument with a self-checkout', '“I was looking for my phone. With my phone torch.”'],
    ['What would {name} smuggle into the cinema?', 'A full roast dinner', 'A slow cooker, already on'],
    ['What would {name} do if they were invisible for an hour?', 'Rearrange everyone’s kitchen cupboards', 'Eat the good biscuits in peace'],
    ['What would {name} be selling on a late-night shopping channel?', 'Slightly used advice', 'The Sock That Does Nothing'],
    ['What would get {name} thrown out of a posh restaurant?', 'Asking for ketchup with the soup', 'Bringing their own sandwiches'],
    ['What is {name}’s most likely last meal request?', 'Whatever everyone else is having, plus chips', 'A crisp sandwich, cut into triangles'],
    ['What’s the strangest thing you might find under {name}’s bed?', 'A second, smaller bed', 'Every remote since 2004'],
    ['What would {name} name their luxury yacht?', 'Buoy Oh Buoy', 'Unsinkable II'],
    ['What would {name} say if they accidentally met the King?', '“Alright, Your Maj? Big fan of the stamps.”', '“Do you know my nan?”'],
    ['If {name} were a professional wrestler, what would their finishing move be?', 'The Sunday Lie-In', 'The Passive-Aggressive Tut'],
    ['What would {name} take on Dragons’ Den?', 'A dog that is also a hoover', 'Soup you can wear'],
    ['What would {name} be famous for in the Guinness World Records?', 'Longest time spent choosing a film', 'Most cups of tea left to go cold'],
    ['What would {name} complain about in heaven?', 'The harp music', 'The wifi'],
    ['What would {name} want written on their gravestone?', '“I told you I was tired.”', '“Back in five minutes.”']
  ],
  // Family rivalries
  PAIRS: [
    ['Why have {name} and {other} been permanently banned from going on holiday together?', 'The pedalo incident', 'A fight over the last sun lounger'],
    ['{name} and {other} have started a business. What are they selling?', 'Second-hand excuses', 'Dog yoga'],
    ['{name} has just opened {other}’s suitcase. What’s inside?', 'Forty hotel shampoos', 'A smaller suitcase, also locked'],
    ['What’s the real reason {name} owes {other} £500?', 'A bet about a pigeon', 'Three years of “I’ll get the next one”'],
    ['{name} and {other} are on a desert island. What’s their first argument about?', 'Who gets the good coconut', 'Whose turn it is to be captain'],
    ['{name} has been caught impersonating {other}. What gave them away?', 'They arrived on time', 'They offered to pay'],
    ['What would {name} secretly replace in {other}’s house?', 'Every photo, with one of a horse', 'The stairs'],
    ['{name} and {other} have entered Britain’s Got Talent. What’s their act?', 'Synchronised bickering', 'Interpretive dance about the bins'],
    ['What would {name} refuse to lend {other} ever again?', 'The car', 'The lawnmower. They know why.'],
    ['{name} has agreed to tattoo something on {other}. What is it?', 'A map to the fridge', '“No regerts”'],
    ['What did {name} accidentally reveal about {other} during a wedding speech?', 'Their real age', 'The real reason for the nickname'],
    ['{name} and {other} are sharing a prison cell. What’s the first rule?', 'No singing after lights out', 'Top bunk does the talking'],
    ['What would {name} pay {other} never to do again?', 'The dance', 'Tell the story about the fish'],
    ['{name} and {other} have invented a new sport. What is it?', 'Extreme sitting', 'Sofa hockey'],
    ['What did {name} and {other} do that resulted in a police helicopter being called?', 'A barbecue on the roof', 'A conga line across the bypass']
  ],
  // Family secrets and embarrassing moments
  SECRETS: [
    ['What is the one thing this family should never discuss in public?', 'The caravan holiday of 2016', 'What happened to the first hamster'],
    ['What would be the title of a reality TV programme about our family?', 'Keeping Up with the Disappointments', 'Britain’s Loudest Kitchen'],
    ['What’s the real reason nobody wants to host Christmas next year?', 'The gravy incident', 'Monopoly. We don’t talk about Monopoly.'],
    ['What should be written underneath our family photograph?', '“Taken moments before the argument.”', '“Some assembly required.”'],
    ['What would cause an immediate family argument?', 'The thermostat', 'Who Nan loves most'],
    ['What is our family most likely to be investigated for?', 'Crimes against karaoke', 'Excessive beige food'],
    ['What’s the one thing we would all deny if the neighbours asked?', 'The noise at three in the morning', 'The smell'],
    ['What would be the worst secret to reveal during Christmas dinner?', 'The turkey is from last year', 'Nan has a favourite, and it’s the dog'],
    ['What would be the first thing stolen if our family ran a hotel?', 'The towels, by us', 'The other guests’ breakfast'],
    ['What would a documentary narrator say when introducing our family?', '“Here we see the pack fighting over the remote.”', '“Nobody knows how they have survived this long.”'],
    ['What’s the most embarrassing family tradition we could introduce?', 'Matching pyjamas, all year round', 'A group hug at the school gates'],
    ['What should be included in a survival kit for a weekend with our family?', 'Earplugs and a spare personality', 'A map of the exits'],
    ['What would make our family reunion appear on the local news?', 'A bouncy castle in a high wind', 'Uncle Keith’s fireworks'],
    ['What would be the official motto of our family?', '“It’ll do.”', '“Loud, late and looking for snacks.”'],
    ['What would Small-E tell the authorities after spending an evening with us?', '“They made me watch.”', '“Send help. And batteries.”']
  ],
  // Double trouble
  DOUBLES: [
    ['{name} was caught trying to exchange ________ for ________', ['a goldfish', 'store credit'], ['their dignity', 'a meal deal']],
    ['Christmas was going perfectly until someone put ________ inside ________', ['a sprout', 'the trifle'], ['Dad’s phone', 'the gravy']],
    ['The secret to a happy marriage is plenty of ________ and absolutely no ________', ['separate duvets', 'opinions about driving'], ['nodding', 'listening']],
    ['{name}’s new business sells ________ disguised as ________', ['sprouts', 'chocolates'], ['homework', 'birthday presents']],
    ['Nothing says romance quite like ________ and ________', ['a petrol station bouquet', 'a lukewarm pasty'], ['matching fleeces', 'a shared tin of beans']],
    ['{name} went to the doctors with ________ and came home with ________', ['a cough', 'a parking ticket'], ['a sore toe', 'a lollipop and a warning']],
    ['The world’s worst sandwich contains ________ and ________', ['toothpaste', 'regret'], ['cold gravy', 'a single grape']],
    ['{name} has given up ________ in favour of ________', ['vegetables', 'pointing at vegetables'], ['running', 'sitting down with intent']],
    ['The police found ________ hidden inside {name}’s ________', ['forty garden gnomes', 'wardrobe'], ['the missing remote', 'sock drawer']],
    ['Our family holiday included free ________ but unfortunately no ________', ['rain', 'roof'], ['sand in everything', 'toilets']],
    ['{name}’s signature dish is ________ served on a bed of ________', ['burnt toast', 'apologies'], ['a fish finger', 'cold beans']],
    ['The wedding invitation said to bring ________, but {name} brought ________', ['a bottle', 'a bouncy castle'], ['a smile', 'a list of complaints']],
    ['The magician at the party turned ________ into ________', ['Grandad’s wallet', 'a pigeon'], ['a simple job', 'a three-day event']],
    ['{name} has invented a machine that converts ________ into ________', ['homework', 'excuses'], ['pocket money', 'crumbs']],
    ['The family has finally agreed to replace ________ with ________', ['the family car', 'a tandem'], ['Dad’s cooking', 'a takeaway menu']]
  ],
  // Triple trouble
  TRIPLES: [
    ['{name} arrived at the wedding carrying ________, wearing ________ and shouting ________', ['a ladder', 'flippers', 'Who wants a go?'], ['a tuba', 'a wetsuit', 'Is this the right church?']],
    ['Our family holiday started with ________, ended with ________ and resulted in a lifetime ban from ________', ['a sing-song', 'a coastguard rescue', 'Wales'], ['one small lie', 'a food fight', 'the buffet']],
    ['The three things you should never find in {name}’s handbag or pockets are ________, ________ and ________', ['a ham', 'another ham', 'the receipt for the hams'], ['loose gravy', 'a live crab', 'your wallet']],
    ['The police report stated that {name} was last seen riding ________, chased by ________, whilst eating ________', ['a mobility scooter', 'angry geese', 'a whole trifle'], ['a lawnmower', 'the vicar', 'somebody else’s chips']],
    ['The recipe for the perfect family Christmas is two cups of ________, a generous helping of ________ and absolutely no ________', ['patience', 'roast potatoes', 'Monopoly'], ['telly', 'pretending to like presents', 'politics']]
  ]
};

const LISTS = {};
const ANSWERS = {};
for (const [kind, rows] of Object.entries(BANK)) {
  LISTS[kind] = rows.map((row) => row[0]);
  for (const [question, ...answers] of rows) ANSWERS[question] = answers;
}
module.exports = { LISTS, ANSWERS };
