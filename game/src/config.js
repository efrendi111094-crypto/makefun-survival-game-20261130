// config.js — every tuned number for Ashenvale lives here, so a balance
// change is one edit, never a hunt through the sim.
export const VIEW = { width: 1280, height: 800 };
export const WORLD = { width: 2600, height: 1900 };
export const DAY_LENGTH = 96; // seconds of daylight
export const NIGHT_LENGTH = 64; // seconds of night
export const NIGHTS_TO_WIN = 7;
export const PLAYER = {
  radius: 16,
  walkSpeed: 205,
  runSpeed: 285,
  maxHealth: 100,
  maxHunger: 100,
  maxStamina: 100,
  gatherRange: 74,
  attackRange: 78,
  attackArc: 1.15,
  attackCooldown: 0.42,
  hungerDrainPerSec: 0.55,
  staminaDrainRun: 14,
  staminaRegen: 11,
  coldDrainPerSec: 2.4,
  starveDrainPerSec: 3.0,
};
export const FIRE = {
  radius: 150,
  warmRadius: 210,
  fuelMax: 100,
  burnPerSec: 0.55,
  woodFuel: 26,
  rainBurnExtra: 1.6,
};
export const ITEMS = {
  wood: { name: 'Wood', color: '#b07a3e', icon: 'WD', desc: 'Pine logs. Fuel, walls, traps.' },
  stone: { name: 'Stone', color: '#9aa3ad', icon: 'ST', desc: 'Grey river stone. Tools and fire rings.' },
  berry: { name: 'Emberberry', color: '#e5484d', icon: 'EB', desc: 'Sweet valley berries. Eat raw, or roast.' },
  fiber: { name: 'Fiber', color: '#c9b458', icon: 'FB', desc: 'Dry grass fiber. Torches and bandages.' },
  meat: { name: 'Rabbit meat', color: '#d97b6c', icon: 'MT', desc: 'Cook it at a fire. Fills a lot.' },
  meal: { name: 'Roast meal', color: '#f2a541', icon: 'ML', desc: 'Berries + meat, roasted. +55 hunger.' },
  pelt: { name: 'Wolf pelt', color: '#7d7468', icon: 'PT', desc: 'Warm pelt. Trade for a warm coat? No — proof.' },
};
// Craft recipes: id, label, cost, what it gives, and the story it tells.
export const RECIPES = [
  { id: 'axe', label: 'Stone Axe', cost: { wood: 2, stone: 1 }, gives: 'axe', blurb: 'Chop 2x faster, hit 2x harder' },
  { id: 'torch', label: 'Pine Torch', cost: { wood: 1, fiber: 1 }, gives: 'torch', blurb: 'Light that walks with you' },
  { id: 'bandage', label: 'Fiber Bandage', cost: { fiber: 2 }, gives: 'bandage', blurb: '+30 health, right now' },
  { id: 'meal', label: 'Roast Meal', cost: { berry: 2, meat: 1 }, gives: 'meal', blurb: 'Needs a lit campfire nearby' },
  { id: 'coat', label: 'Pelt Coat', cost: { pelt: 2, fiber: 2 }, gives: 'coat', blurb: 'Night cold can no longer bite' },
];
export const BUILDS = [
  { id: 'campfire', label: 'Campfire', cost: { wood: 5, stone: 3 }, blurb: 'Light, warmth, cooking. Wolves keep off.' },
  { id: 'wall', label: 'Log Wall', cost: { wood: 4 }, blurb: 'Blocks wolves. They chew through it, slowly.' },
  { id: 'spikes', label: 'Spike Trap', cost: { wood: 3, stone: 2 }, blurb: 'Hidden fangs. 40 damage to anything that steps in.' },
  { id: 'shelter', label: 'Lean-to Shelter', cost: { wood: 8, fiber: 4 }, blurb: 'Sleep the night away — skip to dawn, fed.' },
];
export const WOLF = {
  radius: 15,
  speed: 148,
  alphaSpeed: 172,
  health: 55,
  alphaHealth: 260,
  bite: 12,
  alphaBite: 22,
  biteCooldown: 1.1,
  senseRange: 460,
  fireKeepOff: 120,
};
export const WEATHER_KINDS = ['clear', 'rain', 'fog', 'wind'];
export const SHRINE = { x: 1300, y: 950, label: 'Shrine of the First Fire' };
export const NAMES = {
  player: 'Mara',
  place: 'Ashenvale',
  alpha: 'GREYMAW, the Night Alpha',
  valley: 'the Ember Valley',
};
