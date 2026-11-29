// Example builds, written as lists of placements: the same part ids and the same
// coordinates a player's mouse would produce. They run the live demo behind the title
// screen and they stand in for the player in the screenshot modes, so a still is a
// real render of a real build and not a drawing of one.

import { partById } from '../parts/catalog.js';
import { spawnPart } from '../parts/assembly.js';

/** A deck across the dry chasm, trussed underneath and carrying a cart. */
export function trussBridge() {
  const deck = [];
  for (let i = 0; i < 6; i++) {
    deck.push({ partId: 'girder', at: { x1: -4.5 + i * 2.6, y1: 0.15, x2: -1.9 + i * 2.6, y2: 0.15 } });
  }
  const web = [];
  for (let i = 0; i < 5; i++) {
    const x = -4.5 + i * 2.6;
    web.push({ partId: 'plank', at: { x1: x, y1: 0.15, x2: x + 1.3, y2: -1.5 } });
    web.push({ partId: 'plank', at: { x1: x + 1.3, y1: -1.5, x2: x + 2.6, y2: 0.15 } });
  }
  return [...deck, ...web];
}

/** A powered cart: a chassis on two drive wheels with the cargo riding on top. */
export function driveCart(x = -8.2) {
  return [
    { partId: 'girder', at: { x1: x - 1.1, y1: 0.95, x2: x + 1.1, y2: 0.95 } },
    { partId: 'plank', at: { x1: x - 1.1, y1: 0.95, x2: x - 1.1, y2: 1.7 } },
    { partId: 'plank', at: { x1: x + 1.1, y1: 0.95, x2: x + 1.1, y2: 1.7 } },
    { partId: 'wheel', at: { x: x - 0.8, y: 0.5 } },
    { partId: 'wheel', at: { x: x + 0.8, y: 0.5 } },
  ];
}

/** A counterweight thrower: a mast, a pivoted arm and lead on the short end. */
export function ballistaThrower(dx = 0) {
  const s = (x) => x + dx;
  return [
    { partId: 'girder', at: { x1: s(-4.2), y1: 0.1, x2: s(-0.6), y2: 0.1 } },
    { partId: 'girder', at: { x1: s(-3.4), y1: 0.1, x2: s(-2.4), y2: 3.3 } },
    { partId: 'girder', at: { x1: s(-1.4), y1: 0.1, x2: s(-2.4), y2: 3.3 } },
    { partId: 'plank', at: { x1: s(-4.0), y1: 1.6, x2: s(-2.4), y2: 3.3 } },
    { partId: 'girder', at: { x1: s(-4.6), y1: 4.4, x2: s(-0.9), y2: 2.4 } },
    { partId: 'ballast', at: { x: s(-4.5), y: 4.5 } },
    { partId: 'ballast', at: { x: s(-4.2), y: 4.9 } },
    { partId: 'cable', at: { x1: s(-0.9), y1: 2.4, x2: s(0.4), y2: 1.4 } },
  ];
}

/**
 * A rocket sled: a wide girder deck bolted across the payload with three nozzles
 * slung beneath it. Short and symmetric, so it lifts the payload straight up instead
 * of toppling like a tall stack would.
 */
export function rocketStack() {
  return [
    // A girder deck welds across the payload at its middle; two nozzles hang at the
    // deck's shoulders, clear of the crate, so the sled lifts straight and square.
    { partId: 'girder', at: { x1: -1.5, y1: 1.04, x2: 1.5, y2: 1.04 } },
    { partId: 'plank', at: { x1: -1.5, y1: 1.04, x2: -1.5, y2: 1.74 } },
    { partId: 'plank', at: { x1: 1.5, y1: 1.04, x2: 1.5, y2: 1.74 } },
    { partId: 'thruster', at: { x: -1.12, y: 0.66, angle: 0 } },
    { partId: 'thruster', at: { x: 1.12, y: 0.66, angle: 0 } },
  ];
}

/** A tall trestle to be shaken apart, used by the title demo. */
export function spindlyTrestle(x = 2) {
  const parts = [];
  for (let i = 0; i < 4; i++) {
    const y = i * 1.4;
    parts.push({ partId: 'plank', at: { x1: x - 1, y1: y, x2: x + 1, y2: y } });
    parts.push({ partId: 'plank', at: { x1: x - 1, y1: y, x2: x - 1, y2: y + 1.4 } });
    parts.push({ partId: 'plank', at: { x1: x + 1, y1: y, x2: x + 1, y2: y + 1.4 } });
    parts.push({ partId: 'plank', at: { x1: x - 1, y1: y, x2: x + 1, y2: y + 1.4 } });
  }
  parts.push({ partId: 'block', at: { x: x, y: 6.2 } });
  parts.push({ partId: 'block', at: { x: x, y: 7.1 } });
  return parts;
}

/** Spawn a list of placements into a world, in order, and total their cost. */
export function applyPlacements(world, placements) {
  let cost = 0;
  const made = [];
  for (const placement of placements) {
    const part = partById(placement.partId);
    const result = spawnPart(world, part, placement.at);
    if (result) {
      cost += part.cost;
      made.push(result);
    }
  }
  return { cost, made, count: placements.length };
}
