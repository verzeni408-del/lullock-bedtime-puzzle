// Lullock: the numbers the whole game agrees on.
// One session is seven named pieces, one slow wheel, and a room that gets
// darker and quieter as each piece settles. Nothing here is a score.
export const PIECE_NAMES = ['Dusk', 'Ember', 'Tide', 'Moth', 'Star', 'Cloud', 'Moon'];
export const PIECE_COUNT = PIECE_NAMES.length;

/** How far a piece may sit from its slot and still settle, in radians. */
export const SNAP_RADIANS = 0.09;
/** The wheel never turns faster than this, however hard the player drags. */
export const MAX_TURN_SPEED = 0.55;
/** How quickly the wheel forgets a flick: lower is sleepier. */
export const WHEEL_DAMPING = 2.2;
/** Keyboard nudge speed, radians per second. */
export const KEY_TURN_SPEED = 0.35;

/** Dimming: 0 is the bright opening, 1 is the room nearly out. */
export const DIM_PER_PIECE = 1 / PIECE_COUNT;
/** How fast the light follows the settled count; slow on purpose. */
export const DIM_EASE = 0.45;
/** The room never goes fully black: the moon stays readable. */
export const DIM_MAX = 0.78;

/** Sound: the pad starts here and fades to here as the room dims. */
export const VOLUME_START = 0.5;
export const VOLUME_END = 0.06;

/** Breathing cue: three slow breaths, then goodnight. */
export const BREATH_COUNT = 3;
export const BREATH_IN_SECONDS = 4;
export const BREATH_HOLD_SECONDS = 1;
export const BREATH_OUT_SECONDS = 6;
/** Quiet pause between the last settle and the first breath. */
export const SETTLE_PAUSE_SECONDS = 1.6;

/** Canvas size the game is drawn at, then scaled to the window. */
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;

/** Query params the screenshot scenes use. */
export const SHOT_PARAM = 'shot';
export const SEED_PARAM = 'seed';
