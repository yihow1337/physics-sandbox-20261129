// The parts you can spawn, in toolbar order. Each one says how it is placed (dragged
// out as a span, clicked down as a block, or used as a tool), what it weighs, what it
// costs from the contract's budget and how hard you can pull on its bolts before they
// let go. These numbers are the whole balance of the game: pine is cheap and tears,
// steel holds but eats the budget, stone is dead weight that smashes things.

export const PART_CATALOG = [
  {
    id: 'plank',
    name: 'PINE PLANK',
    blurb: 'Light span. Cheap, bends, tears under load.',
    place: 'span',
    cost: 5,
    material: 'pine',
    density: 0.62,
    thickness: 0.22,
    minLength: 0.8,
    maxLength: 3.2,
    weldStrength: 900,
    friction: 0.72,
  },
  {
    id: 'girder',
    name: 'STEEL GIRDER',
    blurb: 'Heavy span. Holds a roadway up on its own.',
    place: 'span',
    cost: 14,
    material: 'steel',
    density: 2.3,
    thickness: 0.3,
    minLength: 0.9,
    maxLength: 4.0,
    weldStrength: 3400,
    friction: 0.55,
  },
  {
    id: 'cable',
    name: 'TENSION CABLE',
    blurb: 'Pulls only. Hangs a deck off a tower.',
    place: 'span',
    cost: 4,
    material: 'cable',
    density: 0.5,
    thickness: 0.08,
    minLength: 0.6,
    maxLength: 7.0,
    weldStrength: 2000,
    friction: 0.4,
    rope: true,
  },
  {
    id: 'block',
    name: 'STONE BLOCK',
    blurb: 'Dead weight. Stacks, topples, crushes.',
    place: 'block',
    cost: 8,
    material: 'stone',
    density: 2.5,
    size: { hw: 0.46, hh: 0.46 },
    weldStrength: 1500,
    friction: 0.82,
  },
  {
    id: 'ballast',
    name: 'LEAD BALLAST',
    blurb: 'Very heavy. Counterweight for a thrower.',
    place: 'block',
    cost: 11,
    material: 'lead',
    density: 7.4,
    size: { hw: 0.34, hh: 0.34 },
    weldStrength: 2600,
    friction: 0.6,
  },
  {
    id: 'wheel',
    name: 'DRIVE WHEEL',
    blurb: 'Motorised axle. A / D drive it under load.',
    place: 'block',
    cost: 17,
    material: 'rubber',
    density: 1.15,
    radius: 0.44,
    weldStrength: 2400,
    friction: 1.25,
    axle: true,
    motorTorque: 620,
  },
  {
    id: 'thruster',
    name: 'ROCKET MOUNT',
    blurb: 'Thrust along its nozzle. W fires it.',
    place: 'block',
    cost: 22,
    material: 'brass',
    density: 1.5,
    size: { hw: 0.36, hh: 0.26 },
    weldStrength: 2800,
    friction: 0.6,
    thrust: 128,
  },
  {
    id: 'charge',
    name: 'BLAST CHARGE',
    blurb: 'Detonates on F. Clears a wall fast.',
    place: 'block',
    cost: 13,
    material: 'charge',
    density: 1.1,
    radius: 0.25,
    weldStrength: 900,
    friction: 0.7,
    blast: { radius: 3.4, force: 2600 },
  },
  {
    id: 'cutter',
    name: 'CUTTING TORCH',
    blurb: 'Click a part to take it back off the build.',
    place: 'tool',
    cost: 0,
    material: 'tool',
  },
];

/** A part definition by id. */
export function partById(id) {
  return PART_CATALOG.find((part) => part.id === id) ?? PART_CATALOG[0];
}

/** The part a number key selects (1 to 9), or null. */
export function partForKey(digit) {
  return PART_CATALOG[digit - 1] ?? null;
}

/** The nominal length a span part is drawn at before the player drags it. */
export function defaultSpan(part) {
  return part.rope ? 2.5 : Math.min(part.maxLength, 2.4);
}
