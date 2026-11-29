// The backdrop: a dusk sky over a works district, parallax stacks and cranes, the
// hatched rock the contract sits on, and the goal markers. Drawn in world space under
// the camera transform, so it lines up with the physics whatever the zoom.

import { cornersOf } from '../engine/body.js';
import { visibleBounds } from './camera.js';

const SKY_STOPS = [
  [0.0, '#0b1020'],
  [0.42, '#1d2344'],
  [0.72, '#4a3a56'],
  [0.88, '#a9603a'],
  [1.0, '#e0a05a'],
];

/** The sky gradient, drawn in screen space before the camera transform. */
export function drawSky(ctx, canvas) {
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  for (const [stop, colour] of SKY_STOPS) sky.addColorStop(stop, colour);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // A low sun glow where the haze meets the skyline.
  const glow = ctx.createRadialGradient(canvas.width * 0.72, canvas.height * 0.82, 0, canvas.width * 0.72, canvas.height * 0.82, canvas.height * 0.7);
  glow.addColorStop(0, 'rgba(255, 186, 110, 0.5)');
  glow.addColorStop(1, 'rgba(255, 186, 110, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

/** A silhouette band of chimneys, gantries and sheds at a given parallax depth. */
function drawSkylineBand(ctx, camera, canvas, depth, colour, baseY, seedShift) {
  const bounds = visibleBounds(camera, canvas, 30);
  const shift = camera.x * (1 - depth);
  ctx.fillStyle = colour;
  const pitch = 7.5;
  const start = Math.floor((bounds.minX + shift - 20) / pitch) * pitch;
  for (let x = start; x < bounds.maxX + shift + 20; x += pitch) {
    const n = Math.abs(Math.sin((x + seedShift) * 1.37) * 10000) % 1;
    const m = Math.abs(Math.sin((x + seedShift) * 2.71) * 10000) % 1;
    const px = x - shift;
    if (n < 0.3) {
      // A chimney with a cap.
      const h = 5 + m * 9;
      ctx.fillRect(px, baseY, 0.9, h);
      ctx.fillRect(px - 0.3, baseY + h, 1.5, 0.5);
    } else if (n < 0.62) {
      // A shed with a saw-tooth roof.
      const h = 2 + m * 2.6;
      ctx.fillRect(px - 1, baseY, 5.4, h);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(px - 1 + i * 1.8, baseY + h);
        ctx.lineTo(px - 1 + i * 1.8 + 0.9, baseY + h + 0.9);
        ctx.lineTo(px - 1 + i * 1.8 + 1.8, baseY + h);
        ctx.closePath();
        ctx.fill();
      }
    } else if (n < 0.8) {
      // A gantry crane.
      const h = 6 + m * 5;
      ctx.fillRect(px, baseY, 0.5, h);
      ctx.fillRect(px - 2.6, baseY + h, 7, 0.45);
      ctx.fillRect(px + 3.6, baseY + h - 2.2, 0.3, 2.2);
    } else {
      const h = 1.2 + m * 2;
      ctx.fillRect(px, baseY, 3.4, h);
    }
  }
}

/** Three parallax bands of works district behind the level. */
export function drawSkyline(ctx, camera, canvas) {
  drawSkylineBand(ctx, camera, canvas, 0.22, '#2b2f4b', -1.5, 11);
  drawSkylineBand(ctx, camera, canvas, 0.42, '#20233a', -2.2, 57);
  drawSkylineBand(ctx, camera, canvas, 0.6, '#171a2b', -3.2, 131);
}

const TERRAIN_FILL = {
  rock: ['#3b4150', '#2b303c'],
  bedrock: ['#2a2f3b', '#1d212a'],
  brick: ['#6d4336', '#4c2e26'],
  steel: ['#5d6878', '#3f4855'],
};

/** Terrain slabs: flat fill, a bright lip and diagonal hatching for grain. */
export function drawTerrain(ctx, world) {
  for (const body of world.bodies) {
    if (body.role !== 'terrain') continue;
    const [fill, dark] = TERRAIN_FILL[body.material] ?? TERRAIN_FILL.rock;
    const corners = cornersOf(body);
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].x, corners[i].y);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, body.y + body.hh, 0, body.y - body.hh);
    grad.addColorStop(0, fill);
    grad.addColorStop(1, dark);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // Hatching, so rock does not read as a flat rectangle.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.17)';
    ctx.lineWidth = 0.05;
    const x0 = body.x - body.hw;
    const x1 = body.x + body.hw;
    for (let x = x0; x < x1 + body.hh * 2; x += 0.62) {
      ctx.beginPath();
      ctx.moveTo(x, body.y + body.hh);
      ctx.lineTo(x - body.hh * 2, body.y - body.hh);
      ctx.stroke();
    }
    ctx.restore();
    // The lip catches the last of the light.
    ctx.strokeStyle = body.material === 'steel' ? '#8e9cae' : '#7c8496';
    ctx.lineWidth = 0.075;
    ctx.beginPath();
    ctx.moveTo(body.x - body.hw, body.y + body.hh);
    ctx.lineTo(body.x + body.hw, body.y + body.hh);
    ctx.stroke();
  }
}

/** The blueprint grid shown while building. */
export function drawBuildGrid(ctx, camera, canvas, step = 0.5) {
  const bounds = visibleBounds(camera, canvas, 1);
  ctx.lineWidth = 0.014;
  ctx.strokeStyle = 'rgba(126, 212, 255, 0.14)';
  ctx.beginPath();
  for (let x = Math.ceil(bounds.minX / step) * step; x < bounds.maxX; x += step) {
    ctx.moveTo(x, bounds.minY);
    ctx.lineTo(x, bounds.maxY);
  }
  for (let y = Math.ceil(bounds.minY / step) * step; y < bounds.maxY; y += step) {
    ctx.moveTo(bounds.minX, y);
    ctx.lineTo(bounds.maxX, y);
  }
  ctx.stroke();
  ctx.lineWidth = 0.03;
  ctx.strokeStyle = 'rgba(126, 212, 255, 0.3)';
  ctx.beginPath();
  for (let x = Math.ceil(bounds.minX / (step * 8)) * step * 8; x < bounds.maxX; x += step * 8) {
    ctx.moveTo(x, bounds.minY);
    ctx.lineTo(x, bounds.maxY);
  }
  ctx.stroke();
}

/** The goal: a delivery pad, a parapet line or a beacon altitude. */
export function drawGoalMarkers(ctx, camera, canvas, scene, pulse) {
  const goal = scene.contract.goal;
  const bounds = visibleBounds(camera, canvas, 4);
  ctx.save();
  if (goal.type === 'deliver') {
    const z = goal.zone;
    ctx.fillStyle = `rgba(96, 230, 150, ${0.1 + pulse * 0.07})`;
    ctx.fillRect(z.x - z.hw, z.y - z.hh, z.hw * 2, z.hh * 2);
    ctx.strokeStyle = 'rgba(126, 245, 170, 0.85)';
    ctx.lineWidth = 0.06;
    ctx.setLineDash([0.4, 0.3]);
    ctx.strokeRect(z.x - z.hw, z.y - z.hh, z.hw * 2, z.hh * 2);
    ctx.setLineDash([]);
    // Chevrons on the pad floor.
    ctx.fillStyle = 'rgba(126, 245, 170, 0.5)';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(z.x + i * 1.1 - 0.3, z.y - z.hh + 0.1);
      ctx.lineTo(z.x + i * 1.1, z.y - z.hh + 0.45);
      ctx.lineTo(z.x + i * 1.1 + 0.3, z.y - z.hh + 0.1);
      ctx.closePath();
      ctx.fill();
    }
  } else if (goal.type === 'topple' || goal.type === 'altitude') {
    const y = goal.type === 'topple' ? goal.line : goal.line;
    ctx.strokeStyle = goal.type === 'topple' ? 'rgba(255, 150, 90, 0.8)' : 'rgba(126, 245, 170, 0.8)';
    ctx.lineWidth = 0.055;
    ctx.setLineDash([0.55, 0.35]);
    ctx.beginPath();
    ctx.moveTo(bounds.minX, y);
    ctx.lineTo(bounds.maxX, y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

/** A soft vignette and a warm haze over the whole frame. */
export function drawAtmosphere(ctx, canvas, flash = 0) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const vignette = ctx.createRadialGradient(
    canvas.width / 2, canvas.height / 2, canvas.height * 0.35,
    canvas.width / 2, canvas.height / 2, canvas.height * 0.95,
  );
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(4, 6, 14, 0.55)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (flash > 0) {
    ctx.fillStyle = `rgba(255, 216, 150, ${flash * 0.35})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}
