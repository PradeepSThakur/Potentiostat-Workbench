/**
 * Pure Hardware & Electrochemical Physics Engine (Bi-Potentiostat WE1 Glucose + WE2 Cortisol)
 * Zero-DOM UMD module usable both in Browser (<script src="js/physics.js">) and Node.js tests (require('./js/physics.js')).
 */
(function (root) {
  'use strict';

  const GLU_INTERFERENTS_DEF = [
    { key: 'sucrose',   name: 'Sucrose',   unit: 'mM', min: 0, max: 50,  step: 1, defConc: 5,  ePeak: 0.28, sigma: 0.09,  coeff: 0.008 },
    { key: 'fructose',  name: 'Fructose',  unit: 'mM', min: 0, max: 50,  step: 1, defConc: 5,  ePeak: 0.26, sigma: 0.085, coeff: 0.014 },
    { key: 'galactose', name: 'Galactose', unit: 'mM', min: 0, max: 50,  step: 1, defConc: 5,  ePeak: 0.25, sigma: 0.08,  coeff: 0.028 },
    { key: 'maltose',   name: 'Maltose',   unit: 'mM', min: 0, max: 50,  step: 1, defConc: 5,  ePeak: 0.27, sigma: 0.09,  coeff: 0.022 },
    { key: 'urea',      name: 'Urea',      unit: 'mM', min: 0, max: 50,  step: 1, defConc: 10, ePeak: 0.15, sigma: 0.16,  coeff: 0.006 },
    { key: 'uricAcid',  name: 'Uric Acid', unit: 'µM', min: 0, max: 200, step: 5, defConc: 50, ePeak: 0.34, sigma: 0.048, coeff: 0.0095 }
  ];

  const COR_INTERFERENTS_DEF = [
    { key: 'prednisolone',    name: 'Prednisolone',     unit: 'ng/mL', min: 0, max: 200, step: 5, defConc: 30, ePeak: 0.19, sigma: 0.072, coeff: 0.0011 },
    { key: 'metyrapone',      name: 'Metyrapone',       unit: 'ng/mL', min: 0, max: 200, step: 5, defConc: 30, ePeak: 0.23, sigma: 0.075, coeff: 0.0005 },
    { key: 'dexamethasone',   name: 'Dexamethasone',    unit: 'ng/mL', min: 0, max: 200, step: 5, defConc: 30, ePeak: 0.16, sigma: 0.070, coeff: 0.0009 },
    { key: 'deoxycortisol11', name: '11-Deoxycortisol', unit: 'ng/mL', min: 0, max: 200, step: 5, defConc: 40, ePeak: 0.20, sigma: 0.062, coeff: 0.0024 }
  ];

  function makeDefaultInterferents(defs) {
    const obj = {};
    defs.forEach(d => { obj[d.key] = { enabled: false, conc: d.defConc }; });
    return obj;
  }

  function createDefaults() {
    return {
      v_lipo: 3.70,
      glucose_uM: 250.0,
      cortisol_ng_ml: 65.0,
      we1_dummy: false,
      we1_dummy_ohm: 100e3, // 10k | 100k | 1M
      rf_glucose: 100e3,    // 10k | 100k | 1M
      rf_cortisol: 1e6,     // 100k | 1M | 10M
      adc_fsr: 2.048,
      auto_ranging: false,
      channel_L_mm: 2.0,    // 0.5 to 10.0 mm
      channel_W_mm: 1.5,    // 0.5 to 5.0 mm
      sweat_ph: 6.2,        // 4.5 to 8.0 pH
      sweat_temp_c: 34.0,   // 20.0 to 42.0 °C
      cv_start: -0.40,
      cv_vertex: 0.60,
      cv_step: 0.01,
      cv_scan_rate_mvs: 50, // 10 to 250 mV/s
      dpv_start: -0.20,
      dpv_end: 0.60,
      dpv_step: 0.005,
      dpv_pulse: 0.05,
      dpv_pulse_width_ms: 50, // 10 to 200 ms
      dpv_baseline_sub: false,
      eis_freq_min: 0.1,      // 0.05 to 10 Hz
      eis_freq_max: 100000,   // 1000 to 100000 Hz
      eis_ac_mv: 10,          // 5 to 50 mV RMS perturbation
      eis_dc_bias: 0.22,      // -0.40 to +0.60 V vs RE
      eis_pts_dec: 8,         // points per decade
      gluInterf: makeDefaultInterferents(GLU_INTERFERENTS_DEF),
      corInterf: makeDefaultInterferents(COR_INTERFERENTS_DEF),
    };
  }

  function randn(mean = 0, std = 1) {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return mean + std * Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  // Electrode geometry -> Active Area A = L * W (mm^2 -> cm^2) & Temp-adjusted Solution Resistance Ru (Ohms)
  function computeGeometry(L_mm, W_mm, tempC = 34.0) {
    const safeL = Math.max(0.05, Number.isFinite(L_mm) ? L_mm : 2.0);
    const safeW = Math.max(0.05, Number.isFinite(W_mm) ? W_mm : 1.5);
    const safeTemp = Number.isFinite(tempC) ? tempC : 34.0;
    const area_mm2 = safeL * safeW;
    const area_cm2 = area_mm2 / 100.0; // At L=2.0mm, W=1.5mm => 3.0 mm^2 = 0.030 cm^2
    const areaScale = area_cm2 / 0.030;
    const L_cm = safeL / 10.0;
    const W_cm = safeW / 10.0;
    const h_cm = 0.02;
    const tempCondScale = Math.max(0.55, 1.0 + 0.018 * (safeTemp - 34.0));
    const Ru_realistic = (17.0 / tempCondScale) * (L_cm / (W_cm * h_cm));
    return { area_mm2, area_cm2, areaScale, Ru_ohm: Ru_realistic };
  }

  // Sweat matrix & scan-rate kinetics helper (returns unity/zero shifts at nominal pH 6.2, 34°C, 50 mV/s)
  function getSweatBioFactors(cfg = {}) {
    const ph = (typeof cfg.sweat_ph === 'number' && Number.isFinite(cfg.sweat_ph)) ? cfg.sweat_ph : 6.2;
    const tempC = (typeof cfg.sweat_temp_c === 'number' && Number.isFinite(cfg.sweat_temp_c)) ? cfg.sweat_temp_c : 34.0;
    const scanRate = (typeof cfg.cv_scan_rate_mvs === 'number' && Number.isFinite(cfg.cv_scan_rate_mvs)) ? cfg.cv_scan_rate_mvs : 50.0;
    const nuRatio = Math.max(0.1, scanRate / 50.0);
    const tempK = 273.15 + tempC;
    const phShift = -0.035 * (ph - 6.2); // Nernstian proton-coupled peak potential shift (V)
    const phGain = Math.exp(-0.5 * Math.pow((ph - 6.2) / 1.45, 2)); // Enzymatic/receptor pH optimum
    const thermalDenat = tempC > 39.5 ? Math.exp(-0.08 * (tempC - 39.5)) : 1.0;
    const tempGain = Math.max(0.55, (1.0 + 0.018 * (tempC - 34.0)) * thermalDenat);
    return {
      ph, tempC, tempK, scanRate, nuRatio,
      phShift,
      bioGain: phGain * tempGain,
      cvFaradaicScale: Math.sqrt(nuRatio), // Randles-Sevcik i_p ∝ sqrt(v)
      cvCapScale: nuRatio,                 // Double-layer capacitive current i_c ∝ v
      kinSepV: 0.012 * Math.log(nuRatio),  // Quasi-reversible ΔEp widening with scan rate
    };
  }

  // MCP1700-3302E/TO 3.3V Analog LDO (178 mV dropout, 30 uV RMS noise)
  function getAnalogRail(vLipo, noisy = true) {
    const safeLipo = Number.isFinite(vLipo) ? vLipo : 3.70;
    const vReg = safeLipo >= 3.478 ? 3.30 : Math.max(0.5, safeLipo - 0.178);
    return noisy ? vReg + randn(0, 30e-6) : vReg;
  }

  // MCP4728 12-bit DAC quantization
  function dacQuantize(targetV, vRef) {
    const safeRef = (Number.isFinite(vRef) && vRef > 0) ? vRef : 3.30;
    const safeTarget = Number.isFinite(targetV) ? targetV : 0;
    const code = Math.max(0, Math.min(4095, Math.round((safeTarget / safeRef) * 4095)));
    return (code / 4095) * safeRef;
  }

  // Evaluate raw Faradaic + interference + background current at effective potential E_eff
  function evalCellCurrentAtEeff(eEff, channel, scanDir, isPulse, geo, cfg) {
    if (channel === 'glucose' && cfg.we1_dummy) {
      const dummyOhm = Math.max(1, Number.isFinite(cfg.we1_dummy_ohm) ? cfg.we1_dummy_ohm : 100e3);
      return { iTotal: eEff / dummyOhm, iAnalyte: eEff / dummyOhm, iInterf: 0, iBg: 0 };
    }

    const bio = getSweatBioFactors(cfg);
    const pulseGain = isPulse ? 1.35 : 1.0;
    const faradaicScanScale = isPulse ? 1.0 : bio.cvFaradaicScale;
    const capScanScale = isPulse ? 1.0 : bio.cvCapScale;
    const kinShift = isPulse ? 0.0 : bio.kinSepV * scanDir;
    const lMm = Number.isFinite(cfg.channel_L_mm) ? cfg.channel_L_mm : 2.0;
    const broaden = 1.0 + Math.max(0, (lMm - 2.0) * 0.028);

    if (channel === 'glucose') {
      const ePeak = (scanDir > 0 ? 0.25 : 0.17) + bio.phShift + kinShift;
      const iPeak = (cfg.glucose_uM || 0) * 18e-9 * geo.areaScale * scanDir * pulseGain * faradaicScanScale * bio.bioGain;
      const iAnalyte = iPeak * Math.exp(-0.5 * Math.pow((eEff - ePeak) / (0.08 * broaden), 2));

      let iInterf = 0;
      const gluMap = cfg.gluInterf || {};
      GLU_INTERFERENTS_DEF.forEach(d => {
        const st = gluMap[d.key];
        if (st && st.enabled && st.conc > 0) {
          const ep = (scanDir > 0 ? d.ePeak : d.ePeak - 0.06) + bio.phShift + kinShift;
          const dirScale = d.key === 'uricAcid' ? (scanDir > 0 ? 1.0 : 0.2) : scanDir;
          const amp = st.conc * d.coeff * 1e-6 * geo.areaScale * dirScale * pulseGain * faradaicScanScale;
          iInterf += amp * Math.exp(-0.5 * Math.pow((eEff - ep) / (d.sigma * broaden), 2));
        }
      });

      const iBg = (0.15e-6 * eEff + 0.08e-6 * scanDir * capScanScale) * geo.areaScale;
      return { iTotal: iAnalyte + iInterf + iBg, iAnalyte, iInterf, iBg };
    } else {
      const ePeak = (scanDir > 0 ? 0.18 : 0.11) + bio.phShift + kinShift;
      const iPeak = (cfg.cortisol_ng_ml || 0) * 4.5e-9 * geo.areaScale * scanDir * pulseGain * faradaicScanScale * bio.bioGain;
      const iAnalyte = iPeak * Math.exp(-0.5 * Math.pow((eEff - ePeak) / (0.07 * broaden), 2));

      let iInterf = 0;
      const corMap = cfg.corInterf || {};
      COR_INTERFERENTS_DEF.forEach(d => {
        const st = corMap[d.key];
        if (st && st.enabled && st.conc > 0) {
          const ep = (scanDir > 0 ? d.ePeak : d.ePeak - 0.05) + bio.phShift + kinShift;
          const amp = st.conc * d.coeff * 1e-6 * geo.areaScale * scanDir * pulseGain * faradaicScanScale;
          iInterf += amp * Math.exp(-0.5 * Math.pow((eEff - ep) / (d.sigma * broaden), 2));
        }
      });

      const iBg = (0.02e-6 * eEff + 0.01e-6 * scanDir * capScanScale) * geo.areaScale;
      return { iTotal: iAnalyte + iInterf + iBg, iAnalyte, iInterf, iBg };
    }
  }

  // Solve Ohmic IR Drop: E_eff = E_applied - I(E_eff) * Ru (3-step damped fixed-point)
  function solveCellWithIRDrop(eApplied, channel, scanDir, isPulse, geo, cfg) {
    let eEff = eApplied;
    let res = evalCellCurrentAtEeff(eEff, channel, scanDir, isPulse, geo, cfg);
    if (channel === 'glucose' && cfg.we1_dummy) return { ...res, irDropV: 0 };

    for (let iter = 0; iter < 3; iter++) {
      const ir = res.iTotal * geo.Ru_ohm;
      const targetEff = eApplied - ir;
      eEff = 0.5 * eEff + 0.5 * targetEff;
      res = evalCellCurrentAtEeff(eEff, channel, scanDir, isPulse, geo, cfg);
    }
    return { ...res, irDropV: Math.abs(res.iTotal * geo.Ru_ohm) };
  }

  // OPA4197ID TIA (25 uV offset, 5 pA bias, Johnson noise at actual temp, rail clipping)
  function opa4197Tia(vDac, iCell, vAna, rf, tempC = 34.0, noisy = true) {
    const safeTemp = (typeof tempC === 'number' && Number.isFinite(tempC)) ? tempC : 34.0;
    const tempK = 273.15 + safeTemp;
    const safeRf = (Number.isFinite(rf) && rf > 0) ? rf : 1;
    const safeAna = Math.max(0.06, Number.isFinite(vAna) ? vAna : 3.30);
    const vThermalStd = Math.sqrt(4 * 1.38e-23 * tempK * safeRf * 1600);
    let vOut = vDac - (iCell + 5e-12) * safeRf + 25e-6 + (noisy ? randn(0, vThermalStd) : 0);
    const hiRail = safeAna - 0.02;
    const loRail = 0.02;
    const clipped = vOut >= hiRail || vOut <= loRail;
    vOut = Math.max(loRail, Math.min(hiRail, vOut));
    return { vOut, clipped, vThermalStd };
  }

  // ADS1115 16-bit Signed Differential ADC
  function ads1115Diff(vPos, vNeg, fsr) {
    const safeFsr = (Number.isFinite(fsr) && fsr > 0) ? fsr : 2.048;
    const lsb = safeFsr / 32768.0;
    const diff = (Number.isFinite(vPos) ? vPos : 0) - (Number.isFinite(vNeg) ? vNeg : 0);
    const code = Math.max(-32768, Math.min(32767, Math.round(diff / lsb)));
    return code * lsb;
  }

  function measureSample(vVgnd, vAna, eTarget, channel, rf, scanDir, isPulse, geo, cfg, noisy = true) {
    const safeRf = (Number.isFinite(rf) && rf > 0) ? rf : 1;
    const vDac = dacQuantize(vVgnd + eTarget, vAna);
    const eActual = vDac - vVgnd;
    const cell = solveCellWithIRDrop(eActual, channel, scanDir, isPulse, geo, cfg);
    const { vOut, clipped } = opa4197Tia(vDac, cell.iTotal, vAna, safeRf, cfg.sweat_temp_c, noisy);
    const vAdc = ads1115Diff(vOut, vDac, cfg.adc_fsr);
    return {
      eActual,
      iCalc: -vAdc / safeRf,
      iAnalyte: cell.iAnalyte,
      iInterf: cell.iInterf,
      iBg: cell.iBg || 0,
      irDropV: cell.irDropV,
      clipped
    };
  }

  function runChannelCV(channel, rf, geo, cfg, noisy = true) {
    const safeRf = (Number.isFinite(rf) && rf > 0) ? rf : 1;
    const vAna = getAnalogRail(cfg.v_lipo, noisy);
    const vVgnd = dacQuantize(vAna / 2.0, vAna);
    const step = Math.max(0.002, Math.abs(cfg.cv_step || 0.01));
    const eStart = Math.min(cfg.cv_start, cfg.cv_vertex - step);
    const eVertex = Math.max(cfg.cv_vertex, eStart + step);
    const scale = channel === 'glucose' ? 1e6 : 1e9;

    const e = [], y = [], yAn = [], yInt = [], yBg = [], clippedArr = [];
    let clipCount = 0;
    let fwdMaxY = -Infinity, epa = 0.22;
    let revMinY = Infinity, epc = 0.14;
    let baseSum = 0, baseCnt = 0;

    for (let pot = eStart; pot <= eVertex + 1e-9; pot += step) {
      const s = measureSample(vVgnd, vAna, pot, channel, safeRf, 1, false, geo, cfg, noisy);
      if (s.clipped) clipCount++;
      const val = s.iCalc * scale;
      if (val > fwdMaxY) { fwdMaxY = val; epa = s.eActual; }
      if (s.eActual <= 0.0) { baseSum += Math.abs(val); baseCnt++; }
      e.push(s.eActual); y.push(val);
      yAn.push(s.iAnalyte * scale); yInt.push(s.iInterf * scale); yBg.push(s.iBg * scale);
      clippedArr.push(s.clipped);
    }
    const splitIdx = e.length;
    for (let pot = eVertex - step; pot >= eStart - 1e-9; pot -= step) {
      const s = measureSample(vVgnd, vAna, pot, channel, safeRf, -1, false, geo, cfg, noisy);
      if (s.clipped) clipCount++;
      const val = s.iCalc * scale;
      if (val < revMinY) { revMinY = val; epc = s.eActual; }
      e.push(s.eActual); y.push(val);
      yAn.push(s.iAnalyte * scale); yInt.push(s.iInterf * scale); yBg.push(s.iBg * scale);
      clippedArr.push(s.clipped);
    }
    return {
      e, y, yAn, yInt, yBg, clippedArr, clipCount, rf: safeRf, scale, splitIdx,
      epa, ipa: fwdMaxY, epc, ipc: revMinY,
      deltaEpMv: Math.abs(epa - epc) * 1000.0,
      baselineAvg: baseCnt ? baseSum / baseCnt : 0
    };
  }

  function runChannelDPV(channel, rf, geo, cfg, noisy = true) {
    const safeRf = (Number.isFinite(rf) && rf > 0) ? rf : 1;
    const vAna = getAnalogRail(cfg.v_lipo, noisy);
    const vVgnd = dacQuantize(vAna / 2.0, vAna);
    const step = Math.max(0.002, Math.abs(cfg.dpv_step || 0.005));
    const pulse = Math.max(0.005, Math.abs(cfg.dpv_pulse || 0.05));
    const tpMs = Math.max(10, Math.min(200, cfg.dpv_pulse_width_ms || 50));
    const eStart = Math.min(cfg.dpv_start, cfg.dpv_end - step);
    const eEnd = Math.max(cfg.dpv_end, eStart + step);
    const scale = channel === 'glucose' ? 1e6 : 1e9;

    const tauMs = Math.max(2.0, 12.0 * (geo.Ru_ohm / 1133.0) * geo.areaScale);
    const capCoeff = channel === 'glucose' ? 0.025 : 0.004;
    const iCapDecay = ((pulse / Math.max(50, geo.Ru_ohm)) * capCoeff) * Math.exp(-tpMs / tauMs) * scale;
    const pwFaradaicScale = Math.min(1.15, Math.max(0.75, 1.0 + 0.08 * Math.log(50.0 / tpMs)));

    const e = [], y = [], yAn = [], yInt = [], yBg = [], clippedArr = [];
    let clipCount = 0;
    let maxY = -Infinity, ep = eStart;
    let peakAnalyteDelta = 0, peakInterfDelta = 0, maxIrDropV = 0;

    for (let pot = eStart; pot <= eEnd + 1e-9; pot += step) {
      const s1 = measureSample(vVgnd, vAna, pot, channel, safeRf, 1, false, geo, cfg, noisy);
      const s2 = measureSample(vVgnd, vAna, pot + pulse, channel, safeRf, 1, true, geo, cfg, noisy);
      const isClip = s1.clipped || s2.clipped;
      if (isClip) clipCount++;

      const di = (s2.iCalc - s1.iCalc) * scale * pwFaradaicScale + iCapDecay;
      const diAn = (s2.iAnalyte - s1.iAnalyte) * scale * pwFaradaicScale;
      const diInt = (s2.iInterf - s1.iInterf) * scale * pwFaradaicScale;
      const diBg = (s2.iBg - s1.iBg) * scale * pwFaradaicScale + iCapDecay;
      const ir = Math.max(s1.irDropV, s2.irDropV);
      if (ir > maxIrDropV) maxIrDropV = ir;

      e.push(s1.eActual);
      y.push(di);
      yAn.push(diAn);
      yInt.push(diInt);
      yBg.push(diBg);
      clippedArr.push(isClip);
    }

    const nPts = e.length;
    const tailCount = Math.max(1, Math.floor(nPts * 0.1));
    let baseStart = 0, baseEnd = 0;
    for (let i = 0; i < tailCount; i++) baseStart += y[i];
    for (let i = nPts - tailCount; i < nPts; i++) baseEnd += y[i];
    baseStart /= tailCount;
    baseEnd /= tailCount;
    const eSpan = (nPts > 1 && Math.abs(e[nPts - 1] - e[0]) > 1e-9) ? (e[nPts - 1] - e[0]) : 1;

    let auc = 0;
    for (let i = 0; i < nPts; i++) {
      const frac = (e[i] - e[0]) / eSpan;
      const baseVal = baseStart + (baseEnd - baseStart) * frac;
      if (cfg.dpv_baseline_sub) {
        y[i] = y[i] - baseVal;
      }
      if (i > 0) {
        const fracPrev = (e[i - 1] - e[0]) / eSpan;
        const basePrev = baseStart + (baseEnd - baseStart) * fracPrev;
        const h0 = Math.max(0, cfg.dpv_baseline_sub ? y[i - 1] : (y[i - 1] - basePrev));
        const h1 = Math.max(0, cfg.dpv_baseline_sub ? y[i] : (y[i] - baseVal));
        auc += 0.5 * (h0 + h1) * Math.abs(e[i] - e[i - 1]);
      }
      if (y[i] > maxY) {
        maxY = y[i];
        ep = e[i];
        peakAnalyteDelta = Math.abs(yAn[i]);
        peakInterfDelta = Math.abs(yInt[i]);
      }
    }

    return {
      e, y, yAn, yInt, yBg, clippedArr, clipCount, rf: safeRf, scale,
      ep, ip: isFinite(maxY) ? maxY : 0,
      auc, capDecayVal: iCapDecay, baselineSub: !!cfg.dpv_baseline_sub,
      peakAnalyteDelta, peakInterfDelta, maxIrDropV
    };
  }

  // Compute Linear Regression R^2 & Sensitivity across 6-point calibration ladder
  function computeAnalyticalMetrics(channel, dpv, cv, rf, geo, cfg, noisy = false) {
    const isGlu = channel === 'glucose';
    const safeRf = (Number.isFinite(rf) && rf > 0) ? rf : 1;
    const safeFsr = (Number.isFinite(cfg.adc_fsr) && cfg.adc_fsr > 0) ? cfg.adc_fsr : 2.048;
    const vAna = getAnalogRail(cfg.v_lipo, false);
    const vVgnd = dacQuantize(vAna / 2.0, vAna);
    const bio = getSweatBioFactors(cfg);
    const tpMs = Math.max(10, Math.min(200, cfg.dpv_pulse_width_ms || 50));
    const pwFaradaicScale = Math.min(1.15, Math.max(0.75, 1.0 + 0.08 * Math.log(50.0 / tpMs)));

    const calConcs = isGlu ? [50, 150, 300, 600, 1000, 1500] : [10, 30, 65, 120, 180, 250];
    const calIps = [];
    const ePeakNom = (isGlu ? 0.25 : 0.18) + bio.phShift;
    const pulse = Math.max(0.005, cfg.dpv_pulse || 0.05);

    calConcs.forEach(c => {
      const tmpCfg = {
        ...cfg,
        we1_dummy: false,
        glucose_uM: isGlu ? c : cfg.glucose_uM,
        cortisol_ng_ml: isGlu ? cfg.cortisol_ng_ml : c
      };
      const p1 = measureSample(vVgnd, vAna, ePeakNom - pulse * 0.5, channel, safeRf, 1, false, geo, tmpCfg, noisy);
      const p2 = measureSample(vVgnd, vAna, ePeakNom + pulse * 0.5, channel, safeRf, 1, true, geo, tmpCfg, noisy);
      const di = (p2.iCalc - p1.iCalc) * (isGlu ? 1e6 : 1e9) * pwFaradaicScale;
      calIps.push(di);
    });

    const n = calConcs.length;
    const meanX = calConcs.reduce((a, b) => a + b, 0) / n;
    const meanY = calIps.reduce((a, b) => a + b, 0) / n;
    let ssXY = 0, ssXX = 0, ssYY = 0;
    for (let i = 0; i < n; i++) {
      const dx = calConcs[i] - meanX;
      const dy = calIps[i] - meanY;
      ssXY += dx * dy;
      ssXX += dx * dx;
      ssYY += dy * dy;
    }
    const slopeRaw = ssXX > 0 ? ssXY / ssXX : 0;
    const intercept = meanY - slopeRaw * meanX;
    let ssRes = 0;
    for (let i = 0; i < n; i++) {
      const pred = slopeRaw * calConcs[i] + intercept;
      ssRes += Math.pow(calIps[i] - pred, 2);
    }
    const r2 = ssYY > 0 ? Math.max(0, Math.min(1, 1 - ssRes / ssYY)) : 0;

    const safeAreaCm2 = Math.max(1e-6, geo.area_cm2);
    const sensitivity = isGlu
      ? (Math.max(1e-6, slopeRaw) * 1000.0) / safeAreaCm2
      : Math.max(1e-6, slopeRaw) / safeAreaCm2;

    const vThermal = Math.sqrt(4 * 1.38e-23 * bio.tempK * safeRf * 1600);
    const vAdcQuant = (safeFsr / 32768.0) / Math.sqrt(12);
    const vNoiseTot = Math.sqrt(vThermal * vThermal + vAdcQuant * vAdcQuant + 30e-6 * 30e-6);
    const sigmaI = (vNoiseTot / safeRf) * (isGlu ? 1e6 : 1e9) * 3.5;

    const lod = slopeRaw > 1e-9 ? (3.0 * sigmaI) / slopeRaw : 0;
    const loq = slopeRaw > 1e-9 ? (10.0 * sigmaI) / slopeRaw : 0;

    const iAn = Math.max(1e-6, dpv.peakAnalyteDelta || 0);
    const iInt = dpv.peakInterfDelta || 0;
    const kSel = iInt / iAn;
    const selectivityPct = Math.max(0, Math.min(100, (1.0 / (1.0 + kSel)) * 100.0));

    const totalClip = (cv.clipCount || 0) + (dpv.clipCount || 0);
    const clipIntegrity = Math.max(0, 100 - totalClip * 3.5);
    const snr = Math.abs(dpv.ip || 0) / Math.max(1e-6, sigmaI);
    const snrScore = Math.min(100, (Math.log10(Math.max(1, snr)) / 3.2) * 100);
    const irPenalty = Math.min(30, (dpv.maxIrDropV || 0) * 280);
    const r2Score = Math.max(0, (r2 - 0.90) / 0.10) * 100;
    const sensRetention = Math.max(0, Math.min(100, 100 * bio.bioGain - irPenalty * 0.5));

    const efficiency = Math.max(0, Math.min(100,
      0.28 * selectivityPct +
      0.25 * clipIntegrity +
      0.20 * snrScore +
      0.17 * r2Score +
      0.10 * sensRetention -
      irPenalty * 0.35
    ));

    return {
      calConcs, calIps, slopeRaw, intercept,
      sensitivity, sigmaI, lod, loq,
      kSel, selectivityPct, r2,
      snr, irDropMv: (dpv.maxIrDropV || 0) * 1000,
      totalClip, efficiency
    };
  }

  /**
   * Simulate Electrochemical Impedance Spectroscopy (EIS) via a Randles Equivalent Circuit
   * (Rs + Cdl || (Rct + Warburg Zw)) across log-spaced frequencies from fMax -> fMin.
   */
  function runChannelEIS(channel, rf, geo, cfg, noisy = true) {
    const isGlu = channel === 'glucose';
    const isDummy = isGlu && !!cfg.we1_dummy;
    const safeRf = (Number.isFinite(rf) && rf > 0) ? rf : 1;
    const vAna = getAnalogRail(cfg.v_lipo, noisy);
    const vVgnd = dacQuantize(vAna / 2.0, vAna);
    const bio = getSweatBioFactors(cfg);

    const fMin = Math.max(0.01, (typeof cfg.eis_freq_min === 'number' && Number.isFinite(cfg.eis_freq_min)) ? cfg.eis_freq_min : 0.1);
    const fMax = Math.max(fMin * 10, (typeof cfg.eis_freq_max === 'number' && Number.isFinite(cfg.eis_freq_max)) ? cfg.eis_freq_max : 100000);
    const ptsDec = Math.max(4, Math.min(16, cfg.eis_pts_dec || 8));
    const nPts = Math.max(8, Math.min(120, Math.round(Math.log10(fMax / fMin) * ptsDec) + 1));
    const vacPeak = Math.max(0.001, Math.min(0.1, ((cfg.eis_ac_mv || 10) / 1000) * Math.SQRT2));
    const dcBias = (typeof cfg.eis_dc_bias === 'number' && Number.isFinite(cfg.eis_dc_bias)) ? cfg.eis_dc_bias : 0.22;
    const vDac = dacQuantize(vVgnd + dcBias, vAna);

    let rsOhm = isDummy ? 0 : geo.Ru_ohm;
    let rctOhm = 100e3;
    let cdlF = 1e-6;
    let sigmaW = 0;

    if (isDummy) {
      rctOhm = Math.max(1, Number.isFinite(cfg.we1_dummy_ohm) ? cfg.we1_dummy_ohm : 100e3);
      cdlF = 15e-12; // trace parasitic capacitance (~15 pF)
      sigmaW = 0;
    } else if (isGlu) {
      const glu = Math.max(0, Number.isFinite(cfg.glucose_uM) ? cfg.glucose_uM : 250);
      let interfR = 0;
      const gluMap = cfg.gluInterf || {};
      GLU_INTERFERENTS_DEF.forEach(d => {
        const st = gluMap[d.key];
        if (st && st.enabled && st.conc > 0) interfR += st.conc * 4.0;
      });
      const baseRct = 4200.0 / (geo.areaScale * Math.max(0.4, bio.bioGain));
      rctOhm = baseRct / (1.0 + 0.0022 * glu) + interfR;
      cdlF = 1.8e-6 * geo.areaScale;
      sigmaW = 420.0 / geo.areaScale;
    } else {
      const cor = Math.max(0, Number.isFinite(cfg.cortisol_ng_ml) ? cfg.cortisol_ng_ml : 65);
      let interfR = 0;
      const corMap = cfg.corInterf || {};
      COR_INTERFERENTS_DEF.forEach(d => {
        const st = corMap[d.key];
        if (st && st.enabled && st.conc > 0) interfR += st.conc * 6.0;
      });
      // Label-free cortisol aptamer/antibody blocking increases charge-transfer resistance with concentration
      const baseRct = 6500.0 * (1.0 + 0.0095 * cor) / (geo.areaScale * Math.max(0.4, bio.bioGain));
      rctOhm = baseRct + interfR;
      cdlF = 0.95e-6 * geo.areaScale;
      sigmaW = 850.0 / geo.areaScale;
    }

    const dcCell = solveCellWithIRDrop(vDac - vVgnd, channel, 1, false, geo, cfg);
    const freqHz = [], logF = [], zReal = [], zImagNeg = [], zMag = [], phaseNegDeg = [], clippedArr = [];
    let clipCount = 0;
    let maxPhaseDeg = 0;

    for (let i = 0; i < nPts; i++) {
      const frac = i / (nPts - 1);
      const f = fMax * Math.pow(fMin / fMax, frac); // sweep high freq -> low freq
      const w = 2.0 * Math.PI * f;
      const sqrtW = Math.sqrt(w);
      const wRe = sigmaW / sqrtW;
      const wIm = -wRe;

      const zfRe = rctOhm + wRe;
      const zfIm = wIm;
      const denomF = Math.max(1e-18, zfRe * zfRe + zfIm * zfIm);
      const gP = zfRe / denomF;
      const bP = w * cdlF - zfIm / denomF;
      const denomP = Math.max(1e-18, gP * gP + bP * bP);

      let zr = rsOhm + gP / denomP;
      let ziNeg = bP / denomP; // -Z'' (Ohms)
      if (noisy) {
        zr *= (1 + randn(0, 0.0035));
        ziNeg *= (1 + randn(0, 0.0045));
      }
      const mag = Math.hypot(zr, ziNeg);
      const phase = Math.atan2(ziNeg, Math.max(1e-9, zr)) * (180.0 / Math.PI);
      if (phase > maxPhaseDeg) maxPhaseDeg = phase;

      // Dedicated EIS AC TIA range (<=10 kOhm) avoids high-frequency C_dl shunt saturation of 1M/10M DC gains
      const eisRf = Math.min(safeRf, 10e3);
      const iAcAmp = vacPeak / Math.max(1.0, mag);
      const tiaPos = opa4197Tia(vDac, dcCell.iTotal + iAcAmp, vAna, eisRf, cfg.sweat_temp_c, false);
      const tiaNeg = opa4197Tia(vDac, dcCell.iTotal - iAcAmp, vAna, eisRf, cfg.sweat_temp_c, false);
      const isClip = tiaPos.clipped || tiaNeg.clipped;
      if (isClip) clipCount++;

      freqHz.push(f);
      logF.push(Math.log10(f));
      zReal.push(zr);
      zImagNeg.push(ziNeg);
      zMag.push(mag);
      phaseNegDeg.push(phase);
      clippedArr.push(isClip);
    }

    return {
      freqHz, logF, zReal, zImagNeg, zMag, phaseNegDeg, clippedArr, clipCount,
      rf: Math.min(safeRf, 10e3), rsOhm, rctOhm, cdlUf: cdlF * 1e6, sigmaW,
      zLowOhm: zMag[zMag.length - 1] || 0,
      maxPhaseDeg, fMaxHz: fMax, fMinHz: fMin
    };
  }

  const api = {
    GLU_INTERFERENTS_DEF,
    COR_INTERFERENTS_DEF,
    makeDefaultInterferents,
    createDefaults,
    randn,
    computeGeometry,
    getSweatBioFactors,
    getAnalogRail,
    dacQuantize,
    evalCellCurrentAtEeff,
    solveCellWithIRDrop,
    opa4197Tia,
    ads1115Diff,
    measureSample,
    runChannelCV,
    runChannelDPV,
    runChannelEIS,
    computeAnalyticalMetrics,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.BiPotPhysics = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
