/**
 * Sunward Terraces entrypoint: wires canvas rendering, keyboard & mouse gardening controls,
 * Season Calendar HUD, Seed & Harvest Inventory dock, Strategy Choice drawer, and Evening Ledger.
 */

import { CROP_CATALOG, CROP_BY_ID, GROWTH_STAGE_NAMES, computeCropSellPrice } from './crop-growth-stages-catalog.js';
import {
  buildSeasonForecastStrip,
  createSeasonCalendar,
  getSeasonInfo,
  getUpcomingWeather,
  getWeatherForDay,
} from './garden-season-calendar.js';
import {
  advanceGardenOvernight,
  applyCompostToPlot,
  createGardenBeds,
  harvestReadyPlot,
  plantSeedInPlot,
  refreshCompanionSynergies,
  waterPlotWithCan,
} from './soil-moisture-fertility-sim.js';
import {
  buySeedPacket,
  consumeSeedPacket,
  createPantryInventory,
  estimateHarvestCrateValue,
  resetDailyLedgerCounters,
  sellAllHarvestCrate,
  addHarvestedCrop,
} from './seed-harvest-pantry-inventory.js';
import {
  buildOrdersForSeason,
  canFulfillGuildOrder,
  computeOrderTotalPayout,
  fulfillGuildOrder,
  getWeatherStrategyTip,
} from './market-orders-and-weather.js';
import {
  HAND_TOOLS,
  createGardenerActor,
  spawnFloatingPopup,
  spawnWaterSplash,
  stepGardenerAndParticles,
} from './watering-can-and-hand-tools.js';
import { computeBedLayout, renderGardenScene } from './botanical-bed-renderer.js';
import { ProceduralGardenAudio } from './procedural-garden-audio.js';
import { applyShowcasePreset, populateStarterHomestead } from './deterministic-showcase-presets.js';

class SunwardTerracesGame {
  constructor() {
    this.canvas = document.getElementById('garden-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.audio = new ProceduralGardenAudio();

    this.calendar = createSeasonCalendar();
    this.plots = createGardenBeds();
    this.inventory = createPantryInventory();
    this.gardener = createGardenerActor();
    this.orders = buildOrdersForSeason(getSeasonInfo(this.calendar).id);

    this.selectedPlotId = 4;
    this.hoveredPlotId = null;
    this.drawerOpen = false;
    this.twilightMode = false;
    this.showcasePouring = false;
    this.lastNightSummary = null;
    this.pointerDown = false;
    this.timeSec = 0;
    this.lastFrameTime = performance.now();
    this.lastLayout = computeBedLayout(this.canvas.width, this.canvas.height, false);

    this.dom = {
      seasonPill: document.getElementById('season-pill'),
      dayCounter: document.getElementById('day-counter'),
      calendarTrack: document.getElementById('calendar-days-track'),
      goldValue: document.getElementById('gold-value'),
      forecastValue: document.getElementById('forecast-value'),
      btnDrawer: document.getElementById('btn-toggle-drawer'),
      btnCloseDrawer: document.getElementById('btn-close-drawer'),
      btnAudio: document.getElementById('btn-toggle-audio'),
      btnEndDay: document.getElementById('btn-end-day'),
      drawer: document.getElementById('seed-choice-drawer'),
      selectedPlotSummary: document.getElementById('selected-plot-summary'),
      seedCatalogList: document.getElementById('seed-catalog-list'),
      marketOrdersList: document.getElementById('market-orders-list'),
      toolbeltButtons: document.getElementById('toolbelt-buttons'),
      seedStrip: document.getElementById('seed-inventory-strip'),
      harvestStrip: document.getElementById('harvest-inventory-strip'),
      btnSellCrate: document.getElementById('btn-sell-crate'),
      floatingCard: document.getElementById('floating-plot-card'),
      ledgerModal: document.getElementById('evening-ledger-modal'),
      ledgerTitle: document.getElementById('ledger-title'),
      ledgerWeatherBadge: document.getElementById('ledger-weather-badge'),
      ledgerHarvestRows: document.getElementById('ledger-harvest-rows'),
      ledgerCarryoverRows: document.getElementById('ledger-carryover-rows'),
      ledgerTip: document.getElementById('ledger-season-tip'),
      btnStartNextDay: document.getElementById('btn-start-next-day'),
      liveRegion: document.getElementById('status-live-region'),
    };

    populateStarterHomestead(this);
    this.syncCanvasResolution();

    const params = new URLSearchParams(window.location.search);
    const preset = params.get('preset');
    if (preset) {
      applyShowcasePreset(this, preset);
    }

    this.bindEvents();
    this.refreshAllUi();
    this.renderFrame();
    if (!preset) {
      requestAnimationFrame((ts) => this.loop(ts));
    }
  }

  getSeasonInfo() {
    return getSeasonInfo(this.calendar);
  }

  announce(msg) {
    this.dom.liveRegion.textContent = msg;
  }

  syncCanvasResolution() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(800, Math.round(rect.width || 1280));
    const h = Math.max(420, Math.round(rect.height || 630));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  bindEvents() {
    window.addEventListener('resize', () => {
      this.syncCanvasResolution();
      this.renderFrame();
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      this.pointerDown = true;
      this.handleCanvasPointer(e, true);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      this.handleCanvasPointer(e, this.pointerDown && this.gardener.activeTool === 'watering-can');
    });

    window.addEventListener('pointerup', () => {
      this.pointerDown = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const plotId = this.pickPlotFromPointer(e);
      if (plotId !== null) {
        this.selectedPlotId = plotId;
        this.tryHarvestPlot(plotId);
      }
    });

    this.dom.btnDrawer.addEventListener('click', () => this.toggleDrawer());
    this.dom.btnCloseDrawer.addEventListener('click', () => this.toggleDrawer(false));

    this.dom.btnAudio.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.setEnabled(!this.audio.enabled);
      this.dom.btnAudio.textContent = this.audio.enabled ? 'SOUND' : 'MUTED';
      this.dom.btnAudio.setAttribute('aria-pressed', String(this.audio.enabled));
    });

    this.dom.btnEndDay.addEventListener('click', () => {
      this.audio.unlock();
      this.openEveningLedger();
    });

    this.dom.btnStartNextDay.addEventListener('click', () => {
      this.audio.unlock();
      this.confirmStartNextDay();
    });

    this.dom.btnSellCrate.addEventListener('click', () => {
      this.audio.unlock();
      const seasonId = this.getSeasonInfo().id;
      const earned = sellAllHarvestCrate(this.inventory, seasonId);
      if (earned > 0) {
        this.audio.playHarvestChime();
        spawnFloatingPopup(this.gardener, this.gardener.x, this.gardener.y - 45, `CRATE SOLD +${earned}g!`, '#ffd754');
        this.announce(`Sold harvest crate for ${earned} gold`);
        this.refreshAllUi();
      }
    });

    window.addEventListener('keydown', (e) => this.handleKeydown(e));
  }

  handleKeydown(e) {
    if (e.key === ' ') e.preventDefault();
    this.audio.unlock();

    if (this.twilightMode) {
      if (e.key === ' ' || e.key === 'Enter') {
        this.confirmStartNextDay();
      }
      return;
    }

    if (e.key >= '1' && e.key <= '4') {
      const idx = Number(e.key) - 1;
      this.gardener.activeTool = HAND_TOOLS[idx].id;
      this.refreshAllUi();
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const idx = CROP_CATALOG.findIndex((c) => c.id === this.gardener.selectedSeedId);
      const next = CROP_CATALOG[(idx + 1) % CROP_CATALOG.length];
      this.gardener.selectedSeedId = next.id;
      this.refreshAllUi();
      return;
    }

    if (e.key === 'c' || e.key === 'C') {
      this.toggleDrawer();
      return;
    }
    if (e.key === 'e' || e.key === 'E') {
      this.openEveningLedger();
      return;
    }
    if (e.key === 'm' || e.key === 'M') {
      this.dom.btnAudio.click();
      return;
    }

    const moveDelta = {
      ArrowLeft: -1, a: -1, A: -1,
      ArrowRight: 1, d: 1, D: 1,
      ArrowUp: -3, w: -3, W: -3,
      ArrowDown: 3, s: 3, S: 3,
    }[e.key];

    if (moveDelta !== undefined) {
      e.preventDefault();
      this.movePlotFocus(moveDelta);
      return;
    }

    if (e.key === ' ' || e.key === 'Enter') {
      this.applyActiveToolToPlot(this.selectedPlotId);
    }
  }

  movePlotFocus(delta) {
    const plot = this.plots[this.selectedPlotId];
    let bed = plot.bedId;
    let col = plot.col;
    let row = plot.row;

    if (delta === -1) {
      if (col > 0) col -= 1;
      else if (bed > 0) {
        bed -= 1;
        col = 2;
      }
    } else if (delta === 1) {
      if (col < 2) col += 1;
      else if (bed < 2) {
        bed += 1;
        col = 0;
      }
    } else if (delta === -3) {
      row = 0;
    } else if (delta === 3) {
      row = 1;
    }

    const next = this.plots.find((p) => p.bedId === bed && p.col === col && p.row === row);
    if (next) {
      this.selectedPlotId = next.id;
      this.moveGardenerNearPlot(next.id);
      this.refreshPlotInspector();
    }
  }

  moveGardenerNearPlot(plotId) {
    const rect = this.lastLayout.plotRects[plotId];
    if (!rect) return;
    this.gardener.targetX = rect.x - 20;
    this.gardener.targetY = rect.y + rect.size * 0.5;
  }

  pickPlotFromPointer(e) {
    const bounds = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - bounds.left) / bounds.width) * this.canvas.width;
    const y = ((e.clientY - bounds.top) / bounds.height) * this.canvas.height;
    for (let i = 0; i < this.lastLayout.plotRects.length; i += 1) {
      const r = this.lastLayout.plotRects[i];
      if (x >= r.x && x <= r.x + r.size && y >= r.y && y <= r.y + r.size) {
        return i;
      }
    }
    return null;
  }

  handleCanvasPointer(e, activate) {
    const plotId = this.pickPlotFromPointer(e);
    this.hoveredPlotId = plotId;
    if (plotId !== null && activate) {
      this.selectedPlotId = plotId;
      this.moveGardenerNearPlot(plotId);
      this.applyActiveToolToPlot(plotId);
    }
    this.refreshFloatingTooltip(e);
  }

  tryHarvestPlot(plotId) {
    const plot = this.plots[plotId];
    const seasonId = this.getSeasonInfo().id;
    const result = harvestReadyPlot(plot, seasonId);
    if (!result) return false;
    addHarvestedCrop(this.inventory, result.crop.id, 0);
    refreshCompanionSynergies(this.plots);
    const rect = this.lastLayout.plotRects[plotId];
    spawnFloatingPopup(
      this.gardener,
      rect.x + rect.size * 0.5,
      rect.y - 6,
      `+${result.crop.shortName} (${result.goldValue}g)`,
      '#ffe578',
    );
    this.audio.playHarvestChime();
    this.announce(`Harvested ${result.crop.name}`);
    this.refreshAllUi();
    return true;
  }

  applyActiveToolToPlot(plotId) {
    const plot = this.plots[plotId];
    const rect = this.lastLayout.plotRects[plotId];
    if (!plot || !rect) return;
    this.moveGardenerNearPlot(plotId);
    const tool = this.gardener.activeTool;

    if (plot.stage === 4 && (tool === 'harvest-basket' || tool === 'watering-can')) {
      if (tool === 'harvest-basket') {
        this.tryHarvestPlot(plotId);
        return;
      }
    }

    if (tool === 'watering-can') {
      const res = waterPlotWithCan(plot, 38);
      spawnWaterSplash(this.gardener, rect.x + rect.size * 0.5, rect.y + rect.size * 0.55, 14);
      if (res.changed) {
        spawnFloatingPopup(this.gardener, rect.x + rect.size * 0.5, rect.y, `+${res.after - res.before}% H2O`, '#79e4ff');
        this.audio.playWaterPour();
        this.announce(`Watered plot to ${res.after}% moisture`);
      }
    } else if (tool === 'seed-pouch') {
      const seedId = this.gardener.selectedSeedId;
      if (plot.cropId === null && consumeSeedPacket(this.inventory, seedId)) {
        plantSeedInPlot(plot, seedId);
        refreshCompanionSynergies(this.plots);
        spawnFloatingPopup(this.gardener, rect.x + rect.size * 0.5, rect.y, `Planted ${CROP_BY_ID[seedId].shortName}`, '#a7ff9e');
        this.audio.playSeedPlant();
        this.announce(`Planted ${CROP_BY_ID[seedId].name}`);
      } else if (plot.cropId !== null) {
        spawnFloatingPopup(this.gardener, rect.x + rect.size * 0.5, rect.y, 'Plot Occupied', '#ffb299');
      } else {
        this.toggleDrawer(true);
        spawnFloatingPopup(this.gardener, rect.x + rect.size * 0.5, rect.y, 'Buy More Seeds!', '#ffd97a');
      }
    } else if (tool === 'compost-scoop') {
      if (applyCompostToPlot(plot, 32)) {
        spawnFloatingPopup(this.gardener, rect.x + rect.size * 0.5, rect.y, '+32% COMPOST', '#f6c360');
        this.audio.playSeedPlant();
        this.announce(`Composted plot to ${plot.fertility}% fertility`);
      }
    } else if (tool === 'harvest-basket') {
      if (!this.tryHarvestPlot(plotId)) {
        spawnFloatingPopup(this.gardener, rect.x + rect.size * 0.5, rect.y, 'Not Ripe Yet', '#e0d6be');
      }
    }

    this.refreshAllUi();
  }

  toggleDrawer(forceState) {
    this.drawerOpen = typeof forceState === 'boolean' ? forceState : !this.drawerOpen;
    this.dom.drawer.classList.toggle('hidden', !this.drawerOpen);
    this.refreshAllUi();
    this.renderFrame();
  }

  openEveningLedger() {
    this.twilightMode = true;
    this.drawerOpen = false;
    this.dom.drawer.classList.add('hidden');

    const season = this.getSeasonInfo();
    const tomorrowWeather = getUpcomingWeather(this.calendar);
    const avgMoisture = Math.round(this.plots.reduce((acc, p) => acc + p.moisture, 0) / this.plots.length);
    const avgFertility = Math.round(this.plots.reduce((acc, p) => acc + p.fertility, 0) / this.plots.length);
    const growingCount = this.plots.filter((p) => p.cropId !== null && p.stage < 4).length;
    const readyCount = this.plots.filter((p) => p.cropId !== null && p.stage === 4).length;
    const hydratedCount = this.plots.filter((p) => p.cropId !== null && p.stage < 4 && p.moisture >= 24).length;

    const nextDayDisplay = this.calendar.day < 12 ? this.calendar.day + 1 : 1;
    this.dom.ledgerTitle.textContent = `${season.label} Day ${this.calendar.day} Complete — Preparing Day ${nextDayDisplay}`;
    this.dom.ledgerWeatherBadge.textContent = `TOMORROW: ${tomorrowWeather.label}`;

    const crateVal = estimateHarvestCrateValue(this.inventory, season.id);
    const entries = Object.entries(this.inventory.dailyHarvestByCrop);
    const harvestSummary = entries.length > 0
      ? entries.map(([cid, q]) => `${q}x ${CROP_BY_ID[cid].shortName}`).join(', ')
      : 'Tended beds & soil hydration';

    this.dom.ledgerHarvestRows.innerHTML = `
      <div class="ledger-row"><span>Crops Harvested Today</span><strong>${this.inventory.dailyHarvestCount} (${harvestSummary})</strong></div>
      <div class="ledger-row"><span>Gold Earned Today</span><strong>+${this.inventory.dailyHarvestGold}g</strong></div>
      <div class="ledger-row"><span>Harvest Basket Stock</span><strong>Worth ~${crateVal}g</strong></div>
      <div class="ledger-row"><span>Total Purse Balance</span><strong>${this.inventory.gold}g</strong></div>
    `;

    const rainNote = tomorrowWeather.rainGain > 0
      ? ` (+${tomorrowWeather.rainGain}% Rain Bonus!)`
      : ` (-${tomorrowWeather.evapDelta}% Sun Evap)`;

    this.dom.ledgerCarryoverRows.innerHTML = `
      <div class="ledger-row"><span>Soil Moisture Carried Over</span><strong>${avgMoisture}% Avg${rainNote}</strong></div>
      <div class="ledger-row"><span>Soil Fertility Carried Over</span><strong>${avgFertility}% Avg Compost</strong></div>
      <div class="ledger-row"><span>Hydrated Crops Advancing</span><strong>${hydratedCount} / ${growingCount} Growing</strong></div>
      <div class="ledger-row"><span>Ready For Harvest Now</span><strong>${readyCount} Plots Ripe</strong></div>
    `;

    const todayWeather = getWeatherForDay(season.id, this.calendar.day);
    this.dom.ledgerTip.textContent = getWeatherStrategyTip(todayWeather, tomorrowWeather, season.id);
    this.dom.btnStartNextDay.innerHTML = `START DAY ${nextDayDisplay} <kbd>SPACE</kbd>`;

    document.body.className = 'theme-twilight';
    this.dom.ledgerModal.classList.remove('hidden');
    this.audio.playEveningChord();
    this.renderFrame();
  }

  confirmStartNextDay() {
    this.twilightMode = false;
    this.dom.ledgerModal.classList.add('hidden');
    resetDailyLedgerCounters(this.inventory);
    const summary = advanceGardenOvernight(this.plots, this.calendar);
    if (summary.endedSeason.id !== summary.newSeason.id) {
      this.orders = buildOrdersForSeason(summary.newSeason.id);
    }
    this.lastNightSummary = summary;
    this.refreshAllUi();
    this.renderFrame();
    this.announce(`Started ${summary.newSeason.label} Day ${summary.newDay}`);
  }

  refreshFloatingTooltip(pointerEvent) {
    if (this.hoveredPlotId === null || this.twilightMode) {
      this.dom.floatingCard.classList.add('hidden');
      return;
    }
    const plot = this.plots[this.hoveredPlotId];
    const season = this.getSeasonInfo();
    const crop = plot.cropId ? CROP_BY_ID[plot.cropId] : null;
    const title = crop ? `${crop.name} · ${GROWTH_STAGE_NAMES[plot.stage]}` : 'Empty Loam Plot';
    const progressLine = crop
      ? `Progress: ${plot.growthDays.toFixed(1)} / ${crop.daysToGrow}d · Est ${computeCropSellPrice(crop, season.id, plot.hasPollinatorAura, plot.fertility)}g`
      : 'Equip Seed Pouch [2] to sow here';
    const aura = plot.hasPollinatorAura ? ' · +25% Lavender' : plot.hasShadeAura ? ' · Sun Shade' : '';

    this.dom.floatingCard.innerHTML = `
      <div class="fp-title">${title}</div>
      <div class="fp-meta">${progressLine}<br>Moisture: ${plot.moisture}% · Fertility: ${plot.fertility}%${aura}</div>
    `;
    const wrapRect = this.canvas.parentElement.getBoundingClientRect();
    const left = Math.min(wrapRect.width - 220, Math.max(12, pointerEvent.clientX - wrapRect.left + 16));
    const top = Math.min(wrapRect.height - 84, Math.max(12, pointerEvent.clientY - wrapRect.top - 72));
    this.dom.floatingCard.style.left = `${left}px`;
    this.dom.floatingCard.style.top = `${top}px`;
    this.dom.floatingCard.classList.remove('hidden');
  }

  refreshPlotInspector() {
    const plot = this.plots[this.selectedPlotId];
    if (!plot) return;
    const crop = plot.cropId ? CROP_BY_ID[plot.cropId] : null;
    const cropLabel = crop ? `${crop.shortName} (${GROWTH_STAGE_NAMES[plot.stage]})` : 'Empty';
    this.dom.selectedPlotSummary.innerHTML = `
      <div class="soil-metric-box">
        <div class="soil-metric-label">MOISTURE</div>
        <div class="soil-metric-num" style="color:#6be0ff">${plot.moisture}%</div>
      </div>
      <div class="soil-metric-box">
        <div class="soil-metric-label">FERTILITY</div>
        <div class="soil-metric-num" style="color:#ffd166">${plot.fertility}%</div>
      </div>
      <div class="soil-metric-box">
        <div class="soil-metric-label">PLOT</div>
        <div class="soil-metric-num" style="color:#a7f29e">${cropLabel}</div>
      </div>
    `;
  }

  refreshAllUi() {
    this.dom.drawer.classList.toggle('hidden', !this.drawerOpen);
    const season = this.getSeasonInfo();
    const todayWeather = getWeatherForDay(season.id, this.calendar.day);
    const tomorrowWeather = getUpcomingWeather(this.calendar);

    if (!this.twilightMode) {
      document.body.className = season.themeClass;
    }

    this.dom.seasonPill.textContent = season.label;
    this.dom.dayCounter.textContent = `DAY ${this.calendar.day} OF 12`;
    this.dom.goldValue.textContent = `${this.inventory.gold}g`;
    this.dom.forecastValue.textContent = `${todayWeather.short} -> ${tomorrowWeather.short}`;

    const strip = buildSeasonForecastStrip(this.calendar);
    this.dom.calendarTrack.innerHTML = strip
      .map(
        (item) => `
          <div class="cal-day-cell ${item.isPast ? 'past' : ''} ${item.isCurrent ? 'current' : ''} ${item.isFestival ? 'festival' : ''}" role="listitem" title="Day ${item.day}: ${item.weather.label}">
            <span>${item.day}</span>
            <span class="cal-weather-tag cal-weather-${item.weather.id}">${item.weather.short}</span>
          </div>
        `,
      )
      .join('');

    this.dom.toolbeltButtons.innerHTML = HAND_TOOLS.map(
      (tool) => `
        <button class="tool-btn ${this.gardener.activeTool === tool.id ? 'active' : ''}" data-tool="${tool.id}" type="button">
          <span class="tool-key">${tool.key}</span>
          <span class="tool-icon">${tool.icon}</span>
          <span>${tool.name}</span>
        </button>
      `,
    ).join('');

    for (const btn of this.dom.toolbeltButtons.querySelectorAll('.tool-btn')) {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.gardener.activeTool = btn.dataset.tool;
        this.refreshAllUi();
      });
    }

    this.dom.seedStrip.innerHTML = CROP_CATALOG.map((crop) => {
      const qty = this.inventory.seeds[crop.id] ?? 0;
      const isSelected = this.gardener.selectedSeedId === crop.id;
      return `
        <button class="seed-card-btn ${isSelected ? 'selected' : ''} ${qty === 0 ? 'empty' : ''}" data-seed="${crop.id}" type="button">
          <div class="seed-card-top">
            <span class="seed-dot" style="background:${crop.dotColor}"></span>
            <span class="seed-count">x${qty}</span>
          </div>
          <div class="seed-name">${crop.shortName}</div>
          <div class="seed-days">${crop.daysToGrow}d · ${crop.baseSell}g</div>
        </button>
      `;
    }).join('');

    for (const btn of this.dom.seedStrip.querySelectorAll('.seed-card-btn')) {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.gardener.selectedSeedId = btn.dataset.seed;
        this.gardener.activeTool = 'seed-pouch';
        this.refreshAllUi();
      });
    }

    this.dom.harvestStrip.innerHTML = CROP_CATALOG.map((crop) => {
      const qty = this.inventory.harvested[crop.id] ?? 0;
      const label = crop.shortName === 'Strawberry' ? 'Berry' : crop.shortName;
      return `
        <div class="harvest-slot ${qty > 0 ? 'stocked' : ''}" title="${crop.name} in Harvest Basket">
          <div class="harvest-qty">${qty}</div>
          <div class="harvest-label">${label}</div>
        </div>
      `;
    }).join('');

    const crateVal = estimateHarvestCrateValue(this.inventory, season.id);
    this.dom.btnSellCrate.textContent = `SELL ALL +${crateVal}g`;
    this.dom.btnSellCrate.disabled = crateVal <= 0;

    this.refreshPlotInspector();

    this.dom.seedCatalogList.innerHTML = CROP_CATALOG.map((crop) => {
      const isPeak = crop.peakSeasons.includes(season.id);
      const sellNow = computeCropSellPrice(crop, season.id, false, 70);
      const profit = sellNow - crop.seedCost;
      const selected = this.gardener.selectedSeedId === crop.id;
      return `
        <div class="catalog-row ${selected ? 'highlighted' : ''}">
          <div class="catalog-info">
            <div class="catalog-name">
              <span class="seed-dot" style="background:${crop.dotColor}"></span>
              <span>${crop.name}</span>
              <span class="catalog-badge ${isPeak ? 'peak' : ''}">${isPeak ? 'IN SEASON' : `${crop.daysToGrow}d`}</span>
            </div>
            <div class="catalog-sub">${crop.daysToGrow}d grow · Net +${profit}g (${crop.seedCost}g -> ${sellNow}g) · ${crop.summary}</div>
          </div>
          <button class="buy-seed-btn" data-buy="${crop.id}" type="button" ${this.inventory.gold < crop.seedCost ? 'disabled' : ''}>
            BUY ${crop.seedCost}g
          </button>
        </div>
      `;
    }).join('');

    for (const btn of this.dom.seedCatalogList.querySelectorAll('.buy-seed-btn')) {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        const cid = btn.dataset.buy;
        if (buySeedPacket(this.inventory, cid, 1)) {
          this.gardener.selectedSeedId = cid;
          this.gardener.activeTool = 'seed-pouch';
          this.audio.playSeedPlant();
          this.refreshAllUi();
        }
      });
    }

    this.dom.marketOrdersList.innerHTML = this.orders
      .map((order) => {
        const reqText = Object.entries(order.reqs)
          .map(([cid, q]) => `${q}x ${CROP_BY_ID[cid].shortName}`)
          .join(' + ');
        const payout = computeOrderTotalPayout(order, season.id);
        const ready = canFulfillGuildOrder(order, this.inventory.harvested);
        return `
          <div class="order-card">
            <div>
              <div class="order-title">${order.title} (+${order.bonusGold}g Bonus)</div>
              <div class="order-req">Needs: ${reqText} -> Total ${payout}g</div>
            </div>
            <button class="fulfill-order-btn" data-order="${order.id}" type="button" ${ready ? '' : 'disabled'}>
              SHIP
            </button>
          </div>
        `;
      })
      .join('');

    for (const btn of this.dom.marketOrdersList.querySelectorAll('.fulfill-order-btn')) {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        const order = this.orders.find((o) => o.id === btn.dataset.order);
        if (order) {
          const payout = fulfillGuildOrder(order, this.inventory, season.id);
          if (payout > 0) {
            this.audio.playHarvestChime();
            spawnFloatingPopup(this.gardener, this.gardener.x, this.gardener.y - 45, `ORDER +${payout}g!`, '#9cff95');
            this.refreshAllUi();
          }
        }
      });
    }
  }

  renderFrame() {
    const season = this.getSeasonInfo();
    const weatherToday = getWeatherForDay(season.id, this.calendar.day);
    this.lastLayout = renderGardenScene(this.ctx, {
      width: this.canvas.width,
      height: this.canvas.height,
      plots: this.plots,
      calendar: this.calendar,
      weatherToday,
      gardener: this.gardener,
      selectedPlotId: this.selectedPlotId,
      hoveredPlotId: this.hoveredPlotId,
      drawerOpen: this.drawerOpen,
      twilightMode: this.twilightMode,
      showcasePouring: this.showcasePouring,
      timeSec: this.timeSec,
    });
  }

  loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;
    this.timeSec += dt;

    for (const plot of this.plots) {
      if (plot.wetFlashTimer > 0) plot.wetFlashTimer = Math.max(0, plot.wetFlashTimer - dt);
      if (plot.harvestBurstTimer > 0) plot.harvestBurstTimer = Math.max(0, plot.harvestBurstTimer - dt);
    }
    stepGardenerAndParticles(this.gardener, dt);

    this.renderFrame();
    requestAnimationFrame((ts) => this.loop(ts));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__SUNWARD_TERRACES__ = new SunwardTerracesGame();
});
