// The sound of the room: one soft pad and one soft chime, nothing else.
// The pad is two low sine voices through a low-pass filter, quiet enough to
// talk over. A piece settling plays a single chime, a fifth above the pad's
// root, that fades before the next one can arrive. The volume is set from
// outside, once a frame, from the dimmer, so the sound quiets exactly as the
// light does. Audio only starts after a real gesture: browsers forbid it
// before the player touches the page.
import { VOLUME_START } from './config.js';

export function createSound() {
  return {
    context: null,
    padGain: null,
    padOscillators: [],
    muted: false,
    started: false,
  };
}

/** Build the audio graph. Safe to call twice; the second call does nothing. */
export function startSound(sound) {
  if (sound.started) return;
  let context;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    context = new AudioContext();
  } catch {
    return;
  }
  sound.context = context;
  const master = context.createGain();
  master.gain.value = sound.muted ? 0 : VOLUME_START;
  master.connect(context.destination);
  sound.padGain = master;

  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  filter.connect(master);

  // Two voices a fifth apart, barely detuned, so the pad breathes instead of
  // sitting still. 110 Hz and 164.8 Hz: low A and low E.
  const voices = [110, 164.81];
  sound.padOscillators = voices.map((frequency, index) => {
    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    oscillator.detune.value = index === 0 ? -3 : 3;
    const voiceGain = context.createGain();
    voiceGain.gain.value = 0.5;
    oscillator.connect(voiceGain);
    voiceGain.connect(filter);
    oscillator.start();
    return oscillator;
  });
  sound.started = true;
}

/** Follow the dimmer: the pad fades as the room darkens, smoothly. */
export function setVolume(sound, volume) {
  if (!sound.started || !sound.padGain) return;
  const target = sound.muted ? 0 : volume;
  sound.padGain.gain.setTargetAtTime(target, sound.context.currentTime, 0.8);
}

/** One chime for a settling piece: a soft sine and its octave, gone in 2 s. */
export function playSettleChime(sound) {
  if (!sound.started || sound.muted) return;
  const context = sound.context;
  const now = context.currentTime;
  const notes = [523.25, 1046.5];
  for (const frequency of notes) {
    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.12, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.0);
    oscillator.connect(gain);
    gain.connect(sound.padGain);
    oscillator.start(now);
    oscillator.stop(now + 2.1);
  }
}

/** A low, warm tone when the breathing cue begins. */
export function playBreathTone(sound) {
  if (!sound.started || sound.muted) return;
  const context = sound.context;
  const now = context.currentTime;
  const oscillator = context.createOscillator();
  oscillator.type = 'sine';
  oscillator.frequency.value = 196;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.09, now + 0.5);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.0);
  oscillator.connect(gain);
  gain.connect(sound.padGain);
  oscillator.start(now);
  oscillator.stop(now + 3.1);
}

/** Silence the pad and the chimes. The graph stays, so unmuting is instant. */
export function toggleMute(sound) {
  sound.muted = !sound.muted;
  if (sound.started && sound.padGain) {
    sound.padGain.gain.setTargetAtTime(
      sound.muted ? 0 : VOLUME_START,
      sound.context.currentTime,
      0.2,
    );
  }
  return sound.muted;
}

/** Stop every voice. Called when the page goes away. */
export function stopSound(sound) {
  for (const oscillator of sound.padOscillators) {
    try {
      oscillator.stop();
    } catch {
      // Already stopped.
    }
  }
  sound.padOscillators = [];
  if (sound.context) {
    sound.context.close().catch(() => {});
    sound.context = null;
  }
  sound.started = false;
}
