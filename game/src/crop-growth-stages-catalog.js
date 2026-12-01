/**
 * Botanical crop catalog defining growth durations, multi-harvest regrowth,
 * seasonal bonus multipliers, soil needs, and companion planting synergies.
 */

export const GROWTH_STAGE_NAMES = ['Seeded', 'Sprout', 'Leafy', 'Blooming', 'Ripe'];

export const CROP_CATALOG = [
  {
    id: 'radish',
    name: 'Ruby Radish',
    shortName: 'Radish',
    seedCost: 8,
    baseSell: 22,
    daysToGrow: 2,
    regrowDays: 0,
    waterUse: 14,
    fertilityUse: 10,
    peakSeasons: ['spring', 'autumn'],
    seasonMultiplier: 1.25,
    dotColor: '#e94560',
    leafColor: '#48b85c',
    auraType: null,
    summary: 'Fast 2-day cash root. Light soil draw; thrives in cool beds.',
  },
  {
    id: 'strawberry',
    name: 'Dewdrop Berry',
    shortName: 'Strawberry',
    seedCost: 14,
    baseSell: 34,
    daysToGrow: 3,
    regrowDays: 2,
    waterUse: 18,
    fertilityUse: 14,
    peakSeasons: ['spring', 'summer'],
    seasonMultiplier: 1.3,
    dotColor: '#ff5268',
    leafColor: '#46a857',
    auraType: null,
    summary: '3 days to first pick, then regrows every 2 days!',
  },
  {
    id: 'lavender',
    name: 'Moonbell Lavender',
    shortName: 'Lavender',
    seedCost: 18,
    baseSell: 42,
    daysToGrow: 3,
    regrowDays: 0,
    waterUse: 12,
    fertilityUse: 12,
    peakSeasons: ['spring', 'autumn'],
    seasonMultiplier: 1.3,
    dotColor: '#a66cff',
    leafColor: '#6db892',
    auraType: 'pollinator',
    summary: 'Aromatic spire. Boosts adjacent plot harvest value +25%!',
  },
  {
    id: 'tomato',
    name: 'Sunburst Tomato',
    shortName: 'Tomato',
    seedCost: 20,
    baseSell: 54,
    daysToGrow: 4,
    regrowDays: 2,
    waterUse: 20,
    fertilityUse: 18,
    peakSeasons: ['summer'],
    seasonMultiplier: 1.35,
    dotColor: '#ff6433',
    leafColor: '#3ea34e',
    auraType: null,
    summary: '4-day vine with 2-day repeat harvests. Huge Summer payout.',
  },
  {
    id: 'sunflower',
    name: 'Starlight Sunflower',
    shortName: 'Sunflower',
    seedCost: 22,
    baseSell: 58,
    daysToGrow: 4,
    regrowDays: 0,
    waterUse: 18,
    fertilityUse: 16,
    peakSeasons: ['summer', 'autumn'],
    seasonMultiplier: 1.3,
    dotColor: '#ffc83d',
    leafColor: '#4ca64c',
    auraType: 'shade',
    summary: 'Tall golden bloom. Cuts adjacent soil evaporation by 35%.',
  },
  {
    id: 'pumpkin',
    name: 'Golden Pumpkin',
    shortName: 'Pumpkin',
    seedCost: 28,
    baseSell: 94,
    daysToGrow: 5,
    regrowDays: 0,
    waterUse: 22,
    fertilityUse: 24,
    peakSeasons: ['autumn'],
    seasonMultiplier: 1.45,
    dotColor: '#f58b25',
    leafColor: '#3f9648',
    auraType: null,
    summary: '5-day prize gourd. Commands +45% Autumn Harvest Festival premium!',
  },
];

export const CROP_BY_ID = Object.fromEntries(CROP_CATALOG.map((crop) => [crop.id, crop]));

/**
 * Computes discrete botanical growth stage (0..4) from accumulated growth days.
 * Stage 4 indicates ready-to-harvest produce.
 */
export function resolveCropStage(crop, growthProgress) {
  if (!crop) return 0;
  if (growthProgress >= crop.daysToGrow) return 4;
  if (growthProgress <= 0) return 0;
  const ratio = growthProgress / crop.daysToGrow;
  if (ratio < 0.34) return 1;
  if (ratio < 0.68) return 2;
  return 3;
}

/**
 * Calculates harvest sell value given season alignment, companion aura, and soil fertility.
 */
export function computeCropSellPrice(crop, seasonId, hasPollinatorAura, soilFertility) {
  let multiplier = crop.peakSeasons.includes(seasonId) ? crop.seasonMultiplier : 1.0;
  if (hasPollinatorAura && crop.id !== 'lavender') {
    multiplier += 0.25;
  }
  if (soilFertility >= 75) {
    multiplier += 0.15;
  }
  return Math.round(crop.baseSell * multiplier);
}
