// The impulse solver. Each step it collects contacts, warm-starts them from the step
// before, then runs a fixed number of iterations over contacts and joints. Warm
// starting is what lets a stack of stone blocks sit still, and the slop and bias keep
// a deep pile from exploding when the simulation gets chaotic.

import { velocityAt, applyImpulse } from './body.js';

export const SOLVER_ITERATIONS = 10;
const PENETRATION_SLOP = 0.006;
const CONTACT_BIAS = 0.22;
const RESTING_SPEED = 1.1;

/** Reuse the normal and tangent impulses of the matching contact from last step. */
export function inheritImpulses(manifolds, previous) {
  for (const m of manifolds) {
    const old = previous.get(m.key);
    if (!old) continue;
    for (let i = 0; i < m.points.length; i++) {
      const before = old[i];
      if (!before) continue;
      m.points[i].normalImpulse = before.normalImpulse;
      m.points[i].tangentImpulse = before.tangentImpulse;
    }
  }
}

/** Apply the inherited impulses so the solver starts from last step's answer. */
export function warmStartContacts(manifolds) {
  for (const m of manifolds) {
    for (const p of m.points) {
      const ix = p.nx * p.normalImpulse - p.ny * p.tangentImpulse;
      const iy = p.ny * p.normalImpulse + p.nx * p.tangentImpulse;
      applyImpulse(m.a, -ix, -iy, p.x - m.a.x, p.y - m.a.y);
      applyImpulse(m.b, ix, iy, p.x - m.b.x, p.y - m.b.y);
    }
  }
}

/** Record the approach speed of each contact, which sets its bounce and its impact. */
export function prepareContacts(manifolds) {
  for (const m of manifolds) {
    m.friction = Math.sqrt(m.a.friction * m.b.friction);
    m.restitution = Math.max(m.a.restitution, m.b.restitution);
    for (const p of m.points) {
      const va = velocityAt(m.a, p.x - m.a.x, p.y - m.a.y);
      const vb = velocityAt(m.b, p.x - m.b.x, p.y - m.b.y);
      p.approach = (vb.x - va.x) * p.nx + (vb.y - va.y) * p.ny;
      // A slow touch must not bounce, or nothing ever comes to rest.
      p.bounce = p.approach < -RESTING_SPEED ? -m.restitution * p.approach : 0;
    }
  }
}

/** One velocity iteration over every contact point: normal first, then friction. */
export function solveContacts(manifolds, dt) {
  for (const m of manifolds) {
    const { a, b } = m;
    for (const p of m.points) {
      const rax = p.x - a.x, ray = p.y - a.y;
      const rbx = p.x - b.x, rby = p.y - b.y;
      const va = velocityAt(a, rax, ray);
      const vb = velocityAt(b, rbx, rby);
      const rvN = (vb.x - va.x) * p.nx + (vb.y - va.y) * p.ny;
      const rnA = rax * p.ny - ray * p.nx;
      const rnB = rbx * p.ny - rby * p.nx;
      const normalMass = a.invMass + b.invMass + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
      if (normalMass > 1e-12) {
        const push = Math.max(0, p.depth - PENETRATION_SLOP) * CONTACT_BIAS / dt;
        let impulse = (-rvN + p.bounce + push) / normalMass;
        const total = Math.max(0, p.normalImpulse + impulse);
        impulse = total - p.normalImpulse;
        p.normalImpulse = total;
        applyImpulse(a, -p.nx * impulse, -p.ny * impulse, rax, ray);
        applyImpulse(b, p.nx * impulse, p.ny * impulse, rbx, rby);
      }
      const tx = -p.ny;
      const ty = p.nx;
      const va2 = velocityAt(a, rax, ray);
      const vb2 = velocityAt(b, rbx, rby);
      const rvT = (vb2.x - va2.x) * tx + (vb2.y - va2.y) * ty;
      const rtA = rax * ty - ray * tx;
      const rtB = rbx * ty - rby * tx;
      const tangentMass = a.invMass + b.invMass + a.invInertia * rtA * rtA + b.invInertia * rtB * rtB;
      if (tangentMass > 1e-12) {
        const limit = m.friction * p.normalImpulse;
        let impulse = -rvT / tangentMass;
        const total = Math.max(-limit, Math.min(limit, p.tangentImpulse + impulse));
        impulse = total - p.tangentImpulse;
        p.tangentImpulse = total;
        applyImpulse(a, tx * -impulse, ty * -impulse, rax, ray);
        applyImpulse(b, tx * impulse, ty * impulse, rbx, rby);
      }
    }
  }
}

/** Integrate positions once the velocities are legal. */
export function integrate(bodies, dt) {
  for (const body of bodies) {
    if (body.fixed) continue;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.spin * dt;
    // Gentle damping stands in for air and keeps long chains from ringing forever.
    body.vx *= 0.9994;
    body.vy *= 0.9994;
    body.spin *= 0.998;
  }
}
