/**
 * Experimental CSV Import, CSV Trace Export & High-Resolution Lab JPG Report Export
 */
function getDateTag() {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}${mm}${yy}`;
}

function getBaseFilename() {
  const raw = (document.getElementById('sampleNameInput').value || 'Sample').trim().replace(/\s+/g, '_');
  return `${raw}_${getDateTag()}`;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function exportCsv(type) {
  if (!currentRun) return;
  let csv = '', filename = '';
  if (type === 'cv') {
    csv = 'E_Glu_V,I_Glu_uA,E_Cor_V,I_Cor_nA\n';
    const n = Math.min(currentRun.cvGlu.e.length, currentRun.cvCor.e.length);
    for (let i = 0; i < n; i++) {
      csv += `${currentRun.cvGlu.e[i].toFixed(5)},${currentRun.cvGlu.y[i].toFixed(5)},${currentRun.cvCor.e[i].toFixed(5)},${currentRun.cvCor.y[i].toFixed(4)}\n`;
    }
    filename = `${getBaseFilename()}_CV.csv`;
  } else if (type === 'eis' && currentRun.eisGlu && currentRun.eisCor) {
    csv = 'Freq_Hz,Zreal_Glu_Ohm,ZimagNeg_Glu_Ohm,Zmag_Glu_Ohm,PhaseNeg_Glu_Deg,Zreal_Cor_Ohm,ZimagNeg_Cor_Ohm,Zmag_Cor_Ohm,PhaseNeg_Cor_Deg\n';
    const g = currentRun.eisGlu, c = currentRun.eisCor;
    const n = Math.min(g.freqHz.length, c.freqHz.length);
    for (let i = 0; i < n; i++) {
      csv += `${g.freqHz[i].toFixed(4)},${g.zReal[i].toFixed(3)},${g.zImagNeg[i].toFixed(3)},${g.zMag[i].toFixed(3)},${g.phaseNegDeg[i].toFixed(3)},${c.zReal[i].toFixed(3)},${c.zImagNeg[i].toFixed(3)},${c.zMag[i].toFixed(3)},${c.phaseNegDeg[i].toFixed(3)}\n`;
    }
    filename = `${getBaseFilename()}_EIS.csv`;
  } else {
    csv = 'E_Glu_V,dI_Glu_uA,E_Cor_V,dI_Cor_nA\n';
    const n = Math.min(currentRun.dpvGlu.e.length, currentRun.dpvCor.e.length);
    for (let i = 0; i < n; i++) {
      csv += `${currentRun.dpvGlu.e[i].toFixed(5)},${currentRun.dpvGlu.y[i].toFixed(5)},${currentRun.dpvCor.e[i].toFixed(5)},${currentRun.dpvCor.y[i].toFixed(4)}\n`;
    }
    filename = `${getBaseFilename()}_DPV.csv`;
  }
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
  showToast(`Exported ${filename}`);
}

function exportHighResJpg() {
  if (!currentRun) return;
  const W = 2400, H = 1750;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  const stamp = getBaseFilename();
  const { cvGlu, cvCor, dpvGlu, dpvCor, cfg, geo, metricsGlu, metricsCor } = currentRun;

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Wearable Sweat Bi-Potentiostat (XIAO ESP32-S3 + OPA4197ID) — ${stamp}`, W / 2, 68);

  function drawPubPlot(x0, y0, pw, ph, s, title, yLabel, color, isDpv, unit) {
    ctx.save();
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 2.5;
    ctx.strokeRect(x0, y0, pw, ph);

    ctx.fillStyle = '#0f172a'; ctx.font = 'bold 26px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(title, x0 + pw / 2, y0 - 16);

    const xMin = Math.min(...s.e), xMax = Math.max(...s.e);
    let yMin = Math.min(...s.y), yMax = Math.max(...s.y);
    const pad = (yMax - yMin) * 0.14 || 1;
    yMin -= pad; yMax += pad;
    const mx = v => x0 + ((v - xMin) / (xMax - xMin || 1)) * pw;
    const my = v => y0 + ph - ((v - yMin) / (yMax - yMin || 1)) * ph;

    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.2;
    ctx.font = '20px monospace'; ctx.fillStyle = '#475569';
    for (let i = 0; i <= 5; i++) {
      const xv = xMin + (i / 5) * (xMax - xMin), px = mx(xv);
      ctx.beginPath(); ctx.moveTo(px, y0); ctx.lineTo(px, y0 + ph); ctx.stroke();
      ctx.textAlign = 'center'; ctx.fillText(xv.toFixed(2), px, y0 + ph + 28);
      const yv = yMin + (i / 5) * (yMax - yMin), py = my(yv);
      ctx.beginPath(); ctx.moveTo(x0, py); ctx.lineTo(x0 + pw, py); ctx.stroke();
      ctx.textAlign = 'right'; ctx.fillText(yv.toFixed(1), x0 - 12, py + 7);
    }

    ctx.fillStyle = '#0f172a'; ctx.font = 'bold 22px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Potential vs. RE (V)', x0 + pw / 2, y0 + ph + 62);
    ctx.save(); ctx.translate(x0 - 82, y0 + ph / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(yLabel, 0, 0); ctx.restore();

    for (let i = 1; i < s.e.length; i++) {
      const isClip = s.clippedArr[i] || s.clippedArr[i - 1];
      ctx.beginPath();
      ctx.moveTo(mx(s.e[i - 1]), my(s.y[i - 1]));
      ctx.lineTo(mx(s.e[i]), my(s.y[i]));
      ctx.strokeStyle = isClip ? '#dc2626' : color;
      ctx.lineWidth = isClip ? 5.5 : 4.0;
      ctx.stroke();
    }

    if (isDpv) {
      const px = mx(s.ep), py = my(s.ip);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 21px monospace'; ctx.textAlign = 'left';
      ctx.fillText(`Ep=${s.ep.toFixed(3)}V, Ip=${s.ip.toFixed(unit === 'nA' ? 1 : 2)}${unit}`, Math.min(px + 14, x0 + pw - 330), Math.max(py - 12, y0 + 32));
    }
    ctx.restore();
  }

  drawPubPlot(170, 145, 960, 490, cvGlu, `WE1: Glucose CV (Rf1=${formatOhms(cfg.rf_glucose)} | Clipped: ${cvGlu.clipCount})`, 'Current (µA)', '#0284c7', false, 'µA');
  drawPubPlot(1330, 145, 960, 490, cvCor, `WE2: Cortisol CV (Rf2=${formatOhms(cfg.rf_cortisol)} | Clipped: ${cvCor.clipCount})`, 'Current (nA)', '#dc2626', false, 'nA');
  drawPubPlot(170, 770, 960, 490, dpvGlu, `WE1: Glucose DPV (Pulse=${(cfg.dpv_pulse*1000).toFixed(0)}mV | Clipped: ${dpvGlu.clipCount})`, 'ΔI (µA)', '#0369a1', true, 'µA');
  drawPubPlot(1330, 770, 960, 490, dpvCor, `WE2: Cortisol DPV (Pulse=${(cfg.dpv_pulse*1000).toFixed(0)}mV | Clipped: ${dpvCor.clipCount})`, 'ΔI (nA)', '#be123c', true, 'nA');

  // Bottom Left: OLED Readout
  ctx.fillStyle = '#000814'; ctx.fillRect(170, 1410, 1020, 250);
  ctx.strokeStyle = '#00b4d8'; ctx.lineWidth = 5; ctx.strokeRect(170, 1410, 1020, 250);
  ctx.fillStyle = '#00e5ff'; ctx.font = 'bold 34px monospace'; ctx.textAlign = 'left';
  ctx.fillText(`GLU: ${cfg.glucose_uM.toFixed(0)} uM | Ip: ${dpvGlu.ip.toFixed(2)} uA | BAT: ${cfg.v_lipo.toFixed(2)}V`, 205, 1505);
  ctx.fillText(`COR: ${cfg.cortisol_ng_ml.toFixed(0)} ng/mL | Ip: ${dpvCor.ip.toFixed(1)} nA | BLE: ON`, 205, 1590);

  // Bottom Right: Analytical Metrics Summary Box
  ctx.fillStyle = '#f8fafc'; ctx.fillRect(1230, 1410, 1060, 250);
  ctx.strokeStyle = '#334155'; ctx.lineWidth = 3; ctx.strokeRect(1230, 1410, 1060, 250);
  ctx.fillStyle = '#0f172a'; ctx.font = 'bold 24px monospace';
  ctx.fillText(`ANALYTICAL METRICS (L=${cfg.channel_L_mm.toFixed(1)}mm, W=${cfg.channel_W_mm.toFixed(1)}mm, Ru=${Math.round(geo.Ru_ohm)}Ω)`, 1260, 1455);
  ctx.font = '21px monospace'; ctx.fillStyle = '#0369a1';
  ctx.fillText(`WE1 GLU: S=${metricsGlu.sensitivity.toFixed(1)} µA/mM·cm² | LOD=${metricsGlu.lod.toFixed(2)}µM | LOQ=${metricsGlu.loq.toFixed(2)}µM`, 1260, 1502);
  ctx.fillText(`         Sel=${metricsGlu.selectivityPct.toFixed(1)}% | R²=${metricsGlu.r2.toFixed(4)} | Efficiency=${metricsGlu.efficiency.toFixed(1)}%`, 1260, 1534);
  ctx.fillStyle = '#be123c';
  ctx.fillText(`WE2 COR: S=${metricsCor.sensitivity.toFixed(1)} nA/ng·cm² | LOD=${metricsCor.lod.toFixed(2)}ng | LOQ=${metricsCor.loq.toFixed(2)}ng`, 1260, 1584);
  ctx.fillText(`         Sel=${metricsCor.selectivityPct.toFixed(1)}% | R²=${metricsCor.r2.toFixed(4)} | Efficiency=${metricsCor.efficiency.toFixed(1)}%`, 1260, 1616);

  const filename = `${stamp}_HighRes.jpg`;
  c.toBlob(blob => {
    if (blob) { downloadBlob(blob, filename); showToast(`Exported ${filename} (2400×1750)`); }
  }, 'image/jpeg', 0.95);
}

// =========================================================================
// 8B. CSV IMPORT & XIAO ESP32-S3 WEB SERIAL / BLE LIVE STREAMING
// =========================================================================
function makeEmptyChannelSeries(isDpv = false) {
  return {
    e: [], y: [], yAn: [], yInt: [], clippedArr: [], clipCount: 0,
    rf: 100e3, scale: 1e6, splitIdx: 0,
    epa: 0, ipa: 0, epc: 0, ipc: 0, deltaEpMv: 0, baselineAvg: 0,
    ep: 0, ip: 0, peakAnalyteDelta: 0, peakInterfDelta: 0, maxIrDropV: 0,
    isDpv
  };
}

function summarizeSeriesStats(s, isDpv) {
  if (!s || !s.e.length) return;
  if (isDpv) {
    let maxY = -Infinity, ep = s.e[0];
    for (let i = 0; i < s.y.length; i++) {
      if (s.y[i] > maxY) { maxY = s.y[i]; ep = s.e[i]; }
    }
    s.ep = ep;
    s.ip = isFinite(maxY) ? maxY : 0;
  } else {
    let fwdMax = -Infinity, epa = s.e[0], revMin = Infinity, epc = s.e[0];
    for (let i = 0; i < s.y.length; i++) {
      if (s.y[i] > fwdMax) { fwdMax = s.y[i]; epa = s.e[i]; }
      if (s.y[i] < revMin) { revMin = s.y[i]; epc = s.e[i]; }
    }
    s.epa = epa; s.ipa = isFinite(fwdMax) ? fwdMax : 0;
    s.epc = epc; s.ipc = isFinite(revMin) ? revMin : 0;
    s.deltaEpMv = Math.abs(epa - epc) * 1000.0;
  }
}

function buildRunShell(name, sourceTag) {
  const cfg = cloneConfigSnapshot();
  cfg.sampleName = name;
  const geo = computeGeometry(cfg.channel_L_mm, cfg.channel_W_mm, cfg.sweat_temp_c);
  const cvGlu = makeEmptyChannelSeries(false);
  const cvCor = makeEmptyChannelSeries(false);
  const dpvGlu = makeEmptyChannelSeries(true);
  const dpvCor = makeEmptyChannelSeries(true);
  const metricsGlu = computeAnalyticalMetrics('glucose', dpvGlu, cvGlu, cfg.rf_glucose, geo, cfg);
  const metricsCor = computeAnalyticalMetrics('cortisol', dpvCor, cvCor, cfg.rf_cortisol, geo, cfg);
  const makeEmptyEis = () => ({
    freqHz: [], logF: [], zReal: [], zImagNeg: [], zMag: [], phaseNegDeg: [],
    clippedArr: [], clipCount: 0, rf: cfg.rf_glucose, rsOhm: 0, rctOhm: 0, cdlUf: 0, sigmaW: 0, zLowOhm: 0, maxPhaseDeg: 0, fMaxHz: 100000, fMinHz: 0.1
  });
  return {
    id: Date.now() + Math.random(),
    sourceTag,
    cfg, geo,
    cvGlu, cvCor, dpvGlu, dpvCor,
    eisGlu: makeEmptyEis(), eisCor: makeEmptyEis(),
    metricsGlu, metricsCor
  };
}

function parseAndImportCsv(filename, text) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length < 2) {
    showToast('CSV file is empty or invalid');
    return;
  }
  const header = lines[0].toLowerCase();
  const isEisHeader = header.includes('zreal') || header.includes('z_real') || header.includes('freq');
  const isDpvHeader = header.includes('di_') || header.includes('dpv') || header.includes('delta');
  const rows = [];
  for (let i = 0; i < lines.length; i++) {
    const cols = lines[i].split(/[,\t;]+/).map(c => parseFloat(c.trim()));
    if (cols.length >= 2 && isFinite(cols[0]) && isFinite(cols[1])) {
      rows.push(cols);
    }
  }
  if (rows.length < 3) {
    showToast('Could not parse numeric data columns in CSV');
    return;
  }

  const cleanName = filename.replace(/\.csv$/i, '').slice(0, 32) || 'Imported';
  const run = buildRunShell(cleanName, '[CSV]');

  if (isEisHeader) {
    rows.forEach(cols => {
      const f = Math.max(1e-4, cols[0]);
      const zr1 = cols[1], zi1 = cols.length >= 3 && isFinite(cols[2]) ? Math.abs(cols[2]) : 0;
      const mag1 = Math.hypot(zr1, zi1);
      const ph1 = Math.atan2(zi1, Math.max(1e-9, zr1)) * (180 / Math.PI);
      run.eisGlu.freqHz.push(f); run.eisGlu.logF.push(Math.log10(f));
      run.eisGlu.zReal.push(zr1); run.eisGlu.zImagNeg.push(zi1);
      run.eisGlu.zMag.push(mag1); run.eisGlu.phaseNegDeg.push(ph1);
      run.eisGlu.clippedArr.push(false);
      if (cols.length >= 7 && isFinite(cols[5]) && isFinite(cols[6])) {
        const zr2 = cols[5], zi2 = Math.abs(cols[6]);
        run.eisCor.freqHz.push(f); run.eisCor.logF.push(Math.log10(f));
        run.eisCor.zReal.push(zr2); run.eisCor.zImagNeg.push(zi2);
        run.eisCor.zMag.push(Math.hypot(zr2, zi2));
        run.eisCor.phaseNegDeg.push(Math.atan2(zi2, Math.max(1e-9, zr2)) * (180 / Math.PI));
        run.eisCor.clippedArr.push(false);
      }
    });
    runHistory.unshift(run);
    if (runHistory.length > 5) runHistory.pop();
    saveHistoryToStorage();
    renderGhostLegends();
    renderChartsFrame(anim.progress, performance.now());
    showToast(`Imported EIS ghost trace: ${cleanName} (${rows.length} freqs)`);
    return;
  }

  // Detect potential reversal -> CV if not explicitly DPV header
  let hasReversal = false;
  if (!isDpvHeader && rows.length > 4) {
    const d0 = rows[1][0] - rows[0][0];
    for (let i = 2; i < rows.length; i++) {
      const di = rows[i][0] - rows[i - 1][0];
      if (d0 * di < -1e-9) { hasReversal = true; break; }
    }
  }
  const mode = (!isDpvHeader && hasReversal) ? 'cv' : (header.includes('i_glu') ? 'cv' : 'dpv');

  const targetGlu = mode === 'cv' ? run.cvGlu : run.dpvGlu;
  const targetCor = mode === 'cv' ? run.cvCor : run.dpvCor;
  rows.forEach(cols => {
    if (cols.length >= 4 && isFinite(cols[2]) && isFinite(cols[3])) {
      targetGlu.e.push(cols[0]); targetGlu.y.push(cols[1]); targetGlu.clippedArr.push(false);
      targetCor.e.push(cols[2]); targetCor.y.push(cols[3]); targetCor.clippedArr.push(false);
    } else if (cols.length >= 3 && isFinite(cols[2])) {
      targetGlu.e.push(cols[0]); targetGlu.y.push(cols[1]); targetGlu.clippedArr.push(false);
      targetCor.e.push(cols[0]); targetCor.y.push(cols[2]); targetCor.clippedArr.push(false);
    } else {
      targetGlu.e.push(cols[0]); targetGlu.y.push(cols[1]); targetGlu.clippedArr.push(false);
    }
  });

  summarizeSeriesStats(targetGlu, mode === 'dpv');
  summarizeSeriesStats(targetCor, mode === 'dpv');
  run.metricsGlu = computeAnalyticalMetrics('glucose', run.dpvGlu, run.cvGlu, run.cfg.rf_glucose, run.geo, run.cfg);
  run.metricsCor = computeAnalyticalMetrics('cortisol', run.dpvCor, run.cvCor, run.cfg.rf_cortisol, run.geo, run.cfg);

  runHistory.unshift(run);
  if (runHistory.length > 5) runHistory.pop();
  saveHistoryToStorage();
  renderGhostLegends();
  renderChartsFrame(anim.progress, performance.now());
  updateMathModalContent(false);
  showToast(`Imported ${mode.toUpperCase()} ghost trace: ${cleanName} (${rows.length} pts)`);
}
