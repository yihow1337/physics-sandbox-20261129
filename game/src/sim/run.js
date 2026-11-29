// What the player does to a build while it is running: fire the rocket mounts, drive
// the wheels, set off the charges. Nothing here places parts — by launch time the
// build is fixed and all you have left is the throttle.

import { applyForce, removeBody } from '../engine/world.js';
import { addSmoke, addStreak } from './effects.js';

/** A fresh throttle state, all off. */
export function createPilot() {
  return { thrust: false, drive: 0, detonate: false, fuel: 1 };
}

/** Thrust along a rocket mount's own up axis, with exhaust behind it. */
export function fireThrusters(world, pilot, dt, effects) {
  if (!pilot.thrust || pilot.fuel <= 0) return 0;
  let burning = 0;
  for (const body of world.bodies) {
    if (!body.thrust || body.fixed) continue;
    const dirX = -Math.sin(body.angle);
    const dirY = Math.cos(body.angle);
    applyForce(body, dirX * body.thrust, dirY * body.thrust, dt);
    body.burning = 1;
    burning++;
    const nozzleX = body.x - dirX * 0.3;
    const nozzleY = body.y - dirY * 0.3;
    addSmoke(effects, nozzleX, nozzleY, -dirX * 7 + body.vx * 0.3, -dirY * 7 + body.vy * 0.3);
  }
  if (burning > 0) pilot.fuel = Math.max(0, pilot.fuel - dt / 7);
  return burning;
}

/** Hand the drive signal to every motorised axle. */
export function driveWheels(world, pilot) {
  for (const joint of world.joints) {
    if (joint.kind === 'axle' && joint.motorTorque > 0) joint.motor = pilot.drive;
  }
}

/** Set off every charge in the build at once. */
export function detonateCharges(world, effects) {
  const charges = world.bodies.filter((body) => body.blast);
  for (const charge of charges) {
    const { radius, force } = charge.blast;
    for (const body of world.bodies) {
      if (body.fixed || body === charge) continue;
      const dx = body.x - charge.x;
      const dy = body.y - charge.y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius) continue;
      const falloff = 1 - dist / radius;
      const push = force * falloff * falloff;
      body.vx += (dx / (dist || 1)) * push * body.invMass * 0.016;
      body.vy += (dy / (dist || 1)) * push * body.invMass * 0.016 + falloff * 1.4;
      body.spin += (dx / (dist || 1)) * falloff * 2.5;
    }
    // A charge tears off its own bolts as it goes.
    world.joints = world.joints.filter((j) => j.a !== charge && j.b !== charge);
    world.events.push({ type: 'blast', x: charge.x, y: charge.y, radius });
    removeBody(world, charge);
  }
  return charges.length;
}

/** Streaks behind anything moving fast enough to read as motion in a still frame. */
export function markFastBodies(world, effects) {
  for (const body of world.bodies) {
    if (body.fixed) continue;
    const speed = Math.hypot(body.vx, body.vy);
    if (speed < 8) continue;
    // Weight is a 0..1 intensity; the streak's own code gives it a modest width.
    addStreak(effects, body.x, body.y, body.vx, body.vy, Math.min(1, (speed - 8) / 20));
  }
}

/** One step of pilot control: throttle, drive, exhaust, streaks. */
export function pilotStep(world, pilot, dt, effects) {
  fireThrusters(world, pilot, dt, effects);
  driveWheels(world, pilot);
  markFastBodies(world, effects);
  for (const body of world.bodies) {
    if (body.burning) body.burning = pilot.thrust && pilot.fuel > 0 ? 1 : Math.max(0, body.burning - dt * 4);
  }
}
