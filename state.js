/**
 * Workbench UI State, Persistence (localStorage + URL Hash), Scenario Presets & Run Manager
 */
const {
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
} = window.BiPotPhysics;

const GHOST_COLORS = ['#a78bfa', '#fbbf24', '#34d399', '#f472b6', '#94a3b8'];

const state = {
  ...createDefaults(),
  activeTarget: 'we1',
  activeTerminal: 'WE1 GLUCOSE',
  oledMode: 'numeric',
  scanSpeed: '1',
  showDeconv: false,
  theme: 'dark',
  paramsDirty: false,
};

const STORAGE_KEY_STATE = 'wearable_bipot_state_v2';
const STORAGE_KEY_HIST = 'wearable_bipot_history_v1';

function getSerializableUiState() {
  return {
    ...cloneConfigSnapshot(),
    activeTarget: state.activeTarget,
    activeTerminal: state.activeTerminal,
    oledMode: state.oledMode,
    scanSpeed: state.scanSpeed,
    showDeconv: state.showDeconv,
    theme: state.theme,
  };
}

function applyConfigObject(saved) {
  if (!saved || typeof saved !== 'object') return false;
  const defs = createDefaults();
  Object.keys(defs).forEach(k => {
    if (k === 'gluInterf' || k === 'corInterf') return;
    if (typeof saved[k] === typeof defs[k] && (typeof saved[k] !== 'number' || isFinite(saved[k]))) {
      state[k] = saved[k];
    }
  });
  if (saved.gluInterf && typeof saved.gluInterf === 'object') {
    GLU_INTERFERENTS_DEF.forEach(d => {
      const s = saved.gluInterf[d.key];
      if (s && typeof s.enabled === 'boolean' && typeof s.conc === 'number' && isFinite(s.conc)) {
        state.gluInterf[d.key] = { enabled: s.enabled, conc: s.conc };
      }
    });
  }
  if (saved.corInterf && typeof saved.corInterf === 'object') {
    COR_INTERFERENTS_DEF.forEach(d => {
      const s = saved.corInterf[d.key];
      if (s && typeof s.enabled === 'boolean' && typeof s.conc === 'number' && isFinite(s.conc)) {
        state.corInterf[d.key] = { enabled: s.enabled, conc: s.conc };
      }
    });
  }
  if (typeof saved.sampleName === 'string' && saved.sampleName.trim()) {
    const inp = document.getElementById('sampleNameInput');
    if (inp) inp.value = saved.sampleName.trim();
  }
  if (typeof saved.oledMode === 'string') state.oledMode = saved.oledMode === 'bar' ? 'bar' : 'numeric';
  if (typeof saved.scanSpeed === 'string') state.scanSpeed = saved.scanSpeed;
  if (typeof saved.showDeconv === 'boolean') state.showDeconv = saved.showDeconv;
  if (typeof saved.activeTarget === 'string') state.activeTarget = saved.activeTarget;
  if (typeof saved.activeTerminal === 'string') state.activeTerminal = saved.activeTerminal;
  if (saved.theme === 'light' || saved.theme === 'dark') state.theme = saved.theme;
  return true;
}

function saveStateToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(getSerializableUiState()));
  } catch (_) {}
}

function loadStateFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STATE);
    if (!raw) return false;
    return applyConfigObject(JSON.parse(raw));
  } catch (_) {
    return false;
  }
}

function encodeBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Utf8(b64) {
  const norm = b64.replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm.length % 4 ? '='.repeat(4 - (norm.length % 4)) : '';
  const bin = atob(norm + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function buildShareableUrl() {
  const encoded = encodeBase64Utf8(JSON.stringify(getSerializableUiState()));
  const hash = `#cfg=${encoded}`;
  try {
    history.replaceState(null, '', hash);
  } catch (_) {
    window.location.hash = hash;
  }
  return window.location.href;
}

function loadStateFromUrl() {
  try {
    let token = null;
    if (window.location.hash && window.location.hash.includes('cfg=')) {
      const hp = new URLSearchParams(window.location.hash.slice(1));
      token = hp.get('cfg');
    }
    if (!token && window.location.search && window.location.search.includes('cfg=')) {
      const sp = new URLSearchParams(window.location.search);
      token = sp.get('cfg');
    }
    if (!token) return false;
    const parsed = JSON.parse(decodeBase64Utf8(token));
    return applyConfigObject(parsed);
  } catch (_) {
    return false;
  }
}

function applyTheme(theme, persist = false) {
  const next = theme === 'light' ? 'light' : 'dark';
  state.theme = next;
  const isLight = next === 'light';
  document.body.classList.toggle('theme-light', isLight);
  const btn = document.getElementById('btnThemeToggle');
  if (btn) {
    btn.textContent = isLight ? '🌙 Dark' : '☀ Light';
    btn.setAttribute('aria-pressed', String(isLight));
  }
  if (persist) saveStateToStorage();
  if (typeof renderChartsFrame === 'function' && currentRun) {
    renderChartsFrame(anim.progress, performance.now());
  }
  if (typeof updateParamImpactBanner === 'function' && currentRun) {
    updateParamImpactBanner();
  }
}

function saveHistoryToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY_HIST, JSON.stringify(runHistory.slice(0, 5)));
  } catch (_) {}
}

function loadHistoryFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HIST);
    if (!raw) return;
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) {
      runHistory = arr.filter(r => r && r.cfg && r.cvGlu && r.dpvGlu && r.metricsGlu).slice(0, 5);
    }
  } catch (_) {}
}

// Current run + up to 5 previous completed runs (FIFO)
let currentRun = null;
let runHistory = []; // Most recent previous run at index 0, max 5 items
let hiddenGhostIds = new Set();

// Interactive Hover Crosshair + Scroll/Drag Zoom & Pan State
const chartHover = {
  canvasId: null,
  x: 0,
  y: 0,
  active: false,
  needsRedraw: false,
};
const chartViewports = {};  // keyed by spec.key: { xMin, xMax, yMin, yMax } | null
const chartBaseBounds = {}; // keyed by spec.key
const chartDrag = {
  active: false,
  canvasId: null,
  key: null,
  lastX: 0,
  lastY: 0,
  pw: 1,
  ph: 1,
};

const SCENARIO_PRESETS = {
  healthy: {
    label: 'Healthy Resting Sweat',
    sampleName: 'Sweat_Healthy',
    showDeconv: false,
    patch: {
      v_lipo: 3.95, glucose_uM: 120, cortisol_ng_ml: 22, we1_dummy: false,
      rf_glucose: 100e3, rf_cortisol: 1e6, adc_fsr: 2.048, auto_ranging: false,
      channel_L_mm: 2.0, channel_W_mm: 1.5, sweat_ph: 6.0, sweat_temp_c: 33.5,
      cv_scan_rate_mvs: 50, dpv_pulse: 0.05, dpv_pulse_width_ms: 50, dpv_baseline_sub: false,
    },
    gluInt: {},
    corInt: {},
  },
  exercise: {
    label: 'Hyperglycemic Exercise',
    sampleName: 'Sweat_Exercise',
    showDeconv: true,
    patch: {
      v_lipo: 3.75, glucose_uM: 1150, cortisol_ng_ml: 95, we1_dummy: false,
      rf_glucose: 100e3, rf_cortisol: 1e6, adc_fsr: 2.048, auto_ranging: false,
      channel_L_mm: 2.0, channel_W_mm: 1.8, sweat_ph: 5.4, sweat_temp_c: 37.5,
      cv_scan_rate_mvs: 100, dpv_pulse: 0.05, dpv_pulse_width_ms: 50, dpv_baseline_sub: true,
    },
    gluInt: { urea: 25, uricAcid: 60 },
    corInt: {},
  },
  stress_ua: {
    label: 'High-Cortisol Stress + Uric Acid',
    sampleName: 'Sweat_Stress_UA',
    showDeconv: true,
    patch: {
      v_lipo: 3.70, glucose_uM: 320, cortisol_ng_ml: 220, we1_dummy: false,
      rf_glucose: 100e3, rf_cortisol: 1e6, adc_fsr: 2.048, auto_ranging: false,
      channel_L_mm: 2.5, channel_W_mm: 1.5, sweat_ph: 6.4, sweat_temp_c: 35.0,
      cv_scan_rate_mvs: 50, dpv_pulse: 0.05, dpv_pulse_width_ms: 50, dpv_baseline_sub: false,
    },
    gluInt: { uricAcid: 160 },
    corInt: { deoxycortisol11: 90 },
  },
  clipping_demo: {
    label: 'TIA Rail Clipping Demo',
    sampleName: 'Bench_TIA_Clip',
    showDeconv: false,
    patch: {
      v_lipo: 3.32, glucose_uM: 1800, cortisol_ng_ml: 240, we1_dummy: false,
      rf_glucose: 1e6, rf_cortisol: 10e6, adc_fsr: 2.048, auto_ranging: false,
      channel_L_mm: 4.5, channel_W_mm: 2.0, sweat_ph: 6.2, sweat_temp_c: 34.0,
      cv_scan_rate_mvs: 75, dpv_pulse: 0.05, dpv_pulse_width_ms: 30, dpv_baseline_sub: false,
    },
    gluInt: {},
    corInt: {},
  },
};

// Live Hardware Stream State (Web Serial / Web Bluetooth / Packet Sim)
const liveStream = {
  active: false,
  transport: null, // 'serial' | 'ble' | 'sim' | null
  baud: 115200,
  port: null,
  reader: null,
  writer: null,
  bleDevice: null,
  bleRxChar: null,
  bleTxChar: null,
  simTimer: null,
  packetCount: 0,
  mode: 'CV',
  bufferText: '',
  log: [],
  captureRun: null,
};

// 90 FPS Engine Animation State
const anim = {
  running: false,
  paused: false,
  progress: 1.0,
  durationMs: 2200,
  lastFrameTime: performance.now(),
  fpsFrames: 0,
  fpsLastSample: performance.now(),
  measuredFps: 90,
};

let mathAnimTimers = [];

// Student-Style Animated Derivation Modal State
const studentState = {
  kpi: 'sensitivity',
  channel: 'glucose',
  steps: [],
  stepIdx: 0,
  charIdx: 0,
  paused: false,
  timer: null,
};

// Curve Zone Spotlight Modal State
const spotlightState = {
  zoneIdx: 0,
  channel: 'glucose',
  activeOptAction: null,
};

function cloneConfigSnapshot() {
  return {
    sampleName: (document.getElementById('sampleNameInput').value || 'Sample').trim(),
    v_lipo: state.v_lipo,
    glucose_uM: state.glucose_uM,
    cortisol_ng_ml: state.cortisol_ng_ml,
    we1_dummy: state.we1_dummy,
    we1_dummy_ohm: state.we1_dummy_ohm,
    rf_glucose: state.rf_glucose,
    rf_cortisol: state.rf_cortisol,
    adc_fsr: state.adc_fsr,
    auto_ranging: state.auto_ranging,
    channel_L_mm: state.channel_L_mm,
    channel_W_mm: state.channel_W_mm,
    sweat_ph: state.sweat_ph,
    sweat_temp_c: state.sweat_temp_c,
    cv_start: state.cv_start,
    cv_vertex: state.cv_vertex,
    cv_step: state.cv_step,
    cv_scan_rate_mvs: state.cv_scan_rate_mvs,
    dpv_start: state.dpv_start,
    dpv_end: state.dpv_end,
    dpv_step: state.dpv_step,
    dpv_pulse: state.dpv_pulse,
    dpv_pulse_width_ms: state.dpv_pulse_width_ms,
    dpv_baseline_sub: state.dpv_baseline_sub,
    eis_freq_min: state.eis_freq_min,
    eis_freq_max: state.eis_freq_max,
    eis_ac_mv: state.eis_ac_mv,
    eis_dc_bias: state.eis_dc_bias,
    eis_pts_dec: state.eis_pts_dec,
    gluInterf: JSON.parse(JSON.stringify(state.gluInterf)),
    corInterf: JSON.parse(JSON.stringify(state.corInterf)),
  };
}

function computeFullRun() {
  const cfg = cloneConfigSnapshot();
  const geo = computeGeometry(cfg.channel_L_mm, cfg.channel_W_mm, cfg.sweat_temp_c);

  let rf1 = cfg.rf_glucose;
  let rf2 = cfg.rf_cortisol;
  let autoMsgs = [];

  let cvGlu = runChannelCV('glucose', rf1, geo, cfg);
  let dpvGlu = runChannelDPV('glucose', rf1, geo, cfg);

  if (cfg.auto_ranging) {
    const steps = [1e6, 100e3, 10e3];
    while ((cvGlu.clipCount > 0 || dpvGlu.clipCount > 0) && rf1 > 10e3) {
      const idx = steps.indexOf(rf1);
      rf1 = idx >= 0 && idx < steps.length - 1 ? steps[idx + 1] : 10e3;
      cvGlu = runChannelCV('glucose', rf1, geo, cfg);
      dpvGlu = runChannelDPV('glucose', rf1, geo, cfg);
    }
    if (rf1 !== state.rf_glucose) {
      state.rf_glucose = rf1;
      cfg.rf_glucose = rf1;
      autoMsgs.push(`Rf1→${formatOhms(rf1)}`);
    }
  }

  let cvCor = runChannelCV('cortisol', rf2, geo, cfg);
  let dpvCor = runChannelDPV('cortisol', rf2, geo, cfg);

  if (cfg.auto_ranging) {
    const steps = [10e6, 1e6, 100e3];
    while ((cvCor.clipCount > 0 || dpvCor.clipCount > 0) && rf2 > 100e3) {
      const idx = steps.indexOf(rf2);
      rf2 = idx >= 0 && idx < steps.length - 1 ? steps[idx + 1] : 100e3;
      cvCor = runChannelCV('cortisol', rf2, geo, cfg);
      dpvCor = runChannelDPV('cortisol', rf2, geo, cfg);
    }
    if (rf2 !== state.rf_cortisol) {
      state.rf_cortisol = rf2;
      cfg.rf_cortisol = rf2;
      autoMsgs.push(`Rf2→${formatOhms(rf2)}`);
    }
  }

  if (autoMsgs.length) {
    showToast(`Auto-Ranging Mux stepped down: ${autoMsgs.join(', ')}`);
    renderInspector();
  }

  const eisGlu = runChannelEIS('glucose', rf1, geo, cfg);
  const eisCor = runChannelEIS('cortisol', rf2, geo, cfg);
  const metricsGlu = computeAnalyticalMetrics('glucose', dpvGlu, cvGlu, rf1, geo, cfg);
  const metricsCor = computeAnalyticalMetrics('cortisol', dpvCor, cvCor, rf2, geo, cfg);

  return {
    id: Date.now() + Math.random(),
    cfg, geo,
    cvGlu, cvCor, dpvGlu, dpvCor,
    eisGlu, eisCor,
    metricsGlu, metricsCor
  };
}

function formatOhms(val) {
  if (val >= 1e6) return `${(val / 1e6).toFixed(0)} MΩ`;
  return `${(val / 1e3).toFixed(0)} kΩ`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function showToast(msg) {
  const box = document.getElementById('toastBox');
  document.getElementById('toastContent').textContent = msg;
  box.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => box.classList.remove('show'), 2800);
}
