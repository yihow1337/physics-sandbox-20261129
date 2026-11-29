// The part icons on the toolbar, drawn with the same shapes and colours as the parts
// themselves so a slot reads as the thing it spawns. Each one draws into a box of
// `size` pixels centred on the origin, in screen space.

import { materialOf } from './parts.js';

function bar(ctx, w, h, material, rivets) {
  const skin = materialOf(material);
  const grad = ctx.createLinearGradient(0, h / 2, 0, -h / 2);
  grad.addColorStop(0, skin.fill);
  grad.addColorStop(1, skin.dark);
  ctx.fillStyle = grad;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = skin.edge;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  if (rivets) {
    ctx.fillStyle = skin.edge;
    for (let x = -w / 2 + 5; x < w / 2 - 2; x += 8) {
      ctx.beginPath();
      ctx.arc(x, 0, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = 'rgba(90, 56, 20, 0.5)';
    ctx.lineWidth = 1;
    for (const y of [-h / 4, h / 4]) {
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 2, y);
      ctx.lineTo(w / 2 - 2, y);
      ctx.stroke();
    }
  }
}

function square(ctx, size, material, speckle) {
  const skin = materialOf(material);
  const grad = ctx.createLinearGradient(0, size / 2, 0, -size / 2);
  grad.addColorStop(0, skin.fill);
  grad.addColorStop(1, skin.dark);
  ctx.fillStyle = grad;
  ctx.fillRect(-size / 2, -size / 2, size, size);
  ctx.strokeStyle = skin.edge;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-size / 2, -size / 2, size, size);
  if (speckle) {
    ctx.fillStyle = 'rgba(30, 32, 28, 0.4)';
    for (const [sx, sy] of [[-0.2, -0.1], [0.15, 0.2], [0.05, -0.3]]) {
      ctx.beginPath();
      ctx.arc(sx * size, sy * size, size * 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Draw the icon of a part, centred, fitting a box of `size` pixels. */
export function drawPartIcon(ctx, partId, size) {
  ctx.save();
  if (partId === 'plank') {
    bar(ctx, size * 0.92, size * 0.2, 'pine', false);
  } else if (partId === 'girder') {
    bar(ctx, size * 0.92, size * 0.28, 'steel', true);
  } else if (partId === 'cable') {
    ctx.strokeStyle = materialOf('cable').edge;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-size * 0.44, -size * 0.22);
    ctx.quadraticCurveTo(0, size * 0.34, size * 0.44, -size * 0.22);
    ctx.stroke();
    ctx.fillStyle = '#cfd8e4';
    for (const x of [-size * 0.44, size * 0.44]) {
      ctx.beginPath();
      ctx.arc(x, -size * 0.22, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (partId === 'block') {
    square(ctx, size * 0.66, 'stone', true);
  } else if (partId === 'ballast') {
    square(ctx, size * 0.48, 'lead', true);
    ctx.fillStyle = 'rgba(220, 230, 245, 0.75)';
    ctx.font = `700 ${Math.round(size * 0.2)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Pb', 0, 1);
  } else if (partId === 'wheel') {
    const skin = materialOf('rubber');
    ctx.fillStyle = skin.fill;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = skin.edge;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.lineWidth = size * 0.1;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#9aa6b7';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (partId === 'thruster') {
    square(ctx, size * 0.4, 'brass', false);
    const flame = ctx.createLinearGradient(0, size * 0.2, 0, size * 0.52);
    flame.addColorStop(0, 'rgba(255, 246, 214, 0.95)');
    flame.addColorStop(0.4, 'rgba(255, 168, 70, 0.8)');
    flame.addColorStop(1, 'rgba(226, 74, 40, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-size * 0.15, size * 0.2);
    ctx.lineTo(size * 0.15, size * 0.2);
    ctx.lineTo(0, size * 0.54);
    ctx.closePath();
    ctx.fill();
  } else if (partId === 'charge') {
    const skin = materialOf('charge');
    ctx.fillStyle = skin.fill;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = skin.edge;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = '#f2e3c0';
    ctx.fillRect(-size * 0.3, -size * 0.07, size * 0.6, size * 0.14);
    ctx.strokeStyle = '#2b2f38';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.3);
    ctx.quadraticCurveTo(size * 0.16, -size * 0.44, size * 0.05, -size * 0.52);
    ctx.stroke();
  } else {
    // The cutting torch: a nozzle and a hot jet.
    ctx.strokeStyle = '#9aa6b7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-size * 0.34, size * 0.26);
    ctx.lineTo(size * 0.04, -size * 0.1);
    ctx.stroke();
    const jet = ctx.createLinearGradient(size * 0.04, -size * 0.1, size * 0.34, -size * 0.4);
    jet.addColorStop(0, 'rgba(190, 236, 255, 0.95)');
    jet.addColorStop(1, 'rgba(126, 212, 255, 0)');
    ctx.strokeStyle = jet;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(size * 0.04, -size * 0.1);
    ctx.lineTo(size * 0.36, -size * 0.42);
    ctx.stroke();
  }
  ctx.restore();
}
