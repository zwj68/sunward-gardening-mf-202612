/**
 * Hand tools (Copper Watering Can, Seed Pouch, Compost Scoop, Harvest Basket),
 * gardener character animation state, pouring water arc droplets, and floating feedback popups.
 */

export const HAND_TOOLS = [
  { id: 'watering-can', name: 'Water Can', key: '1', icon: 'CAN', badge: 'Hydrate' },
  { id: 'seed-pouch', name: 'Seed Pouch', key: '2', icon: 'SEED', badge: 'Plant' },
  { id: 'compost-scoop', name: 'Compost', key: '3', icon: 'SOIL', badge: '+Fertility' },
  { id: 'harvest-basket', name: 'Harvest', key: '4', icon: 'PICK', badge: 'Gather' },
];

export function createGardenerActor() {
  return {
    x: 430,
    y: 320,
    targetX: 430,
    targetY: 320,
    facing: 1,
    activeTool: 'watering-can',
    selectedSeedId: 'radish',
    pourTimer: 0,
    actionTimer: 0,
    walkPhase: 0,
    waterDroplets: [],
    floatingPopups: [],
  };
}

export function spawnWaterSplash(gardener, targetX, targetY, count = 14) {
  gardener.pourTimer = 0.72;
  for (let i = 0; i < count; i += 1) {
    const spread = (i / count - 0.5) * 28;
    const speedX = spread * 1.4;
    const speedY = -45 - (i % 5) * 18;
    gardener.waterDroplets.push({
      x: targetX + spread * 0.45,
      y: targetY - 12 - (i % 3) * 5,
      vx: speedX,
      vy: speedY,
      life: 0.55 + (i % 4) * 0.1,
      maxLife: 0.75,
      size: 2.5 + (i % 3) * 1.1,
    });
  }
}

export function spawnFloatingPopup(gardener, x, y, text, color = '#ffe27a') {
  gardener.floatingPopups.push({
    x,
    y,
    text,
    color,
    life: 1.5,
    maxLife: 1.5,
  });
}

export function stepGardenerAndParticles(gardener, dt) {
  const dx = gardener.targetX - gardener.x;
  const dy = gardener.targetY - gardener.y;
  const dist = Math.hypot(dx, dy);

  if (dist > 2) {
    const speed = Math.min(dist, 540 * dt);
    gardener.x += (dx / dist) * speed;
    gardener.y += (dy / dist) * speed;
    if (Math.abs(dx) > 4) gardener.facing = dx >= 0 ? 1 : -1;
    gardener.walkPhase += dt * 11;
  }

  if (gardener.pourTimer > 0) gardener.pourTimer = Math.max(0, gardener.pourTimer - dt);
  if (gardener.actionTimer > 0) gardener.actionTimer = Math.max(0, gardener.actionTimer - dt);

  for (let i = gardener.waterDroplets.length - 1; i >= 0; i -= 1) {
    const drop = gardener.waterDroplets[i];
    drop.x += drop.vx * dt;
    drop.y += drop.vy * dt;
    drop.vy += 210 * dt;
    drop.life -= dt;
    if (drop.life <= 0) gardener.waterDroplets.splice(i, 1);
  }

  for (let i = gardener.floatingPopups.length - 1; i >= 0; i -= 1) {
    const pop = gardener.floatingPopups[i];
    pop.y -= 26 * dt;
    pop.life -= dt;
    if (pop.life <= 0) gardener.floatingPopups.splice(i, 1);
  }
}
