// Input: the drag and the keys. Nothing here hurries the player.
// Dragging the wheel turns it at the pointer's own angular speed, capped
// downstream by the puzzle so a fast flick still turns the wheel slowly.
// Arrow keys (or A and D) nudge it. M toggles the sound, R starts again.
import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';

export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';
export const ACTION_BEGIN_SOUND = 'begin-sound';

const CENTRE_X = VIEW_WIDTH / 2;
const CENTRE_Y = 395;

export function createInput(canvas, handlers) {
  const input = {
    turn: 0,
    dragging: false,
    lastAngle: 0,
    dragSpeed: 0,
    lastMoveTime: 0,
  };

  function pointerAngle(event) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * VIEW_WIDTH;
    const y = ((event.clientY - rect.top) / rect.height) * VIEW_HEIGHT;
    return Math.atan2(y - CENTRE_Y, x - CENTRE_X);
  }

  function onPointerDown(event) {
    input.dragging = true;
    input.lastAngle = pointerAngle(event);
    input.lastMoveTime = performance.now();
    input.dragSpeed = 0;
    handlers.onAction(ACTION_BEGIN_SOUND);
    canvas.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event) {
    if (!input.dragging) return;
    const now = performance.now();
    const angle = pointerAngle(event);
    let delta = angle - input.lastAngle;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    const dt = Math.max(0.001, (now - input.lastMoveTime) / 1000);
    input.dragSpeed = delta / dt;
    input.lastAngle = angle;
    input.lastMoveTime = now;
  }

  function onPointerUp() {
    input.dragging = false;
    input.dragSpeed = 0;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === 'arrowleft' || key === 'a') {
      input.turn = -1;
      handlers.onAction(ACTION_BEGIN_SOUND);
      event.preventDefault();
    } else if (key === 'arrowright' || key === 'd') {
      input.turn = 1;
      handlers.onAction(ACTION_BEGIN_SOUND);
      event.preventDefault();
    } else if (key === 'm') {
      handlers.onAction(ACTION_MUTE);
    } else if (key === 'r') {
      handlers.onAction(ACTION_RESTART);
    }
  }

  function onKeyUp(event) {
    const key = event.key.toLowerCase();
    if ((key === 'arrowleft' || key === 'a') && input.turn === -1) input.turn = 0;
    if ((key === 'arrowright' || key === 'd') && input.turn === 1) input.turn = 0;
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return input;
}
