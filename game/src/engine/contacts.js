// Contact generation. Boxes meet boxes through a separating-axis test and a clipped
// face, which yields the two points a resting block needs so a tower stands square
// instead of jittering itself apart. Discs are cheap closest-point tests.

import { cornersOf, toLocal } from './body.js';

/** A contact: world point, normal pointing from a to b, and penetration depth. */
function contact(x, y, nx, ny, depth) {
  return { x, y, nx, ny, depth, normalImpulse: 0, tangentImpulse: 0 };
}

/** Deepest-penetration axis of one box against another, in world space. */
function leastPenetrationAxis(a, b) {
  const axesOf = (body) => {
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    return [{ x: c, y: s }, { x: -s, y: c }];
  };
  const pointsA = cornersOf(a);
  const pointsB = cornersOf(b);
  let best = { depth: Infinity, nx: 0, ny: 0, fromA: true };
  for (const [owner, axes, fromA] of [[a, axesOf(a), true], [b, axesOf(b), false]]) {
    for (const axis of axes) {
      let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
      for (const p of pointsA) {
        const d = p.x * axis.x + p.y * axis.y;
        if (d < minA) minA = d;
        if (d > maxA) maxA = d;
      }
      for (const p of pointsB) {
        const d = p.x * axis.x + p.y * axis.y;
        if (d < minB) minB = d;
        if (d > maxB) maxB = d;
      }
      const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
      if (overlap <= 0) return null;
      if (overlap < best.depth) {
        // Orient the normal so it always points from a towards b.
        const centreGap = (b.x - a.x) * axis.x + (b.y - a.y) * axis.y;
        const sign = centreGap < 0 ? -1 : 1;
        best = { depth: overlap, nx: axis.x * sign, ny: axis.y * sign, fromA, owner };
      }
    }
  }
  return best;
}

/** The edge of a box most opposed to a direction, as a segment. */
function supportEdge(body, nx, ny) {
  const points = cornersOf(body);
  let bestIndex = 0;
  let bestDot = -Infinity;
  for (let i = 0; i < 4; i++) {
    const d = points[i].x * nx + points[i].y * ny;
    if (d > bestDot) {
      bestDot = d;
      bestIndex = i;
    }
  }
  const prev = points[(bestIndex + 3) % 4];
  const next = points[(bestIndex + 1) % 4];
  const here = points[bestIndex];
  const leftLen = Math.hypot(here.x - prev.x, here.y - prev.y);
  const rightLen = Math.hypot(next.x - here.x, next.y - here.y);
  const leftDot = ((here.x - prev.x) / leftLen) * nx + ((here.y - prev.y) / leftLen) * ny;
  const rightDot = ((here.x - next.x) / rightLen) * nx + ((here.y - next.y) / rightLen) * ny;
  return Math.abs(leftDot) <= Math.abs(rightDot)
    ? { a: prev, b: here, far: here }
    : { a: here, b: next, far: here };
}

/** Clip a segment to the half-plane dot(p, dir) <= limit. */
function clipSegment(a, b, dirX, dirY, limit) {
  const da = a.x * dirX + a.y * dirY - limit;
  const db = b.x * dirX + b.y * dirY - limit;
  const out = [];
  if (da <= 0) out.push(a);
  if (db <= 0) out.push(b);
  if (da * db < 0) {
    const t = da / (da - db);
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  return out.slice(0, 2);
}

/** Up to two contacts between two box bodies, or an empty array. */
export function boxBoxContacts(a, b) {
  const axis = leastPenetrationAxis(a, b);
  if (!axis) return [];
  const reference = axis.fromA ? a : b;
  const incident = axis.fromA ? b : a;
  const sign = axis.fromA ? 1 : -1;
  const refNormal = { x: axis.nx * sign, y: axis.ny * sign };
  const refEdge = supportEdge(reference, refNormal.x, refNormal.y);
  const incEdge = supportEdge(incident, -refNormal.x, -refNormal.y);
  const tx = refEdge.b.x - refEdge.a.x;
  const ty = refEdge.b.y - refEdge.a.y;
  const len = Math.hypot(tx, ty) || 1;
  const ux = tx / len;
  const uy = ty / len;
  let points = clipSegment(incEdge.a, incEdge.b, ux, uy, refEdge.b.x * ux + refEdge.b.y * uy);
  if (points.length < 2) return [];
  points = clipSegment(points[0], points[1], -ux, -uy, -(refEdge.a.x * ux + refEdge.a.y * uy));
  const planeOffset = refEdge.a.x * refNormal.x + refEdge.a.y * refNormal.y;
  const out = [];
  for (const p of points) {
    const separation = p.x * refNormal.x + p.y * refNormal.y - planeOffset;
    if (separation <= 0.004) out.push(contact(p.x, p.y, axis.nx, axis.ny, -separation));
  }
  return out;
}

/** The single contact between a disc and a box, or null. */
export function discBoxContacts(disc, box) {
  const local = toLocal(box, disc.x, disc.y);
  const cx = Math.max(-box.hw, Math.min(box.hw, local.x));
  const cy = Math.max(-box.hh, Math.min(box.hh, local.y));
  const inside = cx === local.x && cy === local.y;
  let nx;
  let ny;
  let depth;
  let px = cx;
  let py = cy;
  if (inside) {
    // Centre is within the box: push out along the nearest face.
    const gapX = box.hw - Math.abs(local.x);
    const gapY = box.hh - Math.abs(local.y);
    if (gapX < gapY) {
      nx = local.x < 0 ? -1 : 1;
      ny = 0;
      px = nx * box.hw;
      depth = disc.r + gapX;
    } else {
      nx = 0;
      ny = local.y < 0 ? -1 : 1;
      py = ny * box.hh;
      depth = disc.r + gapY;
    }
  } else {
    const dx = local.x - cx;
    const dy = local.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > disc.r) return [];
    nx = dist > 1e-6 ? -dx / dist : 0;
    ny = dist > 1e-6 ? -dy / dist : -1;
    depth = disc.r - dist;
  }
  const c = Math.cos(box.angle);
  const s = Math.sin(box.angle);
  // The normal must point from the disc towards the box, so flip the local one out.
  return [contact(
    box.x + c * px - s * py,
    box.y + s * px + c * py,
    c * nx - s * ny,
    s * nx + c * ny,
    depth,
  )];
}

/** The single contact between two discs, or null. */
export function discDiscContacts(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const depth = a.r + b.r - dist;
  if (depth <= 0) return [];
  const nx = dist > 1e-6 ? dx / dist : 0;
  const ny = dist > 1e-6 ? dy / dist : 1;
  return [contact(a.x + nx * a.r, a.y + ny * a.r, nx, ny, depth)];
}

/** Every contact between a pair of bodies, normals pointing from a to b. */
export function contactsBetween(a, b) {
  if (a.kind === 'box' && b.kind === 'box') return boxBoxContacts(a, b);
  if (a.kind === 'disc' && b.kind === 'disc') return discDiscContacts(a, b);
  if (a.kind === 'disc') return discBoxContacts(a, b);
  // Box against disc: generate from the disc's point of view, then flip the normal.
  return discBoxContacts(b, a).map((c) => ({ ...c, nx: -c.nx, ny: -c.ny }));
}
