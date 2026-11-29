// The contracts: four scenes, each one a terrain, some props and a goal. A contract
// gives the sandbox a point — a budget to beat, a thing to move, fell or fly — and
// every one of them can be solved more than one way.

import { addSlab, addChasm, addStoneTower, addCargo, addScrapHeap } from './terrain.js';

export const CONTRACTS = [
  {
    id: 'chasm',
    name: 'THE DRY CHASM',
    brief: 'Get the cargo crate across the gap and onto the east ledge.',
    hint: 'Span it, or drive it. Pine is cheap; steel holds.',
    budget: 120,
    parCost: 70,
    timeLimit: 45,
    goal: { type: 'deliver', zone: { x: 15.5, y: 0.6, hw: 3.4, hh: 2.2 } },
    camera: { x: 4, y: 3.5, scale: 30 },
    setup(world, rng) {
      addChasm(world, { left: -4.5, right: 10.5, deck: 0, depth: 11, lip: 8 });
      const cargo = addCargo(world, -8.2, 0.6, 'CARGO');
      addSlab(world, -4.9, 0.6, 0.18, 0.6, 'steel');
      return { tracked: cargo, anchors: [{ x: -4.5, y: 0 }, { x: 10.5, y: 0 }] };
    },
  },
  {
    id: 'keep',
    name: 'THE OLD KEEP',
    brief: 'Fell the copper crown: knock it off the keep and below the parapet line.',
    hint: 'Build a thrower. Ballast falls, the arm swings, the stone flies.',
    budget: 150,
    parCost: 95,
    timeLimit: 45,
    goal: { type: 'topple', line: 2.4 },
    camera: { x: 6.5, y: 5.5, scale: 25 },
    setup(world, rng) {
      addSlab(world, -6, -1, 10, 1);
      addSlab(world, 15.5, -0.4, 7.5, 1.4, 'brick');
      addSlab(world, 4.6, -7.2, 12, 1, 'bedrock');
      const tower = addStoneTower(world, { x: 15.5, base: 1, storeys: 4, span: 2.1, rng });
      return { tracked: tower.crown, towerBlocks: tower.blocks, anchors: [{ x: -2, y: 0 }] };
    },
  },
  {
    id: 'skyward',
    name: 'SKYWARD TRIALS',
    brief: 'Fly the payload over the beacon line, 20 m above the pad.',
    hint: 'Rocket mounts push along their nozzle. Balance them or you spin.',
    budget: 170,
    parCost: 110,
    timeLimit: 40,
    goal: { type: 'altitude', line: 20 },
    camera: { x: 2, y: 9, scale: 19 },
    setup(world, rng) {
      addSlab(world, 0, -1, 13, 1, 'steel');
      addSlab(world, -11, 0.2, 1.4, 1.2, 'brick');
      addSlab(world, 11.4, 0.4, 1.6, 1.4, 'brick');
      const payload = addCargo(world, 0, 0.45, 'PAYLOAD');
      return { tracked: payload, anchors: [{ x: 0, y: 0 }] };
    },
  },
  {
    id: 'yard',
    name: 'THE SCRAP YARD',
    brief: 'No contract. Unlimited budget: build it, break it, build it better.',
    hint: 'Everything in the catalogue, a scrap wall and a long flat run.',
    budget: Infinity,
    parCost: 0,
    timeLimit: 0,
    goal: { type: 'free' },
    camera: { x: 3, y: 4, scale: 26 },
    setup(world, rng) {
      addSlab(world, 0, -1, 24, 1);
      addSlab(world, 14.5, 0.4, 1.2, 1.4, 'brick');
      addScrapHeap(world, 11.5, 0.4, 9, rng);
      return { tracked: null, anchors: [{ x: -6, y: 0 }] };
    },
  },
];

/** A contract by id, falling back to the first. */
export function contractById(id) {
  return CONTRACTS.find((contract) => contract.id === id) ?? CONTRACTS[0];
}

/** Build a contract's scene into a fresh world and hand back what it made. */
export function loadContract(world, contract, rng) {
  const scene = contract.setup(world, rng) ?? {};
  return {
    contract,
    tracked: scene.tracked ?? null,
    towerBlocks: scene.towerBlocks ?? [],
    anchors: scene.anchors ?? [],
  };
}
