// Drawing the effects. Streaks go under the parts so a flying boulder reads as moving
// without hiding itself; dust, sparks, smoke and blast rings go over them.

/** Motion streaks, drawn behind the bodies. */
export function drawStreaks(ctx, effects) {
  for (const p of effects.streaks) {
    const len = Math.min(2.4, Math.hypot(p.vx, p.vy) * 0.055);
    const dirX = p.vx === 0 && p.vy === 0 ? 1 : p.vx / Math.hypot(p.vx, p.vy);
    const dirY = p.vx === 0 && p.vy === 0 ? 0 : p.vy / Math.hypot(p.vx, p.vy);
    ctx.strokeStyle = `rgba(226, 236, 255, ${0.26 * p.life * p.weight})`;
    ctx.lineWidth = 0.05 + p.weight * 0.14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - dirX * len, p.y - dirY * len);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

/** Dust and smoke: soft, warm, and thinning as they age. */
export function drawClouds(ctx, effects) {
  for (const p of effects.smoke) {
    ctx.fillStyle = `rgba(94, 92, 104, ${0.3 * p.life})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (1.6 - p.life * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of effects.dust) {
    const warm = 150 + p.tone * 60;
    ctx.fillStyle = `rgba(${Math.round(warm + 40)}, ${Math.round(warm + 10)}, ${Math.round(warm - 30)}, ${0.34 * p.life})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Sparks: short bright lines along their own velocity. */
export function drawSparks(ctx, effects) {
  ctx.lineCap = 'round';
  for (const p of effects.sparks) {
    const len = Math.min(0.5, Math.hypot(p.vx, p.vy) * 0.03);
    const speed = Math.hypot(p.vx, p.vy) || 1;
    ctx.strokeStyle = `rgba(255, ${Math.round(190 + p.life * 60)}, 120, ${p.life})`;
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - (p.vx / speed) * len, p.y - (p.vy / speed) * len);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

/** Shock rings from blasts and heavy landings. */
export function drawRings(ctx, effects) {
  for (const p of effects.rings) {
    ctx.strokeStyle = `rgba(255, 214, 160, ${0.5 * p.life * p.power})`;
    ctx.lineWidth = 0.05 + p.power * 0.06;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Everything that goes over the parts. */
export function drawEffectsOver(ctx, effects) {
  drawClouds(ctx, effects);
  drawRings(ctx, effects);
  drawSparks(ctx, effects);
}
