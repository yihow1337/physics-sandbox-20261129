// Placement: what the mouse is about to build. It snaps to a half-metre grid and,
// closer still, to the ends of parts already placed, so a truss can be joined exactly
// rather than nearly. It also draws the ghost, because the ghost is the promise the
// placement makes.

import { cornersOf } from '../engine/body.js';
import { spawnPart, bodiesOfPart, distanceToBody } from '../parts/assembly.js';
import { removeBody } from '../engine/world.js';
import { defaultSpan } from '../parts/catalog.js';
import { materialOf } from '../render/parts.js';

const GRID = 0.25;
const SNAP_REACH = 0.4;

/** The placement state: the chosen part, the cursor, and any span being dragged. */
export function createBlueprint(partId = 'plank') {
  return {
    selected: partId,
    angle: 0,
    cursor: { x: 0, y: 0 },
    dragging: false,
    start: { x: 0, y: 0 },
    snapped: false,
    blocked: false,
  };
}

/** Round a world point onto the build grid. */
export function snapToGrid(x, y) {
  return { x: Math.round(x / GRID) * GRID, y: Math.round(y / GRID) * GRID };
}

/** The corner or end of an existing body near a point, for exact joins. */
export function nearestAnchor(world, x, y) {
  let best = null;
  let bestGap = SNAP_REACH;
  for (const body of world.bodies) {
    if (body.role === 'debris') continue;
    const candidates = body.kind === 'disc'
      ? [{ x: body.x, y: body.y }]
      : [...cornersOf(body), { x: body.x, y: body.y }];
    for (const point of candidates) {
      const gap = Math.hypot(point.x - x, point.y - y);
      if (gap < bestGap) {
        bestGap = gap;
        best = point;
      }
    }
  }
  return best;
}

/** Where a part would go for this cursor position. */
export function resolvePoint(world, x, y) {
  const anchor = nearestAnchor(world, x, y);
  if (anchor) return { x: anchor.x, y: anchor.y, snapped: true };
  const grid = snapToGrid(x, y);
  return { x: grid.x, y: grid.y, snapped: false };
}

/** Move the cursor; while dragging a span this stretches it. */
export function moveCursor(blueprint, world, x, y) {
  const point = resolvePoint(world, x, y);
  blueprint.cursor = { x: point.x, y: point.y };
  blueprint.snapped = point.snapped;
  return blueprint;
}

/** Press: a span starts a drag, a block is placed at once. */
export function beginPlacement(blueprint, part) {
  if (part.place !== 'span') return false;
  blueprint.dragging = true;
  blueprint.start = { ...blueprint.cursor };
  return true;
}

/** The geometry a span would be given right now. */
export function spanGeometry(blueprint, part) {
  const start = blueprint.dragging ? blueprint.start : blueprint.cursor;
  const end = blueprint.dragging ? blueprint.cursor : {
    x: blueprint.cursor.x + Math.cos(blueprint.angle) * defaultSpan(part),
    y: blueprint.cursor.y + Math.sin(blueprint.angle) * defaultSpan(part),
  };
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const clamped = Math.max(part.minLength, Math.min(part.maxLength, length || part.minLength));
  const angle = length > 0.01 ? Math.atan2(end.y - start.y, end.x - start.x) : blueprint.angle;
  return {
    x1: start.x,
    y1: start.y,
    x2: start.x + Math.cos(angle) * clamped,
    y2: start.y + Math.sin(angle) * clamped,
    length: clamped,
    angle,
  };
}

/** Release: place the part, or hand back null when it cannot be placed. */
export function commitPlacement(blueprint, world, part, canAfford) {
  const made = (() => {
    if (!canAfford) return null;
    if (part.place === 'span') {
      const span = spanGeometry(blueprint, part);
      if (span.length < part.minLength * 0.9) return null;
      return spawnPart(world, part, span);
    }
    if (part.place === 'block') {
      return spawnPart(world, part, { x: blueprint.cursor.x, y: blueprint.cursor.y, angle: blueprint.angle });
    }
    return null;
  })();
  blueprint.dragging = false;
  return made;
}

/** The cutting torch: take a placed part back off the build. */
export function cutAtPoint(world, x, y) {
  let hit = null;
  let bestGap = 0.25;
  for (const body of world.bodies) {
    if (body.role !== 'part') continue;
    const gap = distanceToBody(body, x, y);
    if (gap < bestGap) {
      bestGap = gap;
      hit = body;
    }
  }
  if (!hit) return null;
  const removed = bodiesOfPart(world, hit.partId);
  for (const body of removed) removeBody(world, body);
  return { partId: hit.partId, count: removed.length };
}

/** Turn the part under the cursor, in 15 degree steps. */
export function rotatePlacement(blueprint, steps) {
  blueprint.angle += steps * (Math.PI / 12);
  return blueprint.angle;
}

/** The ghost: what will be built, in the part's own colours at half strength. */
export function drawPlacementGhost(ctx, blueprint, part, affordable) {
  if (part.place === 'tool') {
    // The torch shows a cut ring instead of a part.
    ctx.strokeStyle = 'rgba(126, 212, 255, 0.9)';
    ctx.lineWidth = 0.04;
    ctx.beginPath();
    ctx.arc(blueprint.cursor.x, blueprint.cursor.y, 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(blueprint.cursor.x - 0.42, blueprint.cursor.y);
    ctx.lineTo(blueprint.cursor.x + 0.42, blueprint.cursor.y);
    ctx.moveTo(blueprint.cursor.x, blueprint.cursor.y - 0.42);
    ctx.lineTo(blueprint.cursor.x, blueprint.cursor.y + 0.42);
    ctx.stroke();
    return;
  }
  const skin = materialOf(part.material);
  ctx.save();
  ctx.globalAlpha = affordable ? 0.6 : 0.3;
  if (part.place === 'span') {
    const span = spanGeometry(blueprint, part);
    ctx.translate((span.x1 + span.x2) / 2, (span.y1 + span.y2) / 2);
    ctx.rotate(span.angle);
    ctx.fillStyle = skin.fill;
    ctx.fillRect(-span.length / 2, -part.thickness / 2, span.length, part.thickness);
    ctx.strokeStyle = affordable ? '#7ed4ff' : '#ff6a4a';
    ctx.lineWidth = 0.035;
    ctx.strokeRect(-span.length / 2, -part.thickness / 2, span.length, part.thickness);
    ctx.restore();
    // The measured length, so a span can be built to size.
    ctx.save();
    ctx.globalAlpha = 0.95;
    ctx.translate((span.x1 + span.x2) / 2, (span.y1 + span.y2) / 2 + 0.45);
    ctx.scale(1, -1);
    ctx.fillStyle = '#7ed4ff';
    ctx.font = '700 0.28px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${span.length.toFixed(2)} m  ${part.cost} CR`, 0, 0);
    ctx.restore();
    return;
  }
  ctx.translate(blueprint.cursor.x, blueprint.cursor.y);
  ctx.rotate(blueprint.angle);
  ctx.fillStyle = skin.fill;
  ctx.strokeStyle = affordable ? '#7ed4ff' : '#ff6a4a';
  ctx.lineWidth = 0.035;
  if (part.radius) {
    ctx.beginPath();
    ctx.arc(0, 0, part.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    const { hw, hh } = part.size;
    ctx.fillRect(-hw, -hh, hw * 2, hh * 2);
    ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  }
  ctx.restore();
}

/** A ring on the snap point, so the player can see the join they will make. */
export function drawSnapMark(ctx, blueprint) {
  if (!blueprint.snapped) return;
  ctx.strokeStyle = '#74efa8';
  ctx.lineWidth = 0.035;
  ctx.beginPath();
  ctx.arc(blueprint.cursor.x, blueprint.cursor.y, 0.17, 0, Math.PI * 2);
  ctx.stroke();
}
