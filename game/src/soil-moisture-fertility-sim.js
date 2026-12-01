/**
 * Core garden bed simulation: 3 raised beds x 6 plots (18 plots total) with persistent
 * soil moisture, soil fertility carryover, companion synergies, and multi-day crop growth.
 */

import { CROP_BY_ID, computeCropSellPrice, resolveCropStage } from './crop-growth-stages-catalog.js';
import { advanceCalendarDay, getSeasonInfo, getUpcomingWeather, getWeatherForDay } from './garden-season-calendar.js';

export const BEDS_CONFIG = [
  { id: 0, name: 'Sunny South Bed', cols: 3, rows: 2 },
  { id: 1, name: 'Herb & Vine Terrace', cols: 3, rows: 2 },
  { id: 2, name: 'Pumpkin Hollow', cols: 3, rows: 2 },
];

export function createPlot(bedId, col, row, index) {
  return {
    id: index,
    bedId,
    col,
    row,
    moisture: 48,
    fertility: 76,
    cropId: null,
    growthDays: 0,
    stage: 0,
    hasPollinatorAura: false,
    hasShadeAura: false,
    wateredToday: false,
    compostedToday: false,
    wetFlashTimer: 0,
    harvestBurstTimer: 0,
  };
}

export function createGardenBeds() {
  const plots = [];
  let idx = 0;
  for (const bed of BEDS_CONFIG) {
    for (let r = 0; r < bed.rows; r += 1) {
      for (let c = 0; c < bed.cols; c += 1) {
        plots.push(createPlot(bed.id, c, r, idx));
        idx += 1;
      }
    }
  }
  return plots;
}

/**
 * Evaluates orthogonal neighbor auras within the same raised timber bed.
 */
export function refreshCompanionSynergies(plots) {
  for (const plot of plots) {
    plot.hasPollinatorAura = false;
    plot.hasShadeAura = false;
  }

  for (const source of plots) {
    if (!source.cropId || source.stage < 2) continue;
    const crop = CROP_BY_ID[source.cropId];
    if (!crop || !crop.auraType) continue;

    for (const target of plots) {
      if (target.bedId !== source.bedId || target.id === source.id) continue;
      const manhattan = Math.abs(target.col - source.col) + Math.abs(target.row - source.row);
      if (manhattan === 1) {
        if (crop.auraType === 'pollinator') target.hasPollinatorAura = true;
        if (crop.auraType === 'shade') target.hasShadeAura = true;
      }
    }
  }
}

export function waterPlotWithCan(plot, amount = 38) {
  if (!plot) return { changed: false, before: 0, after: 0 };
  const before = plot.moisture;
  plot.moisture = Math.min(100, Math.round(plot.moisture + amount));
  plot.wateredToday = true;
  plot.wetFlashTimer = 0.85;
  return { changed: plot.moisture > before, before, after: plot.moisture };
}

export function plantSeedInPlot(plot, cropId) {
  if (!plot || plot.cropId !== null || !CROP_BY_ID[cropId]) return false;
  plot.cropId = cropId;
  plot.growthDays = 0;
  plot.stage = 0;
  return true;
}

export function applyCompostToPlot(plot, boost = 34) {
  if (!plot) return false;
  const prev = plot.fertility;
  plot.fertility = Math.min(100, Math.round(plot.fertility + boost));
  plot.compostedToday = true;
  return plot.fertility > prev;
}

export function harvestReadyPlot(plot, seasonId) {
  if (!plot || !plot.cropId || plot.stage < 4) return null;
  const crop = CROP_BY_ID[plot.cropId];
  if (!crop) return null;

  const goldValue = computeCropSellPrice(crop, seasonId, plot.hasPollinatorAura, plot.fertility);
  plot.fertility = Math.max(20, Math.round(plot.fertility - crop.fertilityUse));
  plot.harvestBurstTimer = 0.9;

  if (crop.regrowDays > 0) {
    plot.growthDays = Math.max(1, crop.daysToGrow - crop.regrowDays);
    plot.stage = resolveCropStage(crop, plot.growthDays);
  } else {
    plot.cropId = null;
    plot.growthDays = 0;
    plot.stage = 0;
  }

  return {
    crop,
    goldValue,
    hadPollinator: plot.hasPollinatorAura,
    hadPrimeSoil: plot.fertility >= 65,
  };
}

/**
 * Transitions the entire garden overnight: retains water and fertility across days,
 * applies tomorrow's weather effects, advances hydrated crops, and produces a crisp ledger summary.
 */
export function advanceGardenOvernight(plots, calendar) {
  const prevSeason = getSeasonInfo(calendar);
  const nextSeason = advanceCalendarDay(calendar);
  const tomorrowWeather = getWeatherForDay(nextSeason.id, calendar.day);
  const followingWeather = getUpcomingWeather(calendar);

  let growingCount = 0;
  let newlyRipeCount = 0;
  let stalledDryCount = 0;
  let moistureSum = 0;
  let fertilitySum = 0;

  for (const plot of plots) {
    const crop = plot.cropId ? CROP_BY_ID[plot.cropId] : null;
    let evap = tomorrowWeather.evapDelta;
    if (plot.hasShadeAura) {
      evap = Math.round(evap * 0.65);
    }

    if (crop) {
      if (plot.moisture >= 24) {
        const fertileBonus = plot.fertility >= 80 ? 1.18 : 1.0;
        const prevStage = plot.stage;
        plot.growthDays = Math.min(crop.daysToGrow, +(plot.growthDays + fertileBonus).toFixed(2));
        plot.stage = resolveCropStage(crop, plot.growthDays);
        if (plot.stage === 4 && prevStage < 4) {
          newlyRipeCount += 1;
        }
        growingCount += 1;
      } else {
        stalledDryCount += 1;
      }
      evap += Math.round(crop.waterUse * 0.55);
    }

    plot.moisture = Math.max(8, Math.min(100, Math.round(plot.moisture - evap + tomorrowWeather.rainGain)));
    plot.fertility = Math.max(18, Math.min(100, Math.round(plot.fertility + (plot.cropId ? 0 : 3))));
    plot.wateredToday = tomorrowWeather.rainGain > 0;
    plot.compostedToday = false;

    moistureSum += plot.moisture;
    fertilitySum += plot.fertility;
  }

  refreshCompanionSynergies(plots);

  return {
    endedSeason: prevSeason,
    newSeason: nextSeason,
    newDay: calendar.day,
    weatherToday: tomorrowWeather,
    weatherTomorrow: followingWeather,
    avgMoisture: Math.round(moistureSum / plots.length),
    avgFertility: Math.round(fertilitySum / plots.length),
    growingCount,
    newlyRipeCount,
    stalledDryCount,
  };
}
