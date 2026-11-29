// Joints hold a build together. A weld pins two parts at a point and keeps their
// relative angle; an axle pins them at a point and lets the wheel spin, with an
// optional motor. Every joint remembers the force that went through it last step, so
// the renderer can glow it red and the world can snap it when it is overloaded.

import { toLocal, toWorld, velocityAt, applyImpulse } from './body.js';

let nextJointId = 1;

/**
 * A joint between two bodies, anchored at the world point (wx, wy).
 * `kind` is 'weld' (rigid) or 'axle' (free to rotate). `strength` is the force in
 * newtons it carries before it tears; Infinity never breaks.
 */
export function createJoint(a, b, wx, wy, options = {}) {
  const { kind = 'weld', strength = 1200, motorTorque = 0 } = options;
  const localA = toLocal(a, wx, wy);
  const localB = toLocal(b, wx, wy);
  return {
    id: nextJointId++,
    a, b, kind, strength, motorTorque,
    ax: localA.x, ay: localA.y,
    bx: localB.x, by: localB.y,
    restAngle: b.angle - a.angle,
    // Accumulated impulses, kept between steps so warm starting can reuse them.
    px: 0, py: 0, pa: 0,
    load: 0, intact: true, motor: 0,
  };
}

/** The world point a joint sits at, taken from its first body. */
export function jointPoint(joint) {
  return toWorld(joint.a, joint.ax, joint.ay);
}

/** Push last step's impulses back in before solving, which stiffens stacks a lot. */
export function warmStartJoint(joint) {
  const { a, b } = joint;
  const pa = toWorld(a, joint.ax, joint.ay);
  const pb = toWorld(b, joint.bx, joint.by);
  const rax = pa.x - a.x, ray = pa.y - a.y;
  const rbx = pb.x - b.x, rby = pb.y - b.y;
  applyImpulse(a, -joint.px, -joint.py, rax, ray);
  applyImpulse(b, joint.px, joint.py, rbx, rby);
  if (joint.kind === 'weld') {
    if (!a.fixed) a.spin -= joint.pa * a.invInertia;
    if (!b.fixed) b.spin += joint.pa * b.invInertia;
  }
}

/**
 * One velocity iteration of a joint: cancel the relative motion at the anchor, hold
 * the relative angle for a weld, and drive the motor of an axle.
 */
export function solveJoint(joint, dt, bias) {
  const { a, b } = joint;
  const pa = toWorld(a, joint.ax, joint.ay);
  const pb = toWorld(b, joint.bx, joint.by);
  const rax = pa.x - a.x, ray = pa.y - a.y;
  const rbx = pb.x - b.x, rby = pb.y - b.y;
  const va = velocityAt(a, rax, ray);
  const vb = velocityAt(b, rbx, rby);
  // Effective mass of the two-dimensional point constraint, as a 2x2 matrix.
  const ma = a.invMass, mb = b.invMass;
  const ia = a.invInertia, ib = b.invInertia;
  const k11 = ma + mb + ia * ray * ray + ib * rby * rby;
  const k12 = -ia * rax * ray - ib * rbx * rby;
  const k22 = ma + mb + ia * rax * rax + ib * rbx * rbx;
  const det = k11 * k22 - k12 * k12;
  if (Math.abs(det) > 1e-12) {
    const errX = (pb.x - pa.x) * bias / dt;
    const errY = (pb.y - pa.y) * bias / dt;
    const rvx = vb.x - va.x + errX;
    const rvy = vb.y - va.y + errY;
    const ix = -(k22 * rvx - k12 * rvy) / det;
    const iy = -(k11 * rvy - k12 * rvx) / det;
    joint.px += ix;
    joint.py += iy;
    applyImpulse(a, -ix, -iy, rax, ray);
    applyImpulse(b, ix, iy, rbx, rby);
  }
  if (joint.kind === 'weld') {
    const angularMass = ia + ib;
    if (angularMass > 1e-12) {
      const angleError = (b.angle - a.angle - joint.restAngle) * bias / dt;
      const impulse = -(b.spin - a.spin + angleError) / angularMass;
      joint.pa += impulse;
      if (!a.fixed) a.spin -= impulse * ia;
      if (!b.fixed) b.spin += impulse * ib;
    }
  } else if (joint.motor !== 0 && joint.motorTorque > 0) {
    const angularMass = ia + ib;
    if (angularMass > 1e-12) {
      const target = joint.motor * 15;
      const impulse = (target - (b.spin - a.spin)) / angularMass;
      const limit = joint.motorTorque * dt;
      const clamped = Math.max(-limit, Math.min(limit, impulse));
      if (!a.fixed) a.spin -= clamped * ia;
      if (!b.fixed) b.spin += clamped * ib;
    }
  }
}

/**
 * The force a joint carried over the step, and whether that tore it off. Called once
 * per step, after the iterations: `load` feeds the stress colouring and the meter.
 */
export function settleJointLoad(joint, dt) {
  const linear = Math.hypot(joint.px, joint.py) / dt;
  const angular = Math.abs(joint.pa) / dt * 6;
  joint.load = linear + angular;
  if (joint.load > joint.strength) joint.intact = false;
  return joint.intact;
}
