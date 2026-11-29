// The game itself: it owns a world, a contract, a blueprint and a camera, turns input
// into building or piloting, and draws the result. The phases are title, build, run,
// result and ending; everything else here serves one of them.

import { createWorld, stepWorld } from '../engine/world.js';
import { createRng } from '../util/rng.js';
import { CONTRACTS, loadContract } from '../levels/contracts.js';
import { createObjective, updateObjective, scoreRun } from '../levels/objectives.js';
import {
  createBlueprint, moveCursor, beginPlacement, commitPlacement, cutAtPoint,
  rotatePlacement, spanGeometry, drawPlacementGhost, drawSnapMark,
} from '../build/blueprint.js';
import { toolbarLayout, slotAtPoint } from '../build/toolbar.js';
import { partById, partForKey } from '../parts/catalog.js';
import { applyPlacements, spindlyTrestle } from '../build/presets.js';
import { createEffects, updateEffects, reactToEvents, shakeOffset } from '../sim/effects.js';
import { createPilot, pilotStep, detonateCharges } from '../sim/run.js';
import {
  createCamera, snapCamera, updateCamera, screenToWorld, applyCameraTransform, followBuild,
} from '../render/camera.js';
import {
  drawSky, drawSkyline, drawTerrain, drawBuildGrid, drawGoalMarkers, drawAtmosphere,
} from '../render/scene.js';
import { drawBodies, drawJoints } from '../render/parts.js';
import { drawStreaks, drawEffectsOver } from '../render/particles.js';
import {
  drawToolbar, drawContractCard, drawResultBanner, drawControlLegend, drawWordmark,
  drawLaunchPrompt,
} from '../render/hud.js';
import { drawTitleScreen, drawEndingScreen } from '../render/screens.js';
import {
  createSession, currentContract, moveSelection, recordResult, dayComplete, nextContract,
} from './session.js';
import { isHeld, wasPressed, pressedDigit, endFrame } from '../input/controls.js';

const CARD_GUARD = { w: 360, h: 320 };

/** Build a game bound to a canvas. `controls` may be null for screenshot modes. */
export function createGame(canvas, { audio, controls, seed = 7 } = {}) {
  const game = {
    canvas,
    ctx: canvas.getContext('2d'),
    audio,
    controls,
    seed,
    rng: createRng(seed),
    session: createSession(),
    blueprint: createBlueprint('girder'),
    camera: createCamera(),
    effects: createEffects(createRng(seed + 101)),
    layout: toolbarLayout(canvas),
    world: createWorld(),
    scene: null,
    objective: null,
    pilot: createPilot(),
    placements: [],
    credits: 0,
    elapsed: 0,
    paused: false,
    result: null,
    pulse: 0,
  };
  loadScene(game, 0, { demo: true });
  return game;
}

/** Load a contract's scene. `demo` adds a doomed trestle for the title screen. */
export function loadScene(game, index, { demo = false, placements = [] } = {}) {
  const contract = CONTRACTS[index];
  game.session.index = index;
  game.world = createWorld();
  game.rng = createRng(game.seed);
  game.effects = createEffects(createRng(game.seed + 101));
  game.scene = loadContract(game.world, contract, createRng(game.seed + 7));
  game.objective = createObjective(game.scene);
  game.placements = [];
  game.credits = 0;
  game.elapsed = 0;
  game.result = null;
  game.pilot = createPilot();
  game.paused = false;
  snapCamera(game.camera, contract.camera.x, contract.camera.y, contract.camera.scale);
  if (demo) {
    const demoParts = spindlyTrestle(contract.id === 'chasm' ? 2.2 : 1.5);
    applyPlacements(game.world, demoParts);
  }
  if (placements.length > 0) rebuildFrom(game, placements);
  return game;
}

/** Replay a list of placements into the current scene (used by R and by presets). */
export function rebuildFrom(game, placements) {
  const applied = applyPlacements(game.world, placements);
  game.placements = placements.map((p) => ({ ...p }));
  game.credits = applied.cost;
  return applied;
}

/** Start building a contract from scratch. */
export function startContract(game, index) {
  loadScene(game, index);
  game.session.phase = 'build';
  return game;
}

/** Take the simulation off its leash. */
export function launchBuild(game) {
  if (game.placements.length === 0) return false;
  game.session.phase = 'run';
  game.pilot = createPilot();
  game.elapsed = 0;
  game.world.snapped = 0;
  game.objective = createObjective(game.scene);
  if (game.audio) game.audio.launch();
  return true;
}

/** Put the build back exactly as it was, in a fresh scene. */
export function rebuildBuild(game) {
  const placements = game.placements.map((p) => ({ ...p }));
  loadScene(game, game.session.index, { placements });
  game.session.phase = 'build';
  return game;
}

/** The part the toolbar has selected. */
export function selectedPart(game) {
  return partById(game.blueprint.selected);
}

/** Whether the budget has room for a part. */
export function canAfford(game, part) {
  const budget = CONTRACTS[game.session.index].budget;
  return budget === Infinity || game.credits + part.cost <= budget;
}

/**
 * Place the blueprint's part and charge the budget. The placement is recorded in the
 * same shape a preset uses, so R can rebuild the whole thing from the list.
 */
function placeSelected(game, part) {
  if (!canAfford(game, part)) return false;
  const at = part.place === 'span'
    ? (({ x1, y1, x2, y2 }) => ({ x1, y1, x2, y2 }))(spanGeometry(game.blueprint, part))
    : { x: game.blueprint.cursor.x, y: game.blueprint.cursor.y, angle: game.blueprint.angle };
  const made = commitPlacement(game.blueprint, game.world, part, true);
  if (!made) return false;
  game.credits += part.cost;
  game.placements.push({ partId: part.id, at, spawnId: made.partId });
  if (game.audio) game.audio.place();
  return true;
}

/** Remove the part under the cursor and refund what it cost. */
function cutSelected(game) {
  const cut = cutAtPoint(game.world, game.blueprint.cursor.x, game.blueprint.cursor.y);
  if (!cut) return false;
  const index = game.placements.findIndex((p) => p.spawnId === cut.partId);
  const removed = index >= 0 ? game.placements.splice(index, 1)[0] : null;
  if (removed) game.credits = Math.max(0, game.credits - partById(removed.partId).cost);
  if (game.audio) game.audio.click();
  return true;
}

/** Input and rules while building. */
function updateBuild(game, dt) {
  const { controls, blueprint, layout } = game;
  if (!controls) return;
  const world = screenToWorld(game.camera, game.canvas, controls.mouse.x, controls.mouse.y);
  moveCursor(blueprint, game.world, world.x, world.y);
  const digit = pressedDigit(controls);
  const picked = digit > 0 ? partForKey(digit) : null;
  if (picked) {
    blueprint.selected = picked.id;
    blueprint.dragging = false;
    if (game.audio) game.audio.click();
  }
  if (wasPressed(controls, 'KeyQ')) rotatePlacement(blueprint, -1);
  if (wasPressed(controls, 'KeyE')) rotatePlacement(blueprint, 1);
  if (controls.wheel !== 0) {
    game.camera.targetScale = Math.max(11, Math.min(46, game.camera.targetScale * (controls.wheel > 0 ? 0.9 : 1.1)));
  }
  const part = selectedPart(game);
  for (const click of controls.clicks) {
    if (click.y >= layout.barY) {
      const slot = slotAtPoint(layout, click.x, click.y);
      if (slot) {
        blueprint.selected = slot.part.id;
        if (game.audio) game.audio.click();
      }
      continue;
    }
    if (click.x < CARD_GUARD.w && click.y < CARD_GUARD.h) continue;
    if (click.button === 2 || part.place === 'tool') {
      cutSelected(game);
      continue;
    }
    if (part.place === 'span') beginPlacement(blueprint, part);
    else placeSelected(game, part);
  }
  for (const release of controls.releases) {
    if (release.y >= layout.barY) {
      blueprint.dragging = false;
      continue;
    }
    if (blueprint.dragging) placeSelected(game, part);
  }
  if (wasPressed(controls, 'Space')) launchBuild(game);
  if (wasPressed(controls, 'KeyR')) loadScene(game, game.session.index);
  if (wasPressed(controls, 'Escape')) {
    game.session.phase = 'title';
    loadScene(game, game.session.index, { demo: true });
  }
}

/** Input and rules while the simulation runs. */
function updateRun(game, dt) {
  const { controls } = game;
  if (controls) {
    game.pilot.thrust = isHeld(controls, 'KeyW', 'ArrowUp');
    game.pilot.drive = (isHeld(controls, 'KeyD', 'ArrowRight') ? 1 : 0) - (isHeld(controls, 'KeyA', 'ArrowLeft') ? 1 : 0);
    if (wasPressed(controls, 'KeyF')) detonateCharges(game.world, game.effects);
    if (wasPressed(controls, 'KeyR')) {
      rebuildBuild(game);
      return;
    }
    if (wasPressed(controls, 'Space')) game.paused = !game.paused;
  }
  if (game.paused) return;
  simulateStep(game, dt);
  if (game.objective.state !== 'running') finishRun(game);
}

/**
 * One step of a running build: throttle, physics, effects, objective, camera. The
 * screenshot modes drive this directly, so a still is the same simulation a player
 * sees rather than a picture of one.
 */
export function simulateStep(game, dt) {
  pilotStep(game.world, game.pilot, dt, game.effects);
  if (game.audio) {
    game.audio.thrusterGain(game.pilot.thrust && game.pilot.fuel > 0
      ? Math.min(1, game.world.bodies.filter((b) => b.thrust).length * 0.5)
      : 0);
  }
  const events = stepWorld(game.world, dt);
  reactToEvents(game.effects, events, game.audio);
  updateEffects(game.effects, dt);
  game.elapsed += dt;
  updateObjective(game.objective, game.world, game.scene, game.elapsed, dt);
  followBuild(game.camera, game.world.bodies, CONTRACTS[game.session.index].camera);
  updateCamera(game.camera, dt, shakeOffset(game.effects));
  return events;
}

/** Turn a finished run into a result and a medal. */
export function finishRun(game) {
  const contract = CONTRACTS[game.session.index];
  const won = game.objective.state === 'won';
  const score = scoreRun(contract, {
    spent: game.credits,
    elapsed: game.elapsed,
    snapped: game.world.snapped,
  });
  game.result = {
    won,
    reason: game.objective.reason ?? (won ? 'goal met' : 'run over'),
    ...score,
    total: won ? score.total : 0,
    medal: won ? score.medal : null,
  };
  recordResult(game.session, contract, game.result);
  game.session.phase = 'result';
  if (game.audio) (won ? game.audio.fanfare() : game.audio.failure());
  return game.result;
}

/** The result screen: take the next job, or rebuild this one. */
function updateResult(game, dt) {
  const { controls } = game;
  if (!game.paused) {
    const events = stepWorld(game.world, dt);
    reactToEvents(game.effects, events, game.audio);
    followBuild(game.camera, game.world.bodies, CONTRACTS[game.session.index].camera);
  }
  if (!controls) return;
  if (wasPressed(controls, 'KeyR')) rebuildBuild(game);
  if (wasPressed(controls, 'Enter', 'NumpadEnter')) {
    if (dayComplete(game.session)) {
      game.session.phase = 'ending';
      return;
    }
    const next = nextContract(game.session);
    startContract(game, next === null ? CONTRACTS.length - 1 : next);
  }
}

/** The title screen, with the demo world still falling over behind it. */
function updateTitle(game, dt) {
  const { controls } = game;
  const events = stepWorld(game.world, dt);
  reactToEvents(game.effects, events, game.audio);
  if (!controls) return;
  if (wasPressed(controls, 'ArrowRight', 'KeyD')) {
    moveSelection(game.session, 1);
    loadScene(game, game.session.index, { demo: true });
    if (game.audio) game.audio.click();
  }
  if (wasPressed(controls, 'ArrowLeft', 'KeyA')) {
    moveSelection(game.session, -1);
    loadScene(game, game.session.index, { demo: true });
    if (game.audio) game.audio.click();
  }
  if (wasPressed(controls, 'Enter', 'NumpadEnter')) startContract(game, game.session.index);
}

/** The closing screen. */
function updateEnding(game, dt) {
  stepWorld(game.world, dt);
  if (game.controls && wasPressed(game.controls, 'Enter', 'NumpadEnter')) {
    game.session = createSession();
    loadScene(game, 0, { demo: true });
  }
}

/** One fixed step of the whole game. */
export function updateGame(game, dt) {
  game.session.clock += dt;
  game.pulse = 0.5 + 0.5 * Math.sin(game.session.clock * 2.6);
  if (game.audio && game.controls && game.controls.firstGesture && !game.audio.ready) game.audio.resume();
  if (game.session.phase === 'title') updateTitle(game, dt);
  else if (game.session.phase === 'build') {
    updateBuild(game, dt);
    // The build stands still: only the scene's own props settle.
    stepWorld(game.world, dt);
  } else if (game.session.phase === 'run') updateRun(game, dt);
  else if (game.session.phase === 'result') updateResult(game, dt);
  else updateEnding(game, dt);
  // A running build ages its own effects inside simulateStep; everything else does it here.
  if (game.session.phase !== 'run') {
    updateEffects(game.effects, dt);
    updateCamera(game.camera, dt, shakeOffset(game.effects));
  }
  if (game.controls) endFrame(game.controls);
}

/** Draw a frame. */
export function drawGame(game) {
  const { ctx, canvas } = game;
  const phase = game.session.phase;
  drawSky(ctx, canvas);
  applyCameraTransform(ctx, game.camera, canvas);
  drawSkyline(ctx, game.camera, canvas);
  drawTerrain(ctx, game.world);
  if (phase === 'build') drawBuildGrid(ctx, game.camera, canvas);
  if (game.scene) drawGoalMarkers(ctx, game.camera, canvas, game.scene, game.pulse);
  drawStreaks(ctx, game.effects);
  drawBodies(ctx, game.world);
  drawJoints(ctx, game.world);
  drawEffectsOver(ctx, game.effects);
  if (phase === 'build') {
    drawPlacementGhost(ctx, game.blueprint, selectedPart(game), canAfford(game, selectedPart(game)));
    drawSnapMark(ctx, game.blueprint);
  }
  drawAtmosphere(ctx, canvas, game.effects.flash);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (phase === 'title') {
    drawTitleScreen(ctx, canvas, game.session);
    return;
  }
  if (phase === 'ending') {
    drawEndingScreen(ctx, canvas, game.session);
    return;
  }
  drawHudFor(game, phase);
}

/** The in-play HUD, shared by build, run and result. */
export function drawHudFor(game, phase) {
  const { ctx, canvas } = game;
  const contract = CONTRACTS[game.session.index];
  drawContractCard(ctx, canvas, {
    contract,
    objective: game.objective,
    credits: game.credits,
    budget: contract.budget,
    elapsed: game.elapsed,
    phase,
    peakLoad: game.world.peakLoad,
    parts: game.placements.length,
    index: game.session.index,
    total: game.session.total,
  });
  drawToolbar(ctx, canvas, game.layout, {
    selected: game.blueprint.selected,
    credits: game.credits,
    budget: contract.budget,
    phase: game.toolbarPhaseOverride ?? phase,
  });
  drawControlLegend(ctx, canvas, game.layout, phase === 'build' ? 'build' : 'run');
  if (phase === 'build') drawLaunchPrompt(ctx, canvas, game.placements.length > 0);
  drawWordmark(ctx, canvas, false);
  if (phase === 'result' && game.result) drawResultBanner(ctx, canvas, game.result);
}
