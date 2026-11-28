// Boot and the one loop: input is read every frame, the puzzle advances in
// fixed 1/60 s steps, and the renderer paints what is there. The session
// moves through four screens: title, play, breathing cue, goodnight.
// There is no score, no timer and no fail state anywhere in the loop.
//
// ?seed=N fixes the night sky. ?shot=start|play|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { SEED_PARAM, SETTLE_PAUSE_SECONDS, SHOT_PARAM } from './config.js';
import { createRandom } from './random.js';
import { createPuzzle, EVENT_ALL_SETTLED, EVENT_SETTLED, resetPuzzle, stepPuzzle } from './puzzle.js';
import { aimDim, nightDim, stepDim, volumeNow } from './dim.js';
import { createDim } from './dim.js';
import { createSound, playBreathTone, playSettleChime, setVolume, startSound, toggleMute } from './sound.js';
import { createBreath, stepBreath } from './breath.js';
import { createRenderer, draw, fitCanvas, SCREEN_BREATH, SCREEN_GOODNIGHT, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { ACTION_BEGIN_SOUND, ACTION_MUTE, ACTION_RESTART, createInput } from './input.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;
const STEP = 1 / 60;

const params = new URLSearchParams(window.location.search);
const shot = params.get(SHOT_PARAM);
const seedParam = Number.parseInt(params.get(SEED_PARAM) ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);

const state = {
  puzzle: createPuzzle(random),
  dim: createDim(),
  breath: createBreath(),
};
const renderer = createRenderer(canvas, random);
const sound = createSound();
fitCanvas(renderer);
window.addEventListener('resize', () => fitCanvas(renderer));

function describeScreen(screen) {
  if (screen === SCREEN_TITLE) return 'Lullock. One slow turn, then breathe.';
  if (screen === SCREEN_PLAY) return `Lullock. ${state.puzzle.settledCount} of the seven small hours settled.`;
  if (screen === SCREEN_BREATH) return 'Lullock. Three slow breaths.';
  return 'Lullock. Goodnight.';
}

function runShot(name) {
  // Paint synchronously, twice, instead of waiting on animation frames:
  // a headless screenshot may capture before the first frame is issued.
  const scene = stageShot(name, state);
  draw(renderer, state, scene.screen, STEP);
  draw(renderer, state, scene.screen, STEP);
  window.__shotReady = true;
}

function runGame() {
  let screen = SCREEN_TITLE;
  let settlePause = 0;
  let breathTonePlayed = false;
  const input = createInput(canvas, {
    onAction(action) {
      if (action === ACTION_BEGIN_SOUND) startSound(sound);
      if (action === ACTION_MUTE) toggleMute(sound);
      if (action === ACTION_RESTART) {
        resetPuzzle(state.puzzle);
        state.breath = createBreath();
        state.dim = createDim();
        screen = SCREEN_TITLE;
        settlePause = 0;
        breathTonePlayed = false;
        status.textContent = describeScreen(screen);
      }
    },
  });

  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      step(STEP);
    }
    draw(renderer, state, screen, elapsed);
    requestAnimationFrame(frame);
  }

  function step(dt) {
    if (screen === SCREEN_BREATH || screen === SCREEN_GOODNIGHT) {
      if (screen === SCREEN_BREATH) {
        stepBreath(state.breath, dt);
        if (state.breath.done) {
          screen = SCREEN_GOODNIGHT;
          status.textContent = describeScreen(screen);
        }
      }
      stepDim(state.dim, dt);
      setVolume(sound, volumeNow(state.dim));
      return;
    }

    state.puzzle.dragging = input.dragging;
    const events = stepPuzzle(state.puzzle, input.turn, input.dragSpeed, dt);
    if (events & EVENT_SETTLED) {
      playSettleChime(sound);
      aimDim(state.dim, state.puzzle.settledCount);
    }
    if (events & EVENT_ALL_SETTLED) {
      settlePause = SETTLE_PAUSE_SECONDS;
      nightDim(state.dim);
    }
    stepDim(state.dim, dt);
    setVolume(sound, volumeNow(state.dim));

    if (screen === SCREEN_TITLE && (input.dragging || input.turn !== 0)) {
      screen = SCREEN_PLAY;
      status.textContent = describeScreen(screen);
    }
    if (state.puzzle.allSettled) {
      settlePause -= dt;
      if (settlePause <= 0) {
        screen = SCREEN_BREATH;
        if (!breathTonePlayed) {
          playBreathTone(sound);
          breathTonePlayed = true;
        }
        status.textContent = describeScreen(screen);
      }
    }
  }

  status.textContent = describeScreen(screen);
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
