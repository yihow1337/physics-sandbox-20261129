// Entry point: find the canvas, and either run the game or render one screenshot
// frame. The canvas is a fixed 1280 by 720 and the page scales it, so the layout and
// the physics are identical on every display.

import { createGame, updateGame, drawGame } from './app/game.js';
import { createControls } from './input/controls.js';
import { createAudio } from './audio/synth.js';
import { startLoop } from './app/loop.js';
import { parseShotRequest, renderShot } from './shots/shotmodes.js';

const STAGE_WIDTH = 1280;
const STAGE_HEIGHT = 720;

/** Boot the game into a canvas element. */
export function boot(canvas) {
  canvas.width = STAGE_WIDTH;
  canvas.height = STAGE_HEIGHT;
  const request = parseShotRequest(globalThis.location?.search ?? '');
  if (request) {
    // One deterministic frame, no loop, no sound: this is what the screenshots are.
    const game = createGame(canvas, { audio: null, controls: null, seed: request.seed });
    const info = renderShot(game, request.shot);
    document.title = info.title;
    document.body.dataset.shot = request.shot;
    globalThis.shotReady = true;
    return game;
  }
  const audio = createAudio();
  const controls = createControls(canvas);
  const game = createGame(canvas, { audio, controls, seed: 7 });
  startLoop((dt) => updateGame(game, dt), () => drawGame(game));
  return game;
}

const stage = document.getElementById('stage');
if (stage) boot(stage);
