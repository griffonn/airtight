/** Shared timing and small helpers for the animations. Every part of the UI animates through these. */

/** A picture flying from the shelf to a station (a rival's purchase). The board docks the piece after this long. */
export const FLY_MS = 450;
/** Coins flying between players. Counters start moving after this long. */
export const COIN_MS = 550;
export const EASE_OUT = 'cubic-bezier(.2,.8,.2,1)';
/** Overshoots a little: for things that land or pop up. */
export const EASE_SPRING = 'cubic-bezier(.3,1.6,.5,1)';

export const motionOk = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Animates an element if the person allows motion; null otherwise. */
export function animate(
  el: Element | null | undefined, frames: Keyframe[] | PropertyIndexedKeyframes, options: KeyframeAnimationOptions,
): Animation | null {
  return el && motionOk() ? el.animate(frames, { easing: EASE_OUT, ...options }) : null;
}

/** Runs a number up or down in an element. It always ends on `to`, also when the element is replaced meanwhile. */
export function countTo(el: HTMLElement, from: number, to: number, delay = 0, duration = 500): void {
  if (from === to || !motionOk()) {
    el.textContent = `${to}`;
    return;
  }
  el.textContent = `${from}`;
  const start = performance.now() + delay;
  const step = (now: number) => {
    if (!el.isConnected) return;
    const t = Math.min(1, Math.max(0, (now - start) / duration));
    el.textContent = `${Math.round(from + (to - from) * (1 - (1 - t) ** 3))}`;
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
