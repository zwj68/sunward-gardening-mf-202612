/**
 * Botanical HTML5 Canvas renderer for Sunward Terraces:
 * sunlit flagstone sanctuary, 3 raised timber garden beds, wet/dry loam textures,
 * 4-stage recognizable crop silhouettes, companion auras, copper watering can pouring arcs,
 * and seasonal atmosphere (Spring butterflies, Summer sunbeams, Autumn leaves & lanterns).
 */

import { CROP_BY_ID } from './crop-growth-stages-catalog.js';
import { BEDS_CONFIG } from './soil-moisture-fertility-sim.js';

const SEASON_THEMES = {
  spring: {
    stoneTop: '#4c6648',
    stoneBottom: '#354b35',
    paverEdge: 'rgba(255, 248, 224, 0.08)',
    parapetTop: '#887b64',
    parapetFace: '#625645',
    hedges: '#3f7d47',
    hedgeHighlight: '#62b35d',
    timberTop: '#c48341',
    timberFront: '#8c5321',
    timberDark: '#5b3311',
    ambientGlow: null,
  },
  summer: {
    stoneTop: '#5b6c42',
    stoneBottom: '#3c4c2b',
    paverEdge: 'rgba(255, 240, 185, 0.1)',
    parapetTop: '#96815c',
    parapetFace: '#6b583c',
    hedges: '#33753d',
    hedgeHighlight: '#58af53',
    timberTop: '#cc8a44',
    timberFront: '#935722',
    timberDark: '#613612',
    ambientGlow: 'rgba(255, 228, 120, 0.08)',
  },
  autumn: {
    stoneTop: '#6b4d37',
    stoneBottom: '#473021',
    paverEdge: 'rgba(255, 198, 122, 0.1)',
    parapetTop: '#8f6c50',
    parapetFace: '#634733',
    hedges: '#8b4e27',
    hedgeHighlight: '#d17b34',
    timberTop: '#b97435',
    timberFront: '#7d4418',
    timberDark: '#4f280b',
    ambientGlow: 'rgba(255, 164, 72, 0.11)',
  },
};

export function computeBedLayout(width, height, drawerOpen) {
  const effectiveW = drawerOpen ? width - 410 : width;
  const colsPerBed = 3;
  const rowsPerBed = 2;
  const bedGap = drawerOpen ? 16 : 24;
  const padX = drawerOpen ? 11 : 15;
  const padTop = drawerOpen ? 14 : 18;
  const padBottom = drawerOpen ? 24 : 28;
  const plotGap = drawerOpen ? 7 : 10;

  const maxBedW = Math.floor((effectiveW - (drawerOpen ? 44 : 72) - bedGap * 2) / 3);
  const plotSize = Math.max(66, Math.min(118, Math.floor((maxBedW - padX * 2 - plotGap * 2) / colsPerBed)));
  const bedW = padX * 2 + plotSize * colsPerBed + plotGap * (colsPerBed - 1);
  const bedH = padTop + padBottom + plotSize * rowsPerBed + plotGap * (rowsPerBed - 1);

  const totalBedsW = bedW * 3 + bedGap * 2;
  const startX = Math.floor((effectiveW - totalBedsW) / 2);
  const startY = Math.max(150, Math.floor((height - bedH) * 0.59));

  const beds = [];
  const plotRects = [];

  for (let b = 0; b < BEDS_CONFIG.length; b += 1) {
    const bx = startX + b * (bedW + bedGap);
    const by = startY;
    beds.push({ ...BEDS_CONFIG[b], x: bx, y: by, w: bedW, h: bedH });

    for (let r = 0; r < rowsPerBed; r += 1) {
      for (let c = 0; c < colsPerBed; c += 1) {
        const px = bx + padX + c * (plotSize + plotGap);
        const py = by + padTop + r * (plotSize + plotGap);
        plotRects.push({
          bedId: b,
          col: c,
          row: r,
          x: px,
          y: py,
          size: plotSize,
        });
      }
    }
  }

  return { beds, plotRects, effectiveW };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawTerraceBackdrop(ctx, width, height, seasonId, weatherId, timeSec, twilightMode) {
  const theme = SEASON_THEMES[seasonId] ?? SEASON_THEMES.spring;

  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, twilightMode ? '#1b2236' : theme.stoneTop);
  bgGrad.addColorStop(1, twilightMode ? '#141826' : theme.stoneBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Flagstone patio grid lines
  ctx.strokeStyle = theme.paverEdge;
  ctx.lineWidth = 2;
  const tileW = 84;
  const tileH = 54;
  for (let row = 2; row < Math.ceil(height / tileH) + 1; row += 1) {
    const y = row * tileH;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();

    const offset = (row % 2) * (tileW / 2);
    for (let x = offset; x < width; x += tileW) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + tileH);
      ctx.stroke();
    }
  }

  // Upper garden stone parapet wall & lush layered botanical hedgerow
  ctx.fillStyle = twilightMode ? '#1c2b22' : '#295131';
  ctx.fillRect(0, 0, width, 108);

  // Wooden garden trellis panels along upper terrace
  for (let tx = 65; tx < width; tx += 220) {
    ctx.fillStyle = '#5c381a';
    ctx.fillRect(tx, 10, 6, 86);
    ctx.fillRect(tx + 90, 10, 6, 86);
    ctx.strokeStyle = 'rgba(182, 126, 68, 0.55)';
    ctx.lineWidth = 2;
    for (let bar = 18; bar < 84; bar += 18) {
      ctx.beginPath();
      ctx.moveTo(tx, bar);
      ctx.lineTo(tx + 96, bar);
      ctx.stroke();
    }
  }

  for (let i = 0; i * 44 < width + 44; i += 1) {
    const x = i * 44;
    const radius = 28 + (i % 3) * 8;
    const cy = 82 - (i % 2) * 6;
    ctx.fillStyle = theme.hedges;
    ctx.beginPath();
    ctx.arc(x, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.hedgeHighlight;
    ctx.beginPath();
    ctx.arc(x - 7, cy - 8, radius * 0.62, 0, Math.PI * 2);
    ctx.fill();

    // Seasonal hedge blossoms
    if (i % 2 === 0) {
      ctx.fillStyle = seasonId === 'autumn' ? '#ff9f43' : seasonId === 'summer' ? '#ffe066' : '#ffd1e3';
      ctx.beginPath();
      ctx.arc(x - 10, cy - 10, 3.6, 0, Math.PI * 2);
      ctx.arc(x + 8, cy - 3, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Parapet stone wall
  ctx.fillStyle = theme.parapetFace;
  ctx.fillRect(0, 102, width, 28);
  ctx.fillStyle = theme.parapetTop;
  ctx.fillRect(0, 94, width, 11);

  // Decorative stone water basin with lilypad on upper-left terrace
  const basinX = 118;
  const basinY = 126;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(basinX, basinY + 18, 46, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9b9689';
  ctx.beginPath();
  ctx.ellipse(basinX, basinY + 4, 42, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3eb7db';
  ctx.beginPath();
  ctx.ellipse(basinX, basinY + 2, 33, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#53b868';
  ctx.beginPath();
  ctx.ellipse(basinX + 10, basinY + 4, 8, 4.5, 0.2, 0.3, Math.PI * 1.9);
  ctx.lineTo(basinX + 10, basinY + 4);
  ctx.fill();
  ctx.fillStyle = '#ffd0e6';
  ctx.beginPath();
  ctx.arc(basinX + 11, basinY + 2, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(basinX - 7, basinY + 1, 13 + Math.sin(timeSec * 2.1) * 2, 4.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Garden lanterns along parapet posts
  const lanternXs = [265, width * 0.5, width - 265];
  const lanternLit = seasonId === 'autumn' || twilightMode;
  for (const lx of lanternXs) {
    ctx.fillStyle = '#2d2620';
    ctx.fillRect(lx - 4, 58, 8, 46);
    drawRoundedRect(ctx, lx - 12, 46, 24, 24, 5);
    ctx.fillStyle = lanternLit ? '#ffcf61' : '#a8b7a5';
    ctx.fill();
    ctx.strokeStyle = '#251d17';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    if (lanternLit) {
      const glow = ctx.createRadialGradient(lx, 58, 4, lx, 58, 76);
      glow.addColorStop(0, 'rgba(255, 198, 82, 0.42)');
      glow.addColorStop(1, 'rgba(255, 198, 82, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, 58, 76, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Potting bench & terracotta seed pots on upper-right terrace
  const benchX = width - 210;
  const benchY = 112;
  ctx.fillStyle = '#6c421d';
  ctx.fillRect(benchX, benchY + 10, 108, 16);
  ctx.fillStyle = '#a36831';
  ctx.fillRect(benchX - 4, benchY + 4, 116, 9);
  for (const [px, col] of [[benchX + 12, '#cf653b'], [benchX + 36, '#d98c45'], [benchX + 74, '#b8532a']]) {
    ctx.fillStyle = col;
    ctx.fillRect(px, benchY - 12, 16, 16);
    ctx.fillStyle = '#5da95e';
    ctx.beginPath();
    ctx.arc(px + 8, benchY - 14, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sunlit stone garden steps along bottom terrace edge
  const stepX = width * 0.5 - 86;
  const stepY = height - 48;
  ctx.fillStyle = 'rgba(255, 240, 200, 0.09)';
  drawRoundedRect(ctx, stepX, stepY, 172, 22, 6);
  ctx.fill();
  drawRoundedRect(ctx, stepX + 14, stepY + 24, 144, 18, 6);
  ctx.fill();

  if (theme.ambientGlow && !twilightMode) {
    ctx.fillStyle = theme.ambientGlow;
    ctx.fillRect(0, 0, width, height);
  }

  if (weatherId === 'rain') {
    ctx.strokeStyle = 'rgba(155, 226, 255, 0.35)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 42; i += 1) {
      const rx = ((i * 97 + timeSec * 180) % (width + 60)) - 30;
      const ry = ((i * 61 + timeSec * 420) % height);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 8, ry + 18);
      ctx.stroke();
    }
  }
}

function drawRaisedBedFrame(ctx, bed, seasonId) {
  const theme = SEASON_THEMES[seasonId] ?? SEASON_THEMES.spring;
  const { x, y, w, h, name } = bed;

  // Ground drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  drawRoundedRect(ctx, x + 5, y + 10, w, h + 10, 14);
  ctx.fill();

  // Extruded front timber skirt
  ctx.fillStyle = theme.timberDark;
  drawRoundedRect(ctx, x, y + 8, w, h + 6, 13);
  ctx.fill();

  ctx.fillStyle = theme.timberFront;
  drawRoundedRect(ctx, x, y + 4, w, h + 2, 13);
  ctx.fill();

  // Main cedar top rim
  ctx.fillStyle = theme.timberTop;
  drawRoundedRect(ctx, x, y, w, h, 12);
  ctx.fill();

  ctx.strokeStyle = '#47250a';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Inner dark soil pit floor
  ctx.fillStyle = '#29170e';
  drawRoundedRect(ctx, x + 8, y + 9, w - 16, h - 24, 8);
  ctx.fill();

  // Brass corner rivets
  ctx.fillStyle = '#eec167';
  for (const [cx, cy] of [
    [x + 7, y + 7],
    [x + w - 7, y + 7],
    [x + 7, y + h - 7],
    [x + w - 7, y + h - 7],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wooden plaque label along bottom lip
  const plateW = Math.min(w - 28, 178);
  const plateX = x + (w - plateW) / 2;
  const plateY = y + h - 15;
  drawRoundedRect(ctx, plateX, plateY, plateW, 19, 5);
  ctx.fillStyle = '#382112';
  ctx.fill();
  ctx.strokeStyle = '#dfb56b';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#fff1cd';
  ctx.font = '800 10px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.toUpperCase(), x + w / 2, plateY + 10);
}

function drawPlotSoilAndBars(ctx, rect, plot, isSelected, isHovered, timeSec) {
  const { x, y, size } = rect;
  const moistFrac = plot.moisture / 100;

  // Interpolate dry clay-loam (#8e6a4a) to rich watered espresso loam (#382014)
  const r = Math.round(142 - moistFrac * 86);
  const g = Math.round(106 - moistFrac * 74);
  const b = Math.round(74 - moistFrac * 54);

  drawRoundedRect(ctx, x, y, size, size, 8);
  ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
  ctx.fill();

  // Subtle soil texture furrows
  ctx.strokeStyle = moistFrac > 0.55 ? 'rgba(20, 10, 5, 0.45)' : 'rgba(220, 185, 145, 0.25)';
  ctx.lineWidth = 2;
  for (let row = 1; row <= 3; row += 1) {
    const fy = y + (size * row) / 4.2;
    ctx.beginPath();
    ctx.moveTo(x + 9, fy);
    ctx.lineTo(x + size - 9, fy);
    ctx.stroke();
  }

  // Wet loam specular water droplets
  if (plot.moisture >= 58 || plot.wetFlashTimer > 0) {
    ctx.fillStyle = 'rgba(116, 224, 255, 0.65)';
    for (const [dx, dy] of [
      [0.24, 0.28],
      [0.72, 0.24],
      [0.8, 0.72],
    ]) {
      ctx.beginPath();
      ctx.arc(x + size * dx, y + size * dy, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Ripe crop golden shimmer ring
  if (plot.cropId && plot.stage === 4) {
    const pulse = 0.55 + Math.sin(timeSec * 4.5 + plot.id) * 0.25;
    ctx.strokeStyle = `rgba(255, 222, 89, ${pulse})`;
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, x + 3, y + 3, size - 6, size - 6, 7);
    ctx.stroke();
  }

  // Companion aura subtle badge
  if (plot.hasPollinatorAura || plot.hasShadeAura) {
    const tagX = x + size - 16;
    const tagY = y + 12;
    ctx.fillStyle = plot.hasPollinatorAura ? '#8748eb' : '#2d82a8';
    ctx.beginPath();
    ctx.arc(tagX, tagY, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff5cf';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '900 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(plot.hasPollinatorAura ? '+' : 'S', tagX, tagY + 0.5);
  }

  // Bottom inline moisture + fertility bars
  const barW = (size - 16) / 2;
  const barY = y + size - 8;

  ctx.fillStyle = 'rgba(12, 8, 5, 0.72)';
  ctx.fillRect(x + 6, barY, barW, 4);
  ctx.fillRect(x + 10 + barW, barY, barW, 4);

  ctx.fillStyle = plot.moisture < 25 ? '#ff6c52' : '#4cd6ff';
  ctx.fillRect(x + 6, barY, barW * (plot.moisture / 100), 4);

  ctx.fillStyle = '#f2b144';
  ctx.fillRect(x + 10 + barW, barY, barW * (plot.fertility / 100), 4);

  // Selection or hover highlight
  if (isSelected || isHovered) {
    ctx.strokeStyle = isSelected ? '#ffe066' : 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = isSelected ? 3.5 : 2;
    drawRoundedRect(ctx, x - 1, y - 1, size + 2, size + 2, 9);
    ctx.stroke();
  }
}

function drawBotanicalCrop(ctx, rect, plot, timeSec) {
  if (!plot.cropId) return;
  const crop = CROP_BY_ID[plot.cropId];
  if (!crop) return;

  const cx = rect.x + rect.size / 2;
  const cy = rect.y + rect.size * 0.56;
  const s = rect.size / 100;
  const sway = Math.sin(timeSec * 2.2 + plot.id * 0.9) * 2.2 * s;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Stage 0: Freshly tucked seeds & wooden marker peg
  if (plot.stage === 0) {
    ctx.fillStyle = '#53321e';
    ctx.beginPath();
    ctx.ellipse(0, 10 * s, 20 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e7c589';
    for (const [sx, sy] of [[-7, 9], [0, 6], [7, 10]]) {
      ctx.beginPath();
      ctx.ellipse(sx * s, sy * s, 3.5 * s, 2.2 * s, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f2dcb1';
    ctx.strokeStyle = '#332011';
    ctx.lineWidth = 1.6;
    ctx.fillRect(11 * s, -8 * s, 6 * s, 18 * s);
    ctx.strokeRect(11 * s, -8 * s, 6 * s, 18 * s);
    ctx.restore();
    return;
  }

  // Stage 1: Vibrant Twin Sprout
  if (plot.stage === 1) {
    ctx.strokeStyle = '#1b3019';
    ctx.lineWidth = 2.2;
    ctx.fillStyle = '#6ce06b';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(dir * 9 * s + sway * 0.4, -4 * s, 10 * s, 5.5 * s, dir * -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.strokeStyle = '#388e3c';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(0, 12 * s);
    ctx.lineTo(sway * 0.3, -1 * s);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Stage 2..4 Species-specific botanical silhouettes
  ctx.strokeStyle = '#1b2616';
  ctx.lineWidth = 2.2;

  if (crop.id === 'radish') {
    // Lush radish leaf fan
    const leafCount = plot.stage >= 3 ? 5 : 4;
    for (let i = 0; i < leafCount; i += 1) {
      const angle = ((i - (leafCount - 1) / 2) * 0.38) - Math.PI / 2;
      ctx.save();
      ctx.translate(sway * 0.4, 2 * s);
      ctx.rotate(angle + Math.PI / 2);
      ctx.fillStyle = i % 2 === 0 ? '#4ec75d' : '#3ea34b';
      ctx.beginPath();
      ctx.ellipse(0, -17 * s, 7 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    if (plot.stage === 3) {
      ctx.fillStyle = '#fff9df';
      for (const bx of [-8, 8]) {
        ctx.beginPath();
        ctx.arc(bx * s + sway * 0.5, -26 * s, 4 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    if (plot.stage === 4) {
      // Plump ruby-crimson radish root peeking proudly out of the dark loam
      ctx.fillStyle = '#e52b54';
      ctx.beginPath();
      ctx.arc(0, 12 * s, 15 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff5f7';
      ctx.beginPath();
      ctx.arc(0, 22 * s, 5.5 * s, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(-5 * s, 7 * s, 4 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (crop.id === 'strawberry') {
    // Bushy trifoliate leaves
    for (const [lx, ly] of [[-14, 4], [14, 4], [0, -6], [-8, -12], [9, -11]]) {
      ctx.fillStyle = '#43a854';
      ctx.beginPath();
      ctx.arc(lx * s + sway * 0.3, ly * s, 11 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (plot.stage === 3) {
      for (const [fx, fy] of [[-11, -7], [11, -5], [0, -16]]) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(fx * s, fy * s, 5.5 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffd53d';
        ctx.beginPath();
        ctx.arc(fx * s, fy * s, 2.4 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (plot.stage === 4) {
      for (const [bx, by] of [[-12, 6], [12, 5], [0, -4]]) {
        ctx.fillStyle = '#ff3852';
        ctx.beginPath();
        ctx.moveTo(bx * s, (by + 11) * s);
        ctx.quadraticCurveTo((bx - 10) * s, by * s, bx * s, (by - 7) * s);
        ctx.quadraticCurveTo((bx + 10) * s, by * s, bx * s, (by + 11) * s);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffe585';
        ctx.fillRect((bx - 2) * s, by * s, 2 * s, 2 * s);
        ctx.fillRect((bx + 2) * s, (by + 2) * s, 2 * s, 2 * s);
      }
    }
  } else if (crop.id === 'lavender') {
    // Aromatic silver-sage stem tufts
    const stems = [-13, -6, 0, 7, 13];
    for (const sx of stems) {
      ctx.strokeStyle = '#6da683';
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.moveTo(sx * 0.4 * s, 15 * s);
      ctx.lineTo(sx * s + sway, -18 * s);
      ctx.stroke();

      if (plot.stage >= 3) {
        const budColor = plot.stage === 4 ? '#9e5eff' : '#b794f4';
        const budH = plot.stage === 4 ? 17 * s : 9 * s;
        ctx.fillStyle = budColor;
        ctx.strokeStyle = '#25153b';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(sx * s + sway, -19 * s, 4.6 * s, budH * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (crop.id === 'tomato') {
    // Wooden stake behind tomato vine
    ctx.fillStyle = '#996432';
    ctx.fillRect(-3 * s, -32 * s, 6 * s, 50 * s);
    ctx.strokeRect(-3 * s, -32 * s, 6 * s, 50 * s);

    // Lush serrated bush clusters
    for (const [lx, ly, rad] of [[-12, 4, 12], [12, 2, 12], [-9, -12, 11], [10, -14, 11], [0, -20, 12]]) {
      ctx.fillStyle = '#399947';
      ctx.beginPath();
      ctx.arc(lx * s + sway * 0.35, ly * s, rad * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (plot.stage === 3) {
      for (const [fx, fy] of [[-10, -8], [11, -10], [1, -21]]) {
        ctx.fillStyle = '#ffe142';
        ctx.beginPath();
        ctx.arc(fx * s, fy * s, 5 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    if (plot.stage === 4) {
      for (const [tx, ty] of [[-12, 4], [11, 2], [-8, -12], [9, -13]]) {
        ctx.fillStyle = '#ff4a2b';
        ctx.beginPath();
        ctx.arc(tx * s, ty * s, 7.8 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.arc((tx - 2.2) * s, (ty - 2.2) * s, 2.2 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (crop.id === 'sunflower') {
    // Sturdy sunflower stalk + broad heart leaves
    ctx.strokeStyle = '#38873c';
    ctx.lineWidth = 4.5 * s;
    ctx.beginPath();
    ctx.moveTo(0, 18 * s);
    ctx.lineTo(sway * 0.7, -18 * s);
    ctx.stroke();

    ctx.strokeStyle = '#1b2616';
    ctx.lineWidth = 2;
    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#48a84c';
      ctx.beginPath();
      ctx.ellipse(dir * 12 * s, 4 * s, 11 * s, 6 * s, dir * -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (plot.stage === 3) {
      ctx.fillStyle = '#f2c849';
      ctx.beginPath();
      ctx.arc(sway * 0.7, -18 * s, 10 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (plot.stage === 4) {
      const fx = sway * 0.7;
      const fy = -20 * s;
      for (let i = 0; i < 12; i += 1) {
        const ang = (i * Math.PI * 2) / 12;
        ctx.fillStyle = '#ffd530';
        ctx.beginPath();
        ctx.ellipse(fx + Math.cos(ang) * 14 * s, fy + Math.sin(ang) * 14 * s, 6 * s, 3.4 * s, ang, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#573114';
      ctx.beginPath();
      ctx.arc(fx, fy, 9.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (crop.id === 'pumpkin') {
    // Broad trailing pumpkin vine leaves
    for (const [lx, ly, rad] of [[-16, 8, 12], [17, 7, 12], [-10, -10, 11], [12, -10, 11]]) {
      ctx.fillStyle = '#3f9646';
      ctx.beginPath();
      ctx.arc(lx * s, ly * s, rad * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (plot.stage === 3) {
      for (const [fx, fy] of [[-8, -4], [10, 2]]) {
        ctx.fillStyle = '#ffcf40';
        ctx.beginPath();
        ctx.arc(fx * s, fy * s, 6.5 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    if (plot.stage === 4) {
      // Plump ribbed Giant Golden Pumpkin
      ctx.fillStyle = '#eb771c';
      ctx.beginPath();
      ctx.ellipse(-9 * s, 5 * s, 10 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(9 * s, 5 * s, 10 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff982b';
      ctx.beginPath();
      ctx.ellipse(0, 5 * s, 11 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Woody green stem
      ctx.fillStyle = '#487a32';
      ctx.beginPath();
      ctx.roundRect(-3.5 * s, -15 * s, 7 * s, 9 * s, 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawGardenerWithTool(ctx, gardener, targetPlotRect, timeSec, showcasePouring) {
  const gx = gardener.x;
  const gy = gardener.y + Math.sin(gardener.walkPhase) * 1.6;
  const dir = gardener.facing;
  const isWatering = gardener.activeTool === 'watering-can';
  const isPouring = isWatering && (gardener.pourTimer > 0 || showcasePouring);

  ctx.save();
  ctx.translate(gx, gy);
  ctx.scale(1.16, 1.16);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 28, 22, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1b140d';
  ctx.lineWidth = 2.6;

  // Gardener boots
  ctx.fillStyle = '#5c391c';
  drawRoundedRect(ctx, -12, 16, 10, 12, 4);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, 2, 16, 10, 12, 4);
  ctx.fill();
  ctx.stroke();

  // Cream linen shirt + moss-green botanical apron
  ctx.fillStyle = '#f2e8cf';
  drawRoundedRect(ctx, -16, -10, 32, 28, 9);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#45834b';
  drawRoundedRect(ctx, -12, -4, 24, 23, 6);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = '#f6cfa8';
  ctx.beginPath();
  ctx.arc(0, -21, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm eyes
  ctx.fillStyle = '#251a12';
  ctx.beginPath();
  ctx.arc(dir * 4 - 2.5, -20, 2, 0, Math.PI * 2);
  ctx.arc(dir * 4 + 4.5, -20, 2, 0, Math.PI * 2);
  ctx.fill();

  // Woven straw sunhat with forest-green ribbon
  ctx.fillStyle = '#e7c16b';
  ctx.beginPath();
  ctx.ellipse(0, -29, 23, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f0cf7b';
  ctx.beginPath();
  ctx.arc(0, -32, 12, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3d7d47';
  ctx.fillRect(-12, -33, 24, 4);

  // Equipped Tool in Hand (prominently drawn on extended side!)
  ctx.save();
  ctx.translate(dir * 22, -2);
  ctx.scale(dir, 1);

  if (isWatering) {
    // Gleaming burnished Copper Watering Can tilted cleanly
    const tilt = isPouring ? 0.42 : 0.14;
    ctx.rotate(tilt);

    // Brass top & side handle
    ctx.strokeStyle = '#63300d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-4, -8, 12, Math.PI * 0.9, Math.PI * 2.1);
    ctx.stroke();
    ctx.strokeStyle = '#ffd182';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Copper tapered spout
    ctx.fillStyle = '#d97634';
    ctx.strokeStyle = '#211307';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(8, 5);
    ctx.lineTo(27, -10);
    ctx.lineTo(29, -5);
    ctx.lineTo(10, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Flared brass rose sprinkler head
    ctx.fillStyle = '#f4bf62';
    ctx.beginPath();
    ctx.ellipse(29, -8, 4.5, 7, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Copper can main barrel
    const copperGrad = ctx.createLinearGradient(-12, -8, 12, 14);
    copperGrad.addColorStop(0, '#ffbd80');
    copperGrad.addColorStop(0.5, '#de7530');
    copperGrad.addColorStop(1, '#994314');
    ctx.fillStyle = copperGrad;
    drawRoundedRect(ctx, -11, -7, 22, 22, 5);
    ctx.fill();
    ctx.stroke();

    // Sparkling water stream arc & soil splash puddle when pouring!
    if (isPouring) {
      ctx.strokeStyle = '#1888ba';
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(31, -7);
      ctx.quadraticCurveTo(49, 4, 52, 30);
      ctx.stroke();

      ctx.strokeStyle = '#6fe6ff';
      ctx.lineWidth = 3.2;
      for (let sIdx = 0; sIdx < 3; sIdx += 1) {
        const off = sIdx * 3.5;
        ctx.beginPath();
        ctx.moveTo(31, -8 + sIdx * 2);
        ctx.quadraticCurveTo(46 + off, 4, 48 + off + Math.sin(timeSec * 12 + sIdx) * 3, 29);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(150, 240, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(52, 31, 12, 5, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#d9f9ff';
      for (let d = 0; d < 6; d += 1) {
        const phase = (timeSec * 6 + d * 0.35) % 1;
        ctx.beginPath();
        ctx.arc(34 + phase * 20, -4 + phase * phase * 35, 2.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (gardener.activeTool === 'seed-pouch') {
    // Stitched canvas seed pouch + falling seeds
    ctx.fillStyle = '#d6b478';
    drawRoundedRect(ctx, -8, -8, 18, 22, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#53a659';
    ctx.fillRect(-4, -2, 10, 8);
    ctx.fillStyle = '#ffe082';
    ctx.beginPath();
    ctx.arc(14, 6, 3, 0, Math.PI * 2);
    ctx.arc(18, 12, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (gardener.activeTool === 'compost-scoop') {
    // Brass trowel + dark fertile compost
    ctx.fillStyle = '#8b572a';
    drawRoundedRect(ctx, -10, -2, 14, 6, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d9b56c';
    ctx.beginPath();
    ctx.moveTo(4, -5);
    ctx.lineTo(20, 1);
    ctx.lineTo(4, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Woven Wicker Harvest Basket brimming with bright produce!
    ctx.fillStyle = '#cf924a';
    drawRoundedRect(ctx, -12, -4, 26, 18, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff543b';
    ctx.beginPath();
    ctx.arc(-4, -5, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffa62e';
    ctx.beginPath();
    ctx.arc(6, -6, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();

  // Draw live water splash droplets at target plot
  for (const drop of gardener.waterDroplets) {
    const alpha = Math.max(0, drop.life / drop.maxLife);
    ctx.fillStyle = `rgba(116, 231, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(drop.x, drop.y, drop.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSeasonalParticles(ctx, width, height, seasonId, timeSec) {
  if (seasonId === 'spring') {
    // 2 delicate garden butterflies
    for (let i = 0; i < 2; i += 1) {
      const bx = width * (0.28 + i * 0.44) + Math.sin(timeSec * 0.9 + i * 2) * 55;
      const by = 165 + Math.cos(timeSec * 1.4 + i) * 24;
      const wing = 4 + Math.abs(Math.sin(timeSec * 11 + i)) * 6;
      ctx.fillStyle = i === 0 ? '#ffe87c' : '#f4d9ff';
      ctx.beginPath();
      ctx.ellipse(bx - wing * 0.6, by, wing, 5, -0.3, 0, Math.PI * 2);
      ctx.ellipse(bx + wing * 0.6, by, wing, 5, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (seasonId === 'autumn') {
    // Drifting amber & crimson maple leaves
    for (let i = 0; i < 12; i += 1) {
      const lx = ((i * 137 + timeSec * 28) % (width + 40)) - 20;
      const ly = ((i * 89 + timeSec * 22) % height);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(timeSec * 1.2 + i);
      ctx.fillStyle = i % 2 === 0 ? '#eb752a' : '#f4b43f';
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

export function renderGardenScene(ctx, state) {
  const { width, height, plots, calendar, weatherToday, gardener, selectedPlotId, hoveredPlotId, drawerOpen, twilightMode, showcasePouring, timeSec } = state;
  const season = calendar.seasonIndex === 1 ? 'summer' : calendar.seasonIndex === 2 ? 'autumn' : 'spring';

  drawTerraceBackdrop(ctx, width, height, season, weatherToday.id, timeSec, twilightMode);

  const layout = computeBedLayout(width, height, drawerOpen);

  for (const bed of layout.beds) {
    drawRaisedBedFrame(ctx, bed, season);
  }

  let selectedRect = null;
  for (let i = 0; i < layout.plotRects.length; i += 1) {
    const rect = layout.plotRects[i];
    const plot = plots[i];
    const isSelected = plot.id === selectedPlotId;
    const isHovered = plot.id === hoveredPlotId;
    if (isSelected) selectedRect = rect;
    drawPlotSoilAndBars(ctx, rect, plot, isSelected, isHovered, timeSec);
    drawBotanicalCrop(ctx, rect, plot, timeSec);
  }

  drawGardenerWithTool(ctx, gardener, selectedRect, timeSec, showcasePouring);
  drawSeasonalParticles(ctx, layout.effectiveW, height, season, timeSec);

  // Floating gold / harvest / hydration popups with crisp dark pill backdrop
  for (const pop of gardener.floatingPopups) {
    const alpha = Math.min(1, pop.life / 0.6);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '900 15px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textW = ctx.measureText(pop.text).width;
    const pillW = textW + 20;
    const pillH = 26;
    drawRoundedRect(ctx, pop.x - pillW / 2, pop.y - pillH / 2, pillW, pillH, 13);
    ctx.fillStyle = 'rgba(18, 24, 17, 0.9)';
    ctx.fill();
    ctx.strokeStyle = pop.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y + 0.5);
    ctx.restore();
  }

  return layout;
}
