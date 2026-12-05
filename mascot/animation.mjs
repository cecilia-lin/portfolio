import { config } from './config.mjs';

export const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };
export const damp = (current, target, delta, rate = config.eyeDamping) =>
  current + (target - current) * (1 - Math.exp(-rate * delta));

/** Absolute-time poses avoid accumulated drift and remain continuous at cycle boundaries. */
export function poseAt(seconds) {
  const t = ((seconds % config.cycle) + config.cycle) % config.cycle;
  let state = 'CODING';
  let thinking = 0;
  if (t >= config.thinkingStart && t < config.thinkingHold) {
    state = 'TRANSITION_TO_THINKING';
    thinking = smooth((t - config.thinkingStart) / (config.thinkingHold - config.thinkingStart));
  } else if (t >= config.thinkingHold && t < config.thinkingEnd) {
    state = 'THINKING'; thinking = 1;
  } else if (t >= config.thinkingEnd && t < config.codingReturn) {
    state = 'TRANSITION_TO_CODING';
    thinking = 1 - smooth((t - config.thinkingEnd) / (config.codingReturn - config.thinkingEnd));
  }
  return {
    state, thinking,
    typing: Math.sin(seconds * 12) * 0.012 * (1 - thinking),
    headX: -0.07 + thinking * 0.15,
    headZ: thinking * 0.09,
    bubble: smooth((thinking - 0.35) / 0.65),
  };
}

export function blinkAt(seconds) {
  const t = ((seconds % 31.7) + 31.7) % 31.7;
  const distance = Math.min(...[2.3, 6.8, 11.4, 17.7, 20.1, 26.9].map(at => Math.abs(t - at)));
  return 1 - Math.exp(-((distance / 0.075) ** 2)) * 0.94;
}

/** Compare pointer and projected head in viewport coordinates, including over hero copy. */
export function eyeTarget(pointerX, eyeScreenX, viewportWidth) {
  const displacement = pointerX - eyeScreenX;
  const outsideNeutralZone = Math.sign(displacement) * Math.max(0, Math.abs(displacement) - 24);
  return clamp(outsideNeutralZone / Math.max(1, viewportWidth * 0.45), -1, 1) * config.eyeTravel;
}

/** Only a rapid movement captures attention. Sample in CSS pixels on a monotonic clock. */
export function createCursorAttention() {
  let sample = null;
  let cursorX = null;
  let attentiveUntil = -Infinity;

  return {
    move(x, y, now) {
      cursorX = x;
      if (sample) {
        const interval = now - sample.time;
        // Group high-frequency mouse events to avoid tracking subpixel jitter.
        if (interval >= 0 && interval < 12) return;
        if (interval >= 12 && interval <= 120) {
          const distance = Math.hypot(x - sample.x, y - sample.y);
          if (distance * 1000 / interval >= config.distractionSpeed) {
            attentiveUntil = now + config.glanceHoldMs;
          }
        }
      }
      sample = { x, y, time: now };
    },
    targetX(now) { return now < attentiveUntil ? cursorX : null; },
    reset() {
      sample = null;
      cursorX = null;
      attentiveUntil = -Infinity;
    },
  };
}
