// The camera: metres in, pixels out. It follows the action during a run with a soft
// lag so a launch does not snap the frame, and it carries the shake the effects ask
// for. Everything drawn goes through worldToScreen.

/** A camera looking at a world point, `scale` pixels to the metre. */
export function createCamera(x = 0, y = 4, scale = 28) {
  return { x, y, scale, targetX: x, targetY: y, targetScale: scale, shakeX: 0, shakeY: 0 };
}

/** Point the camera somewhere, over the next few frames. */
export function aimCamera(camera, x, y, scale = camera.targetScale) {
  camera.targetX = x;
  camera.targetY = y;
  camera.targetScale = scale;
}

/** Put the camera somewhere at once, with no glide (used when a scene loads). */
export function snapCamera(camera, x, y, scale) {
  camera.x = camera.targetX = x;
  camera.y = camera.targetY = y;
  camera.scale = camera.targetScale = scale;
}

/** Glide towards the target, and decay the shake. */
export function updateCamera(camera, dt, shake = { x: 0, y: 0 }) {
  const k = Math.min(1, dt * 3.4);
  camera.x += (camera.targetX - camera.x) * k;
  camera.y += (camera.targetY - camera.y) * k;
  camera.scale += (camera.targetScale - camera.scale) * Math.min(1, dt * 2.6);
  camera.shakeX = shake.x;
  camera.shakeY = shake.y;
}

/** World metres to canvas pixels. */
export function worldToScreen(camera, canvas, wx, wy) {
  return {
    x: canvas.width / 2 + (wx - camera.x - camera.shakeX) * camera.scale,
    y: canvas.height / 2 - (wy - camera.y - camera.shakeY) * camera.scale,
  };
}

/** Canvas pixels back to world metres, for the mouse. */
export function screenToWorld(camera, canvas, sx, sy) {
  return {
    x: camera.x + camera.shakeX + (sx - canvas.width / 2) / camera.scale,
    y: camera.y + camera.shakeY - (sy - canvas.height / 2) / camera.scale,
  };
}

/** Set up the canvas transform so one unit is one metre, y pointing up. */
export function applyCameraTransform(ctx, camera, canvas) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(camera.scale, -camera.scale);
  ctx.translate(-(camera.x + camera.shakeX), -(camera.y + camera.shakeY));
}

/** The world rectangle the camera can see, padded by a margin in metres. */
export function visibleBounds(camera, canvas, pad = 2) {
  const hw = canvas.width / 2 / camera.scale + pad;
  const hh = canvas.height / 2 / camera.scale + pad;
  return { minX: camera.x - hw, maxX: camera.x + hw, minY: camera.y - hh, maxY: camera.y + hh };
}

/** Keep a moving build in frame: follow it, and pull back as it gets away. */
export function followBuild(camera, bodies, home) {
  const movers = bodies.filter((b) => !b.fixed && b.role === 'part');
  if (movers.length === 0) return;
  let sx = 0;
  let sy = 0;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const body of movers) {
    sx += body.x;
    sy += body.y;
    minX = Math.min(minX, body.x);
    maxX = Math.max(maxX, body.x);
    minY = Math.min(minY, body.y);
    maxY = Math.max(maxY, body.y);
  }
  const cx = sx / movers.length;
  const cy = sy / movers.length;
  const span = Math.max(maxX - minX, (maxY - minY) * 1.6, 12);
  const scale = Math.max(12, Math.min(home.scale, 1180 / span));
  aimCamera(camera, (cx + home.x) / 2, Math.max(home.y, (cy + home.y) / 2), scale);
}
