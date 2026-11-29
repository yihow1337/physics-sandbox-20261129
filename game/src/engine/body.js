// Rigid bodies: the only things the solver moves. A body is a box or a disc with a
// position, an angle and the two velocities that go with them. Mass and rotational
// inertia come from the shape and the material's density, so a stone block really is
// heavier than the pine plank of the same size.

let nextBodyId = 1;

/**
 * A rigid body. `kind` is 'box' (half-extents hw, hh) or 'disc' (radius r).
 * A body with `fixed` set has infinite mass: terrain, anchors and scenery.
 */
export function createBody(options) {
  const {
    kind = 'box', x = 0, y = 0, angle = 0, hw = 0.5, hh = 0.5, r = 0.5,
    density = 1, fixed = false, friction = 0.7, restitution = 0.04,
    material = 'steel', role = 'part', partId = null, tint = 0,
  } = options;
  const area = kind === 'disc' ? Math.PI * r * r : 4 * hw * hh;
  const mass = fixed ? 0 : area * density;
  const inertia = fixed ? 0 : kind === 'disc'
    ? 0.5 * mass * r * r
    : (mass * (4 * hw * hw + 4 * hh * hh)) / 12;
  return {
    id: nextBodyId++,
    kind, x, y, angle, hw, hh, r,
    vx: 0, vy: 0, spin: 0,
    mass, inertia,
    invMass: mass > 0 ? 1 / mass : 0,
    invInertia: inertia > 0 ? 1 / inertia : 0,
    fixed, friction, restitution, density,
    material, role, partId, tint,
    // Bookkeeping the rest of the game reads: how hard this body was last hit, and
    // whether it is still attached to anything.
    impact: 0, load: 0, alive: true, sleepTimer: 0,
  };
}

/** Half-width of the shape along each axis, ignoring rotation. Used for broadphase. */
export function boundsOf(body) {
  if (body.kind === 'disc') return { hx: body.r, hy: body.r };
  const c = Math.abs(Math.cos(body.angle));
  const s = Math.abs(Math.sin(body.angle));
  return { hx: body.hw * c + body.hh * s, hy: body.hw * s + body.hh * c };
}

/** True when two bodies' padded bounding boxes overlap. */
export function boundsOverlap(a, b, pad = 0) {
  const ba = boundsOf(a);
  const bb = boundsOf(b);
  return Math.abs(a.x - b.x) <= ba.hx + bb.hx + pad
    && Math.abs(a.y - b.y) <= ba.hy + bb.hy + pad;
}

/** The four world-space corners of a box body, counter-clockwise from (-hw, -hh). */
export function cornersOf(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const ux = c * body.hw, uy = s * body.hw;
  const vx = -s * body.hh, vy = c * body.hh;
  return [
    { x: body.x - ux - vx, y: body.y - uy - vy },
    { x: body.x + ux - vx, y: body.y + uy - vy },
    { x: body.x + ux + vx, y: body.y + uy + vy },
    { x: body.x - ux + vx, y: body.y - uy + vy },
  ];
}

/** A point given in body-local coordinates, in world coordinates. */
export function toWorld(body, lx, ly) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { x: body.x + c * lx - s * ly, y: body.y + s * lx + c * ly };
}

/** A world point in the body's local coordinates. */
export function toLocal(body, wx, wy) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const dx = wx - body.x;
  const dy = wy - body.y;
  return { x: c * dx + s * dy, y: -s * dx + c * dy };
}

/** Velocity of the material point at a world offset from the centre of mass. */
export function velocityAt(body, rx, ry) {
  return { x: body.vx - body.spin * ry, y: body.vy + body.spin * rx };
}

/** Apply an impulse at a world offset from the centre of mass. */
export function applyImpulse(body, ix, iy, rx, ry) {
  if (body.fixed) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  body.spin += (rx * iy - ry * ix) * body.invInertia;
}

/** Whether a world point is inside the shape (used for picking parts with the mouse). */
export function containsPoint(body, wx, wy) {
  if (body.kind === 'disc') {
    const dx = wx - body.x;
    const dy = wy - body.y;
    return dx * dx + dy * dy <= body.r * body.r;
  }
  const p = toLocal(body, wx, wy);
  return Math.abs(p.x) <= body.hw && Math.abs(p.y) <= body.hh;
}
