// The world owns the bodies and the joints and steps them. One step is two substeps,
// each a full solve, which buys stability cheaply. It also reports what happened:
// every hard knock and every joint that tore, so the effects and the sound can answer
// the physics instead of guessing at it.

import { boundsOverlap } from './body.js';
import { contactsBetween } from './contacts.js';
import {
  SOLVER_ITERATIONS, inheritImpulses, warmStartContacts, prepareContacts,
  solveContacts, integrate,
} from './solver.js';
import { warmStartJoint, solveJoint, settleJointLoad, jointPoint } from './joints.js';

export const GRAVITY = 11.5;
const SUBSTEPS = 2;

/** A fresh world: no bodies, no joints, nothing in flight. */
export function createWorld() {
  return {
    bodies: [],
    joints: [],
    impulses: new Map(),
    events: [],
    time: 0,
    floor: -40,
    peakLoad: 0,
    snapped: 0,
  };
}

/** Put a body in the world and hand it back. */
export function addBody(world, body) {
  world.bodies.push(body);
  return body;
}

/** Put a joint in the world and hand it back. */
export function addJoint(world, joint) {
  world.joints.push(joint);
  return joint;
}

/** Drop a body and every joint that held it. */
export function removeBody(world, body) {
  body.alive = false;
  world.bodies = world.bodies.filter((b) => b !== body);
  world.joints = world.joints.filter((j) => j.a !== body && j.b !== body);
}

/** Every joint that touches a body. */
export function jointsOf(world, body) {
  return world.joints.filter((j) => j.a === body || j.b === body);
}

/** Push a force through a body's centre for the length of one step. */
export function applyForce(body, fx, fy, dt) {
  if (body.fixed) return;
  body.vx += fx * body.invMass * dt;
  body.vy += fy * body.invMass * dt;
}

/** The topmost body whose shape covers a world point, nearest the player's eye first. */
export function pickBody(world, wx, wy, filter = () => true) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const body = world.bodies[i];
    if (!filter(body)) continue;
    if (body.kind === 'disc') {
      if ((wx - body.x) ** 2 + (wy - body.y) ** 2 <= body.r * body.r) return body;
    } else {
      const c = Math.cos(-body.angle);
      const s = Math.sin(-body.angle);
      const dx = wx - body.x;
      const dy = wy - body.y;
      const lx = c * dx - s * dy;
      const ly = s * dx + c * dy;
      if (Math.abs(lx) <= body.hw && Math.abs(ly) <= body.hh) return body;
    }
  }
  return null;
}

/** Pairs of bodies whose bounds overlap and that are allowed to collide. */
function broadphase(world) {
  const pairs = [];
  const bodies = world.bodies;
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i];
      const b = bodies[j];
      if (a.fixed && b.fixed) continue;
      if (a.noCollide && a.noCollide === b.noCollide) continue;
      if (boundsOverlap(a, b, 0.02)) pairs.push([a, b]);
    }
  }
  return pairs;
}

/** Build this step's contact manifolds, keyed so impulses can be inherited. */
function collide(world) {
  const manifolds = [];
  for (const [a, b] of broadphase(world)) {
    const points = contactsBetween(a, b);
    if (points.length === 0) continue;
    manifolds.push({ key: `${a.id}:${b.id}`, a, b, points });
  }
  return manifolds;
}

/**
 * Advance the world by dt. Gravity, two solved substeps, then the bookkeeping the
 * game reads back: impacts, torn joints and the peak load any joint saw.
 */
export function stepWorld(world, dt) {
  const sub = dt / SUBSTEPS;
  world.events.length = 0;
  for (const body of world.bodies) body.impact *= 0.82;
  for (let s = 0; s < SUBSTEPS; s++) {
    for (const body of world.bodies) {
      if (body.fixed) continue;
      body.vy -= GRAVITY * sub * (body.buoyancy ?? 1);
    }
    const manifolds = collide(world);
    inheritImpulses(manifolds, world.impulses);
    warmStartContacts(manifolds);
    prepareContacts(manifolds);
    for (const joint of world.joints) {
      joint.px = 0;
      joint.py = 0;
      joint.pa = 0;
      warmStartJoint(joint);
    }
    for (let i = 0; i < SOLVER_ITERATIONS; i++) {
      solveContacts(manifolds, sub);
      for (const joint of world.joints) solveJoint(joint, sub, 0.2);
    }
    integrate(world.bodies, sub);
    // Impacts worth a sound and a puff of dust: a fast approach that was stopped.
    for (const m of manifolds) {
      for (const p of m.points) {
        const force = p.normalImpulse / sub;
        if (p.approach < -2.2 && force > 40) {
          const weight = Math.min(1, force / 2600);
          m.a.impact = Math.max(m.a.impact, weight);
          m.b.impact = Math.max(m.b.impact, weight);
          world.events.push({
            type: 'impact', x: p.x, y: p.y, nx: p.nx, ny: p.ny,
            force, weight,
            material: m.a.fixed ? m.b.material : m.a.material,
          });
        }
      }
    }
    const kept = [];
    for (const joint of world.joints) {
      if (settleJointLoad(joint, sub)) {
        kept.push(joint);
      } else {
        const at = jointPoint(joint);
        world.snapped++;
        world.events.push({ type: 'snap', x: at.x, y: at.y, load: joint.load });
      }
    }
    world.joints = kept;
    world.impulses = new Map(manifolds.map((m) => [m.key, m.points]));
  }
  let peak = 0;
  for (const joint of world.joints) {
    const share = joint.load / joint.strength;
    if (share > peak) peak = share;
    joint.a.load = Math.max(joint.a.load * 0.7, share);
    joint.b.load = Math.max(joint.b.load * 0.7, share);
  }
  world.peakLoad = peak;
  world.time += dt;
  // Anything that fell out of the level stops costing time.
  for (const body of [...world.bodies]) {
    if (!body.fixed && body.y < world.floor) removeBody(world, body);
  }
  return world.events;
}
