// How each material looks: pine with grain, steel with rivets and a web, stone with
// speckle, rubber with tread, lead dull and heavy, a crate with its stencil. Parts
// under load take a hot tint from the joint force the solver measured, so you can see
// where a build is about to let go before it does.

const MATERIALS = {
  pine: { fill: '#c08f4e', dark: '#8d5f2c', edge: '#e2b57a', grain: 'rgba(90, 56, 20, 0.45)' },
  steel: { fill: '#79879b', dark: '#4c586a', edge: '#aebbcc', grain: 'rgba(20, 28, 40, 0.4)' },
  stone: { fill: '#8d8f88', dark: '#5f6159', edge: '#b4b6ad', grain: 'rgba(40, 42, 38, 0.35)' },
  lead: { fill: '#5b6373', dark: '#363c48', edge: '#848d9e', grain: 'rgba(16, 18, 24, 0.5)' },
  rubber: { fill: '#26282f', dark: '#14151a', edge: '#4a4e58', grain: 'rgba(0, 0, 0, 0.5)' },
  brass: { fill: '#c59440', dark: '#8a6220', edge: '#efc878', grain: 'rgba(60, 40, 10, 0.4)' },
  crate: { fill: '#b7823f', dark: '#7e5425', edge: '#ddae68', grain: 'rgba(70, 44, 16, 0.5)' },
  copper: { fill: '#43a38c', dark: '#246b5c', edge: '#79d8bd', grain: 'rgba(12, 48, 40, 0.45)' },
  cable: { fill: '#33394a', dark: '#1d2230', edge: '#5d6679', grain: 'rgba(0, 0, 0, 0.4)' },
  charge: { fill: '#b4403c', dark: '#7a2522', edge: '#e4756a', grain: 'rgba(60, 14, 12, 0.5)' },
  tool: { fill: '#7ed4ff', dark: '#3a7ea0', edge: '#bfeaff', grain: 'rgba(0, 0, 0, 0.3)' },
};

/** The palette of a material, falling back to steel. */
export function materialOf(name) {
  return MATERIALS[name] ?? MATERIALS.steel;
}

/** A box body's outline as a path, in world space. */
function boxPath(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  ctx.beginPath();
  ctx.rect(-body.hw, -body.hh, body.hw * 2, body.hh * 2);
}

/** Pine: lengthwise grain and dark end caps. */
function detailPine(ctx, body) {
  const skin = materialOf('pine');
  ctx.strokeStyle = skin.grain;
  ctx.lineWidth = Math.min(0.03, body.hh * 0.22);
  for (let i = -2; i <= 2; i++) {
    const y = (i / 2.6) * body.hh;
    ctx.beginPath();
    ctx.moveTo(-body.hw + 0.06, y);
    ctx.lineTo(body.hw - 0.06, y);
    ctx.stroke();
  }
  ctx.fillStyle = skin.dark;
  ctx.fillRect(-body.hw, -body.hh, 0.07, body.hh * 2);
  ctx.fillRect(body.hw - 0.07, -body.hh, 0.07, body.hh * 2);
}

/** Steel: a dark web down the middle and rivets along the flanges. */
function detailSteel(ctx, body) {
  const skin = materialOf('steel');
  ctx.fillStyle = skin.grain;
  ctx.fillRect(-body.hw + 0.05, -body.hh * 0.34, body.hw * 2 - 0.1, body.hh * 0.68);
  ctx.fillStyle = skin.edge;
  const pitch = 0.42;
  for (let x = -body.hw + 0.22; x < body.hw - 0.1; x += pitch) {
    for (const y of [-body.hh + 0.08, body.hh - 0.08]) {
      ctx.beginPath();
      ctx.arc(x, y, Math.min(0.045, body.hh * 0.3), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Stone: speckle and a chipped highlight along the top. */
function detailStone(ctx, body, tint) {
  ctx.fillStyle = 'rgba(32, 34, 30, 0.33)';
  const steps = 7;
  for (let i = 0; i < steps; i++) {
    const t = (i + 1) / (steps + 1);
    const sx = (t * 2 - 1) * body.hw * 0.8;
    const sy = ((Math.sin(i * 12.9898 + tint) * 0.5 + 0.5) * 2 - 1) * body.hh * 0.7;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.min(body.hw, body.hh) * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A crate's X bracing and stencilled label. */
function detailCrate(ctx, body) {
  const skin = materialOf('crate');
  ctx.strokeStyle = skin.dark;
  ctx.lineWidth = 0.07;
  ctx.beginPath();
  ctx.moveTo(-body.hw + 0.08, -body.hh + 0.08);
  ctx.lineTo(body.hw - 0.08, body.hh - 0.08);
  ctx.moveTo(body.hw - 0.08, -body.hh + 0.08);
  ctx.lineTo(-body.hw + 0.08, body.hh - 0.08);
  ctx.stroke();
  ctx.strokeRect(-body.hw + 0.06, -body.hh + 0.06, body.hw * 2 - 0.12, body.hh * 2 - 0.12);
}

/** The flame and nozzle of a rocket mount, scaled by how hard it is burning. */
function detailThruster(ctx, body) {
  ctx.fillStyle = '#2b2f38';
  ctx.fillRect(-body.hw * 0.55, -body.hh - 0.14, body.hw * 1.1, 0.16);
  ctx.fillStyle = '#efc878';
  ctx.fillRect(-body.hw + 0.05, body.hh - 0.09, body.hw * 2 - 0.1, 0.07);
  const burn = body.burning ?? 0;
  if (burn <= 0.02) return;
  const len = (0.9 + burn * 1.9) * (0.75 + body.hw);
  const flame = ctx.createLinearGradient(0, -body.hh, 0, -body.hh - len);
  flame.addColorStop(0, 'rgba(255, 246, 214, 0.97)');
  flame.addColorStop(0.35, 'rgba(255, 172, 72, 0.85)');
  flame.addColorStop(1, 'rgba(226, 74, 40, 0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(-body.hw * 0.62, -body.hh - 0.1);
  ctx.lineTo(body.hw * 0.62, -body.hh - 0.1);
  ctx.lineTo(0, -body.hh - len);
  ctx.closePath();
  ctx.fill();
}

/** A wheel: tread blocks, a hub and spokes that show it turning. */
function drawWheel(ctx, body, skin) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  ctx.beginPath();
  ctx.arc(0, 0, body.r, 0, Math.PI * 2);
  const grad = ctx.createRadialGradient(-body.r * 0.3, body.r * 0.3, body.r * 0.1, 0, 0, body.r);
  grad.addColorStop(0, skin.fill);
  grad.addColorStop(1, skin.dark);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = skin.edge;
  ctx.lineWidth = 0.05;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.lineWidth = body.r * 0.26;
  ctx.beginPath();
  ctx.arc(0, 0, body.r * 0.86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = skin.edge;
  ctx.lineWidth = 0.04;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * body.r * 0.74, Math.sin(a) * body.r * 0.74);
    ctx.lineTo(Math.cos(a) * body.r * 0.98, Math.sin(a) * body.r * 0.98);
    ctx.stroke();
  }
  ctx.fillStyle = '#9aa6b7';
  ctx.beginPath();
  ctx.arc(0, 0, body.r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5b6373';
  ctx.beginPath();
  ctx.arc(0, 0, body.r * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A blast charge: a red drum with a band and a lit fuse. */
function drawCharge(ctx, body, skin) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  ctx.beginPath();
  ctx.arc(0, 0, body.r, 0, Math.PI * 2);
  ctx.fillStyle = skin.fill;
  ctx.fill();
  ctx.strokeStyle = skin.edge;
  ctx.lineWidth = 0.045;
  ctx.stroke();
  ctx.fillStyle = '#f2e3c0';
  ctx.fillRect(-body.r, -body.r * 0.22, body.r * 2, body.r * 0.44);
  ctx.fillStyle = '#2b2f38';
  ctx.fillRect(-0.03, body.r * 0.6, 0.06, body.r * 0.7);
  ctx.restore();
}

/** One body, with its material detail and its stress tint. */
export function drawBody(ctx, body) {
  if (body.role === 'terrain') return;
  const skin = materialOf(body.material);
  if (body.kind === 'disc') {
    if (body.blast) drawCharge(ctx, body, skin);
    else drawWheel(ctx, body, skin);
    return;
  }
  boxPath(ctx, body);
  const grad = ctx.createLinearGradient(0, body.hh, 0, -body.hh);
  grad.addColorStop(0, skin.fill);
  grad.addColorStop(1, skin.dark);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (body.material === 'pine') detailPine(ctx, body);
  else if (body.material === 'steel') detailSteel(ctx, body);
  else if (body.material === 'stone' || body.material === 'brick') detailStone(ctx, body, body.id * 1.7);
  else if (body.material === 'crate') detailCrate(ctx, body);
  else if (body.material === 'lead') detailStone(ctx, body, body.id * 3.1);
  // Hot tint where the bolts are straining.
  const load = Math.min(1, body.load ?? 0);
  if (load > 0.25) {
    ctx.fillStyle = `rgba(255, ${Math.round(150 - load * 110)}, 60, ${(load - 0.25) * 0.8})`;
    ctx.fillRect(-body.hw, -body.hh, body.hw * 2, body.hh * 2);
  }
  ctx.restore();
  ctx.strokeStyle = skin.edge;
  ctx.lineWidth = Math.min(0.045, Math.max(0.018, body.hh * 0.22));
  ctx.stroke();
  if (body.material === 'brass') {
    ctx.restore();
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(body.angle);
    detailThruster(ctx, body);
  }
  if (body.label) {
    ctx.fillStyle = 'rgba(28, 18, 8, 0.8)';
    ctx.scale(1, -1);
    ctx.font = '600 0.22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(body.label, 0, 0);
  }
  ctx.restore();
}

/** Every part and prop in the world, heaviest behind. */
export function drawBodies(ctx, world) {
  for (const body of world.bodies) {
    if (body.role === 'terrain') continue;
    drawBody(ctx, body);
  }
}

/** The bolts: a stud at each joint, hot when the joint is near its limit. */
export function drawJoints(ctx, world) {
  for (const joint of world.joints) {
    const c = Math.cos(joint.a.angle);
    const s = Math.sin(joint.a.angle);
    const x = joint.a.x + c * joint.ax - s * joint.ay;
    const y = joint.a.y + s * joint.ax + c * joint.ay;
    const share = Math.min(1, joint.load / joint.strength);
    ctx.beginPath();
    ctx.arc(x, y, joint.kind === 'axle' ? 0.08 : 0.065, 0, Math.PI * 2);
    ctx.fillStyle = share > 0.55
      ? `rgb(255, ${Math.round(190 - share * 150)}, 70)`
      : '#cfd8e4';
    ctx.fill();
    ctx.strokeStyle = 'rgba(12, 14, 20, 0.7)';
    ctx.lineWidth = 0.022;
    ctx.stroke();
  }
}
