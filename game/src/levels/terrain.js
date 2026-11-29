// Terrain and scenery: the fixed bodies a contract is built on. Everything here has
// infinite mass, so it is the ground truth the player's build pushes against.

import { createBody } from '../engine/body.js';
import { addBody } from '../engine/world.js';

/** A fixed slab of ground, given by its centre and half extents. */
export function addSlab(world, x, y, hw, hh, material = 'rock') {
  const slab = addBody(world, createBody({
    kind: 'box', x, y, hw, hh, fixed: true,
    material, role: 'terrain', friction: 0.95, restitution: 0.02,
  }));
  slab.weldStrength = 6000;
  return slab;
}

/** A pair of ledges with a gap between them, and the pit depth under it. */
export function addChasm(world, { left, right, deck, depth = 9, lip = 7 }) {
  const slabs = [
    addSlab(world, left - lip, deck - 1, lip, 1),
    addSlab(world, right + lip, deck - 1, lip, 1),
    addSlab(world, (left + right) / 2, deck - depth - 1, (right - left) / 2 + lip * 2, 1, 'bedrock'),
  ];
  return { slabs, left, right, deck };
}

/** A loose stone tower to be knocked over: blocks stacked with a seeded wobble. */
export function addStoneTower(world, { x, base, storeys = 5, span = 1.9, rng }) {
  const blocks = [];
  for (let i = 0; i < storeys; i++) {
    const y = base + 0.46 + i * 1.34;
    const jitter = rng ? rng.spread(0.015) : 0;
    for (const side of [-1, 1]) {
      const column = addBody(world, createBody({
        kind: 'box', x: x + side * span / 2 + jitter, y,
        hw: 0.28, hh: 0.46, density: 2.5, material: 'stone',
        role: 'target', friction: 0.85, restitution: 0.02,
      }));
      column.weldStrength = 1400;
      blocks.push(column);
    }
    const lintel = addBody(world, createBody({
      kind: 'box', x: x + jitter, y: y + 0.46 + 0.19,
      hw: span / 2 + 0.3, hh: 0.19, density: 2.5, material: 'stone',
      role: 'target', friction: 0.85, restitution: 0.02,
    }));
    lintel.weldStrength = 1400;
    blocks.push(lintel);
  }
  const crown = addBody(world, createBody({
    kind: 'box', x, y: base + storeys * 1.34 + 0.75,
    hw: 0.9, hh: 0.36, density: 2.2, material: 'copper',
    role: 'target', friction: 0.8, restitution: 0.05,
  }));
  crown.weldStrength = 1200;
  crown.isCrown = true;
  blocks.push(crown);
  return { blocks, crown };
}

/** The crate a delivery contract moves, marked so the HUD can track it. */
export function addCargo(world, x, y, label = 'CARGO') {
  const crate = addBody(world, createBody({
    kind: 'box', x, y, hw: 0.52, hh: 0.42, density: 1.3,
    material: 'crate', role: 'cargo', friction: 0.8, restitution: 0.04,
  }));
  crate.weldStrength = 1600;
  crate.label = label;
  return crate;
}

/** A heap of scrap to play with in the free yard. */
export function addScrapHeap(world, x, y, count, rng) {
  const heap = [];
  for (let i = 0; i < count; i++) {
    const wide = rng.chance(0.5);
    const block = addBody(world, createBody({
      kind: 'box',
      x: x + rng.spread(2.6),
      y: y + i * 0.7,
      angle: rng.spread(0.3),
      hw: wide ? 0.62 : 0.3,
      hh: wide ? 0.2 : 0.42,
      density: wide ? 0.7 : 2.4,
      material: wide ? 'pine' : 'stone',
      role: 'target', friction: 0.8,
    }));
    block.weldStrength = 1200;
    heap.push(block);
  }
  return heap;
}
