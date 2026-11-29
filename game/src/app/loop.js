// The frame loop. The simulation always advances in fixed steps of 1/60 s so the
// physics is the same on any monitor, and a slow frame is clamped rather than letting
// the solver swallow a huge dt and explode.

export const FIXED_STEP = 1 / 60;
const MAX_STEPS_PER_FRAME = 4;

/** Start a loop that updates in fixed steps and draws once per frame. */
export function startLoop(update, draw) {
  let previous = performance.now();
  let accumulator = 0;
  let running = true;
  const frame = (now) => {
    if (!running) return;
    accumulator += Math.min(0.25, (now - previous) / 1000);
    previous = now;
    let steps = 0;
    while (accumulator >= FIXED_STEP && steps < MAX_STEPS_PER_FRAME) {
      update(FIXED_STEP);
      accumulator -= FIXED_STEP;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) accumulator = 0;
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return { stop() { running = false; } };
}

/** Advance a game by a whole number of fixed steps with no drawing (shot modes). */
export function advanceSteps(update, steps) {
  for (let i = 0; i < steps; i++) update(FIXED_STEP);
}
