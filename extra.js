// A second hundred for the main pack, written with gaps so that any answer card fits.
// Small-E plays a card on these.
const EVERYDAY = [
  'The wedding was going beautifully until ________', 'Nan has been banned from Tesco because of ________',
  'The last thing you want your surgeon to say is ________', 'The dentist looked in my mouth and found ________',
  'The parents\' evening ended early because of ________', 'The lollipop lady has had enough of ________',
  'The boiler man took one look and blamed ________', 'The neighbours have started a petition against ________',
  'The car park at Asda was closed because of ________', 'My driving test was going well until ________',
  'The teacher confiscated ________', 'The bus driver refused to let ________ on',
  'Nobody at the buffet would go near ________', 'The weather forecast for tomorrow: ________',
  'The dog is not allowed back at the vet\'s after ________', 'There is a strange noise in the loft. It is ________',
  'The supply teacher lasted ten minutes because of ________', 'The fire brigade came out for ________',
  'The window cleaner saw ________ and has not been back', 'I was not late. I was dealing with ________',
  'The swimming pool was evacuated because of ________', 'The barber\'s special this week is ________',
  'The Sunday roast now comes with ________', 'The school nativity has a new part this year: ________',
  'Lost: one ________. Reward offered'
];
const FAMILY_LIFE = [
  'Nobody knows that Dad secretly enjoys ________', 'The real reason we stopped inviting Uncle Dave was ________',
  'Mum\'s secret shame is ________', 'The family photo was ruined by ________',
  'We do not talk about what Grandad did with ________', 'Nan\'s will leaves everything to ________',
  'This family has never recovered from ________', 'The family group chat went silent after ________',
  'Dad\'s idea of a romantic gesture is ________', 'Every Christmas, somebody brings up ________',
  'The family motto is: never apologise for ________', 'Mum said we could not have a dog, so we got ________',
  'We are not allowed back at the caravan park because of ________', 'Nan told the vicar all about ________',
  'It is not a family party until someone mentions ________'
];

const MORE = {
  PROMPTS: EVERYDAY,
  SECRETS: FAMILY_LIFE,
  NAMED: [
    'If we searched {name}\'s room, we would find ________', '{name} has a secret stash of ________',
    '{name} would sell the whole family for ________', '{name}\'s brain is ninety per cent ________',
    '{name} was replaced by ________ and nobody noticed', '{name} would lose a fight with ________',
    '{name} cried for an hour about ________', '{name} thinks nobody knows about ________',
    '{name}\'s singing sounds like ________', '{name} blamed the smell on ________',
    '{name} still owes everyone an apology for ________', 'Scientists are studying {name} to understand ________',
    '{name}\'s only skill is ________', '{name} was raised by ________',
    'Nobody sits next to {name} because of ________', '{name} got thrown out of the library for ________',
    '{name}\'s last three brain cells are fighting over ________', '{name} has been practising ________ in the mirror',
    'The doctor says {name} is allergic to ________', '{name} would be a superhero if it were not for ________',
    '{name} is one bad day away from ________', '{name}\'s life story will be called Me and ________',
    '{name} got a tattoo of ________', '{name} keeps ________ under the bed', 'For a dare, {name} once ate ________'
  ],
  PAIRS: [
    '{name} would trade {other} for ________', '{name} secretly thinks {other} looks like ________',
    '{name} beat {other} in a fight using ________', '{name} would save ________ from a fire before {other}',
    '{name} is only nice to {other} because of ________', '{name} has never forgiven {other} for ________',
    '{name} and {other} have not spoken since ________', '{name} bought {other} a card that said sorry about ________',
    '{name} swapped {other}\'s birthday present for ________', '{name} caught {other} hiding ________',
    '{name} is leaving {other} nothing in the will except ________', '{name} and {other} got banned from the zoo for ________',
    '{name} wrapped up ________ and gave it to {other}', '{name} grassed {other} up for ________',
    'The only thing {name} and {other} agree on is ________'
  ],
  DOUBLES: [
    'Nothing says Christmas like ________ covered in ________', 'Introducing the world\'s first ________ powered by ________',
    'This family runs on ________ and ________', 'Dad came downstairs wearing ________ and holding ________',
    '{name} is ten per cent ________ and ninety per cent ________', 'Christmas dinner was going well until ________ met ________',
    'We asked for ________ and got ________', 'Nan left the house with ________ and came back with ________',
    '{name} swapped ________ for ________ and regrets nothing', 'The recipe says ________, but Mum always uses ________',
    'It started with ________ and ended with ________', 'On the first day of Christmas, Nan gave to me ________ and ________',
    '{name} went to the shop for ________ and came back with ________', 'Our next family holiday: two weeks of ________ with a view of ________',
    'The school banned ________ after the incident with ________'
  ],
  TRIPLES: [
    'Dad entered ________, carrying ________, wearing nothing but ________',
    'The family holiday started with ________, ended with ________, and cost us ________',
    '{name}\'s recipe for happiness: ________, ________ and a little bit of ________',
    'For Christmas I want ________, ________ and absolutely no ________',
    'The three things this family cannot live without: ________, ________ and ________'
  ],
};

module.exports = MORE;
