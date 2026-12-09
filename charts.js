/**
 * 90 FPS High-DPI Voltammogram Canvas Plotting Engine, Crosshairs, Zoom/Pan & Readout Sync
 */
// 3. CUSTOM 90 FPS HIGH-DPI CANVAS PLOTTING ENGINE
// =========================================================================
const CHART_SPECS = [
  { mainId: 'canvasGluCv',  popId: 'popCanvasGluCv',  key: 'cvGlu',  color: '#22d3ee', unit: 'µA', yLabel: 'Current (µA)', isDpv: false },
  { mainId: 'canvasCorCv',  popId: 'popCanvasCorCv',  key: 'cvCor',  color: '#fb7185', unit: 'nA', yLabel: 'Current (nA)', isDpv: false },
  { mainId: 'canvasGluDpv', popId: 'popCanvasGluDpv', key: 'dpvGlu', color: '#38bdf8', unit: 'µA', yLabel: 'ΔI (µA)',      isDpv: true  },
  { mainId: 'canvasCorDpv', popId: 'popCanvasCorDpv', key: 'dpvCor', color: '#f43f5e', unit: 'nA', yLabel: 'ΔI (nA)',      isDpv: true  },
];

function fitCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 10 || rect.height < 10) return null;
  const w = Math.floor(rect.width * dpr);
  const h = Math.floor(rect.height * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return { W: rect.width, H: rect.height, dpr };
}

function getSeriesBounds(activeSeries, visibleGhosts, key) {
  let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
  const scan = (s) => {
    if (!s || !s.e.length) return;
    for (let i = 0; i < s.e.length; i++) {
      if (s.e[i] < xMin) xMin = s.e[i];
      if (s.e[i] > xMax) xMax = s.e[i];
      if (s.y[i] < yMin) yMin = s.y[i];
      if (s.y[i] > yMax) yMax = s.y[i];
    }
  };
  scan(activeSeries);
  visibleGhosts.forEach(g => scan(g[key]));

  if (!isFinite(xMin)) { xMin = -0.4; xMax = 0.6; yMin = -1; yMax = 1; }
  const xSpan = xMax - xMin || 0.2;
  const ySpan = yMax - yMin || 1.0;
  return {
    xMin: xMin - xSpan * 0.04,
    xMax: xMax + xSpan * 0.04,
    yMin: yMin - ySpan * 0.14,
    yMax: yMax + ySpan * 0.18,
  };
}

function drawVoltammogram(canvasId, spec, activeRun, ghosts, progress, nowMs) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const dims = fitCanvas(canvas);
  if (!dims) return;

  const { W, H, dpr } = dims;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(dpr, dpr);

  const isLight = document.body.classList.contains('theme-light');
  ctx.fillStyle = isLight ? '#ffffff' : '#060b16';
  ctx.fillRect(0, 0, W, H);

  const padL = 54, padR = 16, padT = 14, padB = 34;
  const pw = Math.max(40, W - padL - padR);
  const ph = Math.max(40, H - padT - padB);

  const activeSeries = activeRun ? activeRun[spec.key] : null;
  const visibleGhosts = ghosts.filter(g => !hiddenGhostIds.has(g.id));
  const baseB = getSeriesBounds(activeSeries, visibleGhosts, spec.key);
  chartBaseBounds[spec.key] = baseB;
  const vp = chartViewports[spec.key];
  const b = vp || baseB;

  const mx = v => padL + ((v - b.xMin) / (b.xMax - b.xMin || 1)) * pw;
  const my = v => padT + ph - ((v - b.yMin) / (b.yMax - b.yMin || 1)) * ph;

  // Gridlines
  ctx.strokeStyle = isLight ? 'rgba(148, 163, 184, 0.35)' : 'rgba(45, 67, 101, 0.35)';
  ctx.lineWidth = 1;
  ctx.font = '10px monospace';
  ctx.fillStyle = isLight ? '#475569' : '#8fa3bf';

  for (let i = 0; i <= 5; i++) {
    const xv = b.xMin + (i / 5) * (b.xMax - b.xMin);
    const px = mx(xv);
    ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, padT + ph); ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillText(xv.toFixed(2), px, padT + ph + 13);
  }
  for (let i = 0; i <= 4; i++) {
    const yv = b.yMin + (i / 4) * (b.yMax - b.yMin);
    const py = my(yv);
    ctx.beginPath(); ctx.moveTo(padL, py); ctx.lineTo(padL + pw, py); ctx.stroke();
    ctx.textAlign = 'right';
    ctx.fillText(yv.toFixed(Math.abs(yv) >= 100 ? 0 : 1), padL - 6, py + 3.5);
  }

  // Zero axes
  ctx.save();
  ctx.strokeStyle = isLight ? 'rgba(71, 85, 105, 0.32)' : 'rgba(148, 163, 184, 0.22)';
  ctx.setLineDash([4, 4]);
  if (b.yMin < 0 && b.yMax > 0) {
    const zy = my(0); ctx.beginPath(); ctx.moveTo(padL, zy); ctx.lineTo(padL + pw, zy); ctx.stroke();
  }
  if (b.xMin < 0 && b.xMax > 0) {
    const zx = mx(0); ctx.beginPath(); ctx.moveTo(zx, padT); ctx.lineTo(zx, padT + ph); ctx.stroke();
  }
  ctx.restore();

  // Axis labels
  ctx.fillStyle = isLight ? '#334155' : '#94a3b8';
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Potential vs. RE (V)', padL + pw / 2, H - 5);
  ctx.save();
  ctx.translate(13, padT + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(spec.yLabel, 0, 0);
  ctx.restore();

  // Frame
  ctx.strokeStyle = isLight ? 'rgba(100, 116, 139, 0.7)' : 'rgba(71, 85, 105, 0.6)';
  ctx.strokeRect(padL, padT, pw, ph);

  // Clip plotting region
  ctx.save();
  ctx.beginPath();
  ctx.rect(padL, padT, pw, ph);
  ctx.clip();

  // 1. Draw up to 5 Previous-Run Dashed Ghost Traces
  visibleGhosts.forEach((g, idx) => {
    const gs = g[spec.key];
    if (!gs || gs.e.length < 2) return;
    const color = GHOST_COLORS[idx % GHOST_COLORS.length];
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = Math.max(0.28, 0.62 - idx * 0.08);
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    for (let i = 0; i < gs.e.length; i++) {
      const px = mx(gs.e[i]), py = my(gs.y[i]);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  });

  // 2. Draw Active Sweep Curve Point-by-Point with Sub-Frame Interpolation
  if (activeSeries && activeSeries.e.length > 1) {
    const total = activeSeries.e.length;
    const clampedProgress = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
    const exactIdx = clampedProgress * (total - 1);
    const fullIdx = Math.max(0, Math.min(total - 1, Math.floor(exactIdx)));
    const frac = exactIdx - fullIdx;

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (let i = 1; i <= fullIdx; i++) {
      const isClip = activeSeries.clippedArr[i] || activeSeries.clippedArr[i - 1];
      ctx.beginPath();
      ctx.moveTo(mx(activeSeries.e[i - 1]), my(activeSeries.y[i - 1]));
      ctx.lineTo(mx(activeSeries.e[i]), my(activeSeries.y[i]));
      ctx.strokeStyle = isClip ? '#ff2a55' : spec.color;
      ctx.lineWidth = isClip ? 3.2 : 2.3;
      if (isClip) {
        ctx.shadowColor = 'rgba(255, 42, 85, 0.9)';
        ctx.shadowBlur = 9;
      } else {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
      }
      ctx.stroke();
    }

    // Smooth fractional head segment for silky 90 FPS motion
    let hx = mx(activeSeries.e[fullIdx]);
    let hy = my(activeSeries.y[fullIdx]);
    if (fullIdx < total - 1 && frac > 0) {
      const nx = activeSeries.e[fullIdx] + (activeSeries.e[fullIdx + 1] - activeSeries.e[fullIdx]) * frac;
      const ny = activeSeries.y[fullIdx] + (activeSeries.y[fullIdx + 1] - activeSeries.y[fullIdx]) * frac;
      const nPx = mx(nx), nPy = my(ny);
      const isClip = activeSeries.clippedArr[fullIdx] || activeSeries.clippedArr[fullIdx + 1];
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(nPx, nPy);
      ctx.strokeStyle = isClip ? '#ff2a55' : spec.color;
      ctx.lineWidth = isClip ? 3.2 : 2.3;
      ctx.stroke();
      hx = nPx; hy = nPy;
    }

    // 2b. Optional Deconvolved Analyte, Interferent & Background Curves
    if (state.showDeconv && Array.isArray(activeSeries.yAn) && activeSeries.yAn.length === total) {
      const drawSubTrace = (arr, color, dash) => {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.65;
        ctx.globalAlpha = 0.88;
        ctx.setLineDash(dash);
        ctx.beginPath();
        for (let i = 0; i <= fullIdx; i++) {
          const px = mx(activeSeries.e[i]), py = my(arr[i]);
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      };
      drawSubTrace(activeSeries.yAn, '#22c55e', [5, 4]);
      const hasInt = activeSeries.yInt.some(v => Math.abs(v) > 1e-6);
      if (hasInt) drawSubTrace(activeSeries.yInt, '#fbbf24', [3, 3]);
      if (Array.isArray(activeSeries.yBg) && activeSeries.yBg.length === total) {
        drawSubTrace(activeSeries.yBg, '#94a3b8', [2, 3]);
      }
    }

    // 3. Glowing Pulsing Sweep-Head Dot while sweeping
    const safeNow = Number.isFinite(nowMs) ? nowMs : performance.now();
    const pulseR = 6 + 3 * Math.sin(safeNow * 0.018);
    if (clampedProgress < 1 && Number.isFinite(hx) && Number.isFinite(hy) && Number.isFinite(pulseR)) {
      const headColor = activeSeries.clippedArr[fullIdx] ? '#ff2a55' : spec.color;
      const grad = ctx.createRadialGradient(hx, hy, 1, hx, hy, pulseR * 2.2);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, headColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(hx, hy, pulseR * 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(hx, hy, 3.4, 0, Math.PI * 2); ctx.fill();
    }

    // 4. DPV Peak Marker once Sweep Finishes
    if (spec.isDpv && clampedProgress >= 1) {
      const pkX = mx(activeSeries.ep), pkY = my(activeSeries.ip);
      ctx.save();
      ctx.strokeStyle = isLight ? 'rgba(180, 83, 9, 0.55)' : 'rgba(250, 204, 21, 0.45)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(pkX, pkY); ctx.lineTo(pkX, padT + ph); ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.shadowColor = isLight ? 'rgba(217, 119, 6, 0.45)' : 'rgba(250, 204, 21, 0.95)';
      ctx.shadowBlur = isLight ? 4 : 10;
      ctx.fillStyle = isLight ? '#d97706' : '#facc15';
      ctx.beginPath(); ctx.arc(pkX, pkY, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = isLight ? '#ffffff' : '#060a13'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.restore();

      const lbl = `Ep=${activeSeries.ep.toFixed(3)}V | Ip=${activeSeries.ip.toFixed(spec.unit === 'nA' ? 1 : 2)}${spec.unit}`;
      ctx.font = 'bold 10px monospace';
      const tw = ctx.measureText(lbl).width + 12;
      let bx = pkX + 9;
      if (bx + tw > padL + pw - 4) bx = pkX - tw - 9;
      const by = Math.max(padT + 5, Math.min(padT + ph - 24, pkY - 11));
      ctx.fillStyle = isLight ? 'rgba(255, 251, 235, 0.95)' : 'rgba(10, 17, 32, 0.92)';
      ctx.strokeStyle = isLight ? 'rgba(217, 119, 6, 0.75)' : 'rgba(250, 204, 21, 0.75)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.rect(bx, by, tw, 19);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = isLight ? '#92400e' : '#fef08a';
      ctx.textAlign = 'left';
      ctx.fillText(lbl, bx + 6, by + 13);
    }
  }
  ctx.restore(); // end plot clip

  // Zoomed indicator badge
  if (vp) {
    const zFactor = ((baseB.xMax - baseB.xMin) / Math.max(1e-6, vp.xMax - vp.xMin)).toFixed(1);
    const zTxt = `ZOOM ${zFactor}x (Dbl-Click Reset)`;
    ctx.save();
    ctx.font = 'bold 9.5px monospace';
    const zw = ctx.measureText(zTxt).width + 10;
    ctx.fillStyle = isLight ? 'rgba(224, 242, 254, 0.94)' : 'rgba(8, 51, 68, 0.88)';
    ctx.strokeStyle = isLight ? 'rgba(2, 132, 199, 0.65)' : 'rgba(34, 211, 238, 0.65)';
    ctx.lineWidth = 1;
    ctx.fillRect(padL + pw - zw - 6, padT + 6, zw, 16);
    ctx.strokeRect(padL + pw - zw - 6, padT + 6, zw, 16);
    ctx.fillStyle = isLight ? '#0369a1' : '#a5f3fc';
    ctx.textAlign = 'left';
    ctx.fillText(zTxt, padL + pw - zw - 1, padT + 17);
    ctx.restore();
  }

  // 5. Interactive Hover Crosshair & Multi-Layer Readout Tooltip
  if (
    chartHover.active &&
    !chartDrag.active &&
    chartHover.canvasId === canvasId &&
    chartHover.x >= padL && chartHover.x <= padL + pw &&
    chartHover.y >= padT && chartHover.y <= padT + ph &&
    activeSeries && activeSeries.e.length > 0
  ) {
    const maxVis = Math.max(0, Math.min(activeSeries.e.length - 1, Math.floor(Math.max(0, Math.min(1, progress)) * (activeSeries.e.length - 1))));
    let bestIdx = 0, bestDist = Infinity;
    for (let i = 0; i <= maxVis; i++) {
      const dx = mx(activeSeries.e[i]) - chartHover.x;
      const dy = my(activeSeries.y[i]) - chartHover.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDist) { bestDist = d2; bestIdx = i; }
    }

    const snapE = activeSeries.e[bestIdx];
    const snapY = activeSeries.y[bestIdx];
    const px = mx(snapE);
    const py = my(snapY);

    ctx.save();
    ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.35)' : 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, padT + ph); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(padL, py); ctx.lineTo(padL + pw, py); ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = spec.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    const dec = spec.unit === 'nA' ? 1 : 2;
    const lines = [`E: ${snapE.toFixed(3)} V | ${spec.isDpv ? 'ΔI' : 'I'}: ${snapY.toFixed(dec)} ${spec.unit}`];
    if (state.showDeconv && Array.isArray(activeSeries.yAn) && activeSeries.yAn.length > bestIdx) {
      const bgTxt = (Array.isArray(activeSeries.yBg) && activeSeries.yBg.length > bestIdx) ? ` | Bg: ${activeSeries.yBg[bestIdx].toFixed(dec)}` : '';
      lines.push(`An: ${activeSeries.yAn[bestIdx].toFixed(dec)} | Int: ${activeSeries.yInt[bestIdx].toFixed(dec)}${bgTxt} ${spec.unit}`);
    }
    if (visibleGhosts.length > 0) {
      const g0 = visibleGhosts[0][spec.key];
      if (g0 && g0.e.length > 0) {
        let gi = 0, gd = Infinity;
        for (let j = 0; j < g0.e.length; j++) {
          const dist = Math.hypot(mx(g0.e[j]) - px, my(g0.y[j]) - py);
          if (dist < gd) { gd = dist; gi = j; }
        }
        lines.push(`Run -1: ${g0.y[gi].toFixed(dec)} ${spec.unit}`);
      }
    }

    ctx.font = 'bold 10px monospace';
    const boxW = Math.max(...lines.map(l => ctx.measureText(l).width)) + 14;
    const boxH = lines.length * 14 + 8;
    let tx = px + 11;
    if (tx + boxW > W - 6) tx = px - boxW - 11;
    tx = Math.max(padL + 2, tx);
    let ty = Math.max(padT + 4, Math.min(padT + ph - boxH - 4, py - boxH / 2));

    ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.96)' : 'rgba(6, 11, 22, 0.94)';
    ctx.strokeStyle = isLight ? 'rgba(2, 132, 199, 0.75)' : 'rgba(56, 189, 248, 0.75)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.rect(tx, ty, boxW, boxH);
    ctx.fill(); ctx.stroke();

    ctx.textAlign = 'left';
    lines.forEach((l, li) => {
      ctx.fillStyle = isLight
        ? (li === 0 ? '#0f172a' : (li === 1 && state.showDeconv ? '#15803d' : '#475569'))
        : (li === 0 ? '#f8fafc' : (li === 1 && state.showDeconv ? '#86efac' : '#cbd5e1'));
      ctx.fillText(l, tx + 7, ty + 14 + li * 14);
    });
    ctx.restore();
  }
  ctx.restore();
}

// =========================================================================
// 4. MASTER 90 FPS ANIMATION LOOP & TELEMETRY SYNC
// =========================================================================
function masterLoop(now) {
  const dt = Math.max(0, Math.min(50, now - anim.lastFrameTime));
  anim.lastFrameTime = now;

  // Measure real FPS smoothly
  anim.fpsFrames++;
  if (now - anim.fpsLastSample >= 450) {
    const rawFps = Math.round((anim.fpsFrames * 1000) / (now - anim.fpsLastSample));
    anim.measuredFps = Math.max(30, rawFps);
    document.getElementById('fpsMeterText').textContent = `${anim.measuredFps} FPS`;
    anim.fpsFrames = 0;
    anim.fpsLastSample = now;
  }

  if (anim.running && !anim.paused) {
    anim.progress = Math.max(0, Math.min(1, anim.progress + dt / anim.durationMs));
    updateSweepReadouts(anim.progress);
    renderChartsFrame(anim.progress, now);
    chartHover.needsRedraw = false;

    if (anim.progress >= 1) {
      anim.running = false;
      finalizeRunUI();
    }
  } else if (chartHover.needsRedraw) {
    renderChartsFrame(anim.progress, now);
    chartHover.needsRedraw = false;
  }
  // Keep Curve Zone Spotlight pulsing smoothly at 90 FPS when open
  if (document.getElementById('zoneSpotlightModal').classList.contains('open')) {
    drawZoneSpotlightCanvas(now);
  }
  requestAnimationFrame(masterLoop);
}

function formatOhmsCompact(val) {
  const v = Math.abs(val);
  if (v >= 1e6) return `${(val / 1e6).toFixed(2)}MΩ`;
  if (v >= 1e3) return `${(val / 1e3).toFixed(1)}kΩ`;
  return `${Math.round(val)}Ω`;
}

function getEisBounds(activeRun, visibleGhosts, isBode) {
  let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
  const scanSeries = s => {
    if (!s || !s.zReal || !s.zReal.length) return;
    if (isBode) {
      for (let i = 0; i < s.logF.length; i++) {
        const lx = s.logF[i];
        const ly = Math.log10(Math.max(1, s.zMag[i]));
        if (lx < xMin) xMin = lx;
        if (lx > xMax) xMax = lx;
        if (ly < yMin) yMin = ly;
        if (ly > yMax) yMax = ly;
      }
    } else {
      for (let i = 0; i < s.zReal.length; i++) {
        const xr = s.zReal[i];
        const yi = s.zImagNeg[i];
        if (xr < xMin) xMin = xr;
        if (xr > xMax) xMax = xr;
        if (yi < yMin) yMin = yi;
        if (yi > yMax) yMax = yi;
      }
    }
  };
  if (activeRun) {
    scanSeries(activeRun.eisGlu);
    scanSeries(activeRun.eisCor);
  }
  visibleGhosts.forEach(g => {
    scanSeries(g.eisGlu);
    scanSeries(g.eisCor);
  });

  if (!isFinite(xMin)) {
    return isBode
      ? { xMin: -1, xMax: 5, yMin: 2, yMax: 5 }
      : { xMin: 0, xMax: 10000, yMin: 0, yMax: 5000 };
  }
  const xSpan = xMax - xMin || 1;
  const ySpan = yMax - yMin || 1;
  return isBode
    ? { xMin: xMin - xSpan * 0.03, xMax: xMax + xSpan * 0.03, yMin: yMin - ySpan * 0.12, yMax: yMax + ySpan * 0.14 }
    : { xMin: Math.max(0, xMin - xSpan * 0.05), xMax: xMax + xSpan * 0.08, yMin: Math.min(0, yMin - ySpan * 0.08), yMax: yMax + ySpan * 0.18 };
}

function drawEisTraceAndHead(ctx, arrX, arrY, clippedArr, mx, my, progress, color, nowMs, pwClip) {
  const total = arrX.length;
  if (!total) return;
  const clampedP = Math.max(0, Math.min(1, progress));
  const fPos = clampedP * (total - 1);
  const fullIdx = Math.floor(fPos);
  const frac = fPos - fullIdx;

  for (let i = 1; i <= fullIdx; i++) {
    const isClip = clippedArr && (clippedArr[i] || clippedArr[i - 1]);
    ctx.beginPath();
    ctx.moveTo(mx(arrX[i - 1]), my(arrY[i - 1]));
    ctx.lineTo(mx(arrX[i]), my(arrY[i]));
    ctx.strokeStyle = isClip ? '#ff2a55' : color;
    ctx.lineWidth = isClip ? 3.2 : 2.3;
    ctx.stroke();
  }

  let hx = mx(arrX[fullIdx]), hy = my(arrY[fullIdx]);
  if (frac > 0 && fullIdx + 1 < total) {
    const nx = arrX[fullIdx] + (arrX[fullIdx + 1] - arrX[fullIdx]) * frac;
    const ny = arrY[fullIdx] + (arrY[fullIdx + 1] - arrY[fullIdx]) * frac;
    hx = mx(nx); hy = my(ny);
    ctx.beginPath();
    ctx.moveTo(mx(arrX[fullIdx]), my(arrY[fullIdx]));
    ctx.lineTo(hx, hy);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.3;
    ctx.stroke();
  }

  const safeNow = Number.isFinite(nowMs) ? nowMs : performance.now();
  const pulseR = 5.5 + 2.5 * Math.sin(safeNow * 0.018);
  if (clampedP < 1 && Number.isFinite(hx) && Number.isFinite(hy)) {
    const grad = ctx.createRadialGradient(hx, hy, 1, hx, hy, pulseR * 2.1);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(hx, hy, pulseR * 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(hx, hy, 3.0, 0, Math.PI * 2); ctx.fill();
  } else if (clampedP >= 1 && pwClip) {
    // subtle terminal frequency dots
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(mx(arrX[total - 1]), my(arrY[total - 1]), 3.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawEisNyquist(canvasId, activeRun, ghosts, progress, nowMs) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const dims = fitCanvas(canvas);
  if (!dims) return;

  const { W, H, dpr } = dims;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(dpr, dpr);

  const isLight = document.body.classList.contains('theme-light');
  ctx.fillStyle = isLight ? '#ffffff' : '#060b16';
  ctx.fillRect(0, 0, W, H);

  const padL = 54, padR = 16, padT = 14, padB = 34;
  const pw = Math.max(40, W - padL - padR);
  const ph = Math.max(40, H - padT - padB);

  const visibleGhosts = ghosts.filter(g => !hiddenGhostIds.has(g.id));
  const baseB = getEisBounds(activeRun, visibleGhosts, false);
  chartBaseBounds.eisNyq = baseB;
  const vp = chartViewports.eisNyq;
  const b = vp || baseB;

  const mx = v => padL + ((v - b.xMin) / (b.xMax - b.xMin || 1)) * pw;
  const my = v => padT + ph - ((v - b.yMin) / (b.yMax - b.yMin || 1)) * ph;

  ctx.strokeStyle = isLight ? 'rgba(148, 163, 184, 0.35)' : 'rgba(45, 67, 101, 0.35)';
  ctx.lineWidth = 1;
  ctx.font = '10px monospace';
  ctx.fillStyle = isLight ? '#475569' : '#8fa3bf';

  for (let i = 0; i <= 5; i++) {
    const xv = b.xMin + (i / 5) * (b.xMax - b.xMin);
    const px = mx(xv);
    ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, padT + ph); ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillText(formatOhmsCompact(xv), px, padT + ph + 13);
  }
  for (let i = 0; i <= 4; i++) {
    const yv = b.yMin + (i / 4) * (b.yMax - b.yMin);
    const py = my(yv);
    ctx.beginPath(); ctx.moveTo(padL, py); ctx.lineTo(padL + pw, py); ctx.stroke();
    ctx.textAlign = 'right'; ctx.fillText(formatOhmsCompact(yv), padL - 5, py + 3.5);
  }

  ctx.fillStyle = isLight ? '#334155' : '#94a3b8';
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText("Real Impedance Z' (Ω)", padL + pw / 2, H - 5);
  ctx.save();
  ctx.translate(13, padT + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("-Z'' (Ω)", 0, 0);
  ctx.restore();

  ctx.strokeStyle = isLight ? 'rgba(100, 116, 139, 0.7)' : 'rgba(71, 85, 105, 0.6)';
  ctx.strokeRect(padL, padT, pw, ph);

  ctx.save();
  ctx.beginPath(); ctx.rect(padL, padT, pw, ph); ctx.clip();

  visibleGhosts.forEach((g, idx) => {
    const gc = GHOST_COLORS[ghosts.indexOf(g) % GHOST_COLORS.length] || GHOST_COLORS[idx % GHOST_COLORS.length];
    [g.eisGlu, g.eisCor].forEach(gs => {
      if (!gs || !gs.zReal || gs.zReal.length < 2) return;
      ctx.save();
      ctx.strokeStyle = gc;
      ctx.lineWidth = 1.25;
      ctx.globalAlpha = 0.45;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      for (let i = 0; i < gs.zReal.length; i++) {
        const px = mx(gs.zReal[i]), py = my(gs.zImagNeg[i]);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    });
  });

  const eGlu = activeRun && activeRun.eisGlu;
  const eCor = activeRun && activeRun.eisCor;
  if (eGlu && eGlu.zReal.length) drawEisTraceAndHead(ctx, eGlu.zReal, eGlu.zImagNeg, eGlu.clippedArr, mx, my, progress, '#22d3ee', nowMs, true);
  if (eCor && eCor.zReal.length) drawEisTraceAndHead(ctx, eCor.zReal, eCor.zImagNeg, eCor.clippedArr, mx, my, progress, '#fb7185', nowMs, true);
  ctx.restore();

  // Channel Legend Pill Top-Right
  ctx.save();
  ctx.font = 'bold 9.5px monospace';
  const lTxt = '— WE1 Glu  |  — WE2 Cor';
  const lw = ctx.measureText(lTxt).width + 12;
  const lx = padL + 8, ly = padT + 7;
  ctx.fillStyle = isLight ? 'rgba(255,255,255,0.9)' : 'rgba(6,11,22,0.85)';
  ctx.strokeStyle = isLight ? 'rgba(148,163,184,0.6)' : 'rgba(51,65,85,0.75)';
  ctx.fillRect(lx, ly, lw, 16);
  ctx.strokeRect(lx, ly, lw, 16);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#22d3ee'; ctx.fillText('— WE1 Glu', lx + 6, ly + 11.5);
  ctx.fillStyle = isLight ? '#64748b' : '#475569'; ctx.fillText('|', lx + 62, ly + 11.5);
  ctx.fillStyle = '#fb7185'; ctx.fillText('— WE2 Cor', lx + 72, ly + 11.5);
  ctx.restore();

  // Hover Crosshair
  if (
    chartHover.active && !chartDrag.active && chartHover.canvasId === canvasId &&
    chartHover.x >= padL && chartHover.x <= padL + pw && chartHover.y >= padT && chartHover.y <= padT + ph &&
    (eGlu || eCor)
  ) {
    let best = null, bestDist = Infinity;
    [['WE1 Glu', '#22d3ee', eGlu], ['WE2 Cor', '#fb7185', eCor]].forEach(([lbl, col, s]) => {
      if (!s || !s.zReal.length) return;
      const maxVis = Math.max(0, Math.min(s.zReal.length - 1, Math.floor(Math.max(0, Math.min(1, progress)) * (s.zReal.length - 1))));
      for (let i = 0; i <= maxVis; i++) {
        const d2 = Math.pow(mx(s.zReal[i]) - chartHover.x, 2) + Math.pow(my(s.zImagNeg[i]) - chartHover.y, 2);
        if (d2 < bestDist) { bestDist = d2; best = { lbl, col, s, i }; }
      }
    });
    if (best) {
      const { lbl, col, s, i } = best;
      const px = mx(s.zReal[i]), py = my(s.zImagNeg[i]);
      ctx.save();
      ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.35)' : 'rgba(226, 232, 240, 0.35)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, padT + ph); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(padL, py); ctx.lineTo(padL + pw, py); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = col; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      const f = s.freqHz[i];
      const fStr = f >= 1000 ? `${(f / 1000).toFixed(2)} kHz` : `${f.toFixed(f < 10 ? 2 : 1)} Hz`;
      const lines = [
        `${lbl} @ ${fStr}`,
        `Z': ${formatOhmsCompact(s.zReal[i])} | -Z'': ${formatOhmsCompact(s.zImagNeg[i])}`,
        `|Z|: ${formatOhmsCompact(s.zMag[i])} | -θ: ${s.phaseNegDeg[i].toFixed(1)}°`
      ];
      ctx.font = 'bold 10px monospace';
      const boxW = Math.max(...lines.map(l => ctx.measureText(l).width)) + 14;
      const boxH = lines.length * 14 + 8;
      let tx = px + 11;
      if (tx + boxW > W - 6) tx = px - boxW - 11;
      tx = Math.max(padL + 2, tx);
      const ty = Math.max(padT + 4, Math.min(padT + ph - boxH - 4, py - boxH / 2));
      ctx.fillStyle = isLight ? 'rgba(255,255,255,0.96)' : 'rgba(6,11,22,0.94)';
      ctx.strokeStyle = col; ctx.lineWidth = 1.1;
      ctx.fillRect(tx, ty, boxW, boxH); ctx.strokeRect(tx, ty, boxW, boxH);
      ctx.textAlign = 'left';
      lines.forEach((l, li) => {
        ctx.fillStyle = isLight ? (li === 0 ? '#0f172a' : '#334155') : (li === 0 ? '#f8fafc' : '#cbd5e1');
        ctx.fillText(l, tx + 7, ty + 14 + li * 14);
      });
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawEisBode(canvasId, activeRun, ghosts, progress, nowMs) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const dims = fitCanvas(canvas);
  if (!dims) return;

  const { W, H, dpr } = dims;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(dpr, dpr);

  const isLight = document.body.classList.contains('theme-light');
  ctx.fillStyle = isLight ? '#ffffff' : '#060b16';
  ctx.fillRect(0, 0, W, H);

  const padL = 54, padR = 42, padT = 14, padB = 34;
  const pw = Math.max(40, W - padL - padR);
  const ph = Math.max(40, H - padT - padB);

  const visibleGhosts = ghosts.filter(g => !hiddenGhostIds.has(g.id));
  const baseB = getEisBounds(activeRun, visibleGhosts, true);
  chartBaseBounds.eisBode = baseB;
  const vp = chartViewports.eisBode;
  const b = vp || baseB;

  const mx = v => padL + ((v - b.xMin) / (b.xMax - b.xMin || 1)) * pw;
  const myZ = v => padT + ph - ((v - b.yMin) / (b.yMax - b.yMin || 1)) * ph;
  const myPhase = pDeg => padT + ph - (Math.max(0, Math.min(90, pDeg)) / 90.0) * ph;

  ctx.strokeStyle = isLight ? 'rgba(148, 163, 184, 0.35)' : 'rgba(45, 67, 101, 0.35)';
  ctx.lineWidth = 1;
  ctx.font = '10px monospace';

  for (let i = 0; i <= 5; i++) {
    const lx = b.xMin + (i / 5) * (b.xMax - b.xMin);
    const px = mx(lx);
    ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, padT + ph); ctx.stroke();
    const fVal = Math.pow(10, lx);
    const fTxt = fVal >= 1000 ? `${(fVal / 1000).toFixed(0)}k` : (fVal >= 1 ? `${fVal.toFixed(0)}` : `${fVal.toFixed(1)}`);
    ctx.fillStyle = isLight ? '#475569' : '#8fa3bf';
    ctx.textAlign = 'center'; ctx.fillText(fTxt, px, padT + ph + 13);
  }
  for (let i = 0; i <= 4; i++) {
    const ly = b.yMin + (i / 4) * (b.yMax - b.yMin);
    const py = myZ(ly);
    ctx.beginPath(); ctx.moveTo(padL, py); ctx.lineTo(padL + pw, py); ctx.stroke();
    ctx.fillStyle = isLight ? '#475569' : '#8fa3bf';
    ctx.textAlign = 'right'; ctx.fillText(formatOhmsCompact(Math.pow(10, ly)), padL - 5, py + 3.5);
    const pTick = (i / 4) * 90;
    ctx.fillStyle = isLight ? '#6d28d9' : '#c4b5fd';
    ctx.textAlign = 'left'; ctx.fillText(`${Math.round(pTick)}°`, padL + pw + 5, myPhase(pTick) + 3.5);
  }

  ctx.fillStyle = isLight ? '#334155' : '#94a3b8';
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Frequency (Hz, log scale)', padL + pw / 2, H - 5);
  ctx.save(); ctx.translate(13, padT + ph / 2); ctx.rotate(-Math.PI / 2); ctx.fillText('|Z| (Ω)', 0, 0); ctx.restore();
  ctx.save(); ctx.translate(W - 8, padT + ph / 2); ctx.rotate(Math.PI / 2); ctx.fillStyle = isLight ? '#6d28d9' : '#c4b5fd'; ctx.fillText('-Phase (°)', 0, 0); ctx.restore();

  ctx.strokeStyle = isLight ? 'rgba(100, 116, 139, 0.7)' : 'rgba(71, 85, 105, 0.6)';
  ctx.strokeRect(padL, padT, pw, ph);

  ctx.save();
  ctx.beginPath(); ctx.rect(padL, padT, pw, ph); ctx.clip();

  const drawPhaseCurve = (s, color) => {
    if (!s || !s.logF.length) return;
    const maxVis = Math.max(0, Math.min(s.logF.length - 1, Math.floor(Math.max(0, Math.min(1, progress)) * (s.logF.length - 1))));
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    for (let i = 0; i <= maxVis; i++) {
      const px = mx(s.logF[i]), py = myPhase(s.phaseNegDeg[i]);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  };

  const eGlu = activeRun && activeRun.eisGlu;
  const eCor = activeRun && activeRun.eisCor;
  if (eGlu && eGlu.logF.length) {
    drawEisTraceAndHead(ctx, eGlu.logF, eGlu.zMag.map(z => Math.log10(Math.max(1, z))), eGlu.clippedArr, mx, myZ, progress, '#22d3ee', nowMs, false);
    drawPhaseCurve(eGlu, '#22d3ee');
  }
  if (eCor && eCor.logF.length) {
    drawEisTraceAndHead(ctx, eCor.logF, eCor.zMag.map(z => Math.log10(Math.max(1, z))), eCor.clippedArr, mx, myZ, progress, '#fb7185', nowMs, false);
    drawPhaseCurve(eCor, '#fb7185');
  }
  ctx.restore();

  // Hover Crosshair snapped by Frequency
  if (
    chartHover.active && !chartDrag.active && chartHover.canvasId === canvasId &&
    chartHover.x >= padL && chartHover.x <= padL + pw && chartHover.y >= padT && chartHover.y <= padT + ph &&
    eGlu && eGlu.logF.length
  ) {
    const maxVis = Math.max(0, Math.min(eGlu.logF.length - 1, Math.floor(Math.max(0, Math.min(1, progress)) * (eGlu.logF.length - 1))));
    let bestI = 0, bestD = Infinity;
    for (let i = 0; i <= maxVis; i++) {
      const d = Math.abs(mx(eGlu.logF[i]) - chartHover.x);
      if (d < bestD) { bestD = d; bestI = i; }
    }
    const px = mx(eGlu.logF[bestI]);
    const py = myZ(Math.log10(Math.max(1, eGlu.zMag[bestI])));
    ctx.save();
    ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.35)' : 'rgba(226, 232, 240, 0.35)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, padT + ph); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    const f = eGlu.freqHz[bestI];
    const fStr = f >= 1000 ? `${(f / 1000).toFixed(2)} kHz` : `${f.toFixed(f < 10 ? 2 : 1)} Hz`;
    const lines = [`Freq: ${fStr}`];
    lines.push(`WE1: ${formatOhmsCompact(eGlu.zMag[bestI])} | -${eGlu.phaseNegDeg[bestI].toFixed(1)}°`);
    if (eCor && eCor.zMag.length > bestI) {
      lines.push(`WE2: ${formatOhmsCompact(eCor.zMag[bestI])} | -${eCor.phaseNegDeg[bestI].toFixed(1)}°`);
    }
    ctx.font = 'bold 10px monospace';
    const boxW = Math.max(...lines.map(l => ctx.measureText(l).width)) + 14;
    const boxH = lines.length * 14 + 8;
    let tx = px + 11;
    if (tx + boxW > padL + pw - 4) tx = px - boxW - 11;
    tx = Math.max(padL + 2, tx);
    const ty = Math.max(padT + 4, Math.min(padT + ph - boxH - 4, chartHover.y - boxH / 2));
    ctx.fillStyle = isLight ? 'rgba(255,255,255,0.96)' : 'rgba(6,11,22,0.94)';
    ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 1.1;
    ctx.fillRect(tx, ty, boxW, boxH); ctx.strokeRect(tx, ty, boxW, boxH);
    ctx.textAlign = 'left';
    lines.forEach((l, li) => {
      ctx.fillStyle = isLight ? (li === 0 ? '#0f172a' : '#334155') : (li === 0 ? '#f8fafc' : '#cbd5e1');
      ctx.fillText(l, tx + 7, ty + 14 + li * 14);
    });
    ctx.restore();
  }

  ctx.restore();
}

function renderChartsFrame(progress, nowMs) {
  const popOpen = document.getElementById('sweepModal').classList.contains('open');
  CHART_SPECS.forEach(spec => {
    drawVoltammogram(spec.mainId, spec, currentRun, runHistory, progress, nowMs);
    if (popOpen) {
      drawVoltammogram(spec.popId, spec, currentRun, runHistory, progress, nowMs);
    }
  });
  drawEisNyquist('canvasEisNyquist', currentRun, runHistory, progress, nowMs);
  drawEisBode('canvasEisBode', currentRun, runHistory, progress, nowMs);
  if (popOpen) {
    drawEisNyquist('popCanvasEisNyquist', currentRun, runHistory, progress, nowMs);
    drawEisBode('popCanvasEisBode', currentRun, runHistory, progress, nowMs);
  }
}

function updateSweepReadouts(p) {
  if (!currentRun) return;
  const { cvGlu, cvCor, dpvGlu, dpvCor, eisGlu, eisCor, cfg } = currentRun;
  const idx = arr => Math.max(0, Math.min(arr.length - 1, Math.floor(p * (arr.length - 1))));
  const i1 = cvGlu.e.length ? idx(cvGlu.e) : -1;
  const i2 = cvCor.e.length ? idx(cvCor.e) : -1;
  const i3 = dpvGlu.e.length ? idx(dpvGlu.e) : -1;
  const i4 = dpvCor.e.length ? idx(dpvCor.e) : -1;

  const t1 = i1 >= 0 ? `E: ${cvGlu.e[i1].toFixed(2)}V | I: ${cvGlu.y[i1].toFixed(2)} µA` : 'E: -- V | I: -- µA';
  const t2 = i2 >= 0 ? `E: ${cvCor.e[i2].toFixed(2)}V | I: ${cvCor.y[i2].toFixed(1)} nA` : 'E: -- V | I: -- nA';
  const t3 = i3 >= 0 ? `E: ${dpvGlu.e[i3].toFixed(2)}V | ΔI: ${dpvGlu.y[i3].toFixed(2)} µA` : 'E: -- V | ΔI: -- µA';
  const t4 = i4 >= 0 ? `E: ${dpvCor.e[i4].toFixed(2)}V | ΔI: ${dpvCor.y[i4].toFixed(1)} nA` : 'E: -- V | ΔI: -- nA';

  document.getElementById('liveGluCv').textContent = t1;
  document.getElementById('liveCorCv').textContent = t2;
  document.getElementById('liveGluDpv').textContent = t3;
  document.getElementById('liveCorDpv').textContent = t4;
  document.getElementById('popLiveGluCv').textContent = t1;
  document.getElementById('popLiveCorCv').textContent = t2;
  document.getElementById('popLiveGluDpv').textContent = t3;
  document.getElementById('popLiveCorDpv').textContent = t4;

  if (eisGlu && eisGlu.freqHz.length) {
    const ie = idx(eisGlu.freqHz);
    const f = eisGlu.freqHz[ie];
    const fStr = f >= 1000 ? `${(f / 1000).toFixed(1)}kHz` : `${f.toFixed(1)}Hz`;
    const tNyq = `Rct1: ${formatOhmsCompact(eisGlu.rctOhm)} | Rct2: ${formatOhmsCompact(eisCor ? eisCor.rctOhm : 0)}`;
    const tBode = `f: ${fStr} | |Z1|: ${formatOhmsCompact(eisGlu.zMag[ie])}`;
    ['liveEisNyq', 'popLiveEisNyq'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = tNyq; });
    ['liveEisBode', 'popLiveEisBode'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = tBode; });
  }

  // OLED live update
  const curIpG = p >= 1 ? dpvGlu.ip : (i3 >= 0 ? dpvGlu.y[i3] : 0);
  const curIpC = p >= 1 ? dpvCor.ip : (i4 >= 0 ? dpvCor.y[i4] : 0);
  document.getElementById('oledLine1').textContent = `GLU:${String(Math.round(cfg.glucose_uM)).padStart(4,' ')}uM | Ip:${curIpG.toFixed(1).padStart(5,' ')}uA | BAT:${cfg.v_lipo.toFixed(2)}V`;
  document.getElementById('oledLine2').textContent = `COR:${String(Math.round(cfg.cortisol_ng_ml)).padStart(4,' ')}ng | Ip:${Math.round(curIpC).toString().padStart(5,' ')}nA | ${liveStream.active ? liveStream.transport.toUpperCase() : 'BLE'}: ON`;

  document.getElementById('oledBarGlu').setAttribute('width', Math.max(4, Math.min(300, (cfg.glucose_uM / 2500) * 300 * p)).toFixed(1));
  document.getElementById('oledBarCor').setAttribute('width', Math.max(4, Math.min(300, (cfg.cortisol_ng_ml / 300) * 300 * p)).toFixed(1));
  document.getElementById('oledBarGluTxt').textContent = `${cfg.glucose_uM.toFixed(0)} uM`;
  document.getElementById('oledBarCorTxt').textContent = `${cfg.cortisol_ng_ml.toFixed(0)} ng/mL`;

  const pct = Math.round(p * 100);
  const phase = liveStream.active
    ? `LIVE ${liveStream.transport.toUpperCase()} STREAM (${liveStream.packetCount} pts)`
    : (p < 1 ? (anim.paused ? 'PAUSED' : 'SWEEPING CV + DPV + EIS...') : 'SWEEP COMPLETE');
  ['sweepProgressBar', 'popProgressBar'].forEach(id => document.getElementById(id).style.width = `${pct}%`);
  ['sweepPercentLabel', 'popPercentLabel'].forEach(id => document.getElementById(id).textContent = `${pct}%`);
  ['sweepPhaseLabel', 'popPhaseLabel'].forEach(id => document.getElementById(id).textContent = phase);
}

function setClipPill(id, count) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = count > 0 ? `CLIPPED (${count} pts)` : 'Clipped: 0';
  el.className = count > 0 ? 'clip-pill danger' : 'clip-pill';
}

function finalizeRunUI() {
  if (!currentRun) return;
  const { cvGlu, cvCor, dpvGlu, dpvCor, eisGlu, eisCor, cfg, geo, metricsGlu, metricsCor } = currentRun;
  document.getElementById('circuitSvg').classList.remove('scanning');

  const scanRate = cfg.cv_scan_rate_mvs || 50;
  const ph = (cfg.sweat_ph ?? 6.2).toFixed(1);
  const temp = (cfg.sweat_temp_c ?? 34.0).toFixed(1);
  const tpMs = cfg.dpv_pulse_width_ms || 50;
  const bTag = dpvGlu.baselineSub ? ' | BaseSub' : '';
  document.getElementById('subGluCv').textContent = `Rf1 = ${formatOhms(cfg.rf_glucose)} | ν=${scanRate}mV/s | ${cfg.we1_dummy ? `Dummy ${formatOhms(cfg.we1_dummy_ohm)}` : `Glu ${cfg.glucose_uM} µM`}`;
  document.getElementById('subCorCv').textContent = `Rf2 = ${formatOhms(cfg.rf_cortisol)} | ν=${scanRate}mV/s | Cor ${cfg.cortisol_ng_ml} ng/mL`;
  document.getElementById('subGluDpv').textContent = `Pulse=${(cfg.dpv_pulse * 1000).toFixed(0)}mV/${tpMs}ms${bTag} | Ep=${dpvGlu.ep.toFixed(3)}V | Ip=${dpvGlu.ip.toFixed(2)}µA | AUC=${(dpvGlu.auc || 0).toFixed(2)}µA·V`;
  document.getElementById('subCorDpv').textContent = `Pulse=${(cfg.dpv_pulse * 1000).toFixed(0)}mV/${tpMs}ms${bTag} | Ep=${dpvCor.ep.toFixed(3)}V | Ip=${dpvCor.ip.toFixed(1)}nA | AUC=${(dpvCor.auc || 0).toFixed(1)}nA·V`;
  document.getElementById('popupRunSubtitle').textContent = `${cfg.sampleName} | WE1: ${cfg.glucose_uM} µM | WE2: ${cfg.cortisol_ng_ml} ng/mL | pH ${ph} | ${temp}°C | L=${cfg.channel_L_mm.toFixed(1)}×W=${cfg.channel_W_mm.toFixed(1)}mm`;

  if (eisGlu && eisCor) {
    const subNyq = document.getElementById('subEisNyq');
    const subBode = document.getElementById('subEisBode');
    if (subNyq) subNyq.textContent = `Rs=${Math.round(eisGlu.rsOhm)}Ω | Rct1=${formatOhmsCompact(eisGlu.rctOhm)} | Rct2=${formatOhmsCompact(eisCor.rctOhm)} | Vac=${cfg.eis_ac_mv || 10}mV`;
    if (subBode) subBode.textContent = `${eisGlu.fMinHz}Hz–${(eisGlu.fMaxHz / 1000).toFixed(0)}kHz | Max −θ: WE1 ${eisGlu.maxPhaseDeg.toFixed(1)}° / WE2 ${eisCor.maxPhaseDeg.toFixed(1)}°`;
  }

  const eisClip = (eisGlu ? eisGlu.clipCount : 0) + (eisCor ? eisCor.clipCount : 0);
  setClipPill('badgeClipGluCv', cvGlu.clipCount);
  setClipPill('badgeClipCorCv', cvCor.clipCount);
  setClipPill('badgeClipGluDpv', dpvGlu.clipCount);
  setClipPill('badgeClipCorDpv', dpvCor.clipCount);
  setClipPill('badgeClipEisNyq', eisClip);
  setClipPill('badgeClipEisBode', eisClip);
  setClipPill('popClipGluCv', cvGlu.clipCount);
  setClipPill('popClipCorCv', cvCor.clipCount);
  setClipPill('popClipGluDpv', dpvGlu.clipCount);
  setClipPill('popClipCorDpv', dpvCor.clipCount);
  setClipPill('popClipEisNyq', eisClip);
  setClipPill('popClipEisBode', eisClip);

  const gClip = cvGlu.clipCount + dpvGlu.clipCount;
  const cClip = cvCor.clipCount + dpvCor.clipCount;
  const clip1El = document.getElementById('svgClip1Val');
  const clip2El = document.getElementById('svgClip2Val');
  clip1El.textContent = `Clipped: ${gClip} pts`;
  clip1El.setAttribute('fill', gClip > 0 ? '#ff2a55' : '#34d399');
  clip2El.textContent = `Clipped: ${cClip} pts`;
  clip2El.setAttribute('fill', cClip > 0 ? '#ff2a55' : '#34d399');
  document.getElementById('svgClipAlertBadge').style.display = (gClip + cClip > 0) ? 'block' : 'none';

  // Update Top 6 Clickable Analytical KPI Cards + Delta Arrows vs Previous Run
  const prev = runHistory.length > 0 ? runHistory[0] : null;
  document.getElementById('kpiGluSens').textContent = `${metricsGlu.sensitivity.toFixed(1)}`;
  document.getElementById('kpiCorSens').textContent = `${metricsCor.sensitivity.toFixed(1)}`;
  document.getElementById('kpiGluLod').textContent = `${metricsGlu.lod.toFixed(2)} µM`;
  document.getElementById('kpiCorLod').textContent = `${metricsCor.lod.toFixed(2)} ng`;
  document.getElementById('kpiGluLoq').textContent = `${metricsGlu.loq.toFixed(2)} µM`;
  document.getElementById('kpiCorLoq').textContent = `${metricsCor.loq.toFixed(2)} ng`;
  document.getElementById('kpiGluSel').textContent = `${metricsGlu.selectivityPct.toFixed(1)}%`;
  document.getElementById('kpiCorSel').textContent = `${metricsCor.selectivityPct.toFixed(1)}%`;
  document.getElementById('kpiGluR2').textContent = metricsGlu.r2.toFixed(4);
  document.getElementById('kpiCorR2').textContent = metricsCor.r2.toFixed(4);
  document.getElementById('effGluVal').textContent = `${metricsGlu.efficiency.toFixed(1)}%`;
  document.getElementById('effCorVal').textContent = `${metricsCor.efficiency.toFixed(1)}%`;

  const pctDiff = (cur, old) => (old && Math.abs(old) > 1e-9) ? ((cur - old) / Math.abs(old)) * 100 : null;
  setDeltaBadge('deltaGluSens', prev ? pctDiff(metricsGlu.sensitivity, prev.metricsGlu.sensitivity) : null, true);
  setDeltaBadge('deltaCorSens', prev ? pctDiff(metricsCor.sensitivity, prev.metricsCor.sensitivity) : null, true);
  setDeltaBadge('deltaGluLod',  prev ? pctDiff(metricsGlu.lod, prev.metricsGlu.lod) : null, false);
  setDeltaBadge('deltaCorLod',  prev ? pctDiff(metricsCor.lod, prev.metricsCor.lod) : null, false);
  setDeltaBadge('deltaGluLoq',  prev ? pctDiff(metricsGlu.loq, prev.metricsGlu.loq) : null, false);
  setDeltaBadge('deltaCorLoq',  prev ? pctDiff(metricsCor.loq, prev.metricsCor.loq) : null, false);
  setDeltaBadge('deltaGluSel',  prev ? (metricsGlu.selectivityPct - prev.metricsGlu.selectivityPct) : null, true);
  setDeltaBadge('deltaCorSel',  prev ? (metricsCor.selectivityPct - prev.metricsCor.selectivityPct) : null, true);
  setDeltaBadge('deltaGluR2',   prev ? (metricsGlu.r2 - prev.metricsGlu.r2) * 100 : null, true);
  setDeltaBadge('deltaCorR2',   prev ? (metricsCor.r2 - prev.metricsCor.r2) * 100 : null, true);
  setDeltaBadge('effGluDelta',  prev ? (metricsGlu.efficiency - prev.metricsGlu.efficiency) : null, true);
  setDeltaBadge('effCorDelta',  prev ? (metricsCor.efficiency - prev.metricsCor.efficiency) : null, true);

  renderGhostLegends();
  updateMathModalContent(false);
  updateParamImpactBanner();
  renderZoneDiagnosticCards();
}

function setDeltaBadge(id, diff, higherIsBetter = true) {
  const el = document.getElementById(id);
  if (!el) return;
  if (diff === null) {
    el.textContent = 'Base';
    el.className = 'kpi6-delta delta-flat';
  } else if (diff >= 0.05) {
    el.textContent = `▲ +${diff.toFixed(1)}%`;
    el.className = `kpi6-delta ${higherIsBetter ? 'delta-up' : 'delta-down'}`;
  } else if (diff <= -0.05) {
    el.textContent = `▼ ${diff.toFixed(1)}%`;
    el.className = `kpi6-delta ${higherIsBetter ? 'delta-down' : 'delta-up'}`;
  } else {
    el.textContent = '● 0.0%';
    el.className = 'kpi6-delta delta-flat';
  }
}

function renderGhostLegends() {
  const countText = `Clear History (${runHistory.length}/5)`;
  document.getElementById('btnClearHistory').textContent = countText;
  document.getElementById('svgHistCount').textContent = `Ghost History: ${runHistory.length}/5 runs`;

  const buildHtml = () => {
    if (!runHistory.length) return `<span style="color:var(--text-muted)">No previous ghost runs yet</span>`;
    return runHistory.map((r, i) => {
      const c = GHOST_COLORS[i % GHOST_COLORS.length];
      const isHidden = hiddenGhostIds.has(r.id);
      const label = r.sourceTag
        ? `${escapeHtml(r.sourceTag)} ${escapeHtml(r.cfg.sampleName)}`
        : `Run -${i + 1}: ${r.cfg.glucose_uM}µM | ${r.cfg.cortisol_ng_ml}ng/mL`;
      return `<span class="ghost-chip ${isHidden ? 'hidden-run' : ''}" data-gid="${r.id}" style="color:${c}" title="Click to toggle visibility">
        <i class="ghost-dash"></i>${label}
      </span>`;
    }).join('');
  };

  const html = buildHtml();
  ['ghostLegendMain', 'ghostLegendPopup'].forEach(id => {
    const el = document.getElementById(id);
    el.innerHTML = html;
    el.querySelectorAll('.ghost-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const gid = parseFloat(chip.dataset.gid);
        if (hiddenGhostIds.has(gid)) hiddenGhostIds.delete(gid);
        else hiddenGhostIds.add(gid);
        renderGhostLegends();
        renderChartsFrame(anim.progress, performance.now());
      });
    });
  });
}

function syncChartZoomButtons() {
  const anyZoomed = Object.values(chartViewports).some(v => !!v);
  const btn = document.getElementById('btnResetChartZoom');
  if (btn) btn.style.display = anyZoomed ? 'inline-flex' : 'none';
}

function resetAllChartZooms() {
  Object.keys(chartViewports).forEach(k => { chartViewports[k] = null; });
  syncChartZoomButtons();
  renderChartsFrame(anim.progress, performance.now());
}
