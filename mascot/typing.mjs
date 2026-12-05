import { smooth } from './animation.mjs';
import { keyTrio } from './keyboard.mjs';

// Alternating fingertips travel between keys while raised, then compress and release one cap.
const beat = 2 / 3;
export function sampleStroke(seconds, thinking, side) {
  const keys = keyTrio[side];
  const clock = seconds / beat + (side === 'left' ? 0 : 0.5);
  const index = Math.floor(clock);
  const phase = clock - index;
  const down = smooth((phase - 0.36) / 0.20);
  const up = smooth((phase - 0.73) / 0.27);
  return {
    key: keys[index % keys.length],
    previousKey: keys[(index + keys.length - 1) % keys.length],
    travel: smooth(phase / 0.36),
    depression: thinking > 0 ? 0 : smooth((phase - 0.56) / 0.09) * (1 - smooth((phase - 0.65) / 0.08)),
    lift: (1 - down + up) * 0.065 * (1 - thinking),
  };
}
