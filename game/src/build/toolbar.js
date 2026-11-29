// The spawn toolbar's layout and hit testing. It owns the geometry so the HUD can
// draw it and the mouse can click it without either one guessing.

import { PART_CATALOG } from '../parts/catalog.js';

export const TOOLBAR_HEIGHT = 104;
const SLOT_GAP = 8;

/** Where every slot sits, in canvas pixels, for this canvas size. */
export function toolbarLayout(canvas) {
  const count = PART_CATALOG.length;
  const barY = canvas.height - TOOLBAR_HEIGHT;
  const usable = canvas.width - 220;
  const slotWidth = Math.min(118, (usable - SLOT_GAP * (count - 1)) / count);
  const slotHeight = TOOLBAR_HEIGHT - 32;
  const totalWidth = slotWidth * count + SLOT_GAP * (count - 1);
  const startX = 24;
  const slots = PART_CATALOG.map((part, index) => ({
    part,
    index,
    key: index + 1,
    x: startX + index * (slotWidth + SLOT_GAP),
    y: barY + 22,
    w: slotWidth,
    h: slotHeight,
  }));
  return { barY, barHeight: TOOLBAR_HEIGHT, slots, totalWidth, startX, slotWidth, slotHeight };
}

/** The slot under a canvas point, or null. */
export function slotAtPoint(layout, sx, sy) {
  for (const slot of layout.slots) {
    if (sx >= slot.x && sx <= slot.x + slot.w && sy >= slot.y && sy <= slot.y + slot.h) return slot;
  }
  return null;
}

/** True when a canvas point is anywhere on the toolbar strip (so it is not a build click). */
export function pointOnToolbar(layout, sx, sy) {
  return sy >= layout.barY;
}

/** The slot of a part id. */
export function slotOf(layout, partId) {
  return layout.slots.find((slot) => slot.part.id === partId) ?? layout.slots[0];
}
