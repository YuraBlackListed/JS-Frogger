/**
 * Frogger game configuration
 * ---------------------------------------------------------------------------
 * All the numbers you are likely to tweak live here, so designers can change
 * difficulty and layout without touching logic code.
 */

// ---- Grid ------------------------------------------------------------------
// The world is a grid of square tiles. Row 0 is the TOP of the screen.
export const TILE_SIZE = 48;                  // pixels per tile (art is drawn 16px and scaled 3x)
export const COLS = 13;
export const ROWS = 11;
export const CANVAS_WIDTH = COLS * TILE_SIZE;  // 624
export const CANVAS_HEIGHT = ROWS * TILE_SIZE; // 528
export const GOAL_ROW = 0;                     // reach this row to win the level
export const START_ROW = ROWS - 1;             // the frog begins here

/** What each row looks like. Names match keys in assets.js. */
export const ROW_TILES = [
  'hedge',                                   // 0  goal
  'road', 'roadLine', 'roadLine', 'roadLine', // 1-4  road (roadLine = dashed divider on top edge)
  'pavement',                                // 5  safe median
  'road', 'roadLine', 'roadLine', 'roadLine', // 6-9  road
  'grass',                                   // 10 start
];

// ---- Controls --------------------------------------------------------------
// Each action maps to one or more physical keys (KeyboardEvent.code).
export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  pause: ['KeyP', 'Escape'],
  debug: ['KeyH'],
  restart: ['Enter'],
  start: ['Enter', 'Space'],
};

/** Player-adjustable audio and movement settings. */
export const OPTIONS = {
  defaultVolume: 100,
  minVolume: 0,
  maxVolume: 100,
  volumeStep: 10,
  defaultControlScheme: 'ARROWKEYS',
};

/** Base gain for music and individual sound effects, before the user setting. */
export const AUDIO = {
  musicBaseVolume: 0.3,
  splatBaseVolume: 0.6,
  digitalClickBaseVolume: 0.5,
  gameStartBaseVolume: 0.6,
  menuSelectionBaseVolume: 0.5,
  gameOverBaseVolume: 0.6,
  jumpBaseVolume: 0.5,
};

// ---- Player ----------------------------------------------------------------
export const PLAYER = {
  startCol: Math.floor(COLS / 2),
  hopDuration: 0.14,   // seconds for one hop between tiles
  hitboxPadding: 12,   // px trimmed per side: a 48px frog gets a 24px hitbox (forgiving)
};

// ---- Rules -----------------------------------------------------------------
export const RULES = {
  lives: 3,
  stepScore: 10,             // points for each new row reached
  goalScore: 100,            // bonus for reaching the goal
  deathPauseSeconds: 0.9,    // how long the splat stays on screen
  speedIncreasePerLevel: 0.15, // +15% traffic speed each level
};

// ---- Vehicles ----------------------------------------------------------------
// `image` is a key from assets.js. Sprites face RIGHT; the game flips them.
export const VEHICLE_TYPES = {
  carRed: { image: 'carRed', tilesWide: 2, hitboxPadding: 6 },
  carBlue: { image: 'carBlue', tilesWide: 2, hitboxPadding: 6 },
  taxi: { image: 'taxi', tilesWide: 2, hitboxPadding: 6 },
  truck: { image: 'truck', tilesWide: 3, hitboxPadding: 6 },
};

// ---- Lanes -----------------------------------------------------------------
// One entry per lane of traffic. Add, remove or edit entries to redesign the level.
//   row        which grid row the lane occupies
//   vehicle    a key of VEHICLE_TYPES
//   direction  +1 = drives right, -1 = drives left
//   speed      pixels per second at level 1
//   count      how many vehicles share the lane (evenly spaced)
//   offset     optional pixel shift so lanes do not line up
export const LANES = [
  { row: 1, vehicle: 'truck',   direction: -1, speed: 80,  count: 2, offset: 0 },
  { row: 2, vehicle: 'carBlue', direction: 1,  speed: 130, count: 3, offset: 40 },
  { row: 3, vehicle: 'taxi',    direction: -1, speed: 100, count: 3, offset: 90 },
  { row: 4, vehicle: 'carRed',  direction: 1,  speed: 165, count: 2, offset: 10 },

  { row: 6, vehicle: 'truck',   direction: 1,  speed: 90,  count: 2, offset: 60 },
  { row: 7, vehicle: 'carRed',  direction: -1, speed: 145, count: 3, offset: 20 },
  { row: 8, vehicle: 'carBlue', direction: 1,  speed: 115, count: 3, offset: 110 },
  { row: 9, vehicle: 'taxi',    direction: -1, speed: 95,  count: 3, offset: 0 },
];

/** Shared menu hit areas and item positions, in canvas pixels. */
export const MENU_LAYOUT = {
  titleY: 112,
  captionY: 180,
  firstItemY: 218,
  captionFirstItemY: 236,
  itemSpacing: 50,
  captionItemSpacing: 42,
  footerY: 402,
  hintY: 466,
  clickVerticalTolerance: 25,
  clickHalfWidth: 200,
};

/** HUD typography, colors, and drawing measurements. */
export const HUD_CONFIG = {
  font: '"Courier New", Courier, monospace',
  colors: {
    text: '#f4fbe8',
    shadow: '#0a140e',
    selected: '#ffd700',
    muted: '#b9d6a6',
    topBar: 'rgba(8, 16, 12, 0.4)',
    overlay: 'rgba(8, 16, 12, 0.72)',
  },
  textShadowOffset: 2,
  topBarTextSize: 20,
  leftPadding: 14,
  lifeIconSize: 28,
  lifeIconGap: 4,
  debugLeft: 10,
  debugBottom: 12,
  debugTextSize: 14,
  bannerTextSize: 44,
  overlayTitleSize: 52,
  overlayTitleOffset: -16,
  overlaySubtitleSize: 20,
  overlaySubtitleOffset: 36,
  overlayHintSize: 16,
  overlayHintOffset: 90,
  overlayOptionSize: 20,
  overlayOptionOffset: 130,
  menuTitleSize: 48,
  menuCaptionSize: 17,
  menuItemSize: 26,
  menuCaptionItemSize: 21,
  menuFooterSize: 18,
  menuHintSize: 13,
};
