// The painting: everything the player sees, on one canvas.
// The palette is low contrast on purpose and stays readable as the room
// darkens: warm dusk at the start, deep night blue by the breathing cue.
// The stars, which the dimming only makes clearer, carry the scene when the
// light is nearly out. Text is set in the page's own serif stack, so the game
// needs no font file.
import { PIECE_COUNT, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { distanceToSlot, pieceAngle } from './puzzle.js';
import { breathFullness, breathPhaseSecondsLeft, breathWords } from './breath.js';
import { lightLeft, skyColour } from './dim.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_BREATH = 'breath';
export const SCREEN_GOODNIGHT = 'goodnight';

const CENTRE_X = VIEW_WIDTH / 2;
const CENTRE_Y = 395;
const WHEEL_RADIUS = 235;
const MOON_RADIUS = 132;

/** The seven pieces, each in its own muted colour. */
const PIECE_COLOURS = [
  '#c9a7c7', // Dusk, dusty lilac
  '#d9a583', // Ember, soft peach
  '#8fb3c9', // Tide, pale blue
  '#b7bfa3', // Moth, sage
  '#e8d9a0', // Star, pale gold
  '#a8b8d8', // Cloud, mist blue
  '#e6d5c3', // Moon, warm cream
];

function rgba(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function createRenderer(canvas, random) {
  const context = canvas.getContext('2d');
  const stars = [];
  for (let index = 0; index < 110; index += 1) {
    stars.push({
      x: random() * VIEW_WIDTH,
      y: random() * VIEW_HEIGHT * 0.85,
      radius: 0.6 + random() * 1.5,
      twinkle: random() * Math.PI * 2,
      speed: 0.3 + random() * 0.7,
    });
  }
  return { canvas, context, stars, time: 0 };
}

function drawSky(renderer, dim, dt) {
  const { context } = renderer;
  const [r, g, b] = skyColour(dim);
  const gradient = context.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  gradient.addColorStop(0, `rgb(${r}, ${g}, ${b})`);
  gradient.addColorStop(1, `rgb(${Math.max(6, r - 26)}, ${Math.max(6, g - 24)}, ${Math.max(10, b - 44)})`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  renderer.time += dt;
}

function drawStars(renderer, dim) {
  const { context, stars } = renderer;
  // The darker the room, the clearer the stars: they carry the scene late.
  const alpha = 0.25 + 0.65 * dim.dim;
  for (const star of stars) {
    const twinkle = 0.7 + 0.3 * Math.sin(renderer.time * star.speed + star.twinkle);
    context.fillStyle = `rgba(235, 230, 255, ${(alpha * twinkle).toFixed(3)})`;
    context.beginPath();
    context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    context.fill();
  }
}

function drawMoon(renderer, dim) {
  const { context } = renderer;
  const light = lightLeft(dim);
  const glow = context.createRadialGradient(CENTRE_X, CENTRE_Y, MOON_RADIUS * 0.4, CENTRE_X, CENTRE_Y, MOON_RADIUS * 2.1);
  glow.addColorStop(0, `rgba(240, 228, 196, ${0.34 * light + 0.1})`);
  glow.addColorStop(1, 'rgba(240, 228, 196, 0)');
  context.fillStyle = glow;
  context.beginPath();
  context.arc(CENTRE_X, CENTRE_Y, MOON_RADIUS * 2.1, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = `rgba(238, 226, 196, ${0.55 + 0.45 * light})`;
  context.beginPath();
  context.arc(CENTRE_X, CENTRE_Y, MOON_RADIUS, 0, Math.PI * 2);
  context.fill();
  // Two quiet craters, so the moon is a moon and not a blank disc.
  context.fillStyle = `rgba(210, 196, 168, ${0.5 * light + 0.2})`;
  context.beginPath();
  context.arc(CENTRE_X - 42, CENTRE_Y - 28, 22, 0, Math.PI * 2);
  context.arc(CENTRE_X + 38, CENTRE_Y + 34, 16, 0, Math.PI * 2);
  context.fill();
}

function drawSlots(renderer, puzzle, dim) {
  const { context } = renderer;
  const light = lightLeft(dim);
  for (const piece of puzzle.pieces) {
    const x = CENTRE_X + Math.cos(piece.slot) * WHEEL_RADIUS;
    const y = CENTRE_Y + Math.sin(piece.slot) * WHEEL_RADIUS;
    context.strokeStyle = piece.settled
      ? `rgba(232, 217, 160, ${0.55 + 0.45 * piece.settleGlow})`
      : `rgba(220, 214, 240, ${0.28 * light + 0.12})`;
    context.lineWidth = piece.settled ? 2.5 : 1.5;
    context.beginPath();
    context.arc(x, y, 30 * piece.size, 0, Math.PI * 2);
    context.stroke();
    if (!piece.settled) {
      context.fillStyle = `rgba(220, 214, 240, ${0.5 * light + 0.15})`;
      context.font = '13px Georgia, serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(piece.name, x, y + 48);
    }
  }
}

/** One piece: a soft petal, drawn at its angle on the wheel. */
function drawPiece(renderer, puzzle, piece, dim) {
  const { context } = renderer;
  const angle = pieceAngle(puzzle, piece);
  const x = CENTRE_X + Math.cos(angle) * WHEEL_RADIUS;
  const y = CENTRE_Y + Math.sin(angle) * WHEEL_RADIUS;
  const colour = PIECE_COLOURS[piece.index % PIECE_COLOURS.length];
  const near = 1 - Math.min(1, distanceToSlot(puzzle, piece) / 0.6);
  const light = lightLeft(dim);

  context.save();
  context.translate(x, y);
  context.rotate(angle + Math.PI / 2);
  context.shadowColor = rgba(colour, 0.8);
  context.shadowBlur = piece.settled ? 26 : 8 + 14 * near;
  context.fillStyle = rgba(colour, piece.settled ? 0.95 : 0.55 + 0.35 * light);
  context.beginPath();
  context.moveTo(0, -30 * piece.size);
  context.bezierCurveTo(20 * piece.size, -12 * piece.size, 20 * piece.size, 16 * piece.size, 0, 28 * piece.size);
  context.bezierCurveTo(-20 * piece.size, 16 * piece.size, -20 * piece.size, -12 * piece.size, 0, -30 * piece.size);
  context.fill();
  context.shadowBlur = 0;
  context.fillStyle = `rgba(255, 255, 255, ${0.5 * light + 0.2})`;
  context.beginPath();
  context.arc(0, -6 * piece.size, 4.5 * piece.size, 0, Math.PI * 2);
  context.fill();
  context.restore();

  if (piece.settled) {
    context.strokeStyle = `rgba(232, 217, 160, ${0.35 + 0.5 * piece.settleGlow})`;
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(x, y, 38 * piece.size, 0, Math.PI * 2);
    context.stroke();
  }
}

function drawHoursRow(renderer, puzzle, dim) {
  const { context } = renderer;
  const light = lightLeft(dim);
  context.fillStyle = `rgba(226, 220, 244, ${0.55 * light + 0.25})`;
  context.font = '15px Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('the seven small hours', CENTRE_X, 684);
  const gap = 34;
  const startX = CENTRE_X - ((PIECE_COUNT - 1) * gap) / 2;
  puzzle.pieces.forEach((piece, index) => {
    const x = startX + index * gap;
    const y = 712;
    context.beginPath();
    context.arc(x, y, 6, 0, Math.PI * 2);
    if (piece.settled) {
      context.fillStyle = 'rgba(232, 217, 160, 0.95)';
      context.fill();
    } else {
      context.strokeStyle = `rgba(226, 220, 244, ${0.4 * light + 0.2})`;
      context.lineWidth = 1.5;
      context.stroke();
    }
  });
}

function drawTopLine(renderer, text, dim) {
  const { context } = renderer;
  context.fillStyle = `rgba(232, 226, 248, ${0.5 + 0.45 * lightLeft(dim)})`;
  context.font = '17px Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, CENTRE_X, 44);
}

function drawTitle(renderer, dim) {
  const { context } = renderer;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = `rgba(244, 238, 220, ${0.75 + 0.25 * lightLeft(dim)})`;
  context.font = '72px Georgia, serif';
  context.fillText('Lullock', CENTRE_X, 96);
  context.fillStyle = `rgba(226, 220, 244, ${0.8 * lightLeft(dim) + 0.15})`;
  context.font = 'italic 21px Georgia, serif';
  context.fillText('one slow turn, then breathe', CENTRE_X, 140);
}

function drawTitleHint(renderer, dim) {
  const { context } = renderer;
  context.fillStyle = `rgba(226, 220, 244, ${0.55 * lightLeft(dim) + 0.2})`;
  context.font = '16px Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('Drag the wheel, or use the arrow keys. Each piece settles in its own time.', CENTRE_X, 742);
  context.fillText('There is no hurry here. Click once to begin the sound.', CENTRE_X, 766);
}

function drawBreath(renderer, breath, dim, dt) {
  const { context } = renderer;
  const fullness = breathFullness(breath);
  const radius = 62 + fullness * 118;
  const secondsLeft = Math.ceil(breathPhaseSecondsLeft(breath));
  context.save();
  context.globalAlpha = 0.25 + 0.65 * (1 - dim.dim * 0.5);
  const glow = context.createRadialGradient(CENTRE_X, CENTRE_Y, radius * 0.3, CENTRE_X, CENTRE_Y, radius * 1.5);
  glow.addColorStop(0, 'rgba(196, 205, 235, 0.35)');
  glow.addColorStop(1, 'rgba(196, 205, 235, 0)');
  context.fillStyle = glow;
  context.beginPath();
  context.arc(CENTRE_X, CENTRE_Y, radius * 1.5, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = 'rgba(232, 226, 248, 0.9)';
  context.lineWidth = 2;
  context.beginPath();
  context.arc(CENTRE_X, CENTRE_Y, radius, 0, Math.PI * 2);
  context.stroke();
  context.restore();

  context.fillStyle = 'rgba(244, 238, 226, 0.95)';
  context.font = '34px Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(breathWords(breath), CENTRE_X, CENTRE_Y - 6);
  context.fillStyle = 'rgba(226, 220, 244, 0.75)';
  context.font = '16px Georgia, serif';
  context.fillText(`breath ${Math.min(breath.breathNumber, 3)} of 3  ·  ${secondsLeft}s`, CENTRE_X, CENTRE_Y + 34);
  void dt;
}

function drawGoodnight(renderer, dim) {
  const { context } = renderer;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = 'rgba(244, 238, 226, 0.95)';
  context.font = '64px Georgia, serif';
  context.fillText('Goodnight', CENTRE_X, 320);
  context.fillStyle = `rgba(226, 220, 244, ${0.6 + 0.3 * lightLeft(dim)})`;
  context.font = 'italic 20px Georgia, serif';
  context.fillText('Sleep well. Lullock keeps the light low.', CENTRE_X, 384);
  context.font = '15px Georgia, serif';
  context.fillText('Press R to begin again, whenever you like.', CENTRE_X, 440);
}

/** Paint one frame. `screen` is one of the SCREEN_* constants. */
export function draw(renderer, state, screen, dt) {
  const { context } = renderer;
  const { puzzle, dim, breath } = state;
  context.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  drawSky(renderer, dim, dt);
  drawStars(renderer, dim);

  if (screen === SCREEN_BREATH) {
    drawTopLine(renderer, 'The wheel is still. Now, three slow breaths.', dim);
    drawBreath(renderer, breath, dim, dt);
    drawHoursRow(renderer, puzzle, dim);
    return;
  }
  if (screen === SCREEN_GOODNIGHT) {
    drawGoodnight(renderer, dim);
    drawHoursRow(renderer, puzzle, dim);
    return;
  }

  drawMoon(renderer, dim);
  drawSlots(renderer, puzzle, dim);
  for (const piece of puzzle.pieces) drawPiece(renderer, puzzle, piece, dim);
  drawHoursRow(renderer, puzzle, dim);

  if (screen === SCREEN_TITLE) {
    drawTitle(renderer, dim);
    drawTitleHint(renderer, dim);
  } else {
    const settled = puzzle.settledCount;
    const line =
      settled === 0
        ? 'Turn the wheel slowly. Each piece finds its own place.'
        : settled < PIECE_COUNT
          ? `${settled} of the seven small hours settled. The room is getting darker. Good.`
          : 'Every piece is home. The room is dark now.';
    drawTopLine(renderer, line, dim);
    context.fillStyle = `rgba(226, 220, 244, ${0.4 * lightLeft(dim) + 0.15})`;
    context.font = '14px Georgia, serif';
    context.textAlign = 'center';
    context.fillText('M sound on or off  ·  R start again', CENTRE_X, 742);
  }
}

/** Size the canvas to the window while keeping the game's own aspect. */
export function fitCanvas(renderer) {
  const scale = Math.min(
    window.innerWidth / VIEW_WIDTH,
    window.innerHeight / VIEW_HEIGHT,
  );
  const width = Math.round(VIEW_WIDTH * scale);
  const height = Math.round(VIEW_HEIGHT * scale);
  renderer.canvas.width = VIEW_WIDTH;
  renderer.canvas.height = VIEW_HEIGHT;
  renderer.canvas.style.width = `${width}px`;
  renderer.canvas.style.height = `${height}px`;
  renderer.canvas.style.left = `${Math.round((window.innerWidth - width) / 2)}px`;
  renderer.canvas.style.top = `${Math.round((window.innerHeight - height) / 2)}px`;
}
