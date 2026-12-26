import type { PlaceDef } from '../game/explore';
import type { DialogueLine, Mood, PortraitSpec } from '../game/types';

const g = (text: string, mood?: Mood): DialogueLine => ({ speaker: 'guest', text, mood });
const b = (text: string, mood?: Mood): DialogueLine => ({ speaker: 'barley', text, mood });

/** The hosts are always shown with their rendered portrait; the rest is a plain stand-in. */
const host = (id: string): PortraitSpec => ({
  art: `host:${id}`,
  species: 'halfling',
  skin: '#a98a6a',
  outfit: '#4f6b3a',
});

/** Everywhere you can wander off to between nights. */
export const PLACES: PlaceDef[] = [
  {
    id: 'woods',
    name: 'Whispering Woods',
    blurb: 'Mushrooms, berries and trees with opinions.',
    level: 1,
    game: 'forage',
    gameName: 'Forage',
    howTo: 'Swipe along the letters to pick the hidden words: across, down or on the slant.',
    host: {
      name: 'Nan Burrowell',
      title: 'Forager of the Whispering Woods',
      portrait: host('woods'),
    },
    finds: { mushroom: 5, berry: 4, herb: 5, nut: 4, honey: 2, apple: 2 },
    hello: [
      g('Mind the toadstools, dear. The red ones bite, and the spotty ones gossip.'),
      b(
        'Nan Burrowell! Best nose in Quillhaven. She once sniffed out a truffle in Tuesday.',
        'happy',
      ),
      g('It was a Wednesday truffle, but thank you. Come, words grow wild here. Fill your basket.'),
    ],
    tales: [
      [
        g(
          'Do you know why the woods whisper? They are embarrassed. A poet stayed the summer once.',
        ),
        g('Now every oak thinks it can rhyme. You learn to nod politely.'),
      ],
      [
        g('Your Auntie Verba came foraging every week. She never took the last of anything.'),
        g('“Leave a word for the next fellow,” she would say. The woods remember that.'),
        b('...She did say that. Got something in my eye. It is ale.', 'sad'),
      ],
      [
        g('I found her old basket under the hazel. The words inside were still fresh.'),
        g('The last one was “home”. I thought you ought to know.'),
        b('Right. That is quite enough woods for one day.', 'sad'),
      ],
    ],
    cheers: ['What a basketful!', 'The woods like you, dear.', 'Lovely picking.'],
  },
  {
    id: 'lake',
    name: 'Mirror Lake',
    blurb: 'The fish here can spell. Some of them show off.',
    level: 2,
    game: 'fishing',
    gameName: 'Letter Fishing',
    howTo: 'Tap the fish carrying the next letter of the word. Wrong fish just laugh and swim off.',
    host: { name: 'Old Sedge', title: 'Angler of Mirror Lake', portrait: host('lake') },
    finds: { fish: 6, kelp: 5, salt: 4, moon: 1, egg: 1 },
    hello: [
      g('Shhh. You will wake the carp. He is on the chapter where the whale gets away.'),
      b('The fish read here?'),
      g(
        'Swallowed a library barge in my grandad’s day. Now you have to catch them in the right order.',
      ),
    ],
    tales: [
      [
        g('Captain Brinebottom moors here some evenings. Says it is to rest the ship.'),
        g('There is no ship. He sits in my rowing boat and gives it orders. It seems to help.'),
      ],
      [
        g('Folk ask what is at the bottom of Mirror Lake. I went and looked, once.'),
        g('It is the bottom of another lake. There was an otter there, looking back. Nice chap.'),
      ],
      [
        g('Here is an angler’s secret. The big one never got away. I let him go, every time.'),
        g('A lake with no big one in it is just a wet field.'),
      ],
    ],
    cheers: ['That is a proper catch!', 'Even the carp is impressed.', 'Tight lines!'],
  },
  {
    id: 'market',
    name: 'Market Square',
    blurb: 'Bargains, bunting and a very persuasive fox.',
    level: 3,
    game: 'pairs',
    gameName: 'Covered Crates',
    howTo: 'Turn over two crates at a time and match the goods. Fewer misses, better bargain.',
    host: { name: 'Russet Quickpurse', title: 'Trader at Market Square', portrait: host('market') },
    finds: { cheese: 4, onion: 4, carrot: 4, potato: 4, pumpkin: 5, pepper: 3, butter: 3, egg: 3 },
    hello: [
      g('Welcome, welcome! Everything here is fresh, fair and fell off nothing whatsoever.'),
      b(
        'Count your fingers. Then count mine. I do not have any, so if I have some, call the guard.',
      ),
      g(
        'Charming mug. How much for the mug? No? A little game, then: match my crates, keep the goods.',
      ),
    ],
    tales: [
      [
        g('Pip the goblin asked me for an apprenticeship last spring.'),
        g('By lunch he had sold me my own hat. I gave him a stall and a reference.'),
      ],
      [
        g('People say never trust a fox. Quite right. I say it myself, to other foxes.'),
        g('But your auntie paid me fairly on the worst winter I ever had. Foxes do not forget.'),
      ],
      [
        g(
          'Between us: these crates are not covered to fool you. They are covered because it rains.',
        ),
        g('Do not tell a soul. I have a reputation to keep down.'),
      ],
    ],
    cheers: ['You drive a hard bargain!', 'Robbed! Fair and square!', 'Sharp eyes, friend.'],
  },
  {
    id: 'ruins',
    name: 'The Moonstone Door',
    blurb: 'One secret word a day. Everyone in Quillhaven gets the same one.',
    level: 2,
    game: 'door',
    gameName: 'Moon Riddle',
    howTo:
      'Guess the five-letter word in six tries. Full moon: right letter, right place. Half moon: right letter, wrong place.',
    host: {
      name: 'Professor Hush',
      title: 'Keeper of the Moonstone Door',
      portrait: host('ruins'),
    },
    finds: { moon: 5, magic: 4, crystal: 2 },
    hello: [
      g('Who? ...That was not a question. It is simply how I say hello.'),
      g('This door opens to one word a day. It has done so for nine hundred years.'),
      b('And what is behind it?'),
      g(
        'Another door. But the space between them is full of moonlight, and that is excellent in cocoa.',
      ),
    ],
    tales: [],
    cheers: ['The door approves.', 'Most illuminating.', 'Hoo-ray, as we say.'],
  },
  {
    id: 'mine',
    name: 'Mount Grumble Mine',
    blurb: 'Lettered rocks, glowing crystals, regular grumbling.',
    level: 4,
    game: 'rockfall',
    gameName: 'Rockfall',
    howTo:
      'Tap rocks to spell words of three letters or more. Clear them before a pile reaches the roof!',
    host: { name: 'Foreman Digby', title: 'Boss of Mount Grumble Mine', portrait: host('mine') },
    finds: { crystal: 6, salt: 3, nut: 2, fire: 3, pepper: 2, bone: 2 },
    hello: [
      g(
        'Helmet on! The mountain is grumbling. It has been like this since they rhymed it with “tumble”.',
      ),
      b('I am a tankard. I am a helmet, if you think about it.'),
      g('Rocks come down with letters on. Spell them away and we all go home for tea.'),
    ],
    tales: [
      [
        g('Grizelda buys all her iron from us. Pays in advance. Terrifies the accountants.'),
        g('She hugged me once. I was in bed for a week. Lovely woman.'),
      ],
      [
        g('I cannot see past my own nose, you know. Do not need to. I listen to the rock.'),
        g('Mostly it says “grumble”. But at midwinter, very softly, it hums.'),
      ],
      [
        g('Your auntie carved a word in the deepest wall. Said it would hold the roof up.'),
        g('It says “together”. Two hundred years of rock, and it has not shifted an inch.'),
        b('That is just like her.', 'happy'),
      ],
    ],
    cheers: ['That is how you clear a shaft!', 'Solid work!', 'Not a scratch on you!'],
  },
];

/** Barley, the first time you step outside. */
export const EXPLORE_INTRO: DialogueLine[] = [
  b('Going out? In daylight? With the shoes and everything?', 'surprised'),
  b('Fine. Take a basket. Whatever you bring home goes in the pantry.'),
  b(
    'Fresh ingredients make cooking easier. Tap one on an order and the word can be a letter shorter. Guests pay extra for it, too.',
    'happy',
  ),
  b('And some recipes can only be learned with things from out there. Be back before opening!'),
];
