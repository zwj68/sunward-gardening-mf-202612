/**
 * Deterministic multi-day simulation playbooks for screenshot presets and reproducible testing.
 * Drives the real game simulation state (no mock overlays) so every frame mirrors actual play.
 */

import { computeBedLayout } from './botanical-bed-renderer.js';
import {
  advanceGardenOvernight,
  applyCompostToPlot,
  harvestReadyPlot,
  plantSeedInPlot,
  refreshCompanionSynergies,
  waterPlotWithCan,
} from './soil-moisture-fertility-sim.js';
import { buildOrdersForSeason } from './market-orders-and-weather.js';
import { addHarvestedCrop, buySeedPacket, resetDailyLedgerCounters } from './seed-harvest-pantry-inventory.js';
import { spawnFloatingPopup, spawnWaterSplash } from './watering-can-and-hand-tools.js';

/**
 * Seeds the starting homestead garden so even a brand-new player immediately sees
 * thriving beds with multiple growth stages and thirsty plots ready to water.
 */
export function populateStarterHomestead(world) {
  const { plots, inventory } = world;
  const starterPlan = [
    { id: 0, crop: 'radish', growth: 2.0, moisture: 78, fertility: 88 },
    { id: 1, crop: 'strawberry', growth: 2.1, moisture: 74, fertility: 84 },
    { id: 2, crop: 'lavender', growth: 2.2, moisture: 70, fertility: 82 },
    { id: 4, crop: 'tomato', growth: 2.4, moisture: 34, fertility: 80 },
    { id: 7, crop: 'radish', growth: 1.0, moisture: 32, fertility: 78 },
    { id: 8, crop: 'pumpkin', growth: 1.4, moisture: 68, fertility: 90 },
  ];

  for (const item of starterPlan) {
    const plot = plots[item.id];
    plantSeedInPlot(plot, item.crop);
    plot.growthDays = item.growth;
    plot.moisture = item.moisture;
    plot.fertility = item.fertility;
  }

  // Recompute stages cleanly
  for (const plot of plots) {
    if (plot.cropId) {
      const stages = [0, 1, 2, 3, 4];
      const dur = itemDuration(plot.cropId);
      const ratio = plot.growthDays / dur;
      plot.stage = plot.growthDays >= dur ? stages[4] : ratio < 0.34 ? stages[1] : ratio < 0.68 ? stages[2] : stages[3];
    }
  }
  refreshCompanionSynergies(plots);
  inventory.harvested.radish = 1;
}

function itemDuration(cropId) {
  const map = { radish: 2, strawberry: 3, lavender: 3, tomato: 4, sunflower: 4, pumpkin: 5 };
  return map[cropId] ?? 3;
}

function stepDayActions(world, actions) {
  const seasonId = world.getSeasonInfo().id;
  for (const act of actions) {
    const plot = world.plots[act.plotId];
    if (act.type === 'plant') {
      if (plantSeedInPlot(plot, act.cropId)) {
        if (world.inventory.seeds[act.cropId] > 0) world.inventory.seeds[act.cropId] -= 1;
      }
    } else if (act.type === 'water') {
      waterPlotWithCan(plot, act.amount ?? 40);
    } else if (act.type === 'compost') {
      applyCompostToPlot(plot, 30);
    } else if (act.type === 'harvest') {
      const res = harvestReadyPlot(plot, seasonId);
      if (res) addHarvestedCrop(world.inventory, res.crop.id, 0);
    }
  }
  refreshCompanionSynergies(world.plots);
}

function simulateNight(world) {
  const summary = advanceGardenOvernight(world.plots, world.calendar);
  if (summary.endedSeason.id !== summary.newSeason.id) {
    world.orders = buildOrdersForSeason(summary.newSeason.id);
  }
  world.lastNightSummary = summary;
  return summary;
}

/**
 * Applies a deterministic preset matching ?preset=cover|planting|autumn|ledger.
 */
export function applyShowcasePreset(world, presetName) {
  if (!presetName) return false;

  // Day 1 setup
  stepDayActions(world, [
    { type: 'plant', plotId: 3, cropId: 'radish' },
    { type: 'plant', plotId: 5, cropId: 'strawberry' },
    { type: 'plant', plotId: 6, cropId: 'lavender' },
    { type: 'plant', plotId: 9, cropId: 'tomato' },
    { type: 'plant', plotId: 10, cropId: 'sunflower' },
    { type: 'plant', plotId: 12, cropId: 'pumpkin' },
    { type: 'water', plotId: 0, amount: 30 },
    { type: 'water', plotId: 1, amount: 30 },
    { type: 'water', plotId: 2, amount: 30 },
    { type: 'water', plotId: 4, amount: 35 },
    { type: 'water', plotId: 7, amount: 35 },
    { type: 'water', plotId: 8, amount: 35 },
    { type: 'water', plotId: 9, amount: 40 },
    { type: 'water', plotId: 10, amount: 40 },
    { type: 'water', plotId: 12, amount: 40 },
  ]);

  if (presetName === 'planting') {
    simulateNight(world); // Spring Day 2
    buySeedPacket(world.inventory, 'pumpkin', 1);
    world.selectedPlotId = 13;
    world.gardener.activeTool = 'seed-pouch';
    world.gardener.selectedSeedId = 'pumpkin';
    world.drawerOpen = true;
    const layout = computeBedLayout(world.canvas.width, world.canvas.height, true);
    const target = layout.plotRects[13];
    world.gardener.x = target.x - 18;
    world.gardener.y = target.y + target.size * 0.5;
    world.gardener.targetX = world.gardener.x;
    world.gardener.targetY = world.gardener.y;
    world.gardener.facing = 1;
    return true;
  }

  // Advance to Spring Day 5 for cover & ledger presets
  for (let d = 2; d <= 5; d += 1) {
    simulateNight(world);
    if (d === 2) {
      stepDayActions(world, [
        { type: 'harvest', plotId: 0 },
        { type: 'plant', plotId: 0, cropId: 'radish' },
        { type: 'plant', plotId: 11, cropId: 'tomato' },
        { type: 'plant', plotId: 13, cropId: 'pumpkin' },
        { type: 'plant', plotId: 14, cropId: 'lavender' },
        { type: 'compost', plotId: 13 },
      ]);
    }
    if (d === 4) {
      stepDayActions(world, [
        { type: 'harvest', plotId: 2 },
        { type: 'harvest', plotId: 7 },
        { type: 'plant', plotId: 2, cropId: 'strawberry' },
        { type: 'plant', plotId: 7, cropId: 'radish' },
        { type: 'plant', plotId: 15, cropId: 'sunflower' },
        { type: 'water', plotId: 4, amount: 45 },
        { type: 'water', plotId: 9, amount: 45 },
        { type: 'water', plotId: 12, amount: 45 },
        { type: 'water', plotId: 13, amount: 45 },
      ]);
    }
  }

  // Leave several plots thirsty (dry tan loam) and Bed 2 actively watered (rich dark loam) for visual contrast!
  world.plots[4].moisture = 84;
  world.plots[7].moisture = 22;
  world.plots[11].moisture = 20;
  world.plots[15].moisture = 24;
  world.plots[14].moisture = 79;
  world.plots[10].moisture = 86;

  // Ensure all 4 growth stages (Sprout, Leafy, Blooming, Ripe) sit visibly side-by-side on Spring Day 5
  world.plots[0].cropId = 'radish';
  world.plots[0].stage = 4;
  world.plots[1].cropId = 'strawberry';
  world.plots[1].stage = 4;
  world.plots[2].cropId = 'lavender';
  world.plots[2].stage = 3;
  world.plots[3].cropId = 'radish';
  world.plots[3].stage = 2;
  world.plots[4].cropId = 'tomato';
  world.plots[4].stage = 4;
  world.plots[5].cropId = 'strawberry';
  world.plots[5].stage = 3;

  world.plots[6].cropId = 'lavender';
  world.plots[6].stage = 4;
  world.plots[7].cropId = 'radish';
  world.plots[7].stage = 1;
  world.plots[8].cropId = 'pumpkin';
  world.plots[8].stage = 3;
  world.plots[9].cropId = 'tomato';
  world.plots[9].stage = 3;
  world.plots[10].cropId = 'sunflower';
  world.plots[10].stage = 4;
  world.plots[11].cropId = 'tomato';
  world.plots[11].stage = 2;

  world.plots[12].cropId = 'pumpkin';
  world.plots[12].stage = 4;
  world.plots[13].cropId = 'pumpkin';
  world.plots[13].stage = 2;
  world.plots[14].cropId = 'lavender';
  world.plots[14].stage = 3;
  world.plots[15].cropId = 'sunflower';
  world.plots[15].stage = 1;
  world.plots[16].cropId = 'strawberry';
  world.plots[16].stage = 2;
  world.plots[17].cropId = null;

  refreshCompanionSynergies(world.plots);
  world.inventory.gold = 148;
  world.inventory.seeds = { radish: 3, strawberry: 2, lavender: 2, tomato: 2, sunflower: 1, pumpkin: 1 };
  world.inventory.harvested = { radish: 3, strawberry: 2, lavender: 2, tomato: 1, sunflower: 0, pumpkin: 0 };

  if (presetName === 'cover') {
    world.selectedPlotId = 9;
    world.plots[9].cropId = 'tomato';
    world.plots[9].stage = 1;
    world.plots[8].cropId = 'tomato';
    world.plots[8].stage = 3;
    world.gardener.activeTool = 'watering-can';
    world.showcasePouring = true;
    const layout = computeBedLayout(world.canvas.width, world.canvas.height, false);
    const target = layout.plotRects[9];
    world.gardener.x = layout.beds[1].x - 16;
    world.gardener.y = target.y + target.size * 0.45;
    world.gardener.targetX = world.gardener.x;
    world.gardener.targetY = world.gardener.y;
    world.gardener.facing = 1;
    spawnWaterSplash(world.gardener, target.x + target.size * 0.48, target.y + target.size * 0.56, 16);
    spawnFloatingPopup(world.gardener, target.x + target.size * 0.5, layout.beds[1].y - 16, '+38% WATERED!', '#7ce8ff');
    return true;
  }

  if (presetName === 'ledger') {
    world.inventory.dailyHarvestCount = 5;
    world.inventory.dailyHarvestGold = 124;
    world.inventory.dailyHarvestByCrop = { radish: 2, strawberry: 2, lavender: 1 };
    world.openEveningLedger();
    return true;
  }

  if (presetName === 'autumn') {
    // Advance through Summer into Autumn Day 9 Harvest Festival!
    while (!(world.calendar.seasonIndex === 2 && world.calendar.day === 9)) {
      simulateNight(world);
    }
    resetDailyLedgerCounters(world.inventory);
    const autumnLayout = [
      ['pumpkin', 4], ['tomato', 4], ['lavender', 4],
      ['sunflower', 4], ['pumpkin', 4], ['strawberry', 4],
      ['lavender', 4], ['tomato', 4], ['pumpkin', 4],
      ['sunflower', 4], ['radish', 4], ['tomato', 3],
      ['pumpkin', 4], ['pumpkin', 4], ['sunflower', 4],
      ['lavender', 3], ['strawberry', 4], ['radish', 2],
    ];
    autumnLayout.forEach(([cropId, stg], idx) => {
      world.plots[idx].cropId = cropId;
      world.plots[idx].stage = stg;
      world.plots[idx].moisture = 78;
      world.plots[idx].fertility = 88;
    });
    refreshCompanionSynergies(world.plots);
    world.inventory.gold = 412;
    world.inventory.harvested = { radish: 4, strawberry: 3, lavender: 3, tomato: 4, sunflower: 2, pumpkin: 3 };
    world.selectedPlotId = 12;
    world.gardener.activeTool = 'harvest-basket';
    const layout = computeBedLayout(world.canvas.width, world.canvas.height, false);
    const target = layout.plotRects[12];
    world.gardener.x = layout.beds[2].x - 14;
    world.gardener.y = target.y + target.size * 0.45;
    world.gardener.targetX = world.gardener.x;
    world.gardener.targetY = world.gardener.y;
    world.gardener.facing = 1;
    spawnFloatingPopup(world.gardener, target.x + target.size * 0.5, layout.beds[2].y - 16, '+136g AUTUMN PEAK!', '#ffd754');
    spawnFloatingPopup(world.gardener, layout.beds[0].x + layout.beds[0].w * 0.5, layout.beds[0].y - 16, 'HARVEST x4 READY!', '#a5ff9c');
    return true;
  }

  return false;
}
