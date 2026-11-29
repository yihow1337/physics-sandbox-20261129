// Objective tracking: watches the one body a contract cares about and decides when
// the run is won, lost or still going. It also turns a finished run into a score and
// a medal, so a cheaper or faster build is worth rebuilding for.

/** A fresh tracker for a loaded scene. */
export function createObjective(scene) {
  return {
    goal: scene.contract.goal,
    state: 'running',
    progress: 0,
    readout: '--',
    best: 0,
    holdFor: 0,
  };
}

/** The reading the HUD shows for this goal: distance, height or crown depth. */
function readGoal(goal, tracked) {
  if (!tracked) return { value: 0, text: '--', share: 0 };
  if (goal.type === 'deliver') {
    const dx = goal.zone.x - tracked.x;
    return { value: dx, text: `${Math.max(0, dx).toFixed(1)} m to go`, share: 0 };
  }
  if (goal.type === 'altitude') {
    return { value: tracked.y, text: `${tracked.y.toFixed(1)} m / ${goal.line} m`, share: tracked.y / goal.line };
  }
  if (goal.type === 'topple') {
    return { value: tracked.y, text: `crown at ${tracked.y.toFixed(1)} m`, share: 0 };
  }
  return { value: 0, text: 'free build', share: 0 };
}

/**
 * Advance the tracker one step. `elapsed` is the run clock in seconds; the goal is met
 * only once the tracked body has settled, so a crate that merely flies over the zone
 * does not count.
 */
export function updateObjective(objective, world, scene, elapsed, dt) {
  if (objective.state !== 'running') return objective;
  const { goal } = objective;
  const tracked = scene.tracked;
  const reading = readGoal(goal, tracked);
  objective.readout = reading.text;
  objective.progress = Math.max(0, Math.min(1, reading.share));
  if (goal.type === 'free') return objective;
  if (!tracked || !tracked.alive) {
    objective.state = goal.type === 'topple' ? 'won' : 'lost';
    objective.reason = goal.type === 'topple' ? 'crown destroyed' : 'lost in the pit';
    return objective;
  }
  if (goal.type === 'deliver') {
    const zone = goal.zone;
    const inside = Math.abs(tracked.x - zone.x) <= zone.hw && Math.abs(tracked.y - zone.y) <= zone.hh;
    const settled = Math.hypot(tracked.vx, tracked.vy) < 1.6;
    objective.holdFor = inside && settled ? objective.holdFor + dt : 0;
    if (objective.holdFor > 0.6) {
      objective.state = 'won';
      objective.reason = 'cargo delivered';
    }
  } else if (goal.type === 'topple') {
    if (tracked.y < goal.line) {
      objective.holdFor += dt;
      if (objective.holdFor > 0.25) {
        objective.state = 'won';
        objective.reason = 'crown felled';
      }
    } else {
      objective.holdFor = 0;
    }
  } else if (goal.type === 'altitude') {
    objective.best = Math.max(objective.best, tracked.y);
    if (tracked.y >= goal.line) {
      objective.state = 'won';
      objective.reason = `${tracked.y.toFixed(1)} m clear`;
    }
  }
  const limit = scene.contract.timeLimit;
  if (objective.state === 'running' && limit > 0 && elapsed > limit) {
    objective.state = 'lost';
    objective.reason = 'out of time';
  }
  return objective;
}

/** Score a finished run: cheap, quick and unbroken pays best. */
export function scoreRun(contract, { spent, elapsed, snapped }) {
  const thrift = Math.max(0, contract.parCost - spent) * 14;
  const speed = Math.max(0, Math.round((contract.timeLimit - elapsed) * 22));
  const tidy = Math.max(0, 240 - snapped * 30);
  const total = 1000 + thrift + speed + tidy;
  const medal = total >= 1700 ? 'GOLD' : total >= 1400 ? 'SILVER' : 'BRONZE';
  return { total, thrift, speed, tidy, medal };
}

/** The medal a score earns, for the ending screen's tally. */
export function medalRank(medal) {
  return medal === 'GOLD' ? 3 : medal === 'SILVER' ? 2 : medal === 'BRONZE' ? 1 : 0;
}
