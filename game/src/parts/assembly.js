// Assembly turns a part and a placement into bodies and bolts. Dropping a part where
// it touches the build bolts it on by itself: a span gets a bolt at each end, a block
// gets one where it overlaps, and a wheel gets a motorised axle instead of a weld.
// Nothing here knows about the mouse; the blueprint module decides where things go.

import { createBody, toLocal } from '../engine/body.js';
import { createJoint } from '../engine/joints.js';
import { addBody, addJoint } from '../engine/world.js';

const BOLT_REACH = 0.34;
let nextPartId = 1;

/** Distance from a world point to a body's surface, negative inside it. */
export function distanceToBody(body, wx, wy) {
  if (body.kind === 'disc') return Math.hypot(wx - body.x, wy - body.y) - body.r;
  const p = toLocal(body, wx, wy);
  const dx = Math.abs(p.x) - body.hw;
  const dy = Math.abs(p.y) - body.hh;
  if (dx <= 0 && dy <= 0) return Math.max(dx, dy);
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
}

/** Bodies within reach of an anchor that a new part may bolt itself to. */
export function boltTargets(world, wx, wy, exclude) {
  return world.bodies
    .filter((body) => !exclude.includes(body) && body.role !== 'debris')
    .map((body) => ({ body, gap: distanceToBody(body, wx, wy) }))
    .filter((hit) => hit.gap <= BOLT_REACH)
    .sort((a, b) => a.gap - b.gap)
    .slice(0, 3)
    .map((hit) => hit.body);
}

/** Bolt one new body to whatever is already there, at each of its anchors. */
export function boltToBuild(world, body, anchors, part, siblings = []) {
  const made = [];
  const exclude = [body, ...siblings];
  for (const anchor of anchors) {
    for (const target of boltTargets(world, anchor.x, anchor.y, exclude)) {
      const strength = Math.min(part.weldStrength ?? 1200, target.weldStrength ?? 1800);
      // A wheel is never welded: it bolts on through an axle it can spin in.
      const axle = Boolean(part.axle);
      made.push(addJoint(world, createJoint(body, target, anchor.x, anchor.y, {
        kind: axle ? 'axle' : 'weld',
        strength: axle ? strength * 1.6 : strength,
        motorTorque: axle ? part.motorTorque ?? 0 : 0,
      })));
    }
  }
  return made;
}

/** A plank, girder or cable laid between two world points. */
export function spawnSpan(world, part, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.max(part.minLength, Math.min(part.maxLength, Math.hypot(dx, dy)));
  const angle = Math.atan2(dy, dx);
  const partId = `p${nextPartId++}`;
  if (part.rope) return spawnRope(world, part, x1, y1, angle, length, partId);
  const body = addBody(world, createBody({
    kind: 'box',
    x: x1 + Math.cos(angle) * length / 2,
    y: y1 + Math.sin(angle) * length / 2,
    angle,
    hw: length / 2,
    hh: part.thickness / 2,
    density: part.density,
    friction: part.friction,
    material: part.material,
    role: 'part',
    partId,
  }));
  body.weldStrength = part.weldStrength;
  body.thrust = part.thrust ?? 0;
  // Bolt at both ends and at the middle, so a span laid across a support welds to it
  // even where the support sits under the span rather than at a corner.
  const ends = [
    { x: body.x - Math.cos(angle) * length / 2, y: body.y - Math.sin(angle) * length / 2 },
    { x: body.x, y: body.y },
    { x: body.x + Math.cos(angle) * length / 2, y: body.y + Math.sin(angle) * length / 2 },
  ];
  return { bodies: [body], joints: boltToBuild(world, body, ends, part), partId, cost: part.cost };
}

/** A cable: short links bolted nose to tail, so it hangs and goes slack. */
export function spawnRope(world, part, x1, y1, angle, length, partId) {
  const links = Math.max(2, Math.round(length / 0.55));
  const step = length / links;
  const group = `rope${partId}`;
  const bodies = [];
  for (let i = 0; i < links; i++) {
    const cx = x1 + Math.cos(angle) * (step * (i + 0.5));
    const cy = y1 + Math.sin(angle) * (step * (i + 0.5));
    const link = addBody(world, createBody({
      kind: 'box', x: cx, y: cy, angle,
      hw: step / 2, hh: part.thickness / 2,
      density: part.density, friction: part.friction,
      material: part.material, role: 'part', partId,
    }));
    link.weldStrength = part.weldStrength;
    link.noCollide = group;
    bodies.push(link);
  }
  const joints = [];
  for (let i = 1; i < bodies.length; i++) {
    const jx = x1 + Math.cos(angle) * (step * i);
    const jy = y1 + Math.sin(angle) * (step * i);
    joints.push(addJoint(world, createJoint(bodies[i - 1], bodies[i], jx, jy, {
      kind: 'axle', strength: part.weldStrength,
    })));
  }
  const head = { x: x1, y: y1 };
  const tail = { x: x1 + Math.cos(angle) * length, y: y1 + Math.sin(angle) * length };
  joints.push(...boltToBuild(world, bodies[0], [head], part, bodies));
  joints.push(...boltToBuild(world, bodies[bodies.length - 1], [tail], part, bodies));
  return { bodies, joints, partId, cost: part.cost };
}

/** A block, ballast, wheel, rocket mount or charge clicked down at a point. */
export function spawnBlock(world, part, x, y, angle) {
  const partId = `p${nextPartId++}`;
  const disc = Boolean(part.radius);
  const body = addBody(world, createBody({
    kind: disc ? 'disc' : 'box',
    x, y, angle,
    r: part.radius ?? 0.4,
    hw: part.size?.hw ?? 0.4,
    hh: part.size?.hh ?? 0.4,
    density: part.density,
    friction: part.friction,
    material: part.material,
    role: 'part',
    partId,
  }));
  body.weldStrength = part.weldStrength;
  body.thrust = part.thrust ?? 0;
  body.blast = part.blast ?? null;
  const joints = boltToBuild(world, body, [{ x, y }], part);
  return { bodies: [body], joints, partId, cost: part.cost };
}

/** Place any part by its catalog entry; `at` is a point or a pair of points. */
export function spawnPart(world, part, at) {
  if (part.place === 'span') return spawnSpan(world, part, at.x1, at.y1, at.x2, at.y2);
  return spawnBlock(world, part, at.x, at.y, at.angle ?? 0);
}

/** Every body of one placed part (a cable is many links under one id). */
export function bodiesOfPart(world, partId) {
  return world.bodies.filter((body) => body.partId === partId);
}
