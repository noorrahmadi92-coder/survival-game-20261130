// EMBERFALL ISLE — tuning and rules. One place for every number the game balances on,
// so the dossier's outline shows the design and a tweak never hides in the logic.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1800, beach: 120 };
export const STEP = 1 / 60;
export const DAY_LENGTH = 100; // seconds per full day (dawn 06:00 -> dawn)
export const WIN_DAYS = 5; // survive this many dawns to win
export const PLAYER = {
  radius: 16,
  speed: 205,
  maxHealth: 100,
  maxHunger: 100,
  hungerDrain: 100 / 170, // per second: ~170 s from full to empty
  starveDrain: 4, // health per second while hunger is 0
  regenFed: 0.9, // health per second while hunger > 70
  regenFire: 2.2, // health per second standing by a lit campfire
  regenShelter: 3.5, // health per second resting inside a shelter
  actionRange: 78,
  actionCooldown: 0.34,
  spearRange: 96,
  spearDamage: 26,
  handDamage: 8,
};
export const NODE_HITS = { tree: 3, rock: 3, bush: 1, tuft: 1 };
export const YIELD = { tree: 2, rock: 2, bush: 3, tuft: 2 };
export const EAT = { berry: 26, meal: 55, cookedMeat: 70 };
export const RECIPES = {
  campfire: { name: 'Campfire', cost: { wood: 5, stone: 3 }, key: '1', blurb: 'Light, warmth and cooking' },
  torch: { name: 'Torch', cost: { wood: 2, fiber: 1 }, key: '2', blurb: 'Carried light; wolves keep their distance' },
  spear: { name: 'Spear', cost: { wood: 3, stone: 2 }, key: '3', blurb: 'Fight back: 26 damage, long reach' },
  shelter: { name: 'Shelter', cost: { wood: 8, fiber: 4 }, key: '4', blurb: 'Rest inside to heal fast' },
  meal: { name: 'Cooked Meal', cost: { berry: 3 }, key: '5', blurb: 'Needs a lit campfire nearby · +55 hunger' },
  cookedMeat: { name: 'Cooked Meat', cost: { meat: 2 }, key: '6', blurb: 'Needs a lit campfire nearby · +70 hunger' },
};
export const WOLF = {
  radius: 15,
  speed: 168,
  hp: 40,
  bite: 12,
  biteCooldown: 1.1,
  fireKeepAway: 150, // will not close within this of a lit campfire
  torchKeepAway: 70, // will not close within this of a lit torch
  nightSpawnBase: 1, // +1 per day survived, capped below
  nightSpawnCap: 4,
  meatDrop: 2,
};
export const LIGHT = { player: 90, torch: 170, campfire: 250, shelter: 60 };
export const COLORS = {
  grass: '#5d8a4a', grassDark: '#4c7a3e', grassLight: '#6f9c57',
  sand: '#d9c184', water: '#2e6f8e', waterDeep: '#1d4f68',
  treeTrunk: '#6b4a2f', treeTop: '#2f6b34', treeTop2: '#3f8542',
  rock: '#8d8d94', rockDark: '#6f6f76', berry: '#c23b4e',
  playerCloak: '#b8452e', playerSkin: '#e8b98a',
  wolf: '#5a5f6b', wolfDark: '#434753',
};
