// EMBERWOOD — tuning, palette and shared constants.
// One clear job: every number the game balances on lives here, so a
// balance change never means hunting through the draw or AI code.

export const GAME_NAME = 'EMBERWOOD';
export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1800;
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// A full day is 180 seconds of play: long bright morning for gathering,
// a short orange dusk as warning, then a night when wolves hunt.
export const DAY_LENGTH = 180;
export const DAY_FRACTION = 0.56; // 0.00-0.56 day, 0.56-0.67 dusk, 0.67-1.00 night
export const DUSK_FRACTION = 0.67;

export const PLAYER_SPEED = 235; // px per second
export const PLAYER_RADIUS = 20;
export const AXE_RANGE = 78;
export const AXE_SWING_TIME = 0.28;
export const TREE_HITS = 3;
export const ROCK_HITS = 3;
export const WOOD_PER_TREE = 3;
export const STONE_PER_ROCK = 2;
export const BERRIES_PER_BUSH = 3;

export const CAMPFIRE_WOOD = 5;
export const CAMPFIRE_STONE = 3;
export const CAMPFIRE_LIGHT = 230; // px radius of safe firelight
export const CAMPFIRE_RAIN_SHRINK = 0.75; // rain shrinks the safe radius
export const WALL_WOOD = 4;
export const TORCH_WOOD = 2;

export const MAX_HEALTH = 100;
export const WOLF_BITE = 12;
export const WOLF_HP = 3;
export const WOLF_SPEED = 150;
export const WOLF_ATTACK_RANGE = 42;
export const WOLF_BITE_COOLDOWN = 1.2;
export const CAMPFIRE_HEAL_PER_SECOND = 2.5;

export const HUNGER_MAX = 100;
export const HUNGER_DRAIN_PER_SECOND = 1.1; // about 90 seconds of play per full belly
export const HUNGER_STARVE_PER_SECOND = 1.5; // health lost while starving
export const BERRY_HUNGER = 26;
export const BERRY_HEALTH = 12;
export const MEAT_HUNGER = 45;
export const MEAT_HEALTH = 20;

export const WOLVES_PER_NIGHT = 3;

// Warm wood-and-parchment palette: the HUD is drawn in the same colours
// as the world, so the interface reads as part of the forest, not on it.
export const PALETTE = {
  grassLight: '#7fae56',
  grassDark: '#5d8f3e',
  grassDry: '#a8b25a',
  dirt: '#8a6b48',
  dirtDark: '#6e5236',
  pineDark: '#2e5d33',
  pineLight: '#3f7a3c',
  oakDark: '#4d7a2e',
  oakLight: '#6da344',
  trunk: '#6b4a2f',
  trunkDark: '#54371f',
  rock: '#8d8d94',
  rockDark: '#6f6f77',
  berry: '#c0392b',
  berryLeaf: '#3e7a2e',
  water: '#4f8fb5',
  waterDeep: '#35709a',
  waterEdge: '#7fb6d4',
  wood: '#b07a3e',
  woodDark: '#8a5a28',
  stone: '#9a9aa2',
  fireCore: '#ffd76a',
  fireMid: '#ff9a3c',
  fireEdge: '#e25822',
  ember: '#ffb347',
  wolfFur: '#7d7d88',
  wolfDark: '#55555f',
  wolfEye: '#ffd23c',
  playerCloak: '#c96f2e',
  playerHood: '#8a4a1d',
  playerSkin: '#e8b98a',
  hudPanel: 'rgba(46, 34, 20, 0.78)',
  hudPanelBorder: '#d9b06a',
  hudText: '#f5e6c8',
  hudTextDim: '#cbb37f',
  heartFull: '#e23b3b',
  heartEmpty: '#5a3a3a',
  hungerFill: '#f2a541',
  hungerBack: '#4a3220',
  nightTint: 'rgba(10, 16, 54, 0.62)',
  duskTint: 'rgba(214, 110, 40, 0.20)',
  rainTint: 'rgba(40, 70, 110, 0.16)',
};
