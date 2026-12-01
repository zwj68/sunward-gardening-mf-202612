/**
 * Seed packet stock, harvested produce basket inventory, gold purse, and daily ledger totals.
 */

import { CROP_CATALOG, CROP_BY_ID, computeCropSellPrice } from './crop-growth-stages-catalog.js';

export function createPantryInventory() {
  return {
    gold: 85,
    totalEarned: 0,
    dailyHarvestGold: 0,
    dailyHarvestCount: 0,
    dailyHarvestByCrop: {},
    seeds: {
      radish: 4,
      strawberry: 3,
      lavender: 2,
      tomato: 2,
      sunflower: 2,
      pumpkin: 2,
    },
    harvested: {
      radish: 0,
      strawberry: 0,
      lavender: 0,
      tomato: 0,
      sunflower: 0,
      pumpkin: 0,
    },
  };
}

export function resetDailyLedgerCounters(inventory) {
  inventory.dailyHarvestGold = 0;
  inventory.dailyHarvestCount = 0;
  inventory.dailyHarvestByCrop = {};
}

export function buySeedPacket(inventory, cropId, count = 1) {
  const crop = CROP_BY_ID[cropId];
  if (!crop || count <= 0) return false;
  const totalCost = crop.seedCost * count;
  if (inventory.gold < totalCost) return false;
  inventory.gold -= totalCost;
  inventory.seeds[cropId] = (inventory.seeds[cropId] ?? 0) + count;
  return true;
}

export function consumeSeedPacket(inventory, cropId) {
  if ((inventory.seeds[cropId] ?? 0) <= 0) return false;
  inventory.seeds[cropId] -= 1;
  return true;
}

export function addHarvestedCrop(inventory, cropId, instantBonusGold = 0) {
  inventory.harvested[cropId] = (inventory.harvested[cropId] ?? 0) + 1;
  inventory.dailyHarvestCount += 1;
  inventory.dailyHarvestByCrop[cropId] = (inventory.dailyHarvestByCrop[cropId] ?? 0) + 1;
  if (instantBonusGold > 0) {
    inventory.gold += instantBonusGold;
    inventory.totalEarned += instantBonusGold;
    inventory.dailyHarvestGold += instantBonusGold;
  }
}

export function estimateHarvestCrateValue(inventory, seasonId) {
  let total = 0;
  for (const crop of CROP_CATALOG) {
    const qty = inventory.harvested[crop.id] ?? 0;
    if (qty <= 0) continue;
    total += qty * computeCropSellPrice(crop, seasonId, false, 70);
  }
  return total;
}

export function sellAllHarvestCrate(inventory, seasonId) {
  const payout = estimateHarvestCrateValue(inventory, seasonId);
  if (payout <= 0) return 0;
  for (const crop of CROP_CATALOG) {
    inventory.harvested[crop.id] = 0;
  }
  inventory.gold += payout;
  inventory.totalEarned += payout;
  inventory.dailyHarvestGold += payout;
  return payout;
}
