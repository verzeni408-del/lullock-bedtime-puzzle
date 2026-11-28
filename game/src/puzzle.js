// The puzzle: one wheel, seven named pieces, seven slots on a quiet ring.
// The wheel carries the pieces around. A piece settles when it drifts over its
// own slot, then stays there, glowing, while the wheel keeps turning for the
// rest. The slots are staggered on purpose, so the pieces settle one at a time
// instead of all at once: the session lasts about as long as it takes to turn
// the wheel through one slow, full circle.
import {
  KEY_TURN_SPEED,
  MAX_TURN_SPEED,
  PIECE_COUNT,
  PIECE_NAMES,
  SNAP_RADIANS,
  WHEEL_DAMPING,
} from './config.js';
import { range, wrapAngle } from './random.js';

export const EVENT_SETTLED = 1;
export const EVENT_ALL_SETTLED = 2;

const TWO_PI = Math.PI * 2;

/** Each piece's home slot, evenly spread around the ring. */
function slotAngle(index) {
  return (index / PIECE_COUNT) * TWO_PI - Math.PI / 2;
}

/**
 * Each piece rides the wheel at its own offset from the wheel angle. The extra
 * stagger (0.55 rad per piece, wrapped) is what spaces the settles out: piece
 * 0 settles early in the turn, piece 6 near the end of it.
 */
function pieceOffset(index) {
  return (index / PIECE_COUNT) * TWO_PI + index * 0.55;
}

export function createPuzzle(random) {
  const pieces = PIECE_NAMES.map((name, index) => ({
    name,
    index,
    slot: slotAngle(index),
    offset: pieceOffset(index),
    settled: false,
    settleGlow: 0,
    // A small, fixed wobble so no two pieces look stamped from one mould.
    wobble: range(random, -0.05, 0.05),
    size: range(random, 0.92, 1.08),
  }));
  return {
    pieces,
    wheelAngle: 0,
    wheelSpeed: 0,
    dragging: false,
    settledCount: 0,
    allSettled: false,
  };
}

/** Where a piece sits on the ring right now. Settled pieces stay at their slot. */
export function pieceAngle(puzzle, piece) {
  if (piece.settled) return piece.slot;
  return wrapAngle(puzzle.wheelAngle + piece.offset + piece.wobble);
}

/** Distance left between a piece and its slot, 0 when it is home. */
export function distanceToSlot(puzzle, piece) {
  return Math.abs(wrapAngle(pieceAngle(puzzle, piece) - piece.slot));
}

/**
 * Turn the wheel toward `targetSpeed` (radians per second, signed). The speed
 * is capped and damped, so a fast drag still turns the wheel slowly.
 */
function turnWheel(puzzle, targetSpeed, dt) {
  const capped = Math.max(-MAX_TURN_SPEED, Math.min(MAX_TURN_SPEED, targetSpeed));
  const blend = 1 - Math.exp(-WHEEL_DAMPING * dt);
  puzzle.wheelSpeed += (capped - puzzle.wheelSpeed) * blend;
  puzzle.wheelAngle = wrapAngle(puzzle.wheelAngle + puzzle.wheelSpeed * dt);
}

/**
 * Advance the puzzle one step. `turn` is -1, 0 or 1 from the keys, and
 * `dragSpeed` is the pointer's angular speed while dragging (0 otherwise).
 * Returns EVENT_SETTLED when a piece settles, EVENT_ALL_SETTLED with it when
 * that piece was the last one.
 */
export function stepPuzzle(puzzle, turn, dragSpeed, dt) {
  const target = puzzle.dragging ? dragSpeed : turn * KEY_TURN_SPEED;
  turnWheel(puzzle, target, dt);
  let events = 0;
  for (const piece of puzzle.pieces) {
    if (piece.settled) {
      piece.settleGlow = Math.min(1, piece.settleGlow + dt * 0.8);
      continue;
    }
    if (distanceToSlot(puzzle, piece) <= SNAP_RADIANS) {
      piece.settled = true;
      piece.settleGlow = 0.15;
      puzzle.settledCount += 1;
      events |= EVENT_SETTLED;
      if (puzzle.settledCount === PIECE_COUNT) {
        puzzle.allSettled = true;
        events |= EVENT_ALL_SETTLED;
      }
    }
  }
  return events;
}

/** Start again: the wheel back at the top, every piece loose. */
export function resetPuzzle(puzzle) {
  puzzle.wheelAngle = 0;
  puzzle.wheelSpeed = 0;
  puzzle.dragging = false;
  puzzle.settledCount = 0;
  puzzle.allSettled = false;
  for (const piece of puzzle.pieces) {
    piece.settled = false;
    piece.settleGlow = 0;
  }
}
