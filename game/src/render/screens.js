// The title screen and the closing screen. Both are drawn over a live world, so the
// physics is running behind the text rather than sitting behind a static picture.

import { drawWordmark, drawPanel, wrapText } from './hud.js';
import { CONTRACTS } from '../levels/contracts.js';

const INK = '#e8eef8';
const DIM = 'rgba(232, 238, 248, 0.66)';
const ACCENT = '#7ed4ff';

/** The title screen: wordmark, pitch, the contract list and how to start. */
export function drawTitleScreen(ctx, canvas, session) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(6, 9, 16, 0.55)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawWordmark(ctx, canvas, true);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = INK;
  ctx.font = '600 16px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    'A PHYSICS SANDBOX: BOLT PARTS TOGETHER, RUN THE SIMULATION, SEE WHAT HOLDS.',
    canvas.width / 2, 132,
  );

  const cardW = 268;
  const gap = 18;
  const total = CONTRACTS.length * cardW + (CONTRACTS.length - 1) * gap;
  const startX = (canvas.width - total) / 2;
  CONTRACTS.forEach((contract, index) => {
    const x = startX + index * (cardW + gap);
    const y = 180;
    const chosen = index === session.index;
    drawPanel(ctx, x, y, cardW, 158, `JOB ${index + 1}`);
    if (chosen) {
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 0.5, y + 0.5, cardW - 1, 157);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(contract.name, x + 12, y + 36);
    ctx.fillStyle = DIM;
    ctx.font = '400 12px system-ui, sans-serif';
    wrapText(ctx, contract.brief, x + 12, y + 62, cardW - 24, 15);
    ctx.fillStyle = ACCENT;
    ctx.font = '700 11px ui-monospace, Menlo, monospace';
    ctx.fillText(
      contract.budget === Infinity ? 'BUDGET  UNLIMITED' : `BUDGET  ${contract.budget} CR`,
      x + 12, y + 122,
    );
    const medal = session.medals[contract.id];
    ctx.fillStyle = medal
      ? (medal === 'GOLD' ? '#ffd166' : medal === 'SILVER' ? '#d7e2f0' : '#d79a66')
      : 'rgba(255, 255, 255, 0.3)';
    ctx.font = '700 11px ui-monospace, Menlo, monospace';
    ctx.fillText(medal ? `CLEARED  ${medal}` : 'NOT YET CLEARED', x + 12, y + 140);
  });

  const keys = [
    ['ENTER', 'start the selected contract'],
    ['LEFT / RIGHT', 'choose a contract'],
    ['1 - 9', 'pick a part from the toolbar'],
    ['DRAG', 'lay a span      CLICK  drop a block'],
    ['SPACE', 'launch the build      R  rebuild'],
  ];
  const panelW = 520;
  const panelX = (canvas.width - panelW) / 2;
  const panelY = 372;
  drawPanel(ctx, panelX, panelY, panelW, 150, 'CONTROLS');
  keys.forEach(([key, text], i) => {
    ctx.textAlign = 'right';
    ctx.fillStyle = ACCENT;
    ctx.font = '700 12px ui-monospace, Menlo, monospace';
    ctx.fillText(key, panelX + 150, panelY + 44 + i * 21);
    ctx.textAlign = 'left';
    ctx.fillStyle = DIM;
    ctx.font = '600 12px ui-monospace, Menlo, monospace';
    ctx.fillText(text, panelX + 166, panelY + 44 + i * 21);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = '800 18px ui-monospace, Menlo, monospace';
  const pulse = 0.55 + 0.45 * Math.sin(session.clock * 3.2);
  ctx.globalAlpha = pulse;
  ctx.fillText('PRESS ENTER TO TAKE THE CONTRACT', canvas.width / 2, canvas.height - 72);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(232, 238, 248, 0.4)';
  ctx.font = '600 11px ui-monospace, Menlo, monospace';
  ctx.fillText('ORIGINAL WORK  --  NO ENGINE, NO LIBRARY: THE SOLVER IS IN game/src/engine', canvas.width / 2, canvas.height - 42);
}

/** The closing screen: the day's tally and the way back in. */
export function drawEndingScreen(ctx, canvas, session) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(6, 9, 16, 0.78)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const ink = ctx.createLinearGradient(0, 70, 0, 140);
  ink.addColorStop(0, '#ffffff');
  ink.addColorStop(1, '#ff9a52');
  ctx.fillStyle = ink;
  ctx.font = '900 56px system-ui, -apple-system, sans-serif';
  ctx.fillText('THE WORKS CLOSE', canvas.width / 2, 74);
  ctx.fillStyle = INK;
  ctx.font = '600 16px ui-monospace, Menlo, monospace';
  ctx.fillText('EVERY CONTRACT SIGNED OFF. THE YARD IS YOURS.', canvas.width / 2, 146);

  const rows = CONTRACTS.filter((contract) => contract.goal.type !== 'free');
  const panelW = 620;
  const panelX = (canvas.width - panelW) / 2;
  const panelY = 192;
  drawPanel(ctx, panelX, panelY, panelW, rows.length * 42 + 74, 'SIGN-OFF SHEET');
  rows.forEach((contract, i) => {
    const y = panelY + 46 + i * 42;
    const medal = session.medals[contract.id];
    const score = session.scores[contract.id] ?? 0;
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(contract.name, panelX + 16, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = medal
      ? (medal === 'GOLD' ? '#ffd166' : medal === 'SILVER' ? '#d7e2f0' : '#d79a66')
      : 'rgba(255,255,255,0.35)';
    ctx.font = '700 15px ui-monospace, Menlo, monospace';
    ctx.fillText(medal ?? 'UNCLEARED', panelX + panelW - 110, y + 1);
    ctx.fillStyle = INK;
    ctx.fillText(`${score} PTS`, panelX + panelW - 16, y + 1);
  });
  const total = Object.values(session.scores).reduce((sum, value) => sum + value, 0);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#74efa8';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(`DAY TOTAL  ${total} PTS`, canvas.width / 2, panelY + rows.length * 42 + 30);

  ctx.fillStyle = ACCENT;
  ctx.font = '800 18px ui-monospace, Menlo, monospace';
  const pulse = 0.55 + 0.45 * Math.sin(session.clock * 3.2);
  ctx.globalAlpha = pulse;
  ctx.fillText('ENTER  --  BACK TO THE YARD', canvas.width / 2, canvas.height - 96);
  ctx.globalAlpha = 1;
  ctx.fillStyle = DIM;
  ctx.font = '600 12px ui-monospace, Menlo, monospace';
  ctx.fillText('THE SCRAP YARD STAYS OPEN: UNLIMITED BUDGET, NOTHING TO PROVE.', canvas.width / 2, canvas.height - 62);
}
