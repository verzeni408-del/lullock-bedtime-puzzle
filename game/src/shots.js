// The screenshot scenes behind ?shot=start|play|end.
// Each one plays the real puzzle forward from a fresh world for a fixed
// number of steps, steered by a simple autopilot that turns the wheel at a
// steady, gentle pace, so the frame is what a real session looks like at
// that point and the same seed always gives the same frame.
//   start: the title screen, bright, nothing settled yet.
//   play:  four of the seven hours settled, the room halfway to dark.
//   end:   the breathing cue, mid-inhale of the first breath, nearly dark.
import { PIECE_COUNT } from './config.js';
import { EVENT_ALL_SETTLED, stepPuzzle } from './puzzle.js';
import { aimDim, nightDim, stepDim } from './dim.js';
import { startBreath, stepBreath } from './breath.js';
import { SCREEN_BREATH, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = 1 / 60;
const START_SECONDS = 2;
const PLAY_SECONDS = 55;
const END_SECONDS = 240;

/** Turn the wheel at a steady pace until `pieces` have settled, or time runs out. */
function settleUntil(state, pieces, seconds) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let index = 0; index < steps; index += 1) {
    if (state.puzzle.settledCount >= pieces) break;
    stepPuzzle(state.puzzle, 1, 0, SAMPLE);
    aimDim(state.dim, state.puzzle.settledCount);
    stepDim(state.dim, SAMPLE);
  }
}

/** Let the dimmer catch up with the settled count, so the frame shows it. */
function settleDim(state, seconds) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let index = 0; index < steps; index += 1) {
    stepDim(state.dim, SAMPLE);
  }
}

/**
 * Set `state` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, state) {
  if (name === 'play') {
    settleUntil(state, 4, PLAY_SECONDS);
    settleDim(state, 6);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    settleUntil(state, PIECE_COUNT, END_SECONDS);
    nightDim(state.dim);
    settleDim(state, 8);
    startBreath(state.breath);
    // Halfway through the first inhale: the circle is open, the words read.
    stepBreath(state.breath, 2);
    return { screen: SCREEN_BREATH };
  }
  for (let index = 0; index < START_SECONDS / SAMPLE; index += 1) {
    stepPuzzle(state.puzzle, 0, 0, SAMPLE);
  }
  return { screen: SCREEN_TITLE };
}

export { EVENT_ALL_SETTLED };
