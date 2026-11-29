// Particles and shake. Nothing here invents force: every puff, spark and ring comes
// from an impact or a torn bolt the solver reported, which is why a heavy landing
// looks heavy and a snapped weld looks sharp.

export function createEffects(rng) {
  return { rng, dust: [], sparks: [], smoke: [], rings: [], streaks: [], shake: 0, flash: 0 };
}

/** A soft cloud of dust, kicked along the contact normal. */
export function addDust(effects, x, y, nx, ny, weight) {
  const { rng } = effects;
  const count = Math.min(11, 2 + Math.round(weight * 11));
  for (let i = 0; i < count; i++) {
    effects.dust.push({
      x: x + rng.spread(0.18), y: y + rng.spread(0.18),
      vx: nx * rng.range(0.4, 2.4) * weight + rng.spread(1.3),
      vy: ny * rng.range(0.4, 2.0) * weight + rng.range(0.2, 1.5),
      r: rng.range(0.08, 0.2) * (0.6 + weight),
      life: 1, decay: rng.range(0.9, 1.7),
      tone: rng.range(0, 1),
    });
  }
}

/** Hot sparks, for steel on steel and for a bolt that let go. */
export function addSparks(effects, x, y, weight, spread = 7) {
  const { rng } = effects;
  const count = Math.min(26, 5 + Math.round(weight * 24));
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, Math.PI * 2);
    const speed = rng.range(1.5, spread) * (0.5 + weight);
    effects.sparks.push({
      x, y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed + 1.4,
      life: 1, decay: rng.range(1.4, 3.2),
    });
  }
}

/** Rocket exhaust: dark smoke that swells and slows. */
export function addSmoke(effects, x, y, vx, vy) {
  const { rng } = effects;
  effects.smoke.push({
    x, y,
    vx: vx + rng.spread(1.1), vy: vy + rng.spread(1.1),
    r: rng.range(0.12, 0.3), life: 1, decay: rng.range(0.5, 1.0),
  });
}

/** An expanding ring: a blast, or a landing that shook the ground. */
export function addRing(effects, x, y, radius, power = 1) {
  effects.rings.push({ x, y, r: 0.2, max: radius, life: 1, decay: 1.6, power });
}

/** A short motion streak behind something moving fast. */
export function addStreak(effects, x, y, vx, vy, weight) {
  effects.streaks.push({ x, y, vx, vy, life: 1, decay: 2.6, weight });
}

/** Shake the camera, strongest knock wins. */
export function addShake(effects, amount) {
  effects.shake = Math.min(1.5, Math.max(effects.shake, amount));
}

/** Turn one step's world events into effects. */
export function reactToEvents(effects, events, audio) {
  for (const event of events) {
    if (event.type === 'impact') {
      const weight = event.weight;
      if (weight > 0.04) addDust(effects, event.x, event.y, event.nx, event.ny, weight);
      if (weight > 0.22 && (event.material === 'steel' || event.material === 'stone')) {
        addSparks(effects, event.x, event.y, weight * 0.6, 4);
      }
      if (weight > 0.3) {
        addRing(effects, event.x, event.y, 0.6 + weight * 2.4, weight);
        addShake(effects, weight * 0.7);
      }
      if (audio) audio.thud(weight, event.material);
    } else if (event.type === 'snap') {
      addSparks(effects, event.x, event.y, 0.9, 9);
      addRing(effects, event.x, event.y, 1.1, 0.5);
      addShake(effects, 0.3);
      if (audio) audio.snap();
    } else if (event.type === 'blast') {
      addRing(effects, event.x, event.y, event.radius, 1.4);
      addSparks(effects, event.x, event.y, 1.6, 14);
      for (let i = 0; i < 24; i++) addSmoke(effects, event.x, event.y, effects.rng.spread(5), effects.rng.spread(5));
      addShake(effects, 1.2);
      effects.flash = 1;
      if (audio) audio.blast();
    }
  }
}

/** Age every particle by dt. */
export function updateEffects(effects, dt) {
  const age = (list) => {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life -= p.decay * dt;
      if (p.life <= 0) list.splice(i, 1);
    }
  };
  for (const p of effects.dust) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 1.1 * dt;
    p.vx *= 0.94;
    p.vy *= 0.96;
    p.r += dt * 0.32;
  }
  for (const p of effects.sparks) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy -= 13 * dt;
    p.vx *= 0.97;
  }
  for (const p of effects.smoke) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 0.9 * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
    p.r += dt * 1.4;
  }
  for (const p of effects.rings) p.r += (p.max - p.r) * Math.min(1, dt * 7);
  for (const p of effects.streaks) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  age(effects.dust);
  age(effects.sparks);
  age(effects.smoke);
  age(effects.rings);
  age(effects.streaks);
  effects.shake = Math.max(0, effects.shake - dt * 2.4);
  effects.flash = Math.max(0, effects.flash - dt * 3.2);
}

/** How far the camera is thrown this frame. */
export function shakeOffset(effects) {
  if (effects.shake <= 0) return { x: 0, y: 0 };
  const k = effects.shake * effects.shake * 0.35;
  return { x: effects.rng.spread(k), y: effects.rng.spread(k) };
}
