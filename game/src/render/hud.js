// The heads-up display: the spawn toolbar along the bottom, the contract card, the
// budget and stress meters, the run clock, and the banner a finished run puts up.
// All of it is drawn in screen pixels, after the world.

import { drawPartIcon } from './icons.js';

const INK = '#e8eef8';
const DIM = 'rgba(232, 238, 248, 0.62)';
const PANEL = 'rgba(12, 16, 28, 0.82)';
const ACCENT = '#7ed4ff';
const WARN = '#ff9a52';
const GOOD = '#74efa8';

/** A panel with a hairline border and a title tab. */
export function drawPanel(ctx, x, y, w, h, title) {
  ctx.fillStyle = PANEL;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(126, 212, 255, 0.3)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  if (title) {
    ctx.fillStyle = 'rgba(126, 212, 255, 0.16)';
    ctx.fillRect(x, y, w, 22);
    ctx.fillStyle = ACCENT;
    ctx.font = '700 12px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, x + 10, y + 11);
  }
}

/** A labelled horizontal meter, 0 to 1. */
export function drawMeter(ctx, x, y, w, h, share, colour, label, readout) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, share)) * w, h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  if (label) {
    ctx.fillStyle = DIM;
    ctx.font = '600 11px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, x, y - 4);
  }
  if (readout) {
    ctx.fillStyle = INK;
    ctx.textAlign = 'right';
    ctx.fillText(readout, x + w, y - 4);
  }
}

/** The spawn toolbar: nine slots, keys, icons, names and costs. */
export function drawToolbar(ctx, canvas, layout, state) {
  const { selected, credits, budget, phase } = state;
  ctx.fillStyle = 'rgba(8, 11, 20, 0.9)';
  ctx.fillRect(0, layout.barY, canvas.width, layout.barHeight);
  ctx.strokeStyle = 'rgba(126, 212, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, layout.barY + 0.5);
  ctx.lineTo(canvas.width, layout.barY + 0.5);
  ctx.stroke();

  ctx.font = '700 12px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = ACCENT;
  ctx.fillText('PARTS TOOLBAR', 24, layout.barY + 12);
  ctx.fillStyle = DIM;
  ctx.fillText('1-9 PICK   DRAG TO LAY A SPAN   CLICK TO DROP   Q/E TURN', 150, layout.barY + 12);

  const spend = budget === Infinity ? 'UNLIMITED' : `${credits} / ${budget} CR`;
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.fillText(`BUDGET  ${spend}`, canvas.width - 24, layout.barY + 12);

  for (const slot of layout.slots) {
    const chosen = slot.part.id === selected;
    const affordable = budget === Infinity || credits + slot.part.cost <= budget;
    ctx.fillStyle = chosen ? 'rgba(126, 212, 255, 0.18)' : 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
    ctx.strokeStyle = chosen ? ACCENT : 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = chosen ? 2 : 1;
    ctx.strokeRect(slot.x + 0.5, slot.y + 0.5, slot.w - 1, slot.h - 1);
    ctx.save();
    ctx.globalAlpha = affordable ? 1 : 0.4;
    ctx.save();
    ctx.translate(slot.x + 26, slot.y + slot.h / 2 + 2);
    drawPartIcon(ctx, slot.part.id, 38);
    ctx.restore();
    ctx.textAlign = 'left';
    ctx.fillStyle = chosen ? INK : 'rgba(232, 238, 248, 0.8)';
    ctx.font = '700 10px ui-monospace, Menlo, monospace';
    const words = slot.part.name.split(' ');
    ctx.fillText(words[0], slot.x + 48, slot.y + 24);
    ctx.fillText(words.slice(1).join(' '), slot.x + 48, slot.y + 36);
    ctx.fillStyle = slot.part.cost === 0 ? DIM : affordable ? GOOD : WARN;
    ctx.font = '700 11px ui-monospace, Menlo, monospace';
    ctx.fillText(slot.part.cost === 0 ? 'FREE' : `${slot.part.cost} CR`, slot.x + 48, slot.y + 52);
    ctx.restore();
    // The number key badge.
    ctx.fillStyle = chosen ? ACCENT : 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(slot.x, slot.y, 16, 14);
    ctx.fillStyle = chosen ? '#06121c' : INK;
    ctx.font = '700 10px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(slot.key), slot.x + 8, slot.y + 7);
  }
  if (phase === 'run') {
    ctx.fillStyle = 'rgba(8, 11, 20, 0.55)';
    ctx.fillRect(0, layout.barY + 22, canvas.width, layout.slotHeight);
    ctx.fillStyle = WARN;
    ctx.font = '700 13px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SIMULATION RUNNING  --  W THRUST   A/D DRIVE   F DETONATE   R REBUILD', canvas.width / 2, layout.barY + 22 + layout.slotHeight / 2);
  }
}

/** The contract card: what the job is, how it is going, what it has cost. */
export function drawContractCard(ctx, canvas, state) {
  const { contract, objective, credits, budget, elapsed, phase, peakLoad, parts } = state;
  const x = 20;
  const y = 18;
  const w = 330;
  const h = 150;
  drawPanel(ctx, x, y, w, h, `CONTRACT ${state.index + 1}/${state.total}`);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK;
  ctx.font = '800 21px system-ui, -apple-system, sans-serif';
  ctx.fillText(contract.name, x + 12, y + 46);
  ctx.fillStyle = DIM;
  ctx.font = '400 12px system-ui, -apple-system, sans-serif';
  wrapText(ctx, contract.brief, x + 12, y + 64, w - 24, 14);
  const budgetShare = budget === Infinity ? 0 : credits / budget;
  drawMeter(ctx, x + 12, y + 106, w - 24, 8, budgetShare, budgetShare > 0.9 ? WARN : ACCENT,
    'BUDGET', budget === Infinity ? 'FREE BUILD' : `${credits}/${budget} CR`);
  drawMeter(ctx, x + 12, y + 132, w - 24, 8, peakLoad, peakLoad > 0.8 ? '#ff5f49' : peakLoad > 0.5 ? WARN : GOOD,
    'BOLT STRESS', `${Math.round(peakLoad * 100)}%`);
  // The run strip: clock, goal readout, part count.
  const sy = y + h + 10;
  drawPanel(ctx, x, sy, w, 54, null);
  ctx.fillStyle = phase === 'run' ? WARN : ACCENT;
  ctx.font = '700 12px ui-monospace, Menlo, monospace';
  ctx.fillText(phase === 'run' ? 'RUNNING' : phase === 'result' ? 'RESULT' : 'BUILD MODE', x + 12, sy + 20);
  ctx.fillStyle = INK;
  ctx.font = '700 14px ui-monospace, Menlo, monospace';
  const clock = contract.timeLimit > 0
    ? `${elapsed.toFixed(1)}s / ${contract.timeLimit}s`
    : `${elapsed.toFixed(1)}s`;
  ctx.fillText(clock, x + 12, sy + 42);
  ctx.textAlign = 'right';
  ctx.fillStyle = DIM;
  ctx.font = '600 11px ui-monospace, Menlo, monospace';
  ctx.fillText(`${parts} PARTS PLACED`, x + w - 12, sy + 20);
  ctx.fillStyle = GOOD;
  ctx.font = '700 13px ui-monospace, Menlo, monospace';
  ctx.fillText(objective.readout, x + w - 12, sy + 42);
}

/** Wrap a line of body text inside a width. */
export function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cursor = y;
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      ctx.fillText(line, x, cursor);
      line = word;
      cursor += lineHeight;
    } else {
      line = candidate;
    }
  }
  if (line) ctx.fillText(line, x, cursor);
  return cursor;
}

/** The wordmark. Large for the cover, small as a corner mark in play. */
export function drawWordmark(ctx, canvas, big) {
  const cx = canvas.width / 2;
  if (!big) {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = 'rgba(232, 238, 248, 0.5)';
    ctx.font = '800 15px system-ui, -apple-system, sans-serif';
    ctx.fillText('GIRDERFALL', canvas.width - 22, 20);
    return;
  }
  const top = 18;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.save();
  ctx.fillStyle = 'rgba(8, 11, 20, 0.72)';
  ctx.fillRect(cx - 330, top, 660, 92);
  ctx.strokeStyle = 'rgba(126, 212, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - 330, top, 660, 92);
  ctx.font = '900 62px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#0a0e18';
  ctx.fillText('GIRDERFALL', cx + 3, top + 11);
  const ink = ctx.createLinearGradient(0, top, 0, top + 66);
  ink.addColorStop(0, '#ffffff');
  ink.addColorStop(0.55, '#ffd9a0');
  ink.addColorStop(1, '#ff9a52');
  ctx.fillStyle = ink;
  ctx.fillText('GIRDERFALL', cx, top + 8);
  ctx.font = '700 17px ui-monospace, Menlo, monospace';
  ctx.fillStyle = ACCENT;
  ctx.fillText('BUILD IT - LAUNCH IT - WATCH IT FALL', cx, top + 70);
  ctx.restore();
}

/** The banner a finished run puts up, with its score breakdown. */
export function drawResultBanner(ctx, canvas, result) {
  const w = 520;
  const h = 232;
  const x = (canvas.width - w) / 2;
  const y = 136;
  ctx.fillStyle = 'rgba(6, 9, 16, 0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = result.won ? GOOD : WARN;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = result.won ? GOOD : WARN;
  ctx.font = '900 40px system-ui, -apple-system, sans-serif';
  ctx.fillText(result.won ? 'CONTRACT COMPLETE' : 'CONTRACT FAILED', canvas.width / 2, y + 20);
  ctx.fillStyle = INK;
  ctx.font = '600 15px ui-monospace, Menlo, monospace';
  ctx.fillText(result.reason.toUpperCase(), canvas.width / 2, y + 68);
  if (result.won) {
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillStyle = result.medal === 'GOLD' ? '#ffd166' : result.medal === 'SILVER' ? '#d7e2f0' : '#d79a66';
    ctx.fillText(`${result.medal} - ${result.total} PTS`, canvas.width / 2, y + 94);
    ctx.font = '600 13px ui-monospace, Menlo, monospace';
    ctx.fillStyle = DIM;
    ctx.fillText(`THRIFT +${result.thrift}    SPEED +${result.speed}    INTACT +${result.tidy}`, canvas.width / 2, y + 132);
  } else {
    ctx.font = '600 13px ui-monospace, Menlo, monospace';
    ctx.fillStyle = DIM;
    ctx.fillText('THE BUILD IS YOURS TO IMPROVE: CUT IT BACK AND TRY AGAIN', canvas.width / 2, y + 100);
  }
  ctx.fillStyle = 'rgba(126, 212, 255, 0.14)';
  ctx.fillRect(x + 1, y + h - 42, w - 2, 41);
  ctx.fillStyle = ACCENT;
  ctx.font = '700 14px ui-monospace, Menlo, monospace';
  ctx.fillText(result.won ? 'ENTER  NEXT CONTRACT      R  REBUILD THIS ONE' : 'R  REBUILD      ENTER  SKIP ON', canvas.width / 2, y + h - 29);
}

/** A slim result ribbon for the cover: the payout, out of the way of the collapse. */
export function drawResultRibbon(ctx, canvas, result) {
  const w = 440;
  const h = 46;
  const x = (canvas.width - w) / 2;
  const y = 120;
  ctx.fillStyle = 'rgba(6, 9, 16, 0.82)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = result.won ? GOOD : WARN;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = result.won ? GOOD : WARN;
  ctx.font = '800 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(result.won ? 'CONTRACT COMPLETE' : 'CONTRACT FAILED', x + 16, y + h / 2);
  ctx.textAlign = 'right';
  ctx.fillStyle = result.medal === 'GOLD' ? '#ffd166' : result.medal === 'SILVER' ? '#d7e2f0' : '#d79a66';
  ctx.font = '800 18px ui-monospace, Menlo, monospace';
  if (result.won) ctx.fillText(`${result.medal}  ${result.total}`, x + w - 16, y + h / 2 - 8);
  ctx.fillStyle = DIM;
  ctx.font = '600 11px ui-monospace, Menlo, monospace';
  ctx.fillText(result.reason.toUpperCase(), x + w - 16, y + h / 2 + 11);
}

/** The control legend, bottom right above the toolbar. */
export function drawControlLegend(ctx, canvas, layout, phase) {
  const lines = phase === 'build'
    ? ['LMB  place part', 'RMB  cut part', 'Q / E  rotate', 'WHEEL  zoom', 'SPACE  launch']
    : ['W  thrust', 'A / D  drive wheels', 'F  detonate charges', 'SPACE  pause', 'R  back to build'];
  const w = 186;
  const h = lines.length * 16 + 28;
  const x = canvas.width - w - 20;
  const y = layout.barY - h - 14;
  drawPanel(ctx, x, y, w, h, phase === 'build' ? 'BUILD KEYS' : 'PILOT KEYS');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '600 11px ui-monospace, Menlo, monospace';
  lines.forEach((line, i) => {
    const [key, ...rest] = line.split('  ');
    ctx.fillStyle = ACCENT;
    ctx.fillText(key, x + 10, y + 34 + i * 16);
    ctx.fillStyle = DIM;
    ctx.fillText(rest.join(' '), x + 64, y + 34 + i * 16);
  });
}

/** A small call to action under the contract card while building. */
export function drawLaunchPrompt(ctx, canvas, enabled) {
  const w = 232;
  const x = 20;
  const y = 240;
  ctx.fillStyle = enabled ? 'rgba(116, 239, 168, 0.16)' : 'rgba(255, 255, 255, 0.06)';
  ctx.fillRect(x, y, w, 34);
  ctx.strokeStyle = enabled ? GOOD : 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 33);
  ctx.fillStyle = enabled ? GOOD : DIM;
  ctx.font = '700 13px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(enabled ? 'SPACE  --  LAUNCH THE BUILD' : 'PLACE A PART TO BEGIN', x + w / 2, y + 17);
}
