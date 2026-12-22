import type { EventName } from '../world/events.ts';
import type { Power } from './powers.ts';
import type { Kind } from './things.ts';

// All 40 stickers. Each one is an entry here, and `stickers/check.ts` knows what the words mean.

type Who = Kind | 'animal';

export interface Sticker {
  name: string;
  hint: string; // shown in its empty place
  shape: Kind | Power; // the dark shape in its empty place
  prize?: boolean; // cannot be made with the start set alone

  // Something on the island is like this now...
  thing?: Who;
  powers?: Power[];
  many?: number; // and there are this many of them

  // ...or something happened...
  on?: EventName;
  who?: Who;
  wore?: Power[];
  by?: Who;
  byWore?: Power[];
  how?: string;
  parts?: number; // at least this many at once
  count?: number; // this many times
  within?: number; // seconds
  same?: boolean; // all done by the same one

  // ...or it needs a rule of its own.
  special?: Special;

  wide?: number; // the photo shows at least this much
}

export type Special =
  | 'powerMad' | 'spicyDinner' | 'bigTilt' | 'nothingLeft' | 'bounceChampion' | 'bullseye' | 'foodChain' | 'noMoreForest' | 'homeRun'
  | 'chickenSnake' | 'roundAndRound' | 'mobileHome' | 'flyingParty' | 'sharedPain';

export const stickers = {
  // Mix
  hotBeef: { name: 'Hot beef', hint: 'Something hot, something that moos', shape: 'cow', thing: 'cow', powers: ['fire'] },
  airCow: { name: 'Air cow', hint: 'Beef with wings', shape: 'cow', thing: 'cow', powers: ['wings'] },
  beefComet: { name: 'Beef comet', hint: 'It flies, it burns, it moos', shape: 'cow', thing: 'cow', powers: ['fire', 'wings'] },
  bigBird: { name: 'Big bird', hint: 'A small bird, made big', shape: 'chicken', thing: 'chicken', powers: ['giant'] },
  tooMuchChicken: { name: 'Too much chicken', hint: 'Big, flying and hungry', shape: 'chicken', thing: 'chicken', powers: ['giant', 'wings', 'hungry'] },
  steamBath: { name: 'Steam bath', hint: 'Water on something hot', shape: 'water', on: 'steam', wide: 3 },
  rubberRock: { name: 'Rubber rock', hint: 'A stone that boings', shape: 'rock', thing: 'rock', powers: ['bouncy'] },
  skyHouse: { name: 'House with a sky view', hint: 'A home that flies', shape: 'house', thing: 'house', powers: ['wings'] },
  angrySalad: { name: 'Angry salad', hint: 'Something green that bites', shape: 'tree', thing: 'tree', powers: ['hungry'] },
  homeEating: { name: 'Home eating', hint: 'A home that wants dinner', shape: 'house', thing: 'house', powers: ['hungry'] },
  wetDog: { name: 'Wet dog', hint: 'He howls, he drips', shape: 'wolf', thing: 'wolf', powers: ['water'] },
  powerMad: { name: 'Power mad', hint: 'One thing, five powers', shape: 'giant', special: 'powerMad' },

  // Event
  cowAteHouse: { name: 'Cow ate a house', hint: 'A big, hungry cow finds a home', shape: 'house', on: 'ate', who: 'house', by: 'cow' },
  chickensRevenge: { name: 'Chicken\u2019s revenge', hint: 'The small one eats the hunter', shape: 'wolf', on: 'ate', who: 'wolf', by: 'chicken' },
  bowling: { name: 'Bowling', hint: 'One rock, three animals, one edge', shape: 'rock', on: 'slipped', who: 'animal', by: 'rock', count: 3, within: 15, same: true, wide: 4 },
  flatPack: { name: 'Flat pack', hint: 'A house, and something heavy above it', shape: 'house', on: 'smashed', who: 'house', how: 'above', wide: 3.5 },
  rainingCows: { name: 'Raining cows', hint: 'Let go of a cow, high above somebody', shape: 'cow', on: 'landed', who: 'cow' },
  fireDrill: { name: 'Fire drill', hint: 'Five hot animals at once', shape: 'fire', thing: 'animal', powers: ['fire'], many: 5, wide: 5 },
  fireChief: { name: 'Fire chief', hint: 'One splash, three fires', shape: 'water', on: 'splash', parts: 3, wide: 4 },
  spicyDinner: { name: 'Spicy dinner', hint: 'Somebody eats something hot', shape: 'fire', special: 'spicyDinner' },
  bigTilt: { name: 'Big tilt', hint: 'Something very heavy, near the edge', shape: 'giant', special: 'bigTilt', wide: 12.5 },
  everybodyOff: { name: 'Everybody off', hint: 'Five go over the edge together', shape: 'chicken', on: 'slipped', count: 5, within: 5, wide: 6 },
  nothingLeft: { name: 'Nothing left', hint: 'An island for nobody', shape: 'tree', special: 'nothingLeft', wide: 10 },
  bounceChampion: { name: 'Bounce champion', hint: 'Eight bounces, no stop', shape: 'bouncy', special: 'bounceChampion' },
  bullseye: { name: 'Bullseye', hint: 'Throw a cow. Aim for the door', shape: 'cow', special: 'bullseye', wide: 4 },
  foodChain: { name: 'Food chain', hint: 'It eats, then it is eaten', shape: 'hungry', special: 'foodChain' },
  noMoreForest: { name: 'No more forest', hint: 'Every tree goes up in smoke', shape: 'tree', special: 'noMoreForest', wide: 8 },
  homeRun: { name: 'Home run', hint: 'Throw it right over the island', shape: 'rock', special: 'homeRun', wide: 4 },

  // Sticky
  chickenSnake: { name: 'Chicken snake', hint: 'Five birds, a lot of glue', shape: 'chicken', prize: true, special: 'chickenSnake' },
  roundAndRound: { name: 'Round and round', hint: 'Two that cannot agree on the way', shape: 'wolf', prize: true, special: 'roundAndRound' },
  mobileHome: { name: 'Mobile home', hint: 'A cow with a house on it', shape: 'house', prize: true, special: 'mobileHome' },
  flyingParty: { name: 'Flying party', hint: 'Four go up together', shape: 'wings', prize: true, special: 'flyingParty' },
  sharedPain: { name: 'Shared pain', hint: 'Three stuck together, one flame', shape: 'fire', prize: true, special: 'sharedPain' },
  fallingToBits: { name: 'Falling to bits', hint: 'Glue does not like heat', shape: 'sticky', prize: true, on: 'melted', parts: 4, wide: 3.5 },

  // Prize
  breakfast: { name: 'Smells like breakfast', hint: 'Something pink on the fire', shape: 'pig', prize: true, thing: 'pig', powers: ['fire'] },
  pocketWolf: { name: 'Pocket wolf', hint: 'A bird finds a very small hunter', shape: 'wolf', prize: true, on: 'ate', who: 'wolf', wore: ['tiny'], by: 'chicken' },
  chainBang: { name: 'Chain bang', hint: 'Three red ones in a row', shape: 'barrel', prize: true, on: 'bang', count: 3, within: 2.5, wide: 5 },
  cowOnIce: { name: 'Cow on ice', hint: 'No grip, no cow', shape: 'ice', prize: true, on: 'slipped', who: 'cow', wore: ['ice'], wide: 3.5 },
  softLanding: { name: 'Soft landing', hint: 'High above something woolly', shape: 'sheep', prize: true, on: 'landed', by: 'sheep' },
  mooBlast: { name: 'Moo blast', hint: 'One loud cow, three on the way out', shape: 'loud', prize: true, on: 'slipped', by: 'cow', byWore: ['loud'], how: 'shout', count: 3, within: 12, same: true, wide: 4 },
} satisfies Record<string, Sticker>;

export type StickerId = keyof typeof stickers;
export const stickerIds = Object.keys(stickers) as StickerId[];
export const sticker = (id: StickerId): Sticker => stickers[id];

export type Prize = { kind: Kind } | { power: Power } | { moon: true };
/** Every 5 stickers something drops from the sky and joins the shelf. */
export const prizes: { at: number; prize: Prize }[] = [
  { at: 5, prize: { power: 'sticky' } },
  { at: 10, prize: { kind: 'pig' } },
  { at: 15, prize: { power: 'tiny' } },
  { at: 20, prize: { kind: 'barrel' } },
  { at: 25, prize: { power: 'ice' } },
  { at: 30, prize: { kind: 'sheep' } },
  { at: 35, prize: { power: 'loud' } },
  { at: 40, prize: { moon: true } },
];
