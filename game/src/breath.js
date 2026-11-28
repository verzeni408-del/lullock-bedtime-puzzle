// The closing breathing cue: three slow breaths, then goodnight.
// Inhale 4 seconds, hold 1, exhale 6. The circle the renderer draws grows
// with the inhale and shrinks with the exhale, so the player can follow it
// with their eyes closed halfway. There is no hurry here either: the cue
// runs at its own pace and the session only ends when the third breath does.
import {
  BREATH_COUNT,
  BREATH_HOLD_SECONDS,
  BREATH_IN_SECONDS,
  BREATH_OUT_SECONDS,
} from './config.js';

export const BREATH_PHASE_IN = 'in';
export const BREATH_PHASE_HOLD = 'hold';
export const BREATH_PHASE_OUT = 'out';
export const BREATH_PHASE_DONE = 'done';

const BREATH_TOTAL = BREATH_IN_SECONDS + BREATH_HOLD_SECONDS + BREATH_OUT_SECONDS;

export function createBreath() {
  return {
    running: false,
    breathNumber: 0,
    elapsedInBreath: 0,
    done: false,
  };
}

/** Begin the cue: breath one, from the start of the inhale. */
export function startBreath(breath) {
  breath.running = true;
  breath.breathNumber = 1;
  breath.elapsedInBreath = 0;
  breath.done = false;
}

/** Advance the cue one step. Call once a frame with dt in seconds. */
export function stepBreath(breath, dt) {
  if (!breath.running || breath.done) return;
  breath.elapsedInBreath += dt;
  if (breath.elapsedInBreath >= BREATH_TOTAL) {
    breath.elapsedInBreath -= BREATH_TOTAL;
    breath.breathNumber += 1;
    if (breath.breathNumber > BREATH_COUNT) {
      breath.running = false;
      breath.done = true;
    }
  }
}

/** Which part of the breath this is: in, hold, out, or done. */
export function breathPhase(breath) {
  if (breath.done) return BREATH_PHASE_DONE;
  if (!breath.running) return BREATH_PHASE_DONE;
  const t = breath.elapsedInBreath;
  if (t < BREATH_IN_SECONDS) return BREATH_PHASE_IN;
  if (t < BREATH_IN_SECONDS + BREATH_HOLD_SECONDS) return BREATH_PHASE_HOLD;
  return BREATH_PHASE_OUT;
}

/**
 * How full the breath circle is: 0 at the bottom of an exhale, 1 at the top
 * of an inhale. It moves at the breath's own pace, never in a jump.
 */
export function breathFullness(breath) {
  if (breath.done) return 0;
  const t = breath.elapsedInBreath;
  if (t < BREATH_IN_SECONDS) {
    const k = t / BREATH_IN_SECONDS;
    return k * k * (3 - 2 * k);
  }
  if (t < BREATH_IN_SECONDS + BREATH_HOLD_SECONDS) return 1;
  const out = (t - BREATH_IN_SECONDS - BREATH_HOLD_SECONDS) / BREATH_OUT_SECONDS;
  const k = Math.min(1, Math.max(0, out));
  return 1 - k * k * (3 - 2 * k);
}

/** The words under the circle right now. */
export function breathWords(breath) {
  const phase = breathPhase(breath);
  if (phase === BREATH_PHASE_IN) return 'Breathe in';
  if (phase === BREATH_PHASE_HOLD) return 'Hold, gently';
  if (phase === BREATH_PHASE_OUT) return 'Breathe out';
  return 'Goodnight';
}

/** How many seconds the current phase still has. */
export function breathPhaseSecondsLeft(breath) {
  const t = breath.elapsedInBreath;
  if (t < BREATH_IN_SECONDS) return BREATH_IN_SECONDS - t;
  if (t < BREATH_IN_SECONDS + BREATH_HOLD_SECONDS) {
    return BREATH_IN_SECONDS + BREATH_HOLD_SECONDS - t;
  }
  return BREATH_TOTAL - t;
}
