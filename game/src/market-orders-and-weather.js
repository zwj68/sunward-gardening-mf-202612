/**
 * Seasonal Guild Market Orders, order fulfillment from Harvest Crate, and weather planting tips.
 */

import { CROP_BY_ID } from './crop-growth-stages-catalog.js';

const SEASON_ORDER_TEMPLATES = {
  spring: [
    {
      id: 'spring-bistro',
      title: 'Spring Market Crate',
      reqs: { radish: 2, strawberry: 1 },
      bonusGold: 36,
    },
    {
      id: 'spring-apothecary',
      title: 'Blossom Bouquet Order',
      reqs: { lavender: 2, radish: 1 },
      bonusGold: 48,
    },
  ],
  summer: [
    {
      id: 'summer-gazpacho',
      title: 'Sunburst Kitchen Order',
      reqs: { tomato: 2, strawberry: 2 },
      bonusGold: 62,
    },
    {
      id: 'summer-sun-guild',
      title: 'Solstice Seed Guild',
      reqs: { sunflower: 2, tomato: 1 },
      bonusGold: 68,
    },
  ],
  autumn: [
    {
      id: 'autumn-lantern-feast',
      title: 'Autumn Lantern Feast',
      reqs: { pumpkin: 2, tomato: 1 },
      bonusGold: 95,
    },
    {
      id: 'autumn-harvest-crown',
      title: 'Golden Crown Crate',
      reqs: { pumpkin: 1, sunflower: 2, lavender: 1 },
      bonusGold: 98,
    },
  ],
};

export function buildOrdersForSeason(seasonId) {
  const list = SEASON_ORDER_TEMPLATES[seasonId] ?? SEASON_ORDER_TEMPLATES.spring;
  return list.map((tpl) => ({
    ...tpl,
    reqs: { ...tpl.reqs },
    completedCount: 0,
  }));
}

export function canFulfillGuildOrder(order, harvested) {
  for (const [cropId, need] of Object.entries(order.reqs)) {
    if ((harvested[cropId] ?? 0) < need) return false;
  }
  return true;
}

export function computeOrderTotalPayout(order, seasonId) {
  let base = 0;
  for (const [cropId, qty] of Object.entries(order.reqs)) {
    const crop = CROP_BY_ID[cropId];
    if (!crop) continue;
    const mult = crop.peakSeasons.includes(seasonId) ? crop.seasonMultiplier : 1.0;
    base += Math.round(crop.baseSell * mult) * qty;
  }
  return base + order.bonusGold;
}

export function fulfillGuildOrder(order, inventory, seasonId) {
  if (!canFulfillGuildOrder(order, inventory.harvested)) return 0;
  for (const [cropId, need] of Object.entries(order.reqs)) {
    inventory.harvested[cropId] -= need;
  }
  const payout = computeOrderTotalPayout(order, seasonId);
  inventory.gold += payout;
  inventory.totalEarned += payout;
  inventory.dailyHarvestGold += payout;
  order.completedCount += 1;
  return payout;
}

export function getWeatherStrategyTip(todayWeather, tomorrowWeather, seasonId) {
  if (tomorrowWeather.id === 'rain') {
    return 'Rain arrives tomorrow: save watering time today and sow thirsty Tomatoes or Pumpkins!';
  }
  if (tomorrowWeather.id === 'heat') {
    return 'Sunburst heat tomorrow: place Starlight Sunflowers next to crops to cut moisture loss.';
  }
  if (seasonId === 'autumn') {
    return 'Autumn Peak: Golden Pumpkins and Sunflowers command top Harvest Festival prices.';
  }
  if (todayWeather.id === 'mist') {
    return 'Morning Mist keeps soil damp longer—great day to apply Compost for Prime Harvests.';
  }
  return 'Pair Moonbell Lavender next to Tomatoes or Berries for +25% companion harvest value.';
}
