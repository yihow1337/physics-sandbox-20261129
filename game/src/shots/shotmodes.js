// Screenshot modes. Open the game with ?shot=cover&seed=7 and it assembles a preset
// build with the ordinary spawn code, steps the ordinary solver a fixed number of
// frames and draws one frame. Nothing here draws anything the game cannot draw in
// play, and with the same seed it renders the same pixels every time.

import { loadScene, rebuildFrom, simulateStep, finishRun, drawGame, selectedPart } from '../app/game.js';
import { FIXED_STEP } from '../app/loop.js';
import { createPilot } from '../sim/run.js';
import { spawnPart } from '../parts/assembly.js';
import { partById } from '../parts/catalog.js';
import { stepWorld } from '../engine/world.js';
import { snapCamera, aimCamera, updateCamera } from '../render/camera.js';
import { drawWordmark, drawResultRibbon } from '../render/hud.js';
import { scoreRun } from '../levels/objectives.js';
import { trussBridge, driveCart, ballistaThrower, rocketStack } from '../build/presets.js';

/** The shot and seed asked for in the query string, or null for normal play. */
export function parseShotRequest(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  if (!shot) return null;
  const seed = Number(params.get('seed') ?? 7) || 7;
  return { shot, seed };
}

/** Step the simulation n fixed frames with no input and no drawing. */
function advance(game, frames) {
  for (let i = 0; i < frames; i++) simulateStep(game, FIXED_STEP);
}

/** Settle a built scene before a build-mode shot, so nothing is mid-fall. */
function settle(game, frames) {
  for (let i = 0; i < frames; i++) stepWorld(game.world, FIXED_STEP);
}

/**
 * The cover: the player's counterweight thrower (left) has hurled a boulder into the
 * old keep, whose stonework is blowing apart in mid-air. Built parts in motion, a
 * structure mid-collapse, the spawn toolbar and the paid-out contract, all at once.
 */
function coverShot(game) {
  loadScene(game, 1);
  game.session.phase = 'run';
  // The thrower stands west of the keep so the machine and its wreck share the frame.
  rebuildFrom(game, ballistaThrower(10.8));
  game.pilot = createPilot();
  // The boulder is in flight between the arm and the keep's crown.
  const boulder = spawnPart(game.world, partById('block'), { x: 12.6, y: 6.4, angle: 0.4 });
  const stone = boulder.bodies[0];
  stone.vx = 12.5;
  stone.vy = 2.2;
  stone.spin = -6.5;
  for (const body of game.world.bodies) {
    if (body.material === 'lead') {
      // The counterweight is dropping: that is the throw, but keep it gentle so the
      // thrower's A-frame stays standing as the recognisable machine.
      body.vy = -3.2;
      body.vx = -0.6;
    }
    // Nudge the keep's upper courses so it reads as mid-collapse, not yet exploded.
    if (body.role === 'target' && body.y > 4.2) {
      body.vx = 3.0 + (body.y - 4.2) * 1.1;
      body.vy = 1.6;
      body.spin = -1.8;
    }
  }
  game.toolbarPhaseOverride = 'build';
  snapCamera(game.camera, 11.0, 4.4, 26);
  advance(game, 18);
  const score = scoreRun(game.scene.contract, { spent: game.credits, elapsed: 18.2, snapped: 2 });
  game.result = { won: true, reason: 'crown felled', ...score, medal: score.medal };
  aimCamera(game.camera, 11.0, 4.4, 26);
  updateCamera(game.camera, FIXED_STEP);
  return { title: 'GIRDERFALL - cover', wordmark: true, ribbon: true };
}

/**
 * Build mode: half a truss bridge over the chasm, the grid on, a girder mid-drag with
 * its length and price, the snap ring on the joint it will bolt to.
 */
function buildShot(game) {
  loadScene(game, 0);
  game.session.phase = 'build';
  // A clean girder deck most of the way across the chasm, with a girder on the
  // cursor mid-drag: the next span about to be laid onto the far ledge.
  rebuildFrom(game, trussBridge().slice(0, 5));
  game.blueprint.selected = 'girder';
  game.blueprint.cursor = { x: 10.5, y: 0.15 };
  game.blueprint.start = { x: 8.1, y: 0.15 };
  game.blueprint.dragging = true;
  game.blueprint.snapped = true;
  settle(game, 10);
  snapCamera(game.camera, 4.6, 2.0, 31);
  return { title: 'GIRDERFALL - build mode', wordmark: false };
}

/**
 * Mid-flight: the player's rocket stack under full thrust, climbing on a column of
 * exhaust with the beacon line still overhead. The camera rides just below the
 * payload so the plume, the stack and the goal all share the frame.
 */
function flightShot(game) {
  loadScene(game, 2);
  game.session.phase = 'run';
  rebuildFrom(game, rocketStack());
  game.pilot = createPilot();
  game.pilot.thrust = true;
  game.toolbarPhaseOverride = 'build';
  // Climb, framing the payload each step so it never leaves the shot.
  for (let i = 0; i < 58; i++) {
    simulateStep(game, FIXED_STEP);
    const lead = game.scene.tracked;
    if (lead && lead.alive) snapCamera(game.camera, lead.x + 0.4, lead.y - 1.8, 25);
  }
  return { title: 'GIRDERFALL - mid-flight', wordmark: false };
}

/**
 * The yard: a motorised cart the player built is barrelling into the scrap heap on its
 * drive wheels, blocks tumbling ahead of it. A vehicle in motion to set beside the
 * cover's collapse and the flight shot's climb.
 */
function haulShot(game) {
  loadScene(game, 3);
  game.session.phase = 'run';
  // A chassis on two drive wheels, started just short of the scrap wall.
  rebuildFrom(game, driveCart(6.2));
  game.pilot = createPilot();
  game.pilot.drive = 1;
  game.toolbarPhaseOverride = 'build';
  // Give the cart a running start so it meets the heap with weight behind it.
  for (const body of game.world.bodies) {
    if (body.role === 'part') body.vx = 6.5;
  }
  for (let i = 0; i < 44; i++) {
    simulateStep(game, FIXED_STEP);
    const cart = game.world.bodies.find((b) => b.role === 'part' && b.kind === 'disc');
    if (cart) snapCamera(game.camera, cart.x + 2.6, cart.y + 2.4, 30);
  }
  return { title: 'GIRDERFALL - scrap yard', wordmark: false };
}

export const SHOT_MODES = {
  cover: coverShot,
  build: buildShot,
  flight: flightShot,
  haul: haulShot,
};

/** Run a named shot and draw its single frame. */
export function renderShot(game, name) {
  const mode = SHOT_MODES[name] ?? SHOT_MODES.cover;
  const info = mode(game);
  drawGame(game);
  if (info.ribbon && game.result) drawResultRibbon(game.ctx, game.canvas, game.result);
  if (info.wordmark) drawWordmark(game.ctx, game.canvas, true);
  // Touch the selected part so a mode that never draws the ghost still agrees with the toolbar.
  selectedPart(game);
  return info;
}
