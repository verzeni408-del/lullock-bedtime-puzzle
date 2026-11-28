// The dimming and the quieting: one slow curve both of them follow.
// The light and the sound move together, in small steps, as pieces settle.
// There is no jump anywhere in the session: the room eases from the warm
// opening light to the deep night of the breathing cue, and the pad fades
// with it. `dim` is 0 at the bright start and 1 at the dim end.
import { DIM_EASE, DIM_MAX, DIM_PER_PIECE, VOLUME_END, VOLUME_START } from './config.js';

export function createDim() {
  return { dim: 0, target: 0 };
}

/** Point the dimmer at the settled count; the light itself moves in stepDim. */
export function aimDim(dim, settledCount) {
  dim.target = Math.min(DIM_MAX, settledCount * DIM_PER_PIECE * DIM_MAX * 1.25);
}

/** Ease the light toward its target. Call once a frame with dt in seconds. */
export function stepDim(dim, dt) {
  const blend = 1 - Math.exp(-DIM_EASE * dt);
  dim.dim += (dim.target - dim.dim) * blend;
}

/** Push the dimmer straight to the breathing cue's night, for the end screen. */
export function nightDim(dim) {
  dim.target = DIM_MAX;
}

/** How much of the opening light is left: 1 at the start, near 0 at the end. */
export function lightLeft(dim) {
  return 1 - dim.dim;
}

/** The pad's volume right now, following the same curve as the light. */
export function volumeNow(dim) {
  return VOLUME_START + (VOLUME_END - VOLUME_START) * dim.dim;
}

/**
 * The sky's colour at this dim level, as [r, g, b]. It slides from a warm
 * dusk violet to a deep night blue, so the palette stays readable as it
 * darkens instead of just going grey.
 */
export function skyColour(dim) {
  const d = dim.dim;
  const r = Math.round(58 - 42 * d);
  const g = Math.round(52 - 38 * d);
  const b = Math.round(96 - 62 * d);
  return [r, g, b];
}
