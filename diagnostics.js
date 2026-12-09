/**
 * Interactive SVG Schematic & Zoom, Hardware Inspector, Math/Student Derivation Modals,
 * Curve Zone Spotlight Diagnostics & XIAO ESP32-S3 Web Serial / BLE Telemetry Link
 */
// 5. STATIC SVG & DYNAMIC MICROFLUIDIC GEOMETRY VISUALIZER
// =========================================================================
function countActiveInterferents() {
  let c = 0;
  Object.values(state.gluInterf).forEach(x => { if (x.enabled && x.conc > 0) c++; });
  Object.values(state.corInterf).forEach(x => { if (x.enabled && x.conc > 0) c++; });
  return c;
}

function updateStaticSvg() {
  const vAna = getAnalogRail(state.v_lipo, false);
  const dropout = state.v_lipo < 3.478;
  const geo = computeGeometry(state.channel_L_mm, state.channel_W_mm, state.sweat_temp_c);

  document.getElementById('svgLipoVal').textContent = `${state.v_lipo.toFixed(2)} V`;
  const ldoEl = document.getElementById('svgLdoStatus');
  ldoEl.textContent = dropout ? `${vAna.toFixed(2)}V DROPOUT!` : '3.30V REG OK';
  ldoEl.setAttribute('fill', dropout ? '#ff2a55' : '#34d399');

  const bleEl = document.getElementById('svgBleStatus');
  if (bleEl) {
    bleEl.textContent = liveStream.active ? `${liveStream.transport.toUpperCase()}: STREAMING` : 'LINK: SIMULATED';
    bleEl.setAttribute('fill', liveStream.active ? '#34d399' : '#a5b4fc');
  }

  document.getElementById('svgAutoRangeTag').textContent = `Auto-Range: ${state.auto_ranging ? 'ON' : 'OFF'}`;
  document.getElementById('svgAutoRangeTag').setAttribute('fill', state.auto_ranging ? '#34d399' : '#818cf8');
  document.getElementById('svgModeTag').textContent = liveStream.active ? 'LIVE HW LINK' : (state.we1_dummy ? 'DUMMY CAL' : 'SWEAT PATCH');
  document.getElementById('svgModeTag').setAttribute('fill', liveStream.active ? '#22d3ee' : (state.we1_dummy ? '#fbbf24' : '#34d399'));

  document.getElementById('svgCvSummary').textContent = `CV: ${state.cv_start.toFixed(2)} to ${state.cv_vertex.toFixed(2)}V`;
  document.getElementById('svgDpvSummary').textContent = `DPV: ${state.dpv_start.toFixed(2)} to ${state.dpv_end.toFixed(2)}V`;
  document.getElementById('svgPulseSummary').textContent = `Pulse: ${(state.dpv_pulse * 1000).toFixed(0)}mV | ν: ${state.cv_scan_rate_mvs}mV/s`;
  document.getElementById('svgInterfCount').textContent = `pH ${state.sweat_ph.toFixed(1)} | ${state.sweat_temp_c.toFixed(0)}°C | Int: ${countActiveInterferents()}`;

  document.getElementById('svgDacLsb').textContent = `LSB: ${((vAna / 4095) * 1000).toFixed(3)} mV`;
  document.getElementById('svgVgndVal').textContent = `Ch C VGND: ${(vAna / 2).toFixed(3)}V`;
  document.getElementById('svgReVal').textContent = `${(vAna / 2).toFixed(3)}V VGND`;
  document.getElementById('svgAdcFsr').textContent = `PGA: ±${state.adc_fsr.toFixed(3)} V`;
  document.getElementById('svgAdcLsb').textContent = `LSB: ${((state.adc_fsr / 32768) * 1e6).toFixed(1)} µV`;

  document.getElementById('svgRf1Val').textContent = `Rf1 = ${formatOhms(state.rf_glucose)}`;
  document.getElementById('svgRf2Val').textContent = `Rf2 = ${formatOhms(state.rf_cortisol)}`;
  document.getElementById('svgWe1Val').textContent = state.we1_dummy ? `DUMMY ${formatOhms(state.we1_dummy_ohm)}` : `${state.glucose_uM.toFixed(0)} µM`;
  document.getElementById('svgWe2Val').textContent = `${state.cortisol_ng_ml.toFixed(0)} ng/mL`;

  // Dynamic Microfluidic Channel Cross-Section Sizing
  const chW = 90 + ((state.channel_L_mm - 0.5) / 9.5) * 74; // 90..164 px
  const chH = 22 + ((state.channel_W_mm - 0.5) / 4.5) * 34; // 22..56 px
  const chX = 1051 - chW / 2;
  const chY = 408 - chH / 2;

  const fluid = document.getElementById('svgFluidChannel');
  fluid.setAttribute('x', chX.toFixed(1));
  fluid.setAttribute('y', chY.toFixed(1));
  fluid.setAttribute('width', chW.toFixed(1));
  fluid.setAttribute('height', chH.toFixed(1));

  const padH = Math.max(12, chH - 10);
  const padY = chY + (chH - padH) / 2;
  const padRE = document.getElementById('svgPadRE');
  const padWE1 = document.getElementById('svgPadWE1');
  const padWE2 = document.getElementById('svgPadWE2');
  const padCE = document.getElementById('svgPadCE');

  const reX = chX + 6;
  const ceX = chX + chW - 18;
  const midX = 1051;
  padRE.setAttribute('x', reX.toFixed(1)); padRE.setAttribute('y', padY.toFixed(1)); padRE.setAttribute('height', padH.toFixed(1));
  padWE1.setAttribute('x', (midX - 18).toFixed(1)); padWE1.setAttribute('y', padY.toFixed(1)); padWE1.setAttribute('height', padH.toFixed(1));
  padWE2.setAttribute('x', (midX + 2).toFixed(1)); padWE2.setAttribute('y', padY.toFixed(1)); padWE2.setAttribute('height', padH.toFixed(1));
  padCE.setAttribute('x', ceX.toFixed(1)); padCE.setAttribute('y', padY.toFixed(1)); padCE.setAttribute('height', padH.toFixed(1));

  const dimLine = document.getElementById('svgDimLineL');
  dimLine.setAttribute('x1', (reX + 12).toFixed(1));
  dimLine.setAttribute('x2', (midX - 18).toFixed(1));
  dimLine.setAttribute('y1', (chY + chH + 10).toFixed(1));
  dimLine.setAttribute('y2', (chY + chH + 10).toFixed(1));

  document.getElementById('svgDimTextL').textContent = `L = ${state.channel_L_mm.toFixed(1)} mm | W = ${state.channel_W_mm.toFixed(1)} mm`;
  document.getElementById('svgGeoArea').textContent = `Area A = ${geo.area_cm2.toFixed(3)} cm²`;
  document.getElementById('svgGeoRu').textContent = `Soln Res Ru = ${Math.round(geo.Ru_ohm)} Ω`;

  // Sync Physical Wearable Device & Sweat Patch Illustration
  const devEnvPill = document.getElementById('devEnvPill');
  if (devEnvPill) devEnvPill.textContent = `pH ${state.sweat_ph.toFixed(1)} • ${state.sweat_temp_c.toFixed(1)}°C • L=${state.channel_L_mm.toFixed(1)}mm`;
  const setDevText = (id, txt, fill) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = txt;
    if (fill) el.setAttribute('fill', fill);
  };
  setDevText('devPatchGlu', state.we1_dummy ? `DUM ${formatOhms(state.we1_dummy_ohm)}` : `${state.glucose_uM.toFixed(0)} uM`);
  setDevText('devPatchCor', `${state.cortisol_ng_ml.toFixed(0)} ng`);
  setDevText('devPatchSummary', `SWEAT MATRIX: pH ${state.sweat_ph.toFixed(1)} | ${state.sweat_temp_c.toFixed(1)}°C | Ru ≈ ${Math.round(geo.Ru_ohm)} Ω`);
  setDevText('devPatchGeo', `ACTIVE CHANNEL: L=${state.channel_L_mm.toFixed(1)}mm × W=${state.channel_W_mm.toFixed(1)}mm (${geo.area_mm2.toFixed(2)} mm²)`);
  setDevText('devPcbRf', `${formatOhms(state.rf_glucose)} / ${formatOhms(state.rf_cortisol)}`);
  setDevText('devPcbFsr', `FSR ±${state.adc_fsr.toFixed(3)}V`);
  setDevText('devPcbBat', `${state.v_lipo.toFixed(2)} V`, dropout ? '#ff2a55' : '#34d399');
  setDevText('devLinkBadge', liveStream.active ? `${liveStream.transport.toUpperCase()} STREAM` : 'SIM / USB-C / BLE');
  setDevText('devOledGlu', state.we1_dummy ? `WE1: DUM ${formatOhms(state.we1_dummy_ohm)}` : `GLU: ${state.glucose_uM.toFixed(0)} uM`);
  setDevText('devOledCor', `COR: ${state.cortisol_ng_ml.toFixed(0)} ng/mL`);
  setDevText('devOledBat', dropout ? `BAT: ${state.v_lipo.toFixed(2)}V DROP` : `BAT: ${state.v_lipo.toFixed(2)}V OK`, dropout ? '#ff2a55' : '#fbbf24');
  setDevText('devOledLink', liveStream.active ? `LINK: ${liveStream.transport.toUpperCase()} LIVE` : (state.we1_dummy ? 'MODE: DUMMY CAL' : 'MODE: SWEAT PATCH'));
}

// Interactive Schematic Smooth ViewBox Zoom Engine
const SVG_FULL_VB = { x: 0, y: 0, w: 1180, h: 590 };
const svgZoom = { x: 0, y: 0, w: 1180, h: 590, zoomedEl: null, rafId: null };

function updateSvgZoomUI() {
  const factor = SVG_FULL_VB.w / Math.max(1, svgZoom.w);
  const isZoomed = factor > 1.05;
  const btn = document.getElementById('btnSvgResetZoom');
  const pill = document.getElementById('pcbZoomPill');
  const lbl = document.getElementById('pcbZoomLabel');
  if (btn) {
    btn.textContent = isZoomed ? `🔍 ${factor.toFixed(1)}× Reset` : '🔍 1.0×';
    btn.style.borderColor = isZoomed ? 'rgba(34, 211, 238, 0.75)' : '';
    btn.style.color = isZoomed ? '#a5f3fc' : '';
  }
  if (pill) pill.classList.toggle('visible', isZoomed);
  if (lbl) lbl.textContent = `${factor.toFixed(1)}×`;
}

function animateSvgViewBox(targetVb, durationMs = 280) {
  const svg = document.getElementById('circuitSvg');
  if (!svg) return;
  if (svgZoom.rafId) cancelAnimationFrame(svgZoom.rafId);

  const startVb = { x: svgZoom.x, y: svgZoom.y, w: svgZoom.w, h: svgZoom.h };
  const t0 = performance.now();

  function step(now) {
    const rawT = Math.min(1, Math.max(0, (now - t0) / durationMs));
    const ease = 1 - Math.pow(1 - rawT, 3);
    svgZoom.x = startVb.x + (targetVb.x - startVb.x) * ease;
    svgZoom.y = startVb.y + (targetVb.y - startVb.y) * ease;
    svgZoom.w = startVb.w + (targetVb.w - startVb.w) * ease;
    svgZoom.h = startVb.h + (targetVb.h - startVb.h) * ease;
    svg.setAttribute('viewBox', `${svgZoom.x.toFixed(2)} ${svgZoom.y.toFixed(2)} ${svgZoom.w.toFixed(2)} ${svgZoom.h.toFixed(2)}`);
    updateSvgZoomUI();
    if (rawT < 1) {
      svgZoom.rafId = requestAnimationFrame(step);
    } else {
      svgZoom.rafId = null;
    }
  }
  svgZoom.rafId = requestAnimationFrame(step);
}

function zoomSchematicToElement(el) {
  if (!el || typeof el.getBBox !== 'function') return;
  const box = el.getBBox();
  if (!box || box.width <= 0 || box.height <= 0) return;

  const isTerminal = el.classList.contains('terminal-node');
  const pad = isTerminal ? 58 : 42;
  const aspect = SVG_FULL_VB.w / SVG_FULL_VB.h; // 2.0

  let w = box.width + pad * 2;
  let h = box.height + pad * 2;
  if (w / h < aspect) w = h * aspect;
  else h = w / aspect;

  // Clamp zoom range (~1.5x to ~3.8x)
  w = Math.max(310, Math.min(SVG_FULL_VB.w, w));
  h = w / aspect;

  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const x = Math.max(0, Math.min(SVG_FULL_VB.w - w, cx - w / 2));
  const y = Math.max(0, Math.min(SVG_FULL_VB.h - h, cy - h / 2));

  svgZoom.zoomedEl = el;
  animateSvgViewBox({ x, y, w, h });
}

function resetSchematicZoom() {
  svgZoom.zoomedEl = null;
  animateSvgViewBox(SVG_FULL_VB);
}

function markParamsDirty() {
  state.paramsDirty = true;
  document.getElementById('paramsQueuedBadge').classList.add('visible');
  document.getElementById('btnRunScan').classList.add('btn-queued-pulse');
  document.getElementById('btnInspectorRun').classList.add('btn-queued-pulse');
  const note = document.getElementById('inspectorStatusNote');
  note.textContent = 'Parameters modified — Click RUN SCAN';
  note.style.color = '#fbbf24';
  updateStaticSvg();
  updateParamImpactBanner();
  renderZoneDiagnosticCards();
  saveStateToStorage();
}

function clearParamsDirty() {
  state.paramsDirty = false;
  document.getElementById('paramsQueuedBadge').classList.remove('visible');
  document.getElementById('btnRunScan').classList.remove('btn-queued-pulse');
  document.getElementById('btnInspectorRun').classList.remove('btn-queued-pulse');
  const note = document.getElementById('inspectorStatusNote');
  note.textContent = 'Synced with latest sweep';
  note.style.color = '#34d399';
}

// =========================================================================
// 6. INSPECTOR DRAWER UI
// =========================================================================
function selectTarget(target, terminal = null) {
  state.activeTarget = target;
  state.activeTerminal = terminal || target.toUpperCase();

  document.querySelectorAll('.hw-block').forEach(el => el.classList.remove('active-block'));
  document.querySelectorAll('.terminal-node').forEach(el => el.classList.remove('active-terminal'));
  const blk = document.getElementById(`block-${target === 'geometry' ? 'spe' : target}`);
  if (blk) blk.classList.add('active-block');
  if (terminal) {
    document.querySelectorAll(`.terminal-node[data-terminal="${terminal}"]`).forEach(el => el.classList.add('active-terminal'));
  }

  document.querySelectorAll('#inspectorTabBar .tab-pill').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === target);
  });
  renderInspector();
}

function renderInspector() {
  const body = document.getElementById('inspectorBody');
  const t = state.activeTarget;
  let html = '';

  if (t === 'we1') {
    html = `
      <div>
        <div style="font-family:var(--font-mono);font-size:10px;color:var(--cyan);text-transform:uppercase;">WE1 Hexagon Terminal</div>
        <div style="font-size:15px;font-weight:700;">Sweat Glucose Sensor</div>
      </div>
      <div class="ctrl-group">
        <div class="ctrl-row">
          <span style="color:var(--cyan)">Glucose Concentration</span>
          <strong id="lblGluVal" style="color:#fff">${state.glucose_uM.toFixed(0)} &mu;M</strong>
        </div>
        <input id="inpGluRange" type="range" min="0" max="2500" step="10" value="${state.glucose_uM}" />
        <div class="ctrl-row">
          <input id="inpGluNum" class="num-input" type="number" min="0" max="2500" step="10" value="${state.glucose_uM}" />
          <span style="color:var(--text-dim)">&mu;M</span>
        </div>
        <div class="ctrl-grid-3">
          <button class="choice-btn preset-glu" data-v="100">100 &mu;M</button>
          <button class="choice-btn preset-glu" data-v="500">500 &mu;M</button>
          <button class="choice-btn preset-glu" data-v="2000" style="color:#fda4af;border-color:rgba(255,42,85,0.4)">2000 &mu;M</button>
        </div>
      </div>
      <div class="ctrl-group">
        <div class="ctrl-row">
          <span style="color:var(--amber);font-weight:700;">Calibration Dummy Resistor</span>
          <input id="chkWe1Dummy" type="checkbox" ${state.we1_dummy ? 'checked' : ''} />
        </div>
        <div class="ctrl-grid-3">
          ${[10e3, 100e3, 1e6].map(r => `<button class="choice-btn dummy-ohm-btn ${state.we1_dummy_ohm === r ? 'active-cyan' : ''}" data-ohm="${r}">${formatOhms(r)}</button>`).join('')}
        </div>
      </div>
      <button id="btnJumpInterfG" class="btn btn-secondary btn-sm">Configure Glucose Interferents &rarr;</button>
    `;
  } else if (t === 'we2') {
    html = `
      <div>
        <div style="font-family:var(--font-mono);font-size:10px;color:var(--coral);text-transform:uppercase;">WE2 Hexagon Terminal</div>
        <div style="font-size:15px;font-weight:700;">Sweat Cortisol Sensor</div>
      </div>
      <div class="ctrl-group">
        <div class="ctrl-row">
          <span style="color:var(--coral)">Cortisol Concentration</span>
          <strong id="lblCorVal" style="color:#fff">${state.cortisol_ng_ml.toFixed(0)} ng/mL</strong>
        </div>
        <input id="inpCorRange" class="coral" type="range" min="0" max="300" step="1" value="${state.cortisol_ng_ml}" />
        <div class="ctrl-row">
          <input id="inpCorNum" class="num-input" type="number" min="0" max="300" step="1" value="${state.cortisol_ng_ml}" />
          <span style="color:var(--text-dim)">ng/mL</span>
        </div>
        <div class="ctrl-grid-3">
          <button class="choice-btn preset-cor" data-v="20">20 ng/mL</button>
          <button class="choice-btn preset-cor" data-v="65">65 ng/mL</button>
          <button class="choice-btn preset-cor" data-v="220">220 ng/mL</button>
        </div>
      </div>
      <button id="btnJumpInterfC" class="btn btn-secondary btn-sm">Configure Cortisol Interferents &rarr;</button>
    `;
  } else if (t === 'geometry') {
    const geo = computeGeometry(state.channel_L_mm, state.channel_W_mm, state.sweat_temp_c);
    html = `
      <div>
        <div style="font-family:var(--font-mono);font-size:10px;color:#38bdf8;text-transform:uppercase;">SPE Microfluidic &amp; Sweat Matrix</div>
        <div style="font-size:15px;font-weight:700;">Geometry, Sweat pH &amp; Temperature</div>
      </div>
      <div class="ctrl-group">
        <div class="ctrl-row">
          <span style="color:#fde047">Channel Length / Distance (L)</span>
          <strong id="lblGeoL" style="color:#fff">${state.channel_L_mm.toFixed(1)} mm</strong>
        </div>
        <input id="inpGeoL" class="amber" type="range" min="0.5" max="10.0" step="0.1" value="${state.channel_L_mm}" />
        <div style="font-size:10.5px;color:var(--text-dim)">Increases uncompensated resistance R<sub>u</sub> &prop; L/W, inducing Ohmic IR drop (&Delta;E = I&middot;R<sub>u</sub>) and peak broadening.</div>
      </div>
      <div class="ctrl-group">
        <div class="ctrl-row">
          <span style="color:var(--cyan)">Channel / Electrode Width (W)</span>
          <strong id="lblGeoW" style="color:#fff">${state.channel_W_mm.toFixed(1)} mm</strong>
        </div>
        <input id="inpGeoW" type="range" min="0.5" max="5.0" step="0.1" value="${state.channel_W_mm}" />
        <div style="font-size:10.5px;color:var(--text-dim)">Scales active working electrode area A (cm&sup2;), Faradaic current, and reduces R<sub>u</sub>.</div>
      </div>
      <div class="ctrl-group">
        <div class="ctrl-row">
          <span style="color:#4ade80">Sweat pH (Nernstian Shift)</span>
          <strong id="lblSweatPh" style="color:#fff">${state.sweat_ph.toFixed(1)}</strong>
        </div>
        <input id="inpSweatPh" class="emerald" type="range" min="4.5" max="8.0" step="0.1" value="${state.sweat_ph}" />
        <div class="ctrl-row" style="margin-top:4px;">
          <span style="color:var(--coral)">Skin / Sweat Temp (&deg;C)</span>
          <strong id="lblSweatTemp" style="color:#fff">${state.sweat_temp_c.toFixed(1)} &deg;C</strong>
        </div>
        <input id="inpSweatTemp" class="coral" type="range" min="20.0" max="42.0" step="0.5" value="${state.sweat_temp_c}" />
        <div style="font-size:10.5px;color:var(--text-dim)">Models Nernstian &minus;35 mV/pH E<sub>p</sub> drift, GOx pH optimum (~6.2), thermal diffusion &amp; Johnson noise.</div>
      </div>
      <div class="ctrl-grid-2">
        <div class="kpi-box">
          <div class="kpi-lbl">Active Area (A)</div>
          <div id="lblGeoAreaBox" class="kpi-val" style="color:var(--cyan)">${geo.area_cm2.toFixed(3)} cm&sup2;</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-lbl">Soln Resistance (Ru)</div>
          <div id="lblGeoRuBox" class="kpi-val" style="color:var(--amber)">${Math.round(geo.Ru_ohm)} &Omega;</div>
        </div>
      </div>
    `;
  } else if (t === 'interferents') {
    html = `
      <div>
        <div style="font-family:var(--font-mono);font-size:10px;color:var(--amber);text-transform:uppercase;">Electrochemical Cross-Talk</div>
        <div style="font-size:15px;font-weight:700;">Sweat Matrix Interferences</div>
      </div>
      <div style="font-family:var(--font-mono);font-size:11px;font-weight:700;color:var(--cyan)">WE1 Glucose Interferences</div>
      <div style="display:flex;flex-direction:column;gap:7px;">
        ${GLU_INTERFERENTS_DEF.map(d => {
          const st = state.gluInterf[d.key];
          return `<div class="interf-item ${st.enabled ? 'active' : ''}">
            <div class="ctrl-row">
              <label style="display:flex;align-items:center;gap:7px;cursor:pointer;">
                <input type="checkbox" class="chk-glu-int" data-key="${d.key}" ${st.enabled ? 'checked' : ''} />
                <span style="font-weight:600;color:var(--text-main)">${d.name}</span>
              </label>
              <span class="int-val-lbl" data-lbl="g-${d.key}" style="color:var(--cyan)">${st.conc} ${d.unit}</span>
            </div>
            <input type="range" class="rng-glu-int" data-key="${d.key}" min="${d.min}" max="${d.max}" step="${d.step}" value="${st.conc}" ${st.enabled ? '' : 'disabled'} />
          </div>`;
        }).join('')}
      </div>
      <div style="font-family:var(--font-mono);font-size:11px;font-weight:700;color:var(--coral);margin-top:4px;">WE2 Cortisol Interferences</div>
      <div style="display:flex;flex-direction:column;gap:7px;">
        ${COR_INTERFERENTS_DEF.map(d => {
          const st = state.corInterf[d.key];
          return `<div class="interf-item ${st.enabled ? 'active' : ''}">
            <div class="ctrl-row">
              <label style="display:flex;align-items:center;gap:7px;cursor:pointer;">
                <input type="checkbox" class="chk-cor-int" data-key="${d.key}" ${st.enabled ? 'checked' : ''} />
                <span style="font-weight:600;color:var(--text-main)">${d.name}</span>
              </label>
              <span class="int-val-lbl" data-lbl="c-${d.key}" style="color:var(--coral)">${st.conc} ${d.unit}</span>
            </div>
            <input type="range" class="coral rng-cor-int" data-key="${d.key}" min="${d.min}" max="${d.max}" step="${d.step}" value="${st.conc}" ${st.enabled ? '' : 'disabled'} />
          </div>`;
        }).join('')}
      </div>
    `;
  } else if (t === 'afe') {
    html = `
      <div>
        <div style="font-family:var(--font-mono);font-size:10px;color:var(--emerald);text-transform:uppercase;">OPA4197ID Quad Op-Amp</div>
        <div style="font-size:15px;font-weight:700;">TIA Feedback Resistors (Rf1 &amp; Rf2)</div>
      </div>
      <div class="ctrl-group">
        <div style="font-family:var(--font-mono);font-size:11px;color:var(--cyan)">WE1 Glucose TIA Gain (Rf1)</div>
        <div class="ctrl-grid-3">
          ${[10e3, 100e3, 1e6].map(r => `<button class="choice-btn rf1-btn ${state.rf_glucose === r ? 'active-cyan' : ''}" data-rf="${r}">${formatOhms(r)}</button>`).join('')}
        </div>
        <div style="font-family:var(--font-mono);font-size:11px;color:var(--coral);margin-top:6px;">WE2 Cortisol TIA Gain (Rf2)</div>
        <div class="ctrl-grid-3">
          ${[100e3, 1e6, 10e6].map(r => `<button class="choice-btn rf2-btn ${state.rf_cortisol === r ? 'active-coral' : ''}" data-rf="${r}">${formatOhms(r)}</button>`).join('')}
        </div>
      </div>
      <div style="font-size:11px;color:var(--text-dim);">
        Models 25 &mu;V offset, 5 pA input bias, Johnson thermal noise at ${state.sweat_temp_c.toFixed(1)} &deg;C, and output saturation at 0.02V &amp; V<sub>ANA</sub> &minus; 0.02V.
      </div>
    `;
  } else if (t === 'power') {
    const vAna = getAnalogRail(state.v_lipo, false);
    const dropout = state.v_lipo < 3.478;
    html = `
      <div>
        <div style="font-family:var(--font-mono);font-size:10px;color:var(--amber);text-transform:uppercase;">Power Block &bull; ${state.activeTerminal}</div>
        <div style="font-size:15px;font-weight:700;">3.7V LiPo &amp; MCP1700-3302E LDO</div>
      </div>
      <div class="ctrl-group">
        <div class="ctrl-row">
          <span>LiPo Battery Voltage</span>
          <strong style="color:var(--amber)">${state.v_lipo.toFixed(2)} V</strong>
        </div>
        <input id="inpLipo" class="amber" type="range" min="3.00" max="4.20" step="0.02" value="${state.v_lipo}" />
        <div class="ctrl-row" style="font-size:10px;color:var(--text-muted)">
          <span>3.00V Low</span><span>3.48V Dropout</span><span>4.20V Full</span>
        </div>
      </div>
      <div class="ctrl-grid-2">
        <div class="kpi-box">
          <div class="kpi-lbl">3.3V_ANA Rail</div>
          <div class="kpi-val" style="color:${dropout ? '#ff2a55' : '#34d399'}">${vAna.toFixed(3)} V</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-lbl">Virtual Ground</div>
          <div class="kpi-val" style="color:var(--cyan)">${(vAna / 2).toFixed(3)} V</div>
        </div>
      </div>
    `;
  } else if (t === 'mcu') {
    const logLines = liveStream.log.length ? liveStream.log.slice(-6).map(l => escapeHtml(l)).join('<br>') : 'No packets yet. Connect USB-C Serial, BLE, or test with Simulate.';
    html = `
      <div>
        <div style="font-family:var(--font-mono);font-size:10px;color:var(--indigo);text-transform:uppercase;">Seeed Studio XIAO ESP32-S3</div>
        <div style="font-size:15px;font-weight:700;">Controller, Auto-Ranging &amp; Live Link</div>
      </div>
      <div class="ctrl-group">
        <div class="ctrl-row">
          <span style="color:var(--indigo);font-weight:700;">Hardware Auto-Ranging Mux</span>
          <input id="chkAutoRange" type="checkbox" ${state.auto_ranging ? 'checked' : ''} />
        </div>
        <div style="font-size:11px;color:var(--text-dim);">Automatically steps Rf1/Rf2 down if rail clipping is detected during a sweep.</div>
      </div>
      <div class="ctrl-group">
        <div style="font-family:var(--font-mono);font-size:11px;color:var(--text-dim)">Live Sweep Speed</div>
        <div class="ctrl-grid-3">
          ${[['1','Live 1x'],['2','Fast 2x'],['instant','Instant']].map(([v,lbl]) =>
            `<button class="choice-btn speed-btn ${state.scanSpeed === v ? 'active-cyan' : ''}" data-spd="${v}">${lbl}</button>`
          ).join('')}
        </div>
      </div>
      <div class="ctrl-group">
        <div class="ctrl-row">
          <span style="font-family:var(--font-mono);font-size:11px;color:var(--emerald);font-weight:700;">Live Telemetry Streaming</span>
          <span style="font-family:var(--font-mono);font-size:10px;color:${liveStream.active ? 'var(--emerald)' : 'var(--text-muted)'}">${liveStream.active ? `${liveStream.transport.toUpperCase()} (${liveStream.packetCount} pts)` : 'Offline'}</span>
        </div>
        <div class="ctrl-grid-2">
          <button id="btnInspSerial" class="choice-btn">${liveStream.transport === 'serial' ? 'USB Connected' : 'USB Web Serial'}</button>
          <button id="btnInspBle" class="choice-btn">${liveStream.transport === 'ble' ? 'BLE Connected' : 'BLE Nordic UART'}</button>
        </div>
        <div class="ctrl-grid-2">
          <button id="btnInspSimHw" class="choice-btn">Simulate Stream</button>
          <button id="btnInspProto" class="choice-btn">Sketch &amp; Protocol</button>
        </div>
        ${liveStream.active ? `<button id="btnInspStopHw" class="btn btn-amber btn-sm">Stop &amp; Save Live Run</button>` : ''}
        <div id="inspHwLog" class="hw-log">${logLines}</div>
      </div>
    `;
  } else if (t === 'webserial') {
    const logLines = liveStream.log.length ? liveStream.log.slice(-7).map(l => escapeHtml(l)).join('<br>') : 'Connect XIAO ESP32-S3 over USB-C (Web Serial) or test with Simulate.';
    const isSer = liveStream.active && liveStream.transport === 'serial';
    html = `
      <div>
        <div style="font-family:var(--font-mono);font-size:10px;color:var(--cyan);text-transform:uppercase;">Web Serial (USB-C CDC)</div>
        <div style="font-size:15px;font-weight:700;">XIAO ESP32-S3 USB Bridge</div>
      </div>
      <div class="ctrl-group">
        <div class="ctrl-row">
          <span style="color:var(--text-main);">Baud Rate</span>
          <select id="selSerialBaud" class="num-input" style="width:120px;">
            ${[115200, 230400, 921600].map(b => `<option value="${b}" ${liveStream.baud === b ? 'selected' : ''}>${b} bps</option>`).join('')}
          </select>
        </div>
        <div class="ctrl-grid-2">
          <button id="btnInspSerial" class="btn ${isSer ? 'btn-amber' : 'btn-primary'} btn-sm">${isSer ? 'Connected (USB)' : 'Connect USB-C'}</button>
          <button id="btnInspSimHw" class="choice-btn">Simulate Stream</button>
        </div>
        ${liveStream.active ? `<button id="btnInspStopHw" class="btn btn-amber btn-sm">Stop &amp; Save Live Run</button>` : ''}
      </div>
      <div class="ctrl-group">
        <div style="font-family:var(--font-mono);font-size:11px;color:var(--emerald);font-weight:700;">Bi-Directional Commands</div>
        <div class="ctrl-grid-3">
          <button class="choice-btn hw-cmd-btn" data-cmd="START_CV">START_CV</button>
          <button class="choice-btn hw-cmd-btn" data-cmd="START_DPV">START_DPV</button>
          <button class="choice-btn hw-cmd-btn" data-cmd="SYNC_CFG">SYNC_CFG</button>
        </div>
        <button id="btnInspProto" class="choice-btn">View Sketch &amp; Protocol</button>
      </div>
      <div id="inspHwLog" class="hw-log">${logLines}</div>
    `;
  } else if (t === 'webble') {
    const logLines = liveStream.log.length ? liveStream.log.slice(-7).map(l => escapeHtml(l)).join('<br>') : 'Pair XIAO ESP32-S3 over Nordic UART BLE (6e400001-...) or test with Simulate.';
    const isBle = liveStream.active && liveStream.transport === 'ble';
    html = `
      <div>
        <div style="font-family:var(--font-mono);font-size:10px;color:var(--indigo);text-transform:uppercase;">Web Bluetooth (BLE 5.0 NUS)</div>
        <div style="font-size:15px;font-weight:700;">Wireless Sweat Patch Telemetry</div>
      </div>
      <div class="ctrl-group">
        <div style="font-size:10.5px;color:var(--text-dim);font-family:var(--font-mono);">Service: 6e400001-b5a3-f393-e0a9-e50e24dcca9e</div>
        <div class="ctrl-grid-2">
          <button id="btnInspBle" class="btn ${isBle ? 'btn-amber' : 'btn-primary'} btn-sm">${isBle ? 'Connected (BLE)' : 'Pair BLE Device'}</button>
          <button id="btnInspSimHw" class="choice-btn">Simulate Stream</button>
        </div>
        ${liveStream.active ? `<button id="btnInspStopHw" class="btn btn-amber btn-sm">Stop &amp; Save Live Run</button>` : ''}
      </div>
      <div class="ctrl-group">
        <div style="font-family:var(--font-mono);font-size:11px;color:var(--emerald);font-weight:700;">BLE GATT RX Commands</div>
        <div class="ctrl-grid-3">
          <button class="choice-btn hw-cmd-btn" data-cmd="START_CV">START_CV</button>
          <button class="choice-btn hw-cmd-btn" data-cmd="START_DPV">START_DPV</button>
          <button class="choice-btn hw-cmd-btn" data-cmd="SYNC_CFG">SYNC_CFG</button>
        </div>
        <button id="btnInspProto" class="choice-btn">View Sketch &amp; Protocol</button>
      </div>
      <div id="inspHwLog" class="hw-log">${logLines}</div>
    `;
  } else if (t === 'dacadc') {
    html = `
      <div>
        <div style="font-family:var(--font-mono);font-size:10px;color:var(--purple);text-transform:uppercase;">MCP4728 DAC &amp; ADS1115 ADC</div>
        <div style="font-size:15px;font-weight:700;">Waveform, Scan Rate &amp; PGA</div>
      </div>
      <div class="ctrl-group">
        <div style="font-family:var(--font-mono);font-size:11px;color:var(--cyan)">CV Sweep Parameters (V)</div>
        <div class="ctrl-grid-3">
          <div><label style="font-size:10px;color:var(--text-dim)">Start</label><input id="inpCvStart" class="num-input" type="number" step="0.05" value="${state.cv_start}" /></div>
          <div><label style="font-size:10px;color:var(--text-dim)">Vertex</label><input id="inpCvVertex" class="num-input" type="number" step="0.05" value="${state.cv_vertex}" /></div>
          <div><label style="font-size:10px;color:var(--text-dim)">Step</label><input id="inpCvStep" class="num-input" type="number" step="0.005" min="0.002" value="${state.cv_step}" /></div>
        </div>
        <div class="ctrl-row" style="margin-top:4px;">
          <span style="color:var(--cyan)">CV Scan Rate (&nu;)</span>
          <strong id="lblScanRate" style="color:var(--text-main)">${state.cv_scan_rate_mvs} mV/s</strong>
        </div>
        <input id="inpCvScanRate" type="range" min="10" max="250" step="5" value="${state.cv_scan_rate_mvs}" />
        <div style="font-size:10px;color:var(--text-dim)">Randles&ndash;&Scaron;ev&#269;&iacute;k Faradaic I<sub>p</sub> &prop; &radic;&nu; while capacitive background I<sub>c</sub> &prop; &nu;.</div>
      </div>
      <div class="ctrl-group">
        <div style="font-family:var(--font-mono);font-size:11px;color:var(--cyan)">DPV Sweep Parameters (V)</div>
        <div class="ctrl-grid-2">
          <div><label style="font-size:10px;color:var(--text-dim)">Start</label><input id="inpDpvStart" class="num-input" type="number" step="0.05" value="${state.dpv_start}" /></div>
          <div><label style="font-size:10px;color:var(--text-dim)">End</label><input id="inpDpvEnd" class="num-input" type="number" step="0.05" value="${state.dpv_end}" /></div>
          <div><label style="font-size:10px;color:var(--text-dim)">Step</label><input id="inpDpvStep" class="num-input" type="number" step="0.002" min="0.002" value="${state.dpv_step}" /></div>
          <div><label style="font-size:10px;color:var(--text-dim)">Pulse Amp</label><input id="inpDpvPulse" class="num-input" type="number" step="0.01" min="0.005" value="${state.dpv_pulse}" /></div>
        </div>
        <div class="ctrl-row" style="margin-top:4px;">
          <span style="color:var(--cyan)">DPV Pulse Width (t<sub>p</sub>)</span>
          <strong id="lblDpvPulseWidth" style="color:var(--text-main)">${state.dpv_pulse_width_ms} ms</strong>
        </div>
        <input id="inpDpvPulseWidth" type="range" min="10" max="200" step="5" value="${state.dpv_pulse_width_ms}" />
        <div class="ctrl-row" style="margin-top:4px;">
          <span style="color:var(--emerald);font-weight:600;">Baseline Subtraction &amp; AUC</span>
          <input id="chkDpvBaselineSub" type="checkbox" ${state.dpv_baseline_sub ? 'checked' : ''} />
        </div>
        <div style="font-size:10px;color:var(--text-dim)">Models R<sub>u</sub>&middot;C<sub>dl</sub> capacitive decay e<sup>&minus;t<sub>p</sub>/&tau;</sup> and linear tail baseline subtraction with trapezoidal peak AUC.</div>
      </div>
      <div class="ctrl-group">
        <div style="font-family:var(--font-mono);font-size:11px;color:var(--emerald)">ADS1115 PGA Full-Scale Range</div>
        <div class="ctrl-grid-2">
          ${[2.048, 1.024, 0.512, 0.256].map(f => `<button class="choice-btn fsr-btn ${state.adc_fsr === f ? 'active-emerald' : ''}" data-fsr="${f}">&plusmn;${f.toFixed(3)} V</button>`).join('')}
        </div>
      </div>
    `;
  } else if (t === 'eis') {
    const eisG = currentRun && currentRun.eisGlu;
    const eisC = currentRun && currentRun.eisCor;
    html = `
      <div>
        <div style="font-family:var(--font-mono);font-size:10px;color:var(--emerald);text-transform:uppercase;">Randles Equivalent Circuit</div>
        <div style="font-size:15px;font-weight:700;">Electrochemical Impedance (EIS)</div>
      </div>
      <div class="ctrl-group">
        <div style="font-family:var(--font-mono);font-size:11px;color:var(--cyan);">Frequency Sweep &amp; Perturbation</div>
        <div class="ctrl-grid-2">
          <div><label style="font-size:10px;color:var(--text-dim)">Freq Min (Hz)</label><input id="inpEisFmin" class="num-input" type="number" step="0.05" min="0.01" max="100" value="${state.eis_freq_min}" /></div>
          <div><label style="font-size:10px;color:var(--text-dim)">Freq Max (Hz)</label><input id="inpEisFmax" class="num-input" type="number" step="1000" min="100" max="100000" value="${state.eis_freq_max}" /></div>
        </div>
        <div class="ctrl-row" style="margin-top:4px;">
          <span style="color:var(--cyan)">AC Amplitude (V<sub>ac</sub>)</span>
          <strong id="lblEisAcMv" style="color:var(--text-main)">${state.eis_ac_mv} mV RMS</strong>
        </div>
        <input id="inpEisAcMv" type="range" min="5" max="50" step="1" value="${state.eis_ac_mv}" />
        <div class="ctrl-row" style="margin-top:4px;">
          <span style="color:var(--indigo)">DC Bias (E<sub>dc</sub>)</span>
          <strong id="lblEisDcBias" style="color:var(--text-main)">${state.eis_dc_bias.toFixed(2)} V</strong>
        </div>
        <input id="inpEisDcBias" type="range" min="-0.40" max="0.60" step="0.02" value="${state.eis_dc_bias}" />
      </div>
      <div class="ctrl-group" style="font-family:var(--font-mono);font-size:11px;line-height:1.6;">
        <div style="color:var(--emerald);font-weight:700;">Extracted Randles Parameters (Latest Run)</div>
        ${eisG && eisC ? `
          <div>R<sub>s</sub> (Solution): <strong>${Math.round(eisG.rsOhm)} &Omega;</strong></div>
          <div>WE1 Glu R<sub>ct</sub>: <strong style="color:var(--cyan)">${Math.round(eisG.rctOhm)} &Omega;</strong> | C<sub>dl</sub>: ${eisG.cdlUf.toFixed(2)} &mu;F</div>
          <div>WE2 Cor R<sub>ct</sub>: <strong style="color:var(--coral)">${Math.round(eisC.rctOhm)} &Omega;</strong> | C<sub>dl</sub>: ${eisC.cdlUf.toFixed(2)} &mu;F</div>
          <div>Max &minus;Phase: WE1 ${eisG.maxPhaseDeg.toFixed(1)}&deg; / WE2 ${eisC.maxPhaseDeg.toFixed(1)}&deg;</div>
        ` : `<div style="color:var(--text-dim)">Run a scan to inspect fitted Randles parameters.</div>`}
      </div>
      <div class="ctrl-group">
        <div style="font-size:11px;color:var(--text-dim);line-height:1.45;">
          WE1 GOx turnover decreases interfacial R<sub>ct</sub> with glucose, while WE2 cortisol aptamer binding blocks redox transfer and raises R<sub>ct</sub>. Low-frequency Warburg Z<sub>W</sub> forms the 45&deg; tail.
        </div>
      </div>
    `;
  } else if (t === 'oled') {
    html = `
      <div>
        <div style="font-family:var(--font-mono);font-size:10px;color:var(--cyan);text-transform:uppercase;">GoldenMorning 0.91" OLED</div>
        <div style="font-size:15px;font-weight:700;">128&times;32 Blue Display Mode</div>
      </div>
      <div class="ctrl-group">
        <div class="ctrl-grid-2">
          <button id="btnOledNum" class="choice-btn ${state.oledMode === 'numeric' ? 'active-cyan' : ''}">Numeric Readout</button>
          <button id="btnOledBar" class="choice-btn ${state.oledMode === 'bar' ? 'active-cyan' : ''}">Mini Bar-Graph</button>
        </div>
      </div>
    `;
  }

  body.innerHTML = html;
  bindInspectorEvents();
}

function applyOledMode(mode) {
  state.oledMode = mode;
  document.getElementById('oledNumericGroup').style.display = mode === 'numeric' ? 'block' : 'none';
  document.getElementById('oledBarGroup').style.display = mode === 'bar' ? 'block' : 'none';
  document.getElementById('svgOledModeTag').textContent = mode === 'numeric' ? '[NUMERIC]' : '[BAR-GRAPH]';
  saveStateToStorage();
}

function bindInspectorEvents() {
  const gR = document.getElementById('inpGluRange'), gN = document.getElementById('inpGluNum');
  if (gR && gN) {
    gR.addEventListener('input', e => {
      state.glucose_uM = parseFloat(e.target.value);
      gN.value = state.glucose_uM;
      document.getElementById('lblGluVal').textContent = `${state.glucose_uM.toFixed(0)} µM`;
      markParamsDirty();
    });
    gN.addEventListener('change', e => {
      state.glucose_uM = Math.max(0, Math.min(2500, parseFloat(e.target.value) || 0));
      gR.value = state.glucose_uM;
      document.getElementById('lblGluVal').textContent = `${state.glucose_uM.toFixed(0)} µM`;
      markParamsDirty();
    });
  }
  document.querySelectorAll('.preset-glu').forEach(b => b.addEventListener('click', () => {
    state.we1_dummy = false; state.glucose_uM = parseFloat(b.dataset.v); markParamsDirty(); renderInspector();
  }));
  const chkD = document.getElementById('chkWe1Dummy');
  if (chkD) chkD.addEventListener('change', e => { state.we1_dummy = e.target.checked; markParamsDirty(); });
  document.querySelectorAll('.dummy-ohm-btn').forEach(b => b.addEventListener('click', () => {
    state.we1_dummy = true; state.we1_dummy_ohm = parseFloat(b.dataset.ohm); markParamsDirty(); renderInspector();
  }));

  const cR = document.getElementById('inpCorRange'), cN = document.getElementById('inpCorNum');
  if (cR && cN) {
    cR.addEventListener('input', e => {
      state.cortisol_ng_ml = parseFloat(e.target.value);
      cN.value = state.cortisol_ng_ml;
      document.getElementById('lblCorVal').textContent = `${state.cortisol_ng_ml.toFixed(0)} ng/mL`;
      markParamsDirty();
    });
    cN.addEventListener('change', e => {
      state.cortisol_ng_ml = Math.max(0, Math.min(300, parseFloat(e.target.value) || 0));
      cR.value = state.cortisol_ng_ml;
      document.getElementById('lblCorVal').textContent = `${state.cortisol_ng_ml.toFixed(0)} ng/mL`;
      markParamsDirty();
    });
  }
  document.querySelectorAll('.preset-cor').forEach(b => b.addEventListener('click', () => {
    state.cortisol_ng_ml = parseFloat(b.dataset.v); markParamsDirty(); renderInspector();
  }));

  const jG = document.getElementById('btnJumpInterfG');
  if (jG) jG.addEventListener('click', () => selectTarget('interferents'));
  const jC = document.getElementById('btnJumpInterfC');
  if (jC) jC.addEventListener('click', () => selectTarget('interferents'));

  // Geometry & Sweat Matrix sliders (update readouts in-place for smooth drag)
  const updateGeoBox = () => {
    const geo = computeGeometry(state.channel_L_mm, state.channel_W_mm, state.sweat_temp_c);
    const aEl = document.getElementById('lblGeoAreaBox');
    const rEl = document.getElementById('lblGeoRuBox');
    if (aEl) aEl.textContent = `${geo.area_cm2.toFixed(3)} cm²`;
    if (rEl) rEl.textContent = `${Math.round(geo.Ru_ohm)} Ω`;
  };
  const inpL = document.getElementById('inpGeoL'), inpW = document.getElementById('inpGeoW');
  if (inpL && inpW) {
    inpL.addEventListener('input', e => {
      state.channel_L_mm = parseFloat(e.target.value);
      document.getElementById('lblGeoL').textContent = `${state.channel_L_mm.toFixed(1)} mm`;
      updateGeoBox(); markParamsDirty();
    });
    inpW.addEventListener('input', e => {
      state.channel_W_mm = parseFloat(e.target.value);
      document.getElementById('lblGeoW').textContent = `${state.channel_W_mm.toFixed(1)} mm`;
      updateGeoBox(); markParamsDirty();
    });
  }
  const inpPh = document.getElementById('inpSweatPh'), inpTemp = document.getElementById('inpSweatTemp');
  if (inpPh) {
    inpPh.addEventListener('input', e => {
      state.sweat_ph = parseFloat(e.target.value);
      document.getElementById('lblSweatPh').textContent = state.sweat_ph.toFixed(1);
      markParamsDirty();
    });
  }
  if (inpTemp) {
    inpTemp.addEventListener('input', e => {
      state.sweat_temp_c = parseFloat(e.target.value);
      document.getElementById('lblSweatTemp').textContent = `${state.sweat_temp_c.toFixed(1)} °C`;
      updateGeoBox(); markParamsDirty();
    });
  }

  // Interferents
  document.querySelectorAll('.chk-glu-int').forEach(chk => chk.addEventListener('change', e => {
    state.gluInterf[chk.dataset.key].enabled = e.target.checked;
    markParamsDirty(); renderInspector();
  }));
  document.querySelectorAll('.rng-glu-int').forEach(rng => rng.addEventListener('input', e => {
    const k = rng.dataset.key;
    state.gluInterf[k].conc = parseFloat(e.target.value);
    const def = GLU_INTERFERENTS_DEF.find(x => x.key === k);
    const lbl = document.querySelector(`[data-lbl="g-${k}"]`);
    if (lbl) lbl.textContent = `${state.gluInterf[k].conc} ${def.unit}`;
    markParamsDirty();
  }));
  document.querySelectorAll('.chk-cor-int').forEach(chk => chk.addEventListener('change', e => {
    state.corInterf[chk.dataset.key].enabled = e.target.checked;
    markParamsDirty(); renderInspector();
  }));
  document.querySelectorAll('.rng-cor-int').forEach(rng => rng.addEventListener('input', e => {
    const k = rng.dataset.key;
    state.corInterf[k].conc = parseFloat(e.target.value);
    const def = COR_INTERFERENTS_DEF.find(x => x.key === k);
    const lbl = document.querySelector(`[data-lbl="c-${k}"]`);
    if (lbl) lbl.textContent = `${state.corInterf[k].conc} ${def.unit}`;
    markParamsDirty();
  }));

  // AFE Rf1/Rf2
  document.querySelectorAll('.rf1-btn').forEach(b => b.addEventListener('click', () => {
    state.rf_glucose = parseFloat(b.dataset.rf); markParamsDirty(); renderInspector();
  }));
  document.querySelectorAll('.rf2-btn').forEach(b => b.addEventListener('click', () => {
    state.rf_cortisol = parseFloat(b.dataset.rf); markParamsDirty(); renderInspector();
  }));

  // Power
  const inpLipo = document.getElementById('inpLipo');
  if (inpLipo) inpLipo.addEventListener('input', e => {
    state.v_lipo = parseFloat(e.target.value); markParamsDirty(); renderInspector();
  });

  // MCU & Live Stream
  const chkA = document.getElementById('chkAutoRange');
  if (chkA) chkA.addEventListener('change', e => { state.auto_ranging = e.target.checked; markParamsDirty(); });
  document.querySelectorAll('.speed-btn').forEach(b => b.addEventListener('click', () => {
    state.scanSpeed = b.dataset.spd;
    document.getElementById('scanSpeedSelect').value = state.scanSpeed;
    saveStateToStorage();
    renderInspector();
  }));
  const bSer = document.getElementById('btnInspSerial');
  if (bSer) bSer.addEventListener('click', connectWebSerial);
  const bBle = document.getElementById('btnInspBle');
  if (bBle) bBle.addEventListener('click', connectWebBle);
  const selBaud = document.getElementById('selSerialBaud');
  if (selBaud) selBaud.addEventListener('change', e => { liveStream.baud = parseInt(e.target.value, 10) || 115200; });
  document.querySelectorAll('.hw-cmd-btn').forEach(btn => {
    btn.addEventListener('click', () => sendHardwareCommand(btn.dataset.cmd));
  });
  const bSim = document.getElementById('btnInspSimHw');
  if (bSim) bSim.addEventListener('click', startSimulatedHardwareStream);
  const bProto = document.getElementById('btnInspProto');
  if (bProto) bProto.addEventListener('click', () => document.getElementById('firmwareModal').classList.add('open'));
  const bStopHw = document.getElementById('btnInspStopHw');
  if (bStopHw) bStopHw.addEventListener('click', () => stopLiveHardwareStream(true));

  // DAC/ADC & Scan Rate
  const inpSr = document.getElementById('inpCvScanRate');
  if (inpSr) {
    inpSr.addEventListener('input', e => {
      state.cv_scan_rate_mvs = parseInt(e.target.value, 10) || 50;
      document.getElementById('lblScanRate').textContent = `${state.cv_scan_rate_mvs} mV/s`;
      markParamsDirty();
    });
  }
  const inpPw = document.getElementById('inpDpvPulseWidth');
  if (inpPw) {
    inpPw.addEventListener('input', e => {
      state.dpv_pulse_width_ms = parseInt(e.target.value, 10) || 50;
      document.getElementById('lblDpvPulseWidth').textContent = `${state.dpv_pulse_width_ms} ms`;
      markParamsDirty();
    });
  }
  const chkBSub = document.getElementById('chkDpvBaselineSub');
  if (chkBSub) {
    chkBSub.addEventListener('change', e => {
      state.dpv_baseline_sub = e.target.checked;
      markParamsDirty();
    });
  }
  ['inpCvStart','inpCvVertex','inpCvStep','inpDpvStart','inpDpvEnd','inpDpvStep','inpDpvPulse'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', () => {
      state.cv_start = parseFloat(document.getElementById('inpCvStart').value);
      state.cv_vertex = parseFloat(document.getElementById('inpCvVertex').value);
      state.cv_step = Math.max(0.002, parseFloat(document.getElementById('inpCvStep').value));
      state.dpv_start = parseFloat(document.getElementById('inpDpvStart').value);
      state.dpv_end = parseFloat(document.getElementById('inpDpvEnd').value);
      state.dpv_step = Math.max(0.002, parseFloat(document.getElementById('inpDpvStep').value));
      state.dpv_pulse = Math.max(0.005, parseFloat(document.getElementById('inpDpvPulse').value));
      markParamsDirty();
    });
  });
  document.querySelectorAll('.fsr-btn').forEach(b => b.addEventListener('click', () => {
    state.adc_fsr = parseFloat(b.dataset.fsr); markParamsDirty(); renderInspector();
  }));

  // EIS Controls
  const fMinEl = document.getElementById('inpEisFmin'), fMaxEl = document.getElementById('inpEisFmax');
  if (fMinEl && fMaxEl) {
    const syncEisFreq = () => {
      state.eis_freq_min = Math.max(0.01, Math.min(100, parseFloat(fMinEl.value) || 0.1));
      state.eis_freq_max = Math.max(state.eis_freq_min * 10, Math.min(100000, parseFloat(fMaxEl.value) || 100000));
      markParamsDirty();
    };
    fMinEl.addEventListener('change', syncEisFreq);
    fMaxEl.addEventListener('change', syncEisFreq);
  }
  const acEl = document.getElementById('inpEisAcMv');
  if (acEl) {
    acEl.addEventListener('input', e => {
      state.eis_ac_mv = parseInt(e.target.value, 10) || 10;
      const lbl = document.getElementById('lblEisAcMv');
      if (lbl) lbl.textContent = `${state.eis_ac_mv} mV RMS`;
      markParamsDirty();
    });
  }
  const dcEl = document.getElementById('inpEisDcBias');
  if (dcEl) {
    dcEl.addEventListener('input', e => {
      state.eis_dc_bias = parseFloat(e.target.value);
      const lbl = document.getElementById('lblEisDcBias');
      if (lbl) lbl.textContent = `${state.eis_dc_bias.toFixed(2)} V`;
      markParamsDirty();
    });
  }

  // OLED
  const oN = document.getElementById('btnOledNum'), oB = document.getElementById('btnOledBar');
  if (oN && oB) {
    oN.addEventListener('click', () => { applyOledMode('numeric'); renderInspector(); });
    oB.addEventListener('click', () => { applyOledMode('bar'); renderInspector(); });
  }
}

// =========================================================================
// 7. ANIMATED CALCULATIONS & EFFICIENCY COMPARISON MODAL
// =========================================================================
function getInterfSummary(cfg) {
  const list = [];
  GLU_INTERFERENTS_DEF.forEach(d => { if (cfg.gluInterf[d.key].enabled) list.push(`${d.name.slice(0,4)}(${cfg.gluInterf[d.key].conc})`); });
  COR_INTERFERENTS_DEF.forEach(d => { if (cfg.corInterf[d.key].enabled) list.push(`${d.name.slice(0,4)}(${cfg.corInterf[d.key].conc})`); });
  return list.length ? list.join(', ') : 'None';
}

function drawMiniCalibrationCanvas(mGlu, mCor) {
  const canvas = document.getElementById('canvasCalMini');
  if (!canvas) return;
  const dims = fitCanvas(canvas);
  if (!dims) return;
  const { W, H, dpr } = dims;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.fillStyle = '#050912';
  ctx.fillRect(0, 0, W, H);

  // Two side-by-side mini linear regression plots (Glucose left, Cortisol right)
  const halfW = W / 2;
  function drawMiniReg(ox, w, m, title, color, xUnit, yUnit) {
    const pL = ox + 38, pR = ox + w - 12, pT = 22, pB = H - 22;
    const pw = Math.max(20, pR - pL), ph = Math.max(20, pB - pT);
    const xMax = Math.max(...m.calConcs) * 1.08;
    const yMax = Math.max(...m.calIps, 1) * 1.15;
    const mx = v => pL + (v / xMax) * pw;
    const my = v => pB - (v / yMax) * ph;

    ctx.strokeStyle = '#1e2d45'; ctx.lineWidth = 1;
    ctx.strokeRect(pL, pT, pw, ph);
    ctx.fillStyle = color; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'left';
    ctx.fillText(`${title} (R²=${m.r2.toFixed(4)})`, pL, 14);

    // Fit line
    ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(mx(0), my(Math.max(0, m.intercept)));
    ctx.lineTo(mx(xMax * 0.96), my(m.slopeRaw * xMax * 0.96 + m.intercept));
    ctx.stroke(); ctx.setLineDash([]);

    // Points
    ctx.fillStyle = '#fde047';
    for (let i = 0; i < m.calConcs.length; i++) {
      ctx.beginPath(); ctx.arc(mx(m.calConcs[i]), my(m.calIps[i]), 3.2, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = '#64748b'; ctx.font = '9px monospace'; ctx.textAlign = 'center';
    ctx.fillText(`Conc (${xUnit})`, pL + pw / 2, H - 6);
    ctx.textAlign = 'right';
    ctx.fillText(yMax.toFixed(1), pL - 4, pT + 8);
    ctx.fillText('0', pL - 4, pB);
  }

  drawMiniReg(0, halfW, mGlu, 'WE1 Glucose', '#22d3ee', 'µM', 'µA');
  drawMiniReg(halfW, halfW, mCor, 'WE2 Cortisol', '#fb7185', 'ng/mL', 'nA');
  ctx.restore();
}

function updateMathModalContent(animate = false) {
  if (!currentRun) return;
  const { cfg, geo, dpvGlu, dpvCor, metricsGlu, metricsCor } = currentRun;
  const prev = runHistory.length > 0 ? runHistory[0] : null;

  document.getElementById('mathStep1').innerHTML =
    `A = (L &times; W) / 100 = (<span class="math-val">${cfg.channel_L_mm.toFixed(1)}</span> &times; <span class="math-val">${cfg.channel_W_mm.toFixed(1)}</span>) / 100 = <span class="math-res">${geo.area_cm2.toFixed(3)} cm&sup2;</span><br>` +
    `R<sub>u</sub> = &rho;&middot;L / (W&middot;h) = 17 &times; (<span class="math-val">${(cfg.channel_L_mm/10).toFixed(2)}</span>) / (<span class="math-val">${(cfg.channel_W_mm/10).toFixed(2)}</span> &times; 0.02) = <span class="math-res">${Math.round(geo.Ru_ohm)} &Omega;</span><br>` +
    `Peak IR Drop: &Delta;E<sub>IR,Glu</sub> = <span class="math-val">${metricsGlu.irDropMv.toFixed(2)} mV</span> | &Delta;E<sub>IR,Cor</sub> = <span class="math-val">${metricsCor.irDropMv.toFixed(3)} mV</span>`;

  document.getElementById('mathStep2').innerHTML =
    `S<sub>Glu</sub> = (Slope &times; 1000) / A = (<span class="math-val">${metricsGlu.slopeRaw.toFixed(5)}</span> &times; 1000) / ${geo.area_cm2.toFixed(3)} = <span class="math-res">${metricsGlu.sensitivity.toFixed(1)} &mu;A/(mM&middot;cm&sup2;)</span><br>` +
    `S<sub>Cor</sub> = Slope / A = <span class="math-val">${metricsCor.slopeRaw.toFixed(3)}</span> / ${geo.area_cm2.toFixed(3)} = <span class="math-res">${metricsCor.sensitivity.toFixed(1)} nA/(ng/mL&middot;cm&sup2;)</span>`;

  document.getElementById('mathStep3').innerHTML =
    `&sigma;<sub>Glu</sub> = <span class="math-val">${metricsGlu.sigmaI.toFixed(4)} &mu;A</span> &rarr; LOD = 3&sigma;/m = <span class="math-res">${metricsGlu.lod.toFixed(2)} &mu;M</span> | LOQ = 10&sigma;/m = <span class="math-res">${metricsGlu.loq.toFixed(2)} &mu;M</span><br>` +
    `&sigma;<sub>Cor</sub> = <span class="math-val">${metricsCor.sigmaI.toFixed(3)} nA</span> &rarr; LOD = 3&sigma;/m = <span class="math-res">${metricsCor.lod.toFixed(2)} ng/mL</span> | LOQ = 10&sigma;/m = <span class="math-res">${metricsCor.loq.toFixed(2)} ng/mL</span>`;

  document.getElementById('mathStep4').innerHTML =
    `K<sub>sel</sub> = I<sub>interf</sub> / I<sub>analyte</sub> &nbsp;|&nbsp; Selectivity = 100 / (1 + K<sub>sel</sub>)<br>` +
    `WE1 Glu: K<sub>sel</sub> = <span class="math-val">${metricsGlu.kSel.toFixed(3)}</span> &rarr; Selectivity = <span class="math-res">${metricsGlu.selectivityPct.toFixed(1)}%</span><br>` +
    `WE2 Cor: K<sub>sel</sub> = <span class="math-val">${metricsCor.kSel.toFixed(3)}</span> &rarr; Selectivity = <span class="math-res">${metricsCor.selectivityPct.toFixed(1)}%</span>`;

  document.getElementById('mathStep5').innerHTML =
    `R&sup2; = 1 &minus; (&Sigma;(y<sub>i</sub> &minus; &ycirc;<sub>i</sub>)&sup2; / &Sigma;(y<sub>i</sub> &minus; y&#772;)&sup2;) &nbsp;&rarr;&nbsp; Glu: <span class="math-res">${metricsGlu.r2.toFixed(4)}</span> | Cor: <span class="math-res">${metricsCor.r2.toFixed(4)}</span>`;

  const gDelta = prev ? (metricsGlu.efficiency - prev.metricsGlu.efficiency) : 0;
  const cDelta = prev ? (metricsCor.efficiency - prev.metricsCor.efficiency) : 0;
  document.getElementById('mathStep6').innerHTML =
    `Eff = 0.28&middot;Sel + 0.25&middot;ClipFree + 0.20&middot;SNR + 0.17&middot;R&sup2; + 0.10&middot;Sens &minus; IR_Pen<br>` +
    `WE1 Glucose Efficiency: <span class="math-res">${metricsGlu.efficiency.toFixed(1)}%</span> (${prev ? (gDelta >= 0 ? '+' : '') + gDelta.toFixed(1) + '% vs Prev' : 'Baseline'})<br>` +
    `WE2 Cortisol Efficiency: <span class="math-res">${metricsCor.efficiency.toFixed(1)}%</span> (${prev ? (cDelta >= 0 ? '+' : '') + cDelta.toFixed(1) + '% vs Prev' : 'Baseline'})`;

  // Populate History Comparison Table
  const allRuns = [currentRun, ...runHistory];
  const tbody = document.getElementById('historyTableBody');
  tbody.innerHTML = allRuns.map((r, idx) => {
    const older = allRuns[idx + 1] || null;
    const dG = older ? r.metricsGlu.efficiency - older.metricsGlu.efficiency : null;
    const dStr = dG === null ? '--' : (dG >= 0 ? `<span class="delta-up">▲ +${dG.toFixed(1)}%</span>` : `<span class="delta-down">▼ ${dG.toFixed(1)}%</span>`);
    const clipTot = r.metricsGlu.totalClip + r.metricsCor.totalClip;
    return `<tr class="${idx === 0 ? 'current-row' : ''}">
      <td><strong>${idx === 0 ? 'Current' : 'Run -' + idx}</strong></td>
      <td>${escapeHtml(r.cfg.sampleName)}</td>
      <td style="color:var(--cyan)">${r.cfg.glucose_uM.toFixed(0)}</td>
      <td style="color:var(--coral)">${r.cfg.cortisol_ng_ml.toFixed(0)}</td>
      <td>${r.cfg.channel_L_mm.toFixed(1)}&times;${r.cfg.channel_W_mm.toFixed(1)} mm</td>
      <td style="color:var(--amber)">${getInterfSummary(r.cfg)}</td>
      <td>${r.dpvGlu.ip.toFixed(2)}</td>
      <td>${r.dpvCor.ip.toFixed(1)}</td>
      <td>${r.metricsGlu.sensitivity.toFixed(1)}</td>
      <td>${r.metricsGlu.selectivityPct.toFixed(0)}% / ${r.metricsCor.selectivityPct.toFixed(0)}%</td>
      <td style="color:${clipTot > 0 ? '#ff2a55' : '#34d399'}">${clipTot}</td>
      <td><strong>${r.metricsGlu.efficiency.toFixed(1)}% / ${r.metricsCor.efficiency.toFixed(1)}%</strong></td>
      <td>${dStr}</td>
    </tr>`;
  }).join('');

  if (document.getElementById('mathModal').classList.contains('open')) {
    setTimeout(() => drawMiniCalibrationCanvas(metricsGlu, metricsCor), 40);
  }

  if (animate) playMathStepAnimation();
}

function playMathStepAnimation() {
  mathAnimTimers.forEach(t => clearTimeout(t));
  mathAnimTimers = [];
  const cards = document.querySelectorAll('#mathStepsContainer .math-step');
  cards.forEach(c => { c.classList.remove('revealed', 'active-step'); });

  cards.forEach((card, i) => {
    const t = setTimeout(() => {
      cards.forEach(c => c.classList.remove('active-step'));
      card.classList.add('revealed', 'active-step');
      if (i === 4 && currentRun) drawMiniCalibrationCanvas(currentRun.metricsGlu, currentRun.metricsCor);
    }, i * 380);
    mathAnimTimers.push(t);
  });
  mathAnimTimers.push(setTimeout(() => {
    cards.forEach(c => c.classList.remove('active-step'));
  }, cards.length * 380 + 700));
}


// 7B. STUDENT-STYLE ANIMATED DERIVATION ENGINE (CLICKABLE 6 KPI CARDS)
// =========================================================================
function buildStudentDerivationData(kpi, channel) {
  const isGlu = channel === 'glucose';
  const chName = isGlu ? 'WE1 Glucose' : 'WE2 Cortisol';
  const m = isGlu ? currentRun.metricsGlu : currentRun.metricsCor;
  const prev = runHistory.length > 0 ? (isGlu ? runHistory[0].metricsGlu : runHistory[0].metricsCor) : null;
  const dpv = isGlu ? currentRun.dpvGlu : currentRun.dpvCor;
  const cfg = currentRun.cfg;
  const geo = currentRun.geo;
  const uC = isGlu ? 'µM' : 'ng/mL';
  const uI = isGlu ? 'µA' : 'nA';
  const uS = isGlu ? 'µA/(mM·cm²)' : 'nA/(ng/mL·cm²)';

  const fmtDelta = (cur, old, unit = '%') => {
    if (old === null || old === undefined) return 'Baseline run (no previous run yet)';
    const d = cur - old;
    return `${d >= 0 ? '▲ +' : '▼ '}${d.toFixed(2)}${unit} vs. previous run`;
  };

  if (kpi === 'sensitivity') {
    const factorStr = isGlu ? '× 1000 µM/mM' : '';
    const numer = isGlu ? (m.slopeRaw * 1000) : m.slopeRaw;
    return {
      title: `Sensitivity (S) — ${chName}`,
      visualTitle: `Calibration Slope Triangle (ΔI / ΔC) — ${chName}`,
      visualCaption: `Slope m = ${m.slopeRaw.toFixed(isGlu ? 5 : 3)} ${uI}/${uC} divided by active area A = ${geo.area_cm2.toFixed(3)} cm² gives normalized sensitivity S = ${m.sensitivity.toFixed(1)} ${uS}.`,
      steps: [
        `S = (Calibration Slope m ${factorStr}) / Active Electrode Area A\nwhere A = (L × W) / 100  [mm² → cm²]`,
        `Channel Length L = ${cfg.channel_L_mm.toFixed(1)} mm, Width W = ${cfg.channel_W_mm.toFixed(1)} mm\nActive Area A = (${cfg.channel_L_mm.toFixed(1)} × ${cfg.channel_W_mm.toFixed(1)}) / 100 = ${geo.area_cm2.toFixed(3)} cm²\n6-pt OLS Slope m = ${m.slopeRaw.toFixed(isGlu ? 5 : 3)} ${uI}/${uC}   (Peak Ip = ${dpv.ip.toFixed(2)} ${uI})`,
        `Numerator = ${m.slopeRaw.toFixed(isGlu ? 5 : 3)} ${factorStr} = ${numer.toFixed(3)} ${isGlu ? 'µA/mM' : 'nA/(ng/mL)'}\nS = ${numer.toFixed(3)} / ${geo.area_cm2.toFixed(3)} = ${m.sensitivity.toFixed(2)} ${uS}`,
        `FINAL ANSWER:  S = ${m.sensitivity.toFixed(1)} ${uS}\nComparison: ${fmtDelta(m.sensitivity, prev ? prev.sensitivity : null, ' ' + uS)}\nLab Intuition: Increasing W boosts raw current Ip, while reducing L minimizes Ru IR-drop so your slope stays steep and sharp.`
      ]
    };
  }
  if (kpi === 'lod') {
    return {
      title: `Limit of Detection (LOD) — ${chName}`,
      visualTitle: `Blank Baseline Noise (σ) & 3σ Detection Threshold`,
      visualCaption: `IUPAC 3σ/m criterion: Signal must rise at least 3× above baseline RMS noise (σ = ${m.sigmaI.toFixed(4)} ${uI}) to distinguish analyte from electronic noise.`,
      steps: [
        `LOD = (3 × σ_blank) / m\nwhere σ_blank = RMS noise current from Rf Johnson noise + ADS1115 LSB + MCP1700 LDO`,
        `Feedback Resistor Rf = ${formatOhms(dpv.rf)}   |   ADS1115 PGA = ±${cfg.adc_fsr.toFixed(3)} V\nMeasured Baseline RMS Noise σ_blank = ${m.sigmaI.toFixed(4)} ${uI}\nCalibration Slope m = ${m.slopeRaw.toFixed(isGlu ? 5 : 3)} ${uI}/${uC}`,
        `3 × σ_blank = 3 × ${m.sigmaI.toFixed(4)} = ${(3 * m.sigmaI).toFixed(4)} ${uI}\nLOD = ${(3 * m.sigmaI).toFixed(4)} / ${m.slopeRaw.toFixed(isGlu ? 5 : 3)} = ${m.lod.toFixed(3)} ${uC}`,
        `FINAL ANSWER:  LOD = ${m.lod.toFixed(2)} ${uC}\nComparison: ${fmtDelta(m.lod, prev ? prev.lod : null, ' ' + uC)} (Lower LOD is better)\nLab Intuition: Lowering ADS1115 PGA full-scale range or increasing Rf (without clipping) shrinks σ_blank and detects fainter sweat concentrations.`
      ]
    };
  }
  if (kpi === 'loq') {
    return {
      title: `Limit of Quantitation (LOQ) — ${chName}`,
      visualTitle: `Blank Baseline Noise (σ) & 10σ Quantitation Threshold`,
      visualCaption: `IUPAC 10σ/m criterion ensures reliable quantitative accuracy (RSD < 10%) for continuous sweat tracking.`,
      steps: [
        `LOQ = (10 × σ_blank) / m  =  3.33 × LOD`,
        `Baseline RMS Noise σ_blank = ${m.sigmaI.toFixed(4)} ${uI}\nCalibration Slope m = ${m.slopeRaw.toFixed(isGlu ? 5 : 3)} ${uI}/${uC}\nPreviously found LOD = ${m.lod.toFixed(2)} ${uC}`,
        `10 × σ_blank = 10 × ${m.sigmaI.toFixed(4)} = ${(10 * m.sigmaI).toFixed(4)} ${uI}\nLOQ = ${(10 * m.sigmaI).toFixed(4)} / ${m.slopeRaw.toFixed(isGlu ? 5 : 3)} = ${m.loq.toFixed(3)} ${uC}`,
        `FINAL ANSWER:  LOQ = ${m.loq.toFixed(2)} ${uC}\nComparison: ${fmtDelta(m.loq, prev ? prev.loq : null, ' ' + uC)} (Lower LOQ is better)\nLab Intuition: Your sensor can reliably quantify sweat ${isGlu ? 'glucose' : 'cortisol'} starting at ${m.loq.toFixed(2)} ${uC}, well within physiological sweat monitoring ranges.`
      ]
    };
  }
  if (kpi === 'selectivity') {
    const iAn = dpv.peakAnalyteDelta;
    const iInt = dpv.peakInterfDelta;
    return {
      title: `Selectivity (%) — ${chName}`,
      visualTitle: `Target Analyte vs. Matrix Interferent Signal Breakdown`,
      visualCaption: `Selectivity measures how strongly your sensor rejects overlapping sweat interferents (K_sel = I_interf / I_analyte).`,
      steps: [
        `K_sel = I_interferent / I_analyte\nSelectivity (%) = [ 1 / (1 + K_sel) ] × 100%`,
        `Target Analyte Peak Signal I_analyte = ${iAn.toFixed(3)} ${uI}\nActive Matrix Interferents Signal I_interf = ${iInt.toFixed(3)} ${uI}\nActive Interferents: ${getInterfSummary(cfg)}`,
        `K_sel = ${iInt.toFixed(3)} / ${Math.max(1e-6, iAn).toFixed(3)} = ${m.kSel.toFixed(4)}\nSelectivity = [ 1 / (1 + ${m.kSel.toFixed(4)}) ] × 100 = ${m.selectivityPct.toFixed(2)}%`,
        `FINAL ANSWER:  Selectivity = ${m.selectivityPct.toFixed(1)}%  (K_sel = ${m.kSel.toFixed(3)})\nComparison: ${fmtDelta(m.selectivityPct, prev ? prev.selectivityPct : null, '%')}\nLab Intuition: ${m.selectivityPct >= 90 ? 'Excellent rejection! Your redox peak is well separated from sweat matrix cross-talk.' : 'Noticeable interferent overlap detected—use DPV with a tighter pulse amplitude or selective membrane to suppress cross-talk.'}`
      ]
    };
  }
  if (kpi === 'r2') {
    return {
      title: `Calibration Linearity (R²) — ${chName}`,
      visualTitle: `6-Point OLS Linear Regression & Residual Fit`,
      visualCaption: `Coefficient of determination R² quantifies how linearly DPV peak current scales across the 6-point calibration ladder without TIA saturation or IR-drop distortion.`,
      steps: [
        `R² = 1 − [ SS_res / SS_tot ]\nwhere SS_res = Σ(y_i − ŷ_i)²  and  SS_tot = Σ(y_i − ȳ)²`,
        `6 Calibration Points: [${m.calConcs.join(', ')}] ${uC}\nMeasured DPV Peaks: [${m.calIps.map(v => v.toFixed(2)).join(', ')}] ${uI}\nLinear Fit: ŷ = ${m.slopeRaw.toFixed(isGlu ? 5 : 3)}·C + (${m.intercept.toFixed(3)})`,
        `Peak Ohmic IR Drop ΔE_IR = ${m.irDropMv.toFixed(2)} mV  |  Clipped Points = ${m.totalClip}\nResidual Ratio (SS_res / SS_tot) = ${(1 - m.r2).toFixed(5)}\nR² = 1 − ${(1 - m.r2).toFixed(5)} = ${m.r2.toFixed(5)}`,
        `FINAL ANSWER:  R² = ${m.r2.toFixed(4)}\nComparison: ${fmtDelta(m.r2 * 100, prev ? prev.r2 * 100 : null, ' pts')}\nLab Intuition: ${m.r2 >= 0.995 ? 'Publication-grade linearity! Zero rail clipping and minimal IR drop across the calibration range.' : 'Linearity degraded by high-concentration rail saturation or excessive Ru IR drop—step down Rf or shorten L.'}`
      ]
    };
  }
  // efficiency
  const clipFree = Math.max(0, 100 - m.totalClip * 3.5);
  const snrScore = Math.min(100, (Math.log10(Math.max(1, m.snr)) / 3.2) * 100);
  const r2Score = Math.max(0, (m.r2 - 0.90) / 0.10) * 100;
  return {
    title: `Composite Sensor Efficiency (%) — ${chName}`,
    visualTitle: `Efficiency Factor Breakdown & 5-Run History Benchmark`,
    visualCaption: `Combines Selectivity (28%), Clip-Free Integrity (25%), SNR (20%), Linearity R² (17%), and Sensitivity Retention (10%) minus IR-drop penalty.`,
    steps: [
      `Efficiency = 0.28·Sel + 0.25·ClipFree + 0.20·SNR_score + 0.17·R²_score + 0.10·Sens − IR_Penalty`,
      `Selectivity = ${m.selectivityPct.toFixed(1)}%   |   Clip-Free = ${clipFree.toFixed(1)}% (${m.totalClip} clipped pts)\nSNR = ${m.snr.toFixed(1)} (Score ${snrScore.toFixed(1)}%)   |   R² = ${m.r2.toFixed(4)} (Score ${r2Score.toFixed(1)}%)\nIR Drop = ${m.irDropMv.toFixed(2)} mV  (Ru = ${Math.round(geo.Ru_ohm)} Ω)`,
      `= 0.28(${m.selectivityPct.toFixed(1)}) + 0.25(${clipFree.toFixed(1)}) + 0.20(${snrScore.toFixed(1)}) + 0.17(${r2Score.toFixed(1)}) + 10.0 − IR_Pen\n= ${(0.28 * m.selectivityPct).toFixed(1)} + ${(0.25 * clipFree).toFixed(1)} + ${(0.20 * snrScore).toFixed(1)} + ${(0.17 * r2Score).toFixed(1)} + ... = ${m.efficiency.toFixed(1)}%`,
      `FINAL ANSWER:  Sensor Efficiency = ${m.efficiency.toFixed(1)}%\nComparison: ${fmtDelta(m.efficiency, prev ? prev.efficiency : null, '%')}\nLab Intuition: ${m.efficiency >= 85 ? 'Highly optimized wearable configuration!' : 'Efficiency can be boosted—check the Zone Diagnostics below to fix clipping, IR drop, or interferent overlap.'}`
    ]
  };
}

function drawStudentMiniVisual(kpi, channel) {
  const canvas = document.getElementById('studentMiniCanvas');
  if (!canvas || !currentRun) return;
  const dims = fitCanvas(canvas);
  if (!dims) return;
  const { W, H, dpr } = dims;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.fillStyle = '#050912';
  ctx.fillRect(0, 0, W, H);

  const isGlu = channel === 'glucose';
  const m = isGlu ? currentRun.metricsGlu : currentRun.metricsCor;
  const dpv = isGlu ? currentRun.dpvGlu : currentRun.dpvCor;
  const col = isGlu ? '#00e5ff' : '#ff5c7c';
  const padL = 48, padR = 18, padT = 26, padB = 34;
  const pw = Math.max(40, W - padL - padR), ph = Math.max(40, H - padT - padB);

  if (kpi === 'sensitivity' || kpi === 'r2') {
    const xMax = Math.max(...m.calConcs) * 1.1;
    const yMax = Math.max(...m.calIps, 1) * 1.18;
    const mx = v => padL + (v / xMax) * pw;
    const my = v => padT + ph - (v / yMax) * ph;

    ctx.strokeStyle = '#1e2d45'; ctx.lineWidth = 1;
    ctx.strokeRect(padL, padT, pw, ph);

    // Fit line
    ctx.strokeStyle = col; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(mx(0), my(Math.max(0, m.intercept)));
    ctx.lineTo(mx(xMax * 0.94), my(m.slopeRaw * xMax * 0.94 + m.intercept));
    ctx.stroke();

    // Slope triangle (Sensitivity) or Residuals (R2)
    if (kpi === 'sensitivity') {
      const x1 = m.calConcs[1], x2 = m.calConcs[4];
      const y1 = m.slopeRaw * x1 + m.intercept, y2 = m.slopeRaw * x2 + m.intercept;
      ctx.save();
      ctx.strokeStyle = '#ffb703'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(mx(x1), my(y1)); ctx.lineTo(mx(x2), my(y1)); ctx.lineTo(mx(x2), my(y2));
      ctx.stroke();
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 10px monospace';
      ctx.fillText(`ΔC = ${(x2 - x1).toFixed(0)}`, (mx(x1) + mx(x2)) / 2 - 22, my(y1) + 14);
      ctx.fillText(`ΔI = ${(y2 - y1).toFixed(1)}`, mx(x2) + 5, (my(y1) + my(y2)) / 2);
      ctx.restore();
    } else {
      ctx.strokeStyle = '#ff2a55'; ctx.lineWidth = 1.6;
      for (let i = 0; i < m.calConcs.length; i++) {
        const pred = m.slopeRaw * m.calConcs[i] + m.intercept;
        ctx.beginPath();
        ctx.moveTo(mx(m.calConcs[i]), my(m.calIps[i]));
        ctx.lineTo(mx(m.calConcs[i]), my(pred));
        ctx.stroke();
      }
    }

    // Calibration points
    for (let i = 0; i < m.calConcs.length; i++) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(mx(m.calConcs[i]), my(m.calIps[i]), 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#050912'; ctx.lineWidth = 1.2; ctx.stroke();
    }

    ctx.fillStyle = '#94a3b8'; ctx.font = '10px monospace'; ctx.textAlign = 'center';
    ctx.fillText(`Concentration (${isGlu ? 'µM' : 'ng/mL'})`, padL + pw / 2, H - 8);
    ctx.textAlign = 'left'; ctx.fillStyle = col; ctx.font = 'bold 11px monospace';
    ctx.fillText(`OLS Fit: R² = ${m.r2.toFixed(4)}`, padL + 6, padT - 8);
  } else if (kpi === 'lod' || kpi === 'loq') {
    const maxI = Math.max(m.sigmaI * 14, 0.01);
    const my = v => padT + ph - (v / maxI) * ph;
    ctx.strokeStyle = '#1e2d45'; ctx.strokeRect(padL, padT, pw, ph);

    // Simulated blank baseline noise trace
    ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let x = 0; x <= 80; x++) {
      const px = padL + (x / 80) * pw;
      const nVal = m.sigmaI * (1.1 + 0.85 * Math.sin(x * 1.9) * Math.cos(x * 0.7));
      if (x === 0) ctx.moveTo(px, my(Math.max(0.05 * m.sigmaI, nVal)));
      else ctx.lineTo(px, my(Math.max(0.05 * m.sigmaI, nVal)));
    }
    ctx.stroke();

    // 3σ LOD Line
    const y3 = my(3 * m.sigmaI);
    ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(padL, y3); ctx.lineTo(padL + pw, y3); ctx.stroke();
    ctx.fillStyle = '#00e5ff'; ctx.font = 'bold 10.5px monospace'; ctx.textAlign = 'left';
    ctx.fillText(`3σ LOD = ${m.lod.toFixed(2)} ${isGlu ? 'µM' : 'ng/mL'}`, padL + 8, y3 - 6);

    // 10σ LOQ Line
    const y10 = my(10 * m.sigmaI);
    ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(padL, y10); ctx.lineTo(padL + pw, y10); ctx.stroke();
    ctx.fillStyle = '#22c55e';
    ctx.fillText(`10σ LOQ = ${m.loq.toFixed(2)} ${isGlu ? 'µM' : 'ng/mL'}`, padL + 8, y10 - 6);
    ctx.setLineDash([]);
  } else if (kpi === 'selectivity') {
    const iAn = Math.max(0.001, dpv.peakAnalyteDelta);
    const iInt = dpv.peakInterfDelta;
    const maxV = Math.max(iAn, iInt, 0.1) * 1.25;
    const bw = Math.min(84, pw * 0.28);
    const x1 = padL + pw * 0.22 - bw / 2;
    const x2 = padL + pw * 0.72 - bw / 2;
    const h1 = (iAn / maxV) * ph;
    const h2 = (iInt / maxV) * ph;

    ctx.strokeStyle = '#1e2d45'; ctx.strokeRect(padL, padT, pw, ph);
    ctx.fillStyle = col; ctx.fillRect(x1, padT + ph - h1, bw, h1);
    ctx.fillStyle = '#ffb703'; ctx.fillRect(x2, padT + ph - h2, bw, Math.max(3, h2));

    ctx.font = 'bold 10.5px monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = col;
    ctx.fillText(`${iAn.toFixed(2)} ${isGlu ? 'µA' : 'nA'}`, x1 + bw / 2, padT + ph - h1 - 7);
    ctx.fillText('Target Analyte', x1 + bw / 2, padT + ph + 16);
    ctx.fillStyle = '#ffb703';
    ctx.fillText(`${iInt.toFixed(2)} ${isGlu ? 'µA' : 'nA'}`, x2 + bw / 2, padT + ph - h2 - 7);
    ctx.fillText('Interferents', x2 + bw / 2, padT + ph + 16);
  } else {
    // Efficiency: Current vs up to 5 previous runs bar chart
    const runs = [currentRun, ...runHistory].slice(0, 6).reverse();
    const bw = Math.min(44, (pw - 24) / Math.max(1, runs.length) - 10);
    ctx.strokeStyle = '#1e2d45'; ctx.strokeRect(padL, padT, pw, ph);
    runs.forEach((r, idx) => {
      const eff = isGlu ? r.metricsGlu.efficiency : r.metricsCor.efficiency;
      const isCur = idx === runs.length - 1;
      const bx = padL + 14 + idx * ((pw - 24) / runs.length);
      const bh = (eff / 100) * ph;
      ctx.fillStyle = isCur ? '#22c55e' : '#334155';
      ctx.fillRect(bx, padT + ph - bh, bw, bh);
      ctx.fillStyle = isCur ? '#86efac' : '#94a3b8';
      ctx.font = 'bold 9.5px monospace'; ctx.textAlign = 'center';
      ctx.fillText(`${eff.toFixed(0)}%`, bx + bw / 2, padT + ph - bh - 5);
      ctx.fillText(isCur ? 'NOW' : `-${runs.length - 1 - idx}`, bx + bw / 2, padT + ph + 14);
    });
    ctx.fillStyle = '#4ade80'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'left';
    ctx.fillText(`Efficiency Trend (Current vs Previous Runs)`, padL + 6, padT - 8);
  }
  ctx.restore();
}

function stopStudentTimer() {
  if (studentState.timer) {
    clearInterval(studentState.timer);
    studentState.timer = null;
  }
}


function startStudentDerivation(kpi, channel = 'glucose') {
  if (!currentRun) return;
  stopStudentTimer();
  studentState.kpi = kpi;
  studentState.channel = channel;
  studentState.paused = false;
  studentState.stepIdx = 0;
  studentState.charIdx = 0;

  const data = buildStudentDerivationData(kpi, channel);
  studentState.steps = data.steps;

  document.getElementById('studentMathModal').classList.add('open');
  document.getElementById('stuNotebookHeading').textContent = `Derivation: ${data.title}`;
  document.getElementById('stuVisualTitle').textContent = data.visualTitle;
  document.getElementById('stuVisualCaption').textContent = data.visualCaption;
  document.getElementById('stuStepIndicator').textContent = 'Writing Step 1/4...';
  document.getElementById('btnStuPause').textContent = '❚❚ Pause';

  document.querySelectorAll('#studentKpiTabs .tab-pill').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.skpi === kpi);
  });
  document.getElementById('stuChGlu').className = `choice-btn ${channel === 'glucose' ? 'active-cyan' : ''}`;
  document.getElementById('stuChCor').className = `choice-btn ${channel === 'cortisol' ? 'active-coral' : ''}`;

  for (let i = 0; i < 4; i++) {
    const box = document.getElementById(`stuStepBox${i}`);
    const txt = document.getElementById(`stuStepText${i}`);
    box.classList.remove('shown', 'writing');
    txt.innerHTML = '';
  }

  setTimeout(() => drawStudentMiniVisual(kpi, channel), 30);

  studentState.timer = setInterval(() => {
    if (studentState.paused) return;
    const sIdx = studentState.stepIdx;
    if (sIdx >= studentState.steps.length) {
      stopStudentTimer();
      document.getElementById('stuStepIndicator').textContent = 'Derivation Complete ✓';
      return;
    }

    const fullText = studentState.steps[sIdx];
    const box = document.getElementById(`stuStepBox${sIdx}`);
    const txt = document.getElementById(`stuStepText${sIdx}`);
    box.classList.add('shown', 'writing');
    document.getElementById('stuStepIndicator').textContent = `Writing Step ${sIdx + 1}/4...`;

    studentState.charIdx += 3;
    if (studentState.charIdx >= fullText.length) {
      txt.innerHTML = escapeHtml(fullText);
      box.classList.remove('writing');
      studentState.stepIdx++;
      studentState.charIdx = 0;
      if (studentState.stepIdx >= studentState.steps.length) {
        stopStudentTimer();
        document.getElementById('stuStepIndicator').textContent = 'Derivation Complete ✓';
      }
    } else {
      txt.innerHTML = `${escapeHtml(fullText.slice(0, studentState.charIdx))}<span class="pen-cursor">&#9998;</span>`;
    }
  }, 18);
}

function skipStudentDerivation() {
  stopStudentTimer();
  for (let i = 0; i < studentState.steps.length; i++) {
    const box = document.getElementById(`stuStepBox${i}`);
    const txt = document.getElementById(`stuStepText${i}`);
    box.classList.add('shown');
    box.classList.remove('writing');
    txt.innerHTML = escapeHtml(studentState.steps[i]);
  }
  studentState.stepIdx = studentState.steps.length;
  document.getElementById('stuStepIndicator').textContent = 'Derivation Complete ✓';
}

// =========================================================================
// 7C. CURVE-ZONE DIAGNOSTICS & PULSING ZONE SPOTLIGHT POP-UP
// =========================================================================
function updateParamImpactBanner() {
  const banner = document.getElementById('paramImpactBanner');
  const titleEl = document.getElementById('paramImpactTitle');
  const descEl = document.getElementById('paramImpactDesc');
  if (!banner || !currentRun) return;

  const prev = currentRun.cfg;
  if (state.paramsDirty) {
    const notes = [];
    if (state.glucose_uM !== prev.glucose_uM) {
      const dir = state.glucose_uM > prev.glucose_uM ? 'increase' : 'decrease';
      const rctDir = state.glucose_uM > prev.glucose_uM ? 'decrease' : 'increase';
      notes.push(`WE1 Glucose (${prev.glucose_uM}→${state.glucose_uM} µM) will ${dir} Ip and ${rctDir} EIS Rct`);
    }
    if (state.cortisol_ng_ml !== prev.cortisol_ng_ml) {
      const dir = state.cortisol_ng_ml > prev.cortisol_ng_ml ? 'increase' : 'decrease';
      notes.push(`WE2 Cortisol (${prev.cortisol_ng_ml}→${state.cortisol_ng_ml} ng/mL) will ${dir} nA peak and ${dir} EIS Rct`);
    }
    if (state.channel_L_mm !== prev.channel_L_mm || state.channel_W_mm !== prev.channel_W_mm) {
      const nextGeo = computeGeometry(state.channel_L_mm, state.channel_W_mm, state.sweat_temp_c);
      notes.push(`Geometry (${state.channel_L_mm.toFixed(1)}×${state.channel_W_mm.toFixed(1)} mm) shifts Rs/Ru to ${Math.round(nextGeo.Ru_ohm)} Ω and area to ${nextGeo.area_cm2.toFixed(3)} cm²`);
    }
    if (state.rf_glucose !== prev.rf_glucose || state.rf_cortisol !== prev.rf_cortisol) {
      notes.push(`TIA gain updated (Rf1=${formatOhms(state.rf_glucose)}, Rf2=${formatOhms(state.rf_cortisol)}), altering headroom & noise floor`);
    }
    if (state.eis_freq_min !== prev.eis_freq_min || state.eis_freq_max !== prev.eis_freq_max || state.eis_ac_mv !== prev.eis_ac_mv) {
      notes.push(`EIS sweep updated (${state.eis_freq_min} Hz–${(state.eis_freq_max / 1000).toFixed(1)} kHz @ ${state.eis_ac_mv} mV RMS)`);
    }
    if (state.v_lipo < 3.478) {
      notes.push(`WARNING: V_LiPo (${state.v_lipo.toFixed(2)}V) is below MCP1700 dropout (3.48V) — analog rail will sag`);
    }
    if (countActiveInterferents() > 0) {
      notes.push(`${countActiveInterferents()} sweat interferent(s) queued — expect overlapping shoulders, higher Rct & lower selectivity`);
    }

    const isLight = document.body.classList.contains('theme-light');
    banner.className = state.v_lipo < 3.478 ? 'zone-banner alert' : 'zone-banner';
    titleEl.style.color = state.v_lipo < 3.478 ? (isLight ? '#be123c' : '#ff6b8b') : (isLight ? '#b45309' : '#fcd34d');
    titleEl.textContent = 'PRE-RUN PARAMETER IMPACT FORECAST — CLICK ▶ RUN SCAN';
    descEl.textContent = notes.length
      ? notes.join(' • ') + '.'
      : 'Waveform, EIS, or hardware settings updated. Click ▶ RUN SCAN to visualize the new CV, DPV & EIS response.';
    return;
  }

  const isLight = document.body.classList.contains('theme-light');
  const eisClip = (currentRun.eisGlu ? currentRun.eisGlu.clipCount : 0) + (currentRun.eisCor ? currentRun.eisCor.clipCount : 0);
  const totalClip = currentRun.metricsGlu.totalClip + currentRun.metricsCor.totalClip + eisClip;
  const dropout = prev.v_lipo < 3.478;
  const eisTag = (currentRun.eisGlu && currentRun.eisCor)
    ? ` | EIS Rct: WE1 ${formatOhmsCompact(currentRun.eisGlu.rctOhm)} / WE2 ${formatOhmsCompact(currentRun.eisCor.rctOhm)}`
    : '';
  if (dropout || totalClip > 0) {
    banner.className = 'zone-banner alert';
    titleEl.style.color = isLight ? '#be123c' : '#ff6b8b';
    titleEl.textContent = 'POST-RUN ALERT: HARDWARE LIMIT REACHED';
    descEl.textContent = `${totalClip > 0 ? `OPA4197ID rail clipping detected (${totalClip} pts). ` : ''}${dropout ? `MCP1700 LDO dropout active (${prev.v_lipo.toFixed(2)}V). ` : ''}Click Zone 5 or 8 below to inspect and apply an automatic fix.`;
  } else if (currentRun.metricsGlu.selectivityPct < 88 || currentRun.metricsCor.selectivityPct < 88 || currentRun.metricsGlu.irDropMv > 10) {
    banner.className = 'zone-banner';
    titleEl.style.color = isLight ? '#b45309' : '#fcd34d';
    titleEl.textContent = 'POST-RUN CAUTION: OPTIMIZATION AVAILABLE';
    descEl.textContent = `No rail clipping, but interferent cross-talk (Sel: ${currentRun.metricsGlu.selectivityPct.toFixed(1)}% / ${currentRun.metricsCor.selectivityPct.toFixed(1)}%) or Ohmic IR drop (${currentRun.metricsGlu.irDropMv.toFixed(1)} mV) can be improved${eisTag}.`;
  } else {
    banner.className = 'zone-banner optimal';
    titleEl.style.color = isLight ? '#15803d' : '#4ade80';
    titleEl.textContent = 'POST-RUN DIAGNOSTIC OPTIMAL';
    descEl.textContent = `Clean clip-free sweep (Eff: WE1 ${currentRun.metricsGlu.efficiency.toFixed(1)}% | WE2 ${currentRun.metricsCor.efficiency.toFixed(1)}%${eisTag}). Click any of the 9 CV/DPV/EIS zone cards below to explore.`;
  }
}

function buildZoneDiagnostics(channel = 'glucose') {
  const isGlu = channel === 'glucose';
  const cv = isGlu ? currentRun.cvGlu : currentRun.cvCor;
  const dpv = isGlu ? currentRun.dpvGlu : currentRun.dpvCor;
  const eis = (isGlu ? currentRun.eisGlu : currentRun.eisCor) || {
    rsOhm: currentRun.geo.Ru_ohm, rctOhm: 3000, cdlUf: 1.2, sigmaW: 400, zLowOhm: 4500, maxPhaseDeg: 45, clipCount: 0, zReal: [1000, 4000], fMinHz: 0.1, fMaxHz: 100000
  };
  const m = isGlu ? currentRun.metricsGlu : currentRun.metricsCor;
  const cfg = currentRun.cfg;
  const geo = currentRun.geo;
  const uI = isGlu ? 'µA' : 'nA';

  const z1Status = cv.baselineAvg > (isGlu ? 0.25 : 40) ? 'caution' : 'optimal';
  const z2Status = m.irDropMv > 20 ? 'alert' : (m.irDropMv > 10 ? 'caution' : 'optimal');
  const z3Status = m.selectivityPct < 80 ? 'alert' : (m.selectivityPct < 93 ? 'caution' : 'optimal');
  const z4Status = cv.deltaEpMv > 110 ? 'caution' : 'optimal';
  const z5Status = (m.totalClip > 0 || eis.clipCount > 0 || cfg.v_lipo < 3.478) ? 'alert' : 'optimal';
  const z6Status = m.efficiency >= 85 ? 'optimal' : (m.efficiency >= 70 ? 'caution' : 'alert');
  const z7Status = eis.rsOhm > 2200 ? 'alert' : (eis.rsOhm > 1400 ? 'caution' : 'optimal');
  const z8Status = eis.clipCount > 0 ? 'alert' : (cfg.we1_dummy && isGlu ? 'caution' : 'optimal');
  const z9Status = eis.fMinHz > 0.5 ? 'caution' : 'optimal';

  // Characteristic Randles relaxation frequency fc = 1 / (2*pi*Rct*Cdl)
  const fcHz = 1.0 / (2.0 * Math.PI * Math.max(1, eis.rctOhm) * Math.max(1e-12, eis.cdlUf * 1e-6));
  const zRsMin = eis.zReal && eis.zReal.length ? eis.zReal[0] : eis.rsOhm;
  const zSemiEnd = eis.rsOhm + eis.rctOhm;
  const zMaxRe = eis.zReal && eis.zReal.length ? eis.zReal[eis.zReal.length - 1] : zSemiEnd * 1.4;

  // Determine highest-priority optimization for Zone 6 Advisor
  let bestOptLabel = 'Tighten ADS1115 PGA (±1.024V)';
  let bestOptText = 'Your sweep is already clean. Narrowing the ADS1115 PGA to ±1.024 V doubles ADC voltage resolution and further reduces LOD/LOQ.';
  let bestOptAction = () => { state.adc_fsr = 1.024; };

  if (cfg.v_lipo < 3.478) {
    bestOptLabel = 'Restore LiPo to 3.70V';
    bestOptText = 'Restore LiPo battery voltage to 3.70 V so the MCP1700-3302E exits dropout and restores a full 3.30 V analog rail.';
    bestOptAction = () => { state.v_lipo = 3.70; };
  } else if (m.totalClip > 0 || eis.clipCount > 0) {
    bestOptLabel = 'Enable Auto-Range & Safe AC/Rf';
    bestOptText = 'Step down the TIA feedback resistor (Rf1→10 kΩ / Rf2→100 kΩ), set EIS AC perturbation to 10 mV RMS, and enable XIAO Auto-Ranging.';
    bestOptAction = () => {
      state.auto_ranging = true;
      state.eis_ac_mv = 10;
      if (isGlu) state.rf_glucose = 10e3;
      else state.rf_cortisol = 100e3;
    };
  } else if (m.irDropMv > 10 || eis.rsOhm > 1600) {
    bestOptLabel = 'Shorten Channel L → 1.0 mm';
    bestOptText = `Shortening inter-electrode distance L from ${cfg.channel_L_mm.toFixed(1)} mm to 1.0 mm cuts solution resistance Rs/Ru and sharpens both DPV peaks and EIS semicircles.`;
    bestOptAction = () => { state.channel_L_mm = 1.0; };
  } else if (m.selectivityPct < 92) {
    bestOptLabel = 'Refine DPV Pulse (25 mV)';
    bestOptText = 'Reducing DPV pulse amplitude to 25 mV with a 4 mV step sharpens peak separation against overlapping sweat interferents.';
    bestOptAction = () => { state.dpv_pulse = 0.025; state.dpv_step = 0.004; };
  }

  return [
    {
      idx: 0,
      title: 'Zone 1: Baseline & Double-Layer Cdl',
      rangeText: 'CV: -0.40 V to 0.00 V',
      eMin: Math.max(cfg.cv_start, -0.40),
      eMax: 0.00,
      chartType: 'cv',
      status: z1Status,
      shortDesc: `Non-Faradaic charging baseline averages ${cv.baselineAvg.toFixed(2)} ${uI} (Cdl ≈ ${eis.cdlUf.toFixed(2)} µF at A = ${geo.area_cm2.toFixed(3)} cm²).`,
      causeText: `Before redox potential is reached, current is dominated by electrical double-layer charging (I_c = C_dl · v) across Cdl ≈ ${eis.cdlUf.toFixed(2)} µF in the ${cfg.channel_W_mm.toFixed(1)} mm wide channel.`,
      impactText: `Widening W increases active area A, EIS Cdl, and CV charging current proportionally. DPV subtracts this baseline via ΔI = I₂ − I₁, leaving a flat zero baseline.`,
      optText: `Keep channel width W balanced (1.2–2.0 mm) and rely on DPV mode for trace quantification where capacitive background would otherwise mask small Faradaic peaks.`,
      optLabel: 'Optimize W → 1.5 mm & DPV Step 5 mV',
      optAction: () => { state.channel_W_mm = 1.5; state.dpv_step = 0.005; }
    },
    {
      idx: 1,
      title: 'Zone 2: Oxidation Peak & Ohmic IR Drop',
      rangeText: `DPV: ${(dpv.ep - 0.10).toFixed(2)} V to ${(dpv.ep + 0.10).toFixed(2)} V`,
      eMin: dpv.ep - 0.10,
      eMax: dpv.ep + 0.10,
      chartType: 'dpv',
      status: z2Status,
      shortDesc: `Peak at Ep = ${dpv.ep.toFixed(3)} V (Ip = ${dpv.ip.toFixed(isGlu ? 2 : 1)} ${uI}) with ΔE_IR = ${m.irDropMv.toFixed(2)} mV.`,
      causeText: `Faradaic oxidation of ${isGlu ? 'glucose' : 'cortisol'} peaks near ${isGlu ? '+0.25 V' : '+0.18 V'}. Solution resistance Ru = ${Math.round(geo.Ru_ohm)} Ω creates an Ohmic drop ΔE = I·Ru that shifts Ep positive and shifts EIS Z'(fmax) right.`,
      impactText: `Increasing electrode spacing L raises Ru/Rs linearly and flattens peak height. Raising analyte concentration scales Ip linearly until TIA rail limits or IR drop bend the calibration curve.`,
      optText: `Minimize inter-electrode distance L (0.8–1.5 mm) to cut Ru below 800 Ω and keep ΔE_IR negligible for high R² linearity.`,
      optLabel: 'Minimize Spacing L → 1.2 mm',
      optAction: () => { state.channel_L_mm = 1.2; }
    },
    {
      idx: 2,
      title: 'Zone 3: Interferent Shoulder & Cross-Talk',
      rangeText: isGlu ? 'DPV: +0.26 V to +0.44 V' : 'DPV: +0.14 V to +0.30 V',
      eMin: isGlu ? 0.26 : 0.14,
      eMax: isGlu ? 0.44 : 0.30,
      chartType: 'dpv',
      status: z3Status,
      shortDesc: `Selectivity = ${m.selectivityPct.toFixed(1)}% (K_sel = ${m.kSel.toFixed(3)}) • Active: ${getInterfSummary(cfg)}.`,
      causeText: isGlu
        ? `Uric acid oxidizes near +0.34 V creating an upper-potential shoulder, while sugars (galactose, maltose, fructose) add co-oxidation current near +0.25–0.28 V and perturb EIS Rct.`
        : `Structural steroid analogs (11-Deoxycortisol at +0.20 V, Prednisolone at +0.19 V) compete for MIP/receptor binding sites and inflate both DPV Ip and EIS surface resistance.`,
      impactText: `Enabling interferents raises K_sel and degrades sensor efficiency (28% weight). Wider DPV pulses merge adjacent shoulders into a single distorted peak.`,
      optText: `Use a narrower DPV pulse amplitude (25–30 mV) and finer step size (4 mV) to resolve analyte peaks from nearby interferent shoulders.`,
      optLabel: 'Sharpen DPV Pulse → 25 mV',
      optAction: () => { state.dpv_pulse = 0.025; state.dpv_step = 0.004; }
    },
    {
      idx: 3,
      title: 'Zone 4: Reverse Sweep & Reversibility (ΔEp)',
      rangeText: 'CV: +0.02 V to +0.30 V',
      eMin: 0.02,
      eMax: 0.30,
      chartType: 'cv',
      status: z4Status,
      shortDesc: `Peak-to-peak separation ΔEp = ${cv.deltaEpMv.toFixed(1)} mV (Epa = ${cv.epa.toFixed(2)} V, Epc = ${cv.epc.toFixed(2)} V).`,
      causeText: `During the cathodic reverse sweep, oxidized species are reduced back at the working electrode. Ideal Nernstian 1e⁻ transfer gives ΔEp ≈ 59 mV; higher ΔEp correlates with larger EIS charge-transfer resistance Rct.`,
      impactText: `Larger CV step sizes coarsen peak localization, while longer channel spacing L widens ΔEp by adding symmetric ±I·Ru shift on forward and reverse sweeps.`,
      optText: `Set CV step size to 5 mV and keep L ≤ 1.5 mm to accurately characterize peak separation and electrode reversibility.`,
      optLabel: 'Set CV Step → 5 mV & L → 1.5 mm',
      optAction: () => { state.cv_step = 0.005; state.channel_L_mm = 1.5; }
    },
    {
      idx: 4,
      title: 'Zone 5: OPA4197ID Rail Saturation & LDO',
      rangeText: `Full Window • Clipped: ${m.totalClip + eis.clipCount} pts`,
      eMin: cfg.cv_start,
      eMax: cfg.cv_vertex,
      chartType: 'cv',
      status: z5Status,
      shortDesc: `Rf = ${formatOhms(dpv.rf)} | V_LiPo = ${cfg.v_lipo.toFixed(2)} V | Clipped: ${m.totalClip} CV/DPV, ${eis.clipCount} EIS pts.`,
      causeText: `When |I_cell · Rf| exceeds available headroom (≈ 1.63 V from 1.65 V VGND), the OPA4197ID hits 0.02 V or 3.28 V. EIS uses a ≤10 kΩ AC TIA range to avoid 100 kHz capacitive Cdl saturation.`,
      impactText: `High concentrations (e.g., 2000 µM glucose at Rf1 = 100 kΩ), LiPo dropout (< 3.48 V), or excessive EIS Vac (50 mV on low-Rs channels) clip output rails.`,
      optText: `Enable XIAO ESP32-S3 Hardware Auto-Ranging (TMUX1208), keep Vac = 10 mV RMS, and keep LiPo ≥ 3.55 V.`,
      optLabel: 'Enable Auto-Ranging & Safe Rf',
      optAction: () => {
        state.auto_ranging = true;
        state.eis_ac_mv = 10;
        if (state.v_lipo < 3.55) state.v_lipo = 3.70;
        if (isGlu && m.totalClip > 0) state.rf_glucose = 10e3;
        if (!isGlu && m.totalClip > 0) state.rf_cortisol = 100e3;
      }
    },
    {
      idx: 5,
      title: 'Zone 6: Overall Parameter Advisor',
      rangeText: `Composite Efficiency: ${m.efficiency.toFixed(1)}%`,
      eMin: dpv.ep - 0.12,
      eMax: dpv.ep + 0.12,
      chartType: 'dpv',
      status: z6Status,
      shortDesc: `Recommended next action: ${bestOptLabel} (SNR = ${m.snr.toFixed(1)}, R² = ${m.r2.toFixed(4)}, Rct = ${formatOhmsCompact(eis.rctOhm)}).`,
      causeText: `Overall efficiency blends Selectivity (${m.selectivityPct.toFixed(1)}%), Clip-Free integrity (${m.totalClip} CV/DPV + ${eis.clipCount} EIS), SNR (${m.snr.toFixed(1)}), and 6-pt OLS Linearity (R² = ${m.r2.toFixed(4)}).`,
      impactText: `Balancing hardware gain (Rf & ADS1115 PGA) with microfluidic geometry (L×W) maximizes SNR while keeping EIS charge-transfer & Warburg tails undistorted.`,
      optText: bestOptText,
      optLabel: bestOptLabel,
      optAction: bestOptAction
    },
    {
      idx: 6,
      title: 'Zone 7: EIS High-Freq Intercept (Rs)',
      rangeText: `EIS: ${(eis.fMaxHz / 1000).toFixed(0)} kHz → Rs ≈ ${Math.round(eis.rsOhm)} Ω`,
      eMin: Math.max(0, zRsMin * 0.85),
      eMax: Math.max(zRsMin * 1.18, eis.rsOhm + eis.rctOhm * 0.18),
      chartType: 'eis',
      status: z7Status,
      shortDesc: `Uncompensated sweat resistance Rs = ${Math.round(eis.rsOhm)} Ω at fmax = ${(eis.fMaxHz / 1000).toFixed(0)} kHz (L=${cfg.channel_L_mm.toFixed(1)}×W=${cfg.channel_W_mm.toFixed(1)} mm).`,
      causeText: `At high frequencies (10–100 kHz), double-layer capacitance Cdl shorts out Rct + Zw, leaving purely ohmic solution & trace resistance Rs = Z'(fmax) ≈ ${Math.round(eis.rsOhm)} Ω.`,
      impactText: `Increasing spacing L or narrowing W shifts the entire Nyquist semicircle rightward (+ΔRs) and elevates CV/DPV Ohmic IR drop. Warmer sweat conductivity lowers Rs.`,
      optText: `Keep microfluidic spacing L compact (0.8–1.5 mm) and fmax ≥ 50 kHz so the left Nyquist x-intercept clearly resolves Rs.`,
      optLabel: 'Compact Channel L → 1.2 mm & fmax 100kHz',
      optAction: () => { state.channel_L_mm = 1.2; state.eis_freq_max = 100000; }
    },
    {
      idx: 7,
      title: 'Zone 8: EIS Semicircle (Rct || Cdl)',
      rangeText: `EIS Rct ≈ ${formatOhmsCompact(eis.rctOhm)} | fc ≈ ${fcHz >= 1000 ? (fcHz / 1000).toFixed(1) + ' kHz' : fcHz.toFixed(1) + ' Hz'}`,
      eMin: eis.rsOhm,
      eMax: zSemiEnd,
      chartType: 'eis',
      status: z8Status,
      shortDesc: `Semicircle diameter Rct = ${formatOhmsCompact(eis.rctOhm)} | Cdl = ${eis.cdlUf.toFixed(2)} µF | Max −Phase = ${eis.maxPhaseDeg.toFixed(1)}°.`,
      causeText: isGlu
        ? `Enzymatic GOx redox turnover lowers charge-transfer barrier (smaller Nyquist arc as glucose rises), relaxing at apex fc = 1/(2π·Rct·Cdl) ≈ ${fcHz.toFixed(1)} Hz.`
        : `Cortisol binding onto the aptamer/antibody monolayer sterically hinders redox probe kinetics, expanding the semicircle diameter Rct dramatically (${formatOhmsCompact(eis.rctOhm)}).`,
      impactText: `Electrode area A scales Cdl directly and Rct inversely; acidic/alkaline pH or interferent biofouling shifts Rct. Excessive AC amplitude (>25 mV) violates small-signal linearity.`,
      optText: `Maintain small-signal linear perturbation (Vac = 10 mV RMS) biased near redox midpoint (Edc ≈ +0.22 V) for crisp semicircle fitting.`,
      optLabel: 'Set Linear EIS (Vac 10 mV, Edc +0.22 V)',
      optAction: () => { state.eis_ac_mv = 10; state.eis_dc_bias = 0.22; state.we1_dummy = false; }
    },
    {
      idx: 8,
      title: 'Zone 9: EIS Low-Freq Warburg Tail (Zw)',
      rangeText: `EIS: ${eis.fMinHz} Hz → |Z|max = ${formatOhmsCompact(eis.zLowOhm)}`,
      eMin: zSemiEnd,
      eMax: Math.max(zSemiEnd * 1.05, zMaxRe),
      chartType: 'eis',
      status: z9Status,
      shortDesc: `45° Warburg diffusion coefficient σW = ${Math.round(eis.sigmaW)} Ω·s⁻¹/² | |Z(${eis.fMinHz}Hz)| = ${formatOhmsCompact(eis.zLowOhm)}.`,
      causeText: `At low frequencies (<10 Hz), reactant depletion extends further into sweat than one AC period, producing semi-infinite Warburg impedance Zw = σW·ω⁻¹/²(1−j) seen as a 45° linear tail.`,
      impactText: `Smaller active electrode area (L×W) increases mass-transfer impedance σW; stopping sweeps too early (fmin > 1 Hz) truncates the Warburg slope.`,
      optText: `Scan down to fmin = 0.1 Hz with balanced W ≥ 1.5 mm to capture both kinetic Rct and diffusion-controlled Warburg regimes.`,
      optLabel: 'Extend EIS fmin → 0.1 Hz & W → 1.5 mm',
      optAction: () => { state.eis_freq_min = 0.1; state.channel_W_mm = 1.5; }
    }
  ];
}

function renderZoneDiagnosticCards() {
  const grid = document.getElementById('zoneCardsGrid');
  if (!grid || !currentRun) return;
  const zones = buildZoneDiagnostics(spotlightState.channel);
  grid.innerHTML = zones.map(z => `
    <div class="zone-card" data-zidx="${z.idx}">
      <div>
        <div class="zone-card-top">
          <div>
            <div class="zone-title">${z.title}</div>
            <div class="zone-range">${z.rangeText}</div>
          </div>
          <span class="status-badge ${z.status}">${z.status.toUpperCase()}</span>
        </div>
        <div class="zone-desc" style="margin-top:8px;">${z.shortDesc}</div>
      </div>
      <div class="zone-foot">
        <span>&#9889; ${z.optLabel}</span>
        <span>Spotlight &rarr;</span>
      </div>
    </div>
  `).join('');

  grid.querySelectorAll('.zone-card').forEach(card => {
    card.addEventListener('click', () => {
      openZoneSpotlight(parseInt(card.dataset.zidx, 10), spotlightState.channel);
    });
  });
}

function openZoneSpotlight(zoneIdx, channel = 'glucose') {
  if (!currentRun) return;
  spotlightState.zoneIdx = zoneIdx;
  spotlightState.channel = channel;

  const zones = buildZoneDiagnostics(channel);
  const z = zones[zoneIdx] || zones[0];
  spotlightState.activeOptAction = z.optAction;

  const chartLabel = z.chartType === 'eis' ? 'EIS Nyquist' : z.chartType.toUpperCase();
  document.getElementById('spotModalTitle').textContent = `${z.title} (${channel === 'glucose' ? 'WE1 Glucose' : 'WE2 Cortisol'})`;
  document.getElementById('spotModalRange').textContent = `${z.rangeText} • Highlighted on ${chartLabel} Curve`;
  const badge = document.getElementById('spotStatusBadge');
  badge.textContent = z.status.toUpperCase();
  badge.className = `status-badge ${z.status}`;

  document.getElementById('spotCauseText').textContent = z.causeText;
  document.getElementById('spotImpactText').textContent = z.impactText;
  document.getElementById('spotOptText').textContent = z.optText;
  document.getElementById('btnApplyZoneOpt').textContent = `⚡ Apply: ${z.optLabel}`;

  document.querySelectorAll('#spotZoneTabs .tab-pill').forEach(btn => {
    btn.classList.toggle('active', parseInt(btn.dataset.zidx, 10) === zoneIdx);
  });
  document.getElementById('spotChGlu').className = `choice-btn ${channel === 'glucose' ? 'active-cyan' : ''}`;
  document.getElementById('spotChCor').className = `choice-btn ${channel === 'cortisol' ? 'active-coral' : ''}`;

  document.getElementById('zoneSpotlightModal').classList.add('open');
  setTimeout(() => drawZoneSpotlightCanvas(performance.now()), 25);
}

function drawZoneSpotlightCanvas(nowMs) {
  const canvas = document.getElementById('zoneSpotlightCanvas');
  if (!canvas || !currentRun) return;
  const dims = fitCanvas(canvas);
  if (!dims) return;

  const { W, H, dpr } = dims;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(dpr, dpr);

  const isGlu = spotlightState.channel === 'glucose';
  const zones = buildZoneDiagnostics(spotlightState.channel);
  const z = zones[spotlightState.zoneIdx] || zones[0];
  const isEis = z.chartType === 'eis';
  const key = isEis ? (isGlu ? 'eisGlu' : 'eisCor') : (z.chartType === 'cv' ? (isGlu ? 'cvGlu' : 'cvCor') : (isGlu ? 'dpvGlu' : 'dpvCor'));
  const series = currentRun[key];
  const mainColor = isGlu ? '#22d3ee' : '#fb7185';
  const unit = isGlu ? 'µA' : 'nA';

  const getXY = s => isEis ? { xs: s ? s.zReal : [], ys: s ? s.zImagNeg : [] } : { xs: s ? s.e : [], ys: s ? s.y : [] };
  const activeXY = getXY(series);

  ctx.fillStyle = '#060b16';
  ctx.fillRect(0, 0, W, H);

  const padL = 62, padR = 24, padT = 26, padB = 40;
  const pw = Math.max(60, W - padL - padR);
  const ph = Math.max(60, H - padT - padB);

  const visibleGhosts = runHistory.filter(g => !hiddenGhostIds.has(g.id));
  let b;
  if (isEis) {
    let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
    const scanEis = s => {
      if (!s || !s.zReal || !s.zReal.length) return;
      for (let i = 0; i < s.zReal.length; i++) {
        if (s.zReal[i] < xMin) xMin = s.zReal[i];
        if (s.zReal[i] > xMax) xMax = s.zReal[i];
        if (s.zImagNeg[i] < yMin) yMin = s.zImagNeg[i];
        if (s.zImagNeg[i] > yMax) yMax = s.zImagNeg[i];
      }
    };
    scanEis(series);
    visibleGhosts.forEach(g => scanEis(g[key]));
    if (!isFinite(xMin)) { xMin = 0; xMax = 10000; yMin = 0; yMax = 5000; }
    const xs = xMax - xMin || 1, ys = yMax - yMin || 1;
    b = { xMin: Math.max(0, xMin - xs * 0.05), xMax: xMax + xs * 0.08, yMin: Math.min(0, yMin - ys * 0.08), yMax: yMax + ys * 0.18 };
  } else {
    b = getSeriesBounds(series, visibleGhosts, key);
  }
  const mx = v => padL + ((v - b.xMin) / (b.xMax - b.xMin || 1)) * pw;
  const my = v => padT + ph - ((v - b.yMin) / (b.yMax - b.yMin || 1)) * ph;

  // Gridlines
  ctx.strokeStyle = 'rgba(45, 67, 101, 0.35)';
  ctx.lineWidth = 1;
  ctx.font = '11px monospace';
  ctx.fillStyle = '#8fa3bf';
  for (let i = 0; i <= 6; i++) {
    const xv = b.xMin + (i / 6) * (b.xMax - b.xMin);
    const px = mx(xv);
    ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, padT + ph); ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillText(isEis ? formatOhmsCompact(xv) : xv.toFixed(2), px, padT + ph + 16);
  }
  for (let i = 0; i <= 4; i++) {
    const yv = b.yMin + (i / 4) * (b.yMax - b.yMin);
    const py = my(yv);
    ctx.beginPath(); ctx.moveTo(padL, py); ctx.lineTo(padL + pw, py); ctx.stroke();
    ctx.textAlign = 'right';
    ctx.fillText(isEis ? formatOhmsCompact(yv) : yv.toFixed(Math.abs(yv) >= 100 ? 0 : 1), padL - 8, py + 4);
  }

  // Pulsing Highlight Zone Band
  const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.0055);
  const zx1 = Math.max(padL, Math.min(padL + pw, mx(z.eMin)));
  const zx2 = Math.max(padL, Math.min(padL + pw, mx(z.eMax)));
  const zw = Math.max(8, zx2 - zx1);
  const zoneColor = z.status === 'alert' ? '255, 42, 85' : (z.status === 'caution' ? '255, 183, 3' : '34, 211, 238');

  ctx.fillStyle = `rgba(${zoneColor}, ${(0.11 + pulse * 0.14).toFixed(3)})`;
  ctx.fillRect(zx1, padT, zw, ph);

  ctx.strokeStyle = `rgba(${zoneColor}, ${(0.55 + pulse * 0.4).toFixed(3)})`;
  ctx.lineWidth = 1.8;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(zx1, padT); ctx.lineTo(zx1, padT + ph);
  ctx.moveTo(zx2, padT); ctx.lineTo(zx2, padT + ph);
  ctx.stroke();
  ctx.setLineDash([]);

  // Zone Header Pill inside Canvas
  const pillText = `SPOTLIGHT: ${z.title.toUpperCase()}`;
  ctx.font = 'bold 11px monospace';
  const pillW = ctx.measureText(pillText).width + 16;
  const pillX = Math.max(padL + 6, Math.min(padL + pw - pillW - 6, zx1 + zw / 2 - pillW / 2));
  ctx.fillStyle = 'rgba(7, 13, 25, 0.92)';
  ctx.strokeStyle = `rgb(${zoneColor})`;
  ctx.lineWidth = 1.2;
  ctx.fillRect(pillX, padT + 6, pillW, 21);
  ctx.strokeRect(pillX, padT + 6, pillW, 21);
  ctx.fillStyle = `rgb(${zoneColor})`;
  ctx.textAlign = 'center';
  ctx.fillText(pillText, pillX + pillW / 2, padT + 20);

  // Plot Frame & Curves
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(padL, padT, pw, ph);

  ctx.save();
  ctx.beginPath(); ctx.rect(padL, padT, pw, ph); ctx.clip();

  // Previous Ghost Traces
  visibleGhosts.forEach((g, idx) => {
    const gXY = getXY(g[key]);
    if (!gXY.xs || gXY.xs.length < 2) return;
    ctx.save();
    ctx.strokeStyle = GHOST_COLORS[idx % GHOST_COLORS.length];
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    for (let i = 0; i < gXY.xs.length; i++) {
      const px = mx(gXY.xs[i]), py = my(gXY.ys[i]);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  });

  // Active Curve (emphasized inside highlighted zone)
  for (let i = 1; i < activeXY.xs.length; i++) {
    const xv = activeXY.xs[i];
    const inZone = xv >= z.eMin && xv <= z.eMax;
    const isClip = series.clippedArr && (series.clippedArr[i] || series.clippedArr[i - 1]);
    ctx.beginPath();
    ctx.moveTo(mx(activeXY.xs[i - 1]), my(activeXY.ys[i - 1]));
    ctx.lineTo(mx(xv), my(activeXY.ys[i]));
    ctx.strokeStyle = isClip ? '#ff2a55' : (inZone ? '#ffffff' : mainColor);
    ctx.lineWidth = isClip ? 3.8 : (inZone ? 3.2 : 2.0);
    ctx.globalAlpha = inZone || isClip ? 1.0 : 0.45;
    if (inZone || isClip) {
      ctx.shadowColor = isClip ? '#ff2a55' : `rgb(${zoneColor})`;
      ctx.shadowBlur = 10;
    } else {
      ctx.shadowBlur = 0;
    }
    ctx.stroke();
  }
  ctx.restore();

  // Axis labels
  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isEis ? "Real Impedance Z' (Ω)" : 'Potential vs. RE (V)', padL + pw / 2, H - 8);
  ctx.save();
  ctx.translate(16, padT + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(isEis ? "-Z'' (Ω)" : (z.chartType === 'cv' ? `Current (${unit})` : `ΔI (${unit})`), 0, 0);
  ctx.restore();
  ctx.restore();
}

function pushHwLog(msg) {
  const ts = new Date().toLocaleTimeString([], { hour12: false });
  liveStream.log.push(`[${ts}] ${msg}`);
  if (liveStream.log.length > 30) liveStream.log.shift();
  const el = document.getElementById('inspHwLog');
  if (el) {
    el.innerHTML = liveStream.log.slice(-6).map(l => escapeHtml(l)).join('<br>');
    el.scrollTop = el.scrollHeight;
  }
}

function updateHwLinkUI() {
  const btn = document.getElementById('btnHwLink');
  const txt = document.getElementById('hwLinkBtnText');
  const pill = document.getElementById('hwModalStatusPill');
  const stopBtn = document.getElementById('btnModalDisconnectHw');
  if (btn && txt) {
    btn.classList.toggle('connected', liveStream.active);
    btn.classList.toggle('streaming', liveStream.active && liveStream.packetCount > 0);
    txt.textContent = liveStream.active ? `${liveStream.transport.toUpperCase()} (${liveStream.packetCount})` : 'USB / BLE';
  }
  if (pill) {
    pill.textContent = liveStream.active
      ? `Status: Streaming via ${liveStream.transport.toUpperCase()} (${liveStream.packetCount} pts)`
      : 'Status: Disconnected';
  }
  if (stopBtn) stopBtn.style.display = liveStream.active ? 'inline-flex' : 'none';
  updateStaticSvg();
}

function isHardwareTabActive() {
  return state.activeTarget === 'mcu' || state.activeTarget === 'webserial' || state.activeTarget === 'webble';
}

function beginLiveHardwareCapture(transport) {
  if (liveStream.captureRun) {
    runHistory.unshift(liveStream.captureRun);
    if (runHistory.length > 5) runHistory.pop();
    saveHistoryToStorage();
  }
  liveStream.active = true;
  liveStream.transport = transport;
  liveStream.packetCount = 0;
  liveStream.bufferText = '';

  const baseName = (document.getElementById('sampleNameInput').value || 'Live_Run').trim();
  const shell = buildRunShell(`${baseName}_${transport.toUpperCase()}`, `[${transport.toUpperCase()}]`);
  liveStream.captureRun = shell;
  if (currentRun) {
    runHistory.unshift(currentRun);
    if (runHistory.length > 5) runHistory.pop();
    saveHistoryToStorage();
  }
  currentRun = shell;
  anim.running = false;
  anim.paused = false;
  anim.progress = 1.0;
  document.getElementById('circuitSvg').classList.add('scanning');
  renderGhostLegends();
  updateMathModalContent(false);
  updateHwLinkUI();
  if (isHardwareTabActive()) renderInspector();
}

function ingestTelemetryLine(rawLine) {
  const line = rawLine.trim();
  if (!line) return;
  let mode = liveStream.mode, e = NaN, i1 = NaN, i2 = NaN;

  if (line.startsWith('{')) {
    try {
      const obj = JSON.parse(line);
      if (obj.mode) mode = String(obj.mode).toUpperCase();
      e = parseFloat(obj.e ?? obj.E ?? obj.v);
      i1 = parseFloat(obj.i1 ?? obj.glu_uA ?? obj.I1 ?? obj.i);
      i2 = parseFloat(obj.i2 ?? obj.cor_nA ?? obj.I2);
    } catch (_) { return; }
  } else {
    const parts = line.split(/[,\s;]+/).filter(Boolean);
    if (parts.length >= 3 && (parts[0].toUpperCase() === 'CV' || parts[0].toUpperCase() === 'DPV')) {
      mode = parts[0].toUpperCase();
      e = parseFloat(parts[1]);
      i1 = parseFloat(parts[2]);
      i2 = parts.length >= 4 ? parseFloat(parts[3]) : NaN;
    } else if (parts.length >= 2) {
      e = parseFloat(parts[0]);
      i1 = parseFloat(parts[1]);
      i2 = parts.length >= 3 ? parseFloat(parts[2]) : NaN;
    }
  }
  if (!isFinite(e) || !isFinite(i1) || !liveStream.captureRun) return;

  liveStream.mode = mode === 'DPV' ? 'DPV' : 'CV';
  liveStream.packetCount++;
  const isDpv = liveStream.mode === 'DPV';
  const sGlu = isDpv ? liveStream.captureRun.dpvGlu : liveStream.captureRun.cvGlu;
  const sCor = isDpv ? liveStream.captureRun.dpvCor : liveStream.captureRun.cvCor;

  sGlu.e.push(e); sGlu.y.push(i1); sGlu.clippedArr.push(false);
  if (isFinite(i2)) { sCor.e.push(e); sCor.y.push(i2); sCor.clippedArr.push(false); }

  summarizeSeriesStats(sGlu, isDpv);
  summarizeSeriesStats(sCor, isDpv);
  if (liveStream.packetCount % 10 === 1) pushHwLog(`${liveStream.mode} E=${e.toFixed(3)}V I1=${i1.toFixed(2)}uA${isFinite(i2) ? ' I2=' + i2.toFixed(1) + 'nA' : ''}`);
  updateSweepReadouts(1);
  updateHwLinkUI();
  renderChartsFrame(1, performance.now());
}

async function sendHardwareCommand(cmd) {
  const payload = cmd === 'SYNC_CFG'
    ? `SET_PARAM:${JSON.stringify({ cv_start: state.cv_start, cv_vertex: state.cv_vertex, cv_step: state.cv_step, dpv_start: state.dpv_start, dpv_end: state.dpv_end, dpv_pulse: state.dpv_pulse, rf1: state.rf_glucose, rf2: state.rf_cortisol })}\n`
    : `${cmd}\n`;

  if (liveStream.active && liveStream.transport === 'serial' && liveStream.port && liveStream.port.writable) {
    try {
      const writer = liveStream.port.writable.getWriter();
      await writer.write(new TextEncoder().encode(payload));
      writer.releaseLock();
      pushHwLog(`TX USB> ${payload.trim()}`);
      showToast(`Sent ${cmd} over USB Serial`);
      return;
    } catch (err) {
      pushHwLog(`TX USB error: ${err.message || err}`);
    }
  } else if (liveStream.active && liveStream.transport === 'ble' && liveStream.bleRxChar) {
    try {
      const bytes = new TextEncoder().encode(payload);
      await liveStream.bleRxChar.writeValue(bytes);
      pushHwLog(`TX BLE> ${payload.trim()}`);
      showToast(`Sent ${cmd} over BLE`);
      return;
    } catch (err) {
      pushHwLog(`TX BLE error: ${err.message || err}`);
    }
  }
  pushHwLog(`Queued ${cmd} (connect USB-C or BLE device to transmit)`);
  showToast(`Connect USB Serial or BLE first to transmit ${cmd}`);
}

async function stopLiveHardwareStream(finalize = true) {
  if (liveStream.simTimer) {
    clearInterval(liveStream.simTimer);
    liveStream.simTimer = null;
  }
  try { if (liveStream.reader) await liveStream.reader.cancel(); } catch (_) {}
  try { if (liveStream.readablePipeDone) await liveStream.readablePipeDone; } catch (_) {}
  try { if (liveStream.port) await liveStream.port.close(); } catch (_) {}
  try { if (liveStream.bleDevice && liveStream.bleDevice.gatt.connected) liveStream.bleDevice.gatt.disconnect(); } catch (_) {}

  liveStream.reader = null;
  liveStream.readablePipeDone = null;
  liveStream.port = null;
  liveStream.bleDevice = null;
  liveStream.bleRxChar = null;
  liveStream.bleTxChar = null;
  const wasActive = liveStream.active;
  liveStream.active = false;
  liveStream.transport = null;
  liveStream.captureRun = null;

  document.getElementById('circuitSvg').classList.remove('scanning');
  if (wasActive && finalize && currentRun) {
    currentRun.metricsGlu = computeAnalyticalMetrics('glucose', currentRun.dpvGlu, currentRun.cvGlu, currentRun.cfg.rf_glucose, currentRun.geo, currentRun.cfg);
    currentRun.metricsCor = computeAnalyticalMetrics('cortisol', currentRun.dpvCor, currentRun.cvCor, currentRun.cfg.rf_cortisol, currentRun.geo, currentRun.cfg);
    finalizeRunUI();
    saveHistoryToStorage();
    showToast(`Saved live hardware run (${liveStream.packetCount} pts)`);
  }
  updateHwLinkUI();
  if (isHardwareTabActive()) renderInspector();
}

async function connectWebSerial() {
  if (!('serial' in navigator)) {
    showToast('Web Serial requires Chrome/Edge over HTTPS or localhost');
    pushHwLog('Web Serial API unavailable in this browser/context.');
    return;
  }
  try {
    await stopLiveHardwareStream(false);
    const port = await navigator.serial.requestPort();
    await port.open({ baudRate: liveStream.baud });
    liveStream.port = port;
    beginLiveHardwareCapture('serial');
    pushHwLog(`USB Serial connected @ ${liveStream.baud} baud`);
    showToast('XIAO ESP32-S3 USB Serial connected');

    const decoder = new TextDecoderStream();
    liveStream.readablePipeDone = port.readable.pipeTo(decoder.writable).catch(() => {});
    const reader = decoder.readable.getReader();
    liveStream.reader = reader;

    (async () => {
      try {
        while (liveStream.active && liveStream.transport === 'serial') {
          const { value, done } = await reader.read();
          if (done) break;
          if (value) {
            liveStream.bufferText += value;
            const lines = liveStream.bufferText.split(/\r?\n/);
            liveStream.bufferText = lines.pop() || '';
            lines.forEach(ingestTelemetryLine);
          }
        }
      } catch (err) {
        pushHwLog(`Serial read ended: ${err.message || err}`);
      } finally {
        if (liveStream.active && liveStream.transport === 'serial') stopLiveHardwareStream(true);
      }
    })();
  } catch (err) {
    pushHwLog(`Serial error: ${err.message || err}`);
    showToast(`Serial connection canceled/failed`);
  }
}

async function connectWebBle() {
  if (!('bluetooth' in navigator)) {
    showToast('Web Bluetooth requires Chrome/Edge over HTTPS or localhost');
    pushHwLog('Web Bluetooth API unavailable in this browser/context.');
    return;
  }
  const NUS_SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
  const NUS_RX_CHAR = '6e400002-b5a3-f393-e0a9-e50e24dcca9e';
  const NUS_TX_CHAR = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';
  try {
    await stopLiveHardwareStream(false);
    const device = await navigator.bluetooth.requestDevice({
      filters: [{ services: [NUS_SERVICE] }],
      optionalServices: [NUS_SERVICE]
    });
    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(NUS_SERVICE);
    const txChar = await service.getCharacteristic(NUS_TX_CHAR);
    let rxChar = null;
    try { rxChar = await service.getCharacteristic(NUS_RX_CHAR); } catch (_) {}
    await txChar.startNotifications();

    liveStream.bleDevice = device;
    liveStream.bleTxChar = txChar;
    liveStream.bleRxChar = rxChar;
    beginLiveHardwareCapture('ble');
    pushHwLog(`BLE connected: ${device.name || 'XIAO ESP32-S3'}`);
    showToast(`BLE connected: ${device.name || 'XIAO ESP32-S3'}`);

    const dec = new TextDecoder();
    txChar.addEventListener('characteristicvaluechanged', ev => {
      liveStream.bufferText += dec.decode(ev.target.value, { stream: true });
      const lines = liveStream.bufferText.split(/\r?\n/);
      liveStream.bufferText = lines.pop() || '';
      lines.forEach(ingestTelemetryLine);
    });
    device.addEventListener('gattserverdisconnected', () => {
      if (liveStream.active && liveStream.transport === 'ble') stopLiveHardwareStream(true);
    });
  } catch (err) {
    pushHwLog(`BLE error: ${err.message || err}`);
    showToast('BLE connection canceled/failed');
  }
}

function startSimulatedHardwareStream() {
  stopLiveHardwareStream(false).then(() => {
    const refRun = computeFullRun();
    beginLiveHardwareCapture('sim');
    pushHwLog('Simulating XIAO ESP32-S3 45 Hz packet stream...');
    showToast('Streaming simulated XIAO ESP32-S3 CV + DPV packets');

    const packets = [];
    for (let i = 0; i < refRun.cvGlu.e.length; i++) {
      const cE = refRun.cvCor.y[i] !== undefined ? refRun.cvCor.y[i] : 0;
      packets.push(`CV,${refRun.cvGlu.e[i].toFixed(4)},${refRun.cvGlu.y[i].toFixed(4)},${cE.toFixed(2)}`);
    }
    for (let i = 0; i < refRun.dpvGlu.e.length; i++) {
      const cD = refRun.dpvCor.y[i] !== undefined ? refRun.dpvCor.y[i] : 0;
      packets.push(`DPV,${refRun.dpvGlu.e[i].toFixed(4)},${refRun.dpvGlu.y[i].toFixed(4)},${cD.toFixed(2)}`);
    }
    let idx = 0;
    liveStream.simTimer = setInterval(() => {
      for (let k = 0; k < 3 && idx < packets.length; k++) {
        ingestTelemetryLine(packets[idx++]);
      }
      if (idx >= packets.length) {
        stopLiveHardwareStream(true);
      }
    }, 22);
  });
}
