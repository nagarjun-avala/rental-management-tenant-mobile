/** Timeline helpers for the launch animation. All run as worklets on the UI thread. */

/** 0 before `a`, 1 after `b`, linear in between. */
export function seg(t: number, a: number, b: number) {
  "worklet";
  return Math.min(1, Math.max(0, (t - a) / (b - a)));
}

export function lerp(a: number, b: number, x: number) {
  "worklet";
  return a + (b - a) * x;
}

export function easeOut(x: number) {
  "worklet";
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOut(x: number) {
  "worklet";
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** Ease out with a small overshoot, for things that pop into place. */
export function backOut(x: number) {
  "worklet";
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
}

/** The native splash tile is 96 pt, centred on the screen. */
export const TILE = 96;

/** Where the mark ends up: it moves 52 pt up and shrinks to 84 pt over 450 ms from `start`. */
export function settle(t: number, start: number) {
  "worklet";
  const u = easeInOut(seg(t, start, start + 450));
  return { dy: lerp(0, -52, u), size: lerp(TILE, 84, u) };
}
