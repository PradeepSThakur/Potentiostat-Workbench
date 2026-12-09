const test = require('node:test');
const assert = require('node:assert/strict');
const physics = require('../js/physics.js');

const {
  createDefaults,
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
  computeAnalyticalMetrics,
} = physics;

function assertAllFinite(obj, pathPrefix = '') {
  if (typeof obj === 'number') {
    assert.ok(Number.isFinite(obj), `Expected finite number at ${pathPrefix}, got ${obj}`);
  } else if (Array.isArray(obj)) {
    obj.forEach((v, i) => assertAllFinite(v, `${pathPrefix}[${i}]`));
  } else if (obj && typeof obj === 'object') {
    Object.entries(obj).forEach(([k, v]) => assertAllFinite(v, `${pathPrefix}.${k}`));
  }
}

test('computeGeometry: nominal dimensions and zero/negative dimension guards', () => {
  const nom = computeGeometry(2.0, 1.5, 34.0);
  assert.equal(nom.area_mm2, 3.0);
  assert.ok(Math.abs(nom.area_cm2 - 0.03) < 1e-12);
  assert.ok(Math.abs(nom.areaScale - 1.0) < 1e-12);
  assert.ok(nom.Ru_ohm > 1100 && nom.Ru_ohm < 1200);

  // Higher sweat temperature improves ionic conductivity -> lower Ru
  const warm = computeGeometry(2.0, 1.5, 40.0);
  const cool = computeGeometry(2.0, 1.5, 25.0);
  assert.ok(warm.Ru_ohm < nom.Ru_ohm && nom.Ru_ohm < cool.Ru_ohm);

  // Zero / negative / NaN guards must never divide by zero or yield NaN/Infinity
  [
    computeGeometry(0, 0, 34.0),
    computeGeometry(-2, -1, 34.0),
    computeGeometry(NaN, NaN, NaN),
  ].forEach(g => {
    assertAllFinite(g, 'computeGeometryGuard');
    assert.ok(g.area_cm2 > 0);
    assert.ok(g.Ru_ohm > 0);
  });
});

test('getAnalogRail & dacQuantize: LDO dropout below 3.478V and 12-bit DAC clamping', () => {
  assert.equal(getAnalogRail(4.2, false), 3.30);
  assert.equal(getAnalogRail(3.478, false), 3.30);

  // Below 3.478V dropout threshold -> loses 178mV across MCP1700 LDO
  const drop = getAnalogRail(3.20, false);
  assert.ok(Math.abs(drop - 3.022) < 1e-9);
  assert.equal(getAnalogRail(0.3, false), 0.5);

  // 12-bit DAC quantization
  const vAna = 3.30;
  assert.equal(dacQuantize(-1, vAna), 0);
  assert.equal(dacQuantize(5, vAna), vAna);
  const mid = dacQuantize(1.65, vAna);
  assert.ok(Math.abs(mid - 1.65) < (vAna / 4095));
  assertAllFinite(dacQuantize(1.0, 0), 'dacZeroRef');
});

test('opa4197Tia: linear gain vs LDO dropout clipping and edge guards', () => {
  const vAnaNom = getAnalogRail(3.70, false); // 3.30 V
  const vDac = vAnaNom / 2;

  // Small current stays in linear region
  const lin = opa4197Tia(vDac, 2e-6, vAnaNom, 100e3, 34.0, false);
  assert.equal(lin.clipped, false);
  const expected = vDac - (2e-6 + 5e-12) * 100e3 + 25e-6;
  assert.ok(Math.abs(lin.vOut - expected) < 1e-12);

  // Under LiPo dropout (3.20V -> 3.022V rail) + high current/gain -> hits lower rail 0.02V and clips
  const vAnaDrop = getAnalogRail(3.20, false);
  const vDacDrop = vAnaDrop / 2;
  const clipLo = opa4197Tia(vDacDrop, 30e-6, vAnaDrop, 100e3, 34.0, false);
  assert.equal(clipLo.clipped, true);
  assert.equal(clipLo.vOut, 0.02);

  // Negative current hitting upper rail clips at vAna - 0.02
  const clipHi = opa4197Tia(vDacDrop, -30e-6, vAnaDrop, 100e3, 34.0, false);
  assert.equal(clipHi.clipped, true);
  assert.ok(Math.abs(clipHi.vOut - (vAnaDrop - 0.02)) < 1e-12);

  // Zero/negative Rf and small vAna guard
  const zeroRf = opa4197Tia(1.5, 1e-6, 3.3, 0, NaN, false);
  assertAllFinite(zeroRf, 'opaZeroRf');
});

test('ads1115Diff: 16-bit LSB resolution, FSR saturation, and zero-division guards', () => {
  const fsr = 2.048;
  const lsb = fsr / 32768.0;

  assert.equal(ads1115Diff(1.65, 1.65, fsr), 0);
  // Saturation positive & negative
  assert.ok(Math.abs(ads1115Diff(5.0, 0.0, fsr) - (32767 * lsb)) < 1e-12);
  assert.ok(Math.abs(ads1115Diff(0.0, 5.0, fsr) - (-32768 * lsb)) < 1e-12);
  // Quantization step check
  assert.ok(Math.abs(ads1115Diff(1.65 + 10.4 * lsb, 1.65, fsr) - 10 * lsb) < 1e-12);

  // Zero/negative/NaN FSR guards must not return NaN
  [0, -2.048, NaN, Infinity].forEach(badFsr => {
    const res = ads1115Diff(1.7, 1.65, badFsr);
    assert.ok(Number.isFinite(res), `ads1115Diff produced ${res} for fsr=${badFsr}`);
  });
});

test('solveCellWithIRDrop & evalCellCurrentAtEeff: WE1 dummy resistor mode & IR drop convergence', () => {
  const cfg = createDefaults();
  const geo = computeGeometry(cfg.channel_L_mm, cfg.channel_W_mm, cfg.sweat_temp_c);

  // Dummy cell mode follows Ohm's law strictly with 0 interferent, 0 bg, 0 IR drop
  cfg.we1_dummy = true;
  cfg.we1_dummy_ohm = 100e3;
  const dummy = solveCellWithIRDrop(0.5, 'glucose', 1, false, geo, cfg);
  assert.equal(dummy.irDropV, 0);
  assert.equal(dummy.iInterf, 0);
  assert.equal(dummy.iBg, 0);
  assert.ok(Math.abs(dummy.iTotal - 0.5 / 100e3) < 1e-15);

  // Dummy zero-ohm guard
  cfg.we1_dummy_ohm = 0;
  assertAllFinite(solveCellWithIRDrop(0.5, 'glucose', 1, false, geo, cfg), 'dummyZeroOhm');

  // Active enzymatic glucose cell with interferent deconvolution invariant
  cfg.we1_dummy = false;
  cfg.gluInterf.uricAcid.enabled = true;
  cfg.gluInterf.uricAcid.conc = 100;
  const active = solveCellWithIRDrop(0.25, 'glucose', 1, false, geo, cfg);
  assert.ok(active.iAnalyte > 0);
  assert.ok(active.iInterf > 0);
  assert.ok(active.irDropV > 0);
  assert.ok(Math.abs(active.iTotal - (active.iAnalyte + active.iInterf + active.iBg)) < 1e-15);
});

test('measureSample: differential TIA/ADC recovery and zero-Rf guard', () => {
  const cfg = createDefaults();
  cfg.we1_dummy = true;
  cfg.we1_dummy_ohm = 100e3;
  const geo = computeGeometry(cfg.channel_L_mm, cfg.channel_W_mm, cfg.sweat_temp_c);
  const vAna = 3.30;
  const vVgnd = dacQuantize(1.65, vAna);

  const s = measureSample(vVgnd, vAna, 0.40, 'glucose', 100e3, 1, false, geo, cfg, false);
  // I = E / 100k = 0.40 / 100k = 4 uA -> Rf=100k -> Vadc ~ -0.40V -> iCalc ~ +4 uA
  assert.ok(Math.abs(s.iCalc - 4.0e-6) < 0.05e-6);
  assert.equal(s.clipped, false);

  const zeroRfSample = measureSample(vVgnd, vAna, 0.2, 'glucose', 0, 1, false, geo, cfg, false);
  assertAllFinite(zeroRfSample, 'measureSampleZeroRf');
});

test('runChannelCV: Randles-Sevcik kinetics (scan rate) & Nernstian sweat pH shift', () => {
  const cfgSlow = createDefaults();
  cfgSlow.cv_scan_rate_mvs = 25;
  const cfgFast = createDefaults();
  cfgFast.cv_scan_rate_mvs = 100;
  const geo = computeGeometry(2.0, 1.5, 34.0);

  const slowCv = runChannelCV('glucose', cfgSlow.rf_glucose, geo, cfgSlow, false);
  const fastCv = runChannelCV('glucose', cfgFast.rf_glucose, geo, cfgFast, false);

  // Faradaic peak increases with sqrt(v), background increases linearly, ΔEp widens
  assert.ok(fastCv.ipa > slowCv.ipa * 1.7);
  assert.ok(fastCv.baselineAvg > slowCv.baselineAvg * 2.0);
  assert.ok(fastCv.deltaEpMv > slowCv.deltaEpMv);

  // Sweat pH effect: acidic pH shifts Ep positive vs alkaline pH
  const cfgAcid = createDefaults(); cfgAcid.sweat_ph = 5.0;
  const cfgAlk = createDefaults();  cfgAlk.sweat_ph = 7.5;
  const cvAcid = runChannelCV('glucose', cfgAcid.rf_glucose, geo, cfgAcid, false);
  const cvAlk = runChannelCV('glucose', cfgAlk.rf_glucose, geo, cfgAlk, false);
  assert.ok(cvAcid.epa > cvAlk.epa);
});

test('runChannelDPV: baseline subtraction, capacitive RC decay vs pulse width, & AUC', () => {
  const cfgRaw = createDefaults();
  cfgRaw.dpv_baseline_sub = false;
  cfgRaw.dpv_pulse_width_ms = 15; // short pulse -> higher capacitive residual

  const cfgSub = createDefaults();
  cfgSub.dpv_baseline_sub = true;
  cfgSub.dpv_pulse_width_ms = 15;

  const cfgLong = createDefaults();
  cfgLong.dpv_pulse_width_ms = 150;

  const geo = computeGeometry(2.0, 1.5, 34.0);
  const rawDpv = runChannelDPV('glucose', cfgRaw.rf_glucose, geo, cfgRaw, false);
  const subDpv = runChannelDPV('glucose', cfgSub.rf_glucose, geo, cfgSub, false);
  const longDpv = runChannelDPV('glucose', cfgLong.rf_glucose, geo, cfgLong, false);

  assert.ok(rawDpv.capDecayVal > longDpv.capDecayVal);
  // Tail end current after linear baseline subtraction sits close to 0 uA
  assert.ok(Math.abs(subDpv.y[0]) < Math.abs(rawDpv.y[0]));
  assert.ok(subDpv.auc > 0 && Number.isFinite(subDpv.auc));
  assert.ok(subDpv.ep >= cfgSub.dpv_start && subDpv.ep <= cfgSub.dpv_end);
});

test('computeAnalyticalMetrics: linearity regression and extreme rail-clipping / zero-division guards', () => {
  const cfgNom = createDefaults();
  cfgNom.rf_glucose = 10e3; // 10k range stays unclipped up to 1500 uM
  const geoNom = computeGeometry(cfgNom.channel_L_mm, cfgNom.channel_W_mm, cfgNom.sweat_temp_c);
  const cv = runChannelCV('glucose', cfgNom.rf_glucose, geoNom, cfgNom, false);
  const dpv = runChannelDPV('glucose', cfgNom.rf_glucose, geoNom, cfgNom, false);
  const mGlu10k = computeAnalyticalMetrics('glucose', dpv, cv, cfgNom.rf_glucose, geoNom, cfgNom, false);

  assertAllFinite(mGlu10k, 'metricsGlu10k');
  assert.ok(mGlu10k.r2 > 0.99);
  assert.ok(mGlu10k.sensitivity > 0);
  assert.ok(mGlu10k.lod > 0 && mGlu10k.loq > mGlu10k.lod);
  assert.ok(mGlu10k.efficiency >= 0 && mGlu10k.efficiency <= 100);

  // Cortisol nominal 1M range across 10-250 ng/mL stays linear
  const cvCor = runChannelCV('cortisol', cfgNom.rf_cortisol, geoNom, cfgNom, false);
  const dpvCor = runChannelDPV('cortisol', cfgNom.rf_cortisol, geoNom, cfgNom, false);
  const mCor = computeAnalyticalMetrics('cortisol', dpvCor, cvCor, cfgNom.rf_cortisol, geoNom, cfgNom, false);
  assertAllFinite(mCor, 'metricsCorNom');
  assert.ok(mCor.r2 > 0.99);

  // Default 100k glucose gain saturates upper cal ladder (1000-1500 uM) at TIA rail -> linearity degrades
  const mGlu100k = computeAnalyticalMetrics('glucose', dpv, cv, 100e3, geoNom, cfgNom, false);
  assertAllFinite(mGlu100k, 'metricsGlu100k');
  assert.ok(mGlu100k.r2 < mGlu10k.r2);

  // Rail clipping stress case: LDO dropout + high glucose + high Rf -> guarantees clipCount > 0 and finite metrics
  const cfgClip = createDefaults();
  cfgClip.v_lipo = 3.20;
  cfgClip.glucose_uM = 1800;
  cfgClip.rf_glucose = 1e6;
  cfgClip.channel_L_mm = 4.5;
  cfgClip.channel_W_mm = 2.0;
  const geoClip = computeGeometry(cfgClip.channel_L_mm, cfgClip.channel_W_mm, cfgClip.sweat_temp_c);
  const cvClip = runChannelCV('glucose', cfgClip.rf_glucose, geoClip, cfgClip, false);
  const dpvClip = runChannelDPV('glucose', cfgClip.rf_glucose, geoClip, cfgClip, false);
  const mClip = computeAnalyticalMetrics('glucose', dpvClip, cvClip, cfgClip.rf_glucose, geoClip, cfgClip, false);

  assertAllFinite(mClip, 'metricsSaturation');
  assert.ok(cvClip.clipCount > 0);
  assert.ok(mClip.efficiency >= 0 && mClip.efficiency <= 100);

  // Zero-division edge guard: L=0, W=0, rf=0, adc_fsr=0 must still produce finite numbers
  const cfgZero = createDefaults();
  cfgZero.channel_L_mm = 0;
  cfgZero.channel_W_mm = 0;
  cfgZero.adc_fsr = 0;
  const geoZero = computeGeometry(cfgZero.channel_L_mm, cfgZero.channel_W_mm, cfgZero.sweat_temp_c);
  const cvZero = runChannelCV('glucose', 0, geoZero, cfgZero, false);
  const dpvZero = runChannelDPV('glucose', 0, geoZero, cfgZero, false);
  const mZero = computeAnalyticalMetrics('glucose', dpvZero, cvZero, 0, geoZero, cfgZero, false);
  assertAllFinite(mZero, 'metricsZeroGuards');
});

test('runChannelEIS: Randles Rs/Rct/Warburg behavior, cortisol blocking vs glucose turnover, dummy mode & guards', () => {
  const { runChannelEIS } = physics;
  const cfgBase = createDefaults();
  const geo = computeGeometry(cfgBase.channel_L_mm, cfgBase.channel_W_mm, cfgBase.sweat_temp_c);

  const eisGluLow = runChannelEIS('glucose', cfgBase.rf_glucose, geo, { ...cfgBase, glucose_uM: 50 }, false);
  const eisGluHigh = runChannelEIS('glucose', cfgBase.rf_glucose, geo, { ...cfgBase, glucose_uM: 1000 }, false);
  assertAllFinite(eisGluLow, 'eisGluLow');
  assertAllFinite(eisGluHigh, 'eisGluHigh');

  // High-frequency asymptote approaches solution resistance Rs
  assert.ok(Math.abs(eisGluLow.zReal[0] - eisGluLow.rsOhm) < 15);
  // GOx enzymatic catalysis increases electron transfer -> lower Rct at higher glucose
  assert.ok(eisGluHigh.rctOhm < eisGluLow.rctOhm);
  // Warburg tail makes low-frequency |Z| greater than high-frequency Rs
  assert.ok(eisGluLow.zLowOhm > eisGluLow.rsOhm);

  // Label-free Cortisol affinity binding increases charge-transfer resistance Rct
  const eisCorLow = runChannelEIS('cortisol', cfgBase.rf_cortisol, geo, { ...cfgBase, cortisol_ng_ml: 10 }, false);
  const eisCorHigh = runChannelEIS('cortisol', cfgBase.rf_cortisol, geo, { ...cfgBase, cortisol_ng_ml: 200 }, false);
  assert.ok(eisCorHigh.rctOhm > eisCorLow.rctOhm * 2.0);

  // Dummy cell mode behaves as pure ohmic resistance (~100 kOhm)
  const cfgDummy = { ...cfgBase, we1_dummy: true, we1_dummy_ohm: 100e3 };
  const eisDummy = runChannelEIS('glucose', cfgBase.rf_glucose, geo, cfgDummy, false);
  assert.ok(Math.abs(eisDummy.zReal[eisDummy.zReal.length - 1] - 100e3) < 5);
  assert.ok(Math.abs(eisDummy.zImagNeg[eisDummy.zImagNeg.length - 1]) < 5);

  // Nominal glucose & cortisol EIS stay unclipped using AC TIA gain <= 10kOhm; high Vac on wide/short channel clips
  assert.equal(eisGluLow.clipCount, 0);
  assert.equal(eisCorLow.clipCount, 0);
  const geoShortWide = computeGeometry(0.5, 5.0, 36.0);
  const eisOverload = runChannelEIS('glucose', 10e3, geoShortWide, { ...cfgBase, eis_ac_mv: 50 }, false);
  assert.ok(eisOverload.clipCount > 0);

  // Zero/degenerate frequency & Rf guards
  const eisEdge = runChannelEIS('glucose', 0, geo, { ...cfgBase, eis_freq_min: 0, eis_freq_max: 0, eis_ac_mv: 0 }, false);
  assertAllFinite(eisEdge, 'eisEdgeGuards');
  assert.ok(eisEdge.freqHz.length >= 8);
});

