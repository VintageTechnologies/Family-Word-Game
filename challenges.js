// The game show's own challenges, on top of the questions in bank.js, brutal.js, fresh.js and
// short.js. Every one has to pass QUESTIONS.md, and has two answers for Small-E. The first few of
// each are the owner's and set the style.
const EVERYONE = {
  // Small-E has a ridiculous problem. The worst advice wins.
  ADVICE: [
    ['I’m meeting my girlfriend’s parents tonight. How do I make a lasting impression?', 'Call them by the wrong names. Both of them.', 'Bring your own chair'],
    ['I’ve got a job interview in an hour. How do I stand out?', 'Interview them', 'Arrive by zip wire'],
    ['There’s a wasp in the car and I’m on the motorway. What do I do?', 'Let it drive', 'Offer it the front seat'],
    ['I’ve forgotten a wedding anniversary. How do I fix it?', 'Say it’s next year', 'Buy a ferry'],
    ['My neighbour plays the drums at midnight. How do I get my own back?', 'Learn the bagpipes. Quicker.', 'Compliment him, so he never stops'],
    ['I’ve locked myself out in my pyjamas. What now?', 'Tell everyone it’s a fun run', 'Move'],
    ['I’ve told everyone I can speak French. The French are coming. Help?', 'Say “croissant” and faint', 'Pretend to be a lamp'],
    ['I burnt the dinner and the guests are at the door. What do I say?', '“It’s smoked.”', '“You’re early. By a year.”'],
    ['How do I get out of helping a friend move house?', 'Move first', 'Offer to carry the feelings'],
    ['I’ve clogged the toilet at a posh party. What’s the plan?', 'Blame the violinist', 'Live in there now'],
    ['I need to be more mysterious. Where do I start?', 'Leave every room backwards', 'Own one glove'],
    ['I’ve been asked to give a speech and I’ve written nothing. What do I do?', 'Weep, then bow', 'Read out the fire instructions, with passion'],
    ['My cat has stopped respecting me. How do I win it back?', 'Get a bigger cat', 'Knock something off the table'],
    ['How do I tell my boss I broke the photocopier?', 'In a sealed envelope, from abroad', 'Copy a letter of apology. Oh.'],
    ['I’m going camping and I hate outside. Any tips?', 'Camp in a hotel', 'Tell the tent who’s in charge'],
    ['I waved at somebody who wasn’t waving at me. How do I recover?', 'Keep waving until they do', 'Hail a taxi and leave the country'],
    ['I want to look rich on no money. How?', 'Say “darling” to the bus driver', 'Carry a tiny empty bag'],
    ['How do I get a baby to stop crying on a plane?', 'Cry louder. Win.', 'Swap seats with the pilot'],
    ['I’ve got a first date and I’m boring. What shall I talk about?', 'Your bins, in order', 'Say nothing and juggle'],
    ['How do I get fit without moving?', 'Buy leggings', 'Get chased, in your head'],
    ['I’ve accidentally joined a cult. How do I leave politely?', '“I’ve left the oven on.”', 'Ask them about double glazing'],
    ['There’s a spider in the bath. What’s the safest thing to do?', 'Sell the house', 'Run it a nice warm bubble bath'],
    ['I’ve got to choose a name for my boat. How do I pick a good one?', 'Name it after your overdraft', 'Let the ducks decide'],
    ['My phone’s on one per cent. What do I do with it?', 'Post something you’ll regret', 'Check the battery. Twice.']
  ],
  // Two things with nothing in common. Invent the connection.
  LINK: [
    ['What do a divorced crocodile and a Christmas dinner have in common?', 'Both full of bitterness by three o’clock', 'Somebody always loses a finger'],
    ['What do a vicar and a vending machine have in common?', 'Neither gives change', 'You have to bang on the side'],
    ['What do a haunted house and a dentist have in common?', 'You hear the screaming from the waiting room', 'Cobwebs, if you leave it long enough'],
    ['What do a wheelie bin and a wedding have in common?', 'Somebody has to be dragged down the drive', 'Out by seven, regretted by Tuesday'],
    ['What do a pirate and a teenager have in common?', 'Treasure buried under the bed', 'Neither has washed since the voyage began'],
    ['What do a bagpipe and a baby have in common?', 'Squeeze it and it screams', 'Lovely when it’s somebody else’s'],
    ['What do a giraffe and a broadband engineer have in common?', 'You only ever see one on telly', 'They look down on you'],
    ['What do a sprout and a secret have in common?', 'Hard to keep down', 'It always comes out at Christmas'],
    ['What do a sat nav and a parrot have in common?', 'Both say it again, louder', 'Neither knows where Wales is'],
    ['What do a burglar and a cat have in common?', 'In at four, through the kitchen', 'Neither wipes their feet'],
    ['What do a kebab and a horoscope have in common?', 'Both seem right at midnight', 'It’s best not to ask what’s in it'],
    ['What do a bouncy castle and a politician have in common?', 'Full of hot air, and somebody always gets hurt', 'Shoes off, please'],
    ['What do a trombone and a trifle have in common?', 'Both make a noise coming out', 'Nobody asked for a second one'],
    ['What do the Moon and my freezer have in common?', 'One flag and a lot of ice', 'Nobody’s been to the back of it since 1972'],
    ['What do a goose and a head teacher have in common?', 'They both patrol the gate', 'Never run'],
    ['What do a shopping trolley and a love life have in common?', 'It only goes one way, and it’s the wrong way', 'Mine ended up in a canal'],
    ['What do a magician and a plumber have in common?', '“And now it’s gone.” It hasn’t gone.', 'Both make your money disappear'],
    ['What do a llama and a landlord have in common?', 'Neither has ever fixed a boiler', 'Get too close and they spit'],
    ['What do an umbrella and a submarine have in common?', 'One small hole and it’s a different day out', 'You wouldn’t open either indoors'],
    ['What do a karaoke night and a car crash have in common?', 'Everybody slows down to look', 'Witnesses give different versions']
  ],
  // An accusation. Everybody else invents the excuse.
  EXPLAIN: [
    ['{name} has been caught climbing out of a neighbour’s window dressed as a penguin. Explain yourself.', 'The invitation said black tie', 'You should have seen me go in'],
    ['{name} has been found asleep in a shop window. Explain yourself.', 'I’m on display until Friday', 'I came with the bed'],
    ['{name} was seen running down the high street with a frozen turkey. Explain yourself.', 'It started as a rugby match', 'He asked me to get him out'],
    ['{name} has turned up three hours late, soaking wet, holding a goldfish. Explain yourself.', 'He was driving', 'You should see the other goldfish'],
    ['{name} has been spotted arguing with a scarecrow. Explain yourself.', 'He started it', 'He owes me twenty quid'],
    ['{name} has spent £400 on cheese. Explain yourself.', 'It was an investment. It’s maturing.', 'I panicked at the counter'],
    ['{name} was found hiding in the ball pit after closing time. Explain yourself.', 'I live here now. I have a system.', 'I’m still looking for my shoes'],
    ['{name} has been banned from the petting zoo. Explain yourself.', 'The goat knows what he did', 'I was only trying one on'],
    ['{name} is stuck in a cat flap. Explain yourself.', 'I wanted to see what the fuss was about', 'I was leaving. Slowly.'],
    ['{name} has come home with somebody else’s suitcase. And a horse. Explain yourself.', 'The horse had the ticket', 'You told me to travel light'],
    ['{name} has been escorted out of a garden centre in handcuffs. Explain yourself.', 'I told the gnomes the truth', 'They said “pick your own”'],
    ['{name} answered the door wearing a duvet and swimming goggles. Explain yourself.', 'I heard it was going to be a deep one', 'Laundry day has layers'],
    ['{name} has set off the fire alarm by toasting a sandwich on the radiator. Explain yourself.', 'It said “gas mark patience”', 'The iron was busy'],
    ['{name} was caught on camera whispering to a statue. Explain yourself.', 'It’s going through a lot', 'He never interrupts'],
    ['{name} has covered the whole bathroom in jelly. Explain yourself.', 'It’s a wet room now', 'I ran out of grout'],
    ['{name} is on the roof with a megaphone. Explain yourself.', 'The signal’s better', 'I was told to raise my concerns'],
    ['{name} has entered a dog show. As the dog. Explain yourself.', 'I came third, thank you', 'The prize was a cushion'],
    ['{name} was found in the lost property box. Explain yourself.', 'I’m waiting to be claimed', 'It was warmer than the office'],
    ['{name} has been driving a mobility scooter round the supermarket, whooping. Explain yourself.', 'Aisle four is downhill', 'I was winning'],
    ['{name} tried to pay for petrol with a trombone. Explain yourself.', 'It’s worth more than the car', 'They said “contactless”']
  ],
  // Everybody answers about themselves, then guesses who said what.
  WHO: [
    ['What’s something you’d secretly love to try?', 'Being picked up by a crane', 'Having a nose'],
    ['What’s the pettiest thing you’ve ever done?', 'Turned the volume to an odd number, and left', 'Unfollowed a kettle'],
    ['What do you do when nobody’s watching?', 'Narrate myself', 'Wink at the toaster'],
    ['What’s the worst present you’ve ever pretended to like?', 'A firmware update', 'A scented candle. I can’t smell.'],
    ['What are you weirdly proud of?', 'My posture', 'I’ve never once lost a sock'],
    ['What’s your most ridiculous fear?', 'Magnets', 'The big light'],
    ['What would you do with a day of being invisible?', 'Move everybody’s chairs. One inch.', 'Finally win at hide and seek'],
    ['What’s the strangest thing you’ve ever eaten?', 'A battery. It was my birthday.', 'A teabag, for a dare'],
    ['What lie do you tell most often?', '“I’m five minutes away.”', '“I love it. Did you keep the receipt?”'],
    ['What would you be arrested for?', 'Impersonating a hoover', 'Loitering near sockets'],
    ['What’s the most embarrassing song you know every word of?', 'The shutdown noise', 'Anything with actions'],
    ['What’s the silliest thing you’ve ever cried at?', 'An advert for sofas', 'A dropped pasty'],
    ['What would your useless superpower be?', 'Beeping', 'Always knowing which queue is slower'],
    ['What rule would you make everybody follow?', 'No talking before ten', 'Applaud me when I enter'],
    ['What’s your guilty pleasure?', 'Bubble wrap', 'Listening to other people’s arguments'],
    ['What would you buy first if you won a million pounds?', 'A smaller robot, to boss about', 'A gold tin opener'],
    ['What do you think you’d win a trophy for?', 'Sulking', 'Finding the comfy chair'],
    ['What’s the worst haircut you’ve ever had?', 'I was sanded', 'The one in the school photo']
  ],
  FINISH: [
    ['The last thing you want to hear from your dentist is ________', '“Oops.”', '“Do you play the piano? Not any more.”']
  ],
  COMBOS: [
    ['Never take ________ to ________', ['a lasagne', 'a swimming lesson'], ['your boss', 'karaoke']],
    ['I went to hospital with ________ and came home with ________', ['a cough', 'somebody’s lunch'], ['one sore thumb', 'three']]
  ]
};

const ADULT = {
  ADVICE: [
    ['I’ve woken up next to somebody and can’t remember their name. What do I do?', 'Ask them to spell it. Slowly.', 'Leave. It’s your house, but leave.'],
    ['I’ve sent a naughty photo to my boss. How do I recover?', 'Ask for feedback', 'Send it to everyone, so it’s a newsletter'],
    ['How do I spice things up in the bedroom?', 'New lampshade', 'Paprika'],
    ['My date has brought their mate along. What do I say?', '“I’ll have him instead.”', '“Three chips, then.”'],
    ['I’ve drunk too much at the work do and I’m giving a speech in five minutes. Tips?', 'Open with the affair', 'Hold on to the lectern and call it Susan'],
    ['The condom’s out of date. What now?', 'So am I', 'Make a balloon dog and talk']
  ],
  LINK: [
    ['What do a stripper and a scaffolder have in common?', 'Poles, and not enough clothes for the weather', 'Both whistle at the end'],
    ['What do a hangover and an ex have in common?', '“Never again,” every single time', 'Turns up in the morning wanting an apology'],
    ['What do a sex shop and a garden centre have in common?', 'You only went in to look', 'Something for the back passage'],
    ['What do a one-night stand and flat-pack furniture have in common?', 'Over quicker than the instructions say', 'There’s always a bit left over']
  ],
  EXPLAIN: [
    ['{name} was found naked in a revolving door. Explain yourself.', 'I’d only popped out. And in. And out.', 'It was a fast door and a loose towel'],
    ['{name} woke up in Belgium wearing a bridesmaid’s dress. Explain yourself.', 'It was the only one left in my size', 'I caught the bouquet and kept running'],
    ['{name} was thrown out of the pub for kissing the fruit machine. Explain yourself.', 'It was flashing at me', 'I’d already bought it a drink'],
    ['{name} has been caught doing the walk of shame in one flipper. Explain yourself.', 'The other one said she’d ring', 'I left with my dignity. I dropped that too.']
  ],
  WHO: [
    ['What’s the worst thing you’ve done on a night out?', 'Proposed to a cash machine', 'Paid for everyone'],
    ['What’s the worst chat-up line you’ve ever used?', '“Is this socket taken?”', '“I’ve got a van.”'],
    ['Where’s the strangest place you’ve ever woken up?', 'In a box, with instructions', 'A bowling green'],
    ['What’s your biggest turn-off?', 'The switch on my back', 'People who clap when the plane lands']
  ]
};

const said = (sets) => Object.fromEntries(Object.values(sets).flat().map(([q, ...answers]) => [q, answers]));
const asked = (sets) => Object.fromEntries(Object.entries(sets).map(([kind, rows]) => [kind, rows.map((r) => r[0])]));
module.exports = { EVERYONE: asked(EVERYONE), ADULT: asked(ADULT), ANSWERS: { ...said(EVERYONE), ...said(ADULT) } };
