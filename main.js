/**
 * Application Orchestration, Scenario Presets, Event Wiring & Bootstrap
 */
function startScan(openPopup = true, pushToHistory = true, forceInstant = false) {
  if (pushToHistory && currentRun) {
    runHistory.unshift(currentRun);
    if (runHistory.length > 5) runHistory.pop();
    saveHistoryToStorage();
  }

  clearParamsDirty();
  currentRun = computeFullRun();
  updateStaticSvg();
  if (pushToHistory) saveStateToStorage();

  if (openPopup) {
    document.getElementById('sweepModal').classList.add('open');
  }

  anim.paused = false;
  document.getElementById('btnPopPause').textContent = '❚❚ Pause';

  if (forceInstant || state.scanSpeed === 'instant') {
    anim.running = false;
    anim.progress = 1;
    updateSweepReadouts(1);
    renderChartsFrame(1, performance.now());
    finalizeRunUI();
    return;
  }

  anim.durationMs = state.scanSpeed === '2' ? 1100 : 2400;
  anim.lastFrameTime = performance.now();
  anim.progress = 0;
  anim.running = true;
  updateSweepReadouts(0);
  renderChartsFrame(0, anim.lastFrameTime);
  document.getElementById('circuitSvg').classList.add('scanning');
  renderGhostLegends();
}


function syncDeconvButtons() {
  const on = !!state.showDeconv;
  const bMain = document.getElementById('btnToggleDeconv');
  const bPop = document.getElementById('btnPopDeconv');
  const leg = document.getElementById('deconvLegendMain');
  if (bMain) bMain.classList.toggle('active', on);
  if (bPop) bPop.classList.toggle('active', on);
  if (leg) leg.style.display = on ? 'inline-flex' : 'none';
}

function clearScenarioActive() {
  document.querySelectorAll('#scenarioPillsBar .scenario-pill').forEach(b => b.classList.remove('active'));
}

function applyScenarioPreset(key) {
  const p = SCENARIO_PRESETS[key];
  if (!p) return;
  const defs = createDefaults();
  Object.assign(state, defs, p.patch);
  GLU_INTERFERENTS_DEF.forEach(d => {
    const conc = p.gluInt && Object.prototype.hasOwnProperty.call(p.gluInt, d.key) ? p.gluInt[d.key] : d.defConc;
    state.gluInterf[d.key] = {
      enabled: !!(p.gluInt && Object.prototype.hasOwnProperty.call(p.gluInt, d.key)),
      conc
    };
  });
  COR_INTERFERENTS_DEF.forEach(d => {
    const conc = p.corInt && Object.prototype.hasOwnProperty.call(p.corInt, d.key) ? p.corInt[d.key] : d.defConc;
    state.corInterf[d.key] = {
      enabled: !!(p.corInt && Object.prototype.hasOwnProperty.call(p.corInt, d.key)),
      conc
    };
  });
  state.showDeconv = !!p.showDeconv;
  document.getElementById('sampleNameInput').value = p.sampleName;
  syncDeconvButtons();
  clearScenarioActive();
  const activeBtn = document.querySelector(`#scenarioPillsBar .scenario-pill[data-preset="${key}"]`);
  if (activeBtn) activeBtn.classList.add('active');
  resetAllChartZooms();
  renderInspector();
  startScan(false, true);
  showToast(`Loaded scenario: ${p.label}`);
}

function setupEvents() {
  document.getElementById('dateTagBadge').textContent = `_${getDateTag()}`;

  document.querySelectorAll('#scenarioPillsBar .scenario-pill').forEach(btn => {
    btn.addEventListener('click', () => applyScenarioPreset(btn.dataset.preset));
  });
  document.getElementById('btnResetChartZoom').addEventListener('click', () => {
    resetAllChartZooms();
    showToast('Chart zoom reset to auto-fit');
  });

  document.getElementById('sampleNameInput').addEventListener('change', saveStateToStorage);

  document.getElementById('scanSpeedSelect').addEventListener('change', e => {
    state.scanSpeed = e.target.value;
    saveStateToStorage();
    if (state.activeTarget === 'mcu') renderInspector();
  });

  document.getElementById('btnRunScan').addEventListener('click', () => startScan(true, true));
  document.getElementById('btnInspectorRun').addEventListener('click', () => startScan(true, true));

  // Deconvolution overlay toggle (main + popup)
  const toggleDeconvFn = () => {
    state.showDeconv = !state.showDeconv;
    syncDeconvButtons();
    saveStateToStorage();
    renderChartsFrame(anim.progress, performance.now());
  };
  document.getElementById('btnToggleDeconv').addEventListener('click', toggleDeconvFn);
  document.getElementById('btnPopDeconv').addEventListener('click', toggleDeconvFn);

  // Hardware Link & Firmware Modal
  document.getElementById('btnHwLink').addEventListener('click', () => {
    updateHwLinkUI();
    document.getElementById('firmwareModal').classList.add('open');
  });
  document.getElementById('btnCloseFirmware').addEventListener('click', () => {
    document.getElementById('firmwareModal').classList.remove('open');
  });
  document.getElementById('btnModalConnectSerial').addEventListener('click', connectWebSerial);
  document.getElementById('btnModalConnectBle').addEventListener('click', connectWebBle);
  document.getElementById('btnModalSimStream').addEventListener('click', () => {
    document.getElementById('firmwareModal').classList.remove('open');
    startSimulatedHardwareStream();
  });
  document.getElementById('btnModalDisconnectHw').addEventListener('click', () => stopLiveHardwareStream(true));
  document.getElementById('btnCopyFirmware').addEventListener('click', () => {
    const code = document.getElementById('firmwareSketchPre').textContent;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(() => showToast('Copied XIAO ESP32-S3 sketch to clipboard'));
    } else {
      showToast('Copy from code viewer');
    }
  });

  // CSV Import
  const csvInput = document.getElementById('csvFileInput');
  document.getElementById('btnImportCsv').addEventListener('click', () => csvInput.click());
  csvInput.addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => parseAndImportCsv(file.name, String(ev.target.result || ''));
    reader.readAsText(file);
    csvInput.value = '';
  });

  // Live Sweep Pop-Up Controls
  document.getElementById('btnOpenPopup').addEventListener('click', () => {
    document.getElementById('sweepModal').classList.add('open');
    setTimeout(() => renderChartsFrame(anim.progress, performance.now()), 30);
  });
  document.getElementById('btnPopClose').addEventListener('click', () => {
    document.getElementById('sweepModal').classList.remove('open');
  });
  const toggleSweepPauseFn = () => {
    if (!anim.running) return;
    anim.paused = !anim.paused;
    document.getElementById('btnPopPause').textContent = anim.paused ? '▶ Resume' : '❚❚ Pause';
    updateSweepReadouts(anim.progress);
  };
  document.getElementById('btnPopPause').addEventListener('click', toggleSweepPauseFn);
  document.getElementById('btnPopReplay').addEventListener('click', () => startScan(true, false));

  const clearHistoryFn = () => {
    runHistory = [];
    hiddenGhostIds.clear();
    saveHistoryToStorage();
    renderGhostLegends();
    renderChartsFrame(anim.progress, performance.now());
    updateMathModalContent(false);
    finalizeRunUI();
    showToast('Cleared all previous ghost runs');
  };
  document.getElementById('btnClearHistory').addEventListener('click', clearHistoryFn);
  document.getElementById('btnPopClearHist').addEventListener('click', clearHistoryFn);
  document.getElementById('btnTopClearGhosts').addEventListener('click', clearHistoryFn);

  // Clickable 6 KPI Cards -> Student-Style Animated Derivation Modal
  document.querySelectorAll('#kpi6Grid .kpi6-card').forEach(card => {
    card.addEventListener('click', () => startStudentDerivation(card.dataset.kpi, studentState.channel));
  });
  document.querySelectorAll('#studentKpiTabs .tab-pill').forEach(btn => {
    btn.addEventListener('click', () => startStudentDerivation(btn.dataset.skpi, studentState.channel));
  });
  document.getElementById('stuChGlu').addEventListener('click', () => startStudentDerivation(studentState.kpi, 'glucose'));
  document.getElementById('stuChCor').addEventListener('click', () => startStudentDerivation(studentState.kpi, 'cortisol'));
  document.getElementById('btnStuReplay').addEventListener('click', () => startStudentDerivation(studentState.kpi, studentState.channel));
  document.getElementById('btnStuSkip').addEventListener('click', skipStudentDerivation);
  document.getElementById('btnStuPause').addEventListener('click', () => {
    studentState.paused = !studentState.paused;
    document.getElementById('btnStuPause').textContent = studentState.paused ? '▶ Resume' : '❚❚ Pause';
  });
  document.getElementById('btnStuClose').addEventListener('click', () => {
    stopStudentTimer();
    document.getElementById('studentMathModal').classList.remove('open');
  });

  // Curve Zone Spotlight Modal Events
  document.getElementById('btnBannerSpotlight').addEventListener('click', () => openZoneSpotlight(5));
  document.querySelectorAll('#spotZoneTabs .tab-pill').forEach(btn => {
    btn.addEventListener('click', () => openZoneSpotlight(parseInt(btn.dataset.zidx, 10), spotlightState.channel));
  });
  document.getElementById('spotChGlu').addEventListener('click', () => openZoneSpotlight(spotlightState.zoneIdx, 'glucose'));
  document.getElementById('spotChCor').addEventListener('click', () => openZoneSpotlight(spotlightState.zoneIdx, 'cortisol'));
  document.getElementById('btnSpotClose').addEventListener('click', () => {
    document.getElementById('zoneSpotlightModal').classList.remove('open');
  });
  document.getElementById('btnApplyZoneOpt').addEventListener('click', () => {
    if (typeof spotlightState.activeOptAction === 'function') {
      spotlightState.activeOptAction();
      document.getElementById('zoneSpotlightModal').classList.remove('open');
      renderInspector();
      markParamsDirty();
      showToast('Suggested optimization applied! Click ▶ RUN SCAN to watch the improved curve.');
    }
  });

  // Animated Calculations & Efficiency Modal
  document.getElementById('btnOpenMath').addEventListener('click', () => {
    document.getElementById('mathModal').classList.add('open');
    updateMathModalContent(true);
  });
  document.getElementById('btnCloseMath').addEventListener('click', () => {
    document.getElementById('mathModal').classList.remove('open');
  });
  document.getElementById('btnReplayMath').addEventListener('click', () => playMathStepAnimation());

  // Reset Defaults
  document.getElementById('btnResetDefaults').addEventListener('click', () => {
    const keepTheme = state.theme;
    Object.assign(state, createDefaults());
    state.theme = keepTheme;
    state.oledMode = 'numeric';
    state.scanSpeed = '1';
    state.showDeconv = false;
    document.getElementById('sampleNameInput').value = 'Sweat_Run1';
    document.getElementById('scanSpeedSelect').value = '1';
    if (window.location.hash && window.location.hash.includes('cfg=')) {
      try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch (_) {}
    }
    clearScenarioActive();
    applyOledMode('numeric');
    syncDeconvButtons();
    resetAllChartZooms();
    saveStateToStorage();
    renderInspector();
    startScan(false, true);
    showToast('Reset to default wearable sweat parameters');
  });

  // Shareable URL, Theme Toggle & Contact/Help Modal
  document.getElementById('btnShareUrl').addEventListener('click', async () => {
    const url = buildShareableUrl();
    let copied = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        copied = true;
      } catch (_) {}
    }
    showToast(copied ? 'Shareable URL copied to clipboard!' : 'Shareable URL encoded in address bar (#cfg=...)');
  });

  document.getElementById('btnThemeToggle').addEventListener('click', () => {
    const next = state.theme === 'light' ? 'dark' : 'light';
    applyTheme(next, true);
    showToast(next === 'light' ? 'Light / Lab-Print theme active' : 'Dark CAD theme active');
  });

  let lastModalTrigger = null;
  const ALL_MODAL_IDS = ['firmwareModal', 'zoneSpotlightModal', 'studentMathModal', 'mathModal', 'sweepModal', 'contactModal'];
  function openModalEl(modalEl) {
    if (!modalEl) return;
    lastModalTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modalEl.classList.add('open');
    const focusEl = modalEl.querySelector('button, [href], input, select, [tabindex="0"]');
    if (focusEl) setTimeout(() => focusEl.focus(), 10);
  }
  function closeModalById(id) {
    const m = document.getElementById(id);
    if (!m || !m.classList.contains('open')) return false;
    if (id === 'studentMathModal') stopStudentTimer();
    m.classList.remove('open');
    if (lastModalTrigger && document.contains(lastModalTrigger)) {
      try { lastModalTrigger.focus(); } catch (_) {}
    }
    lastModalTrigger = null;
    return true;
  }

  document.getElementById('btnContactHelp').addEventListener('click', () => {
    openModalEl(document.getElementById('contactModal'));
  });
  const footerContactBtn = document.getElementById('btnFooterContact');
  if (footerContactBtn) {
    footerContactBtn.addEventListener('click', () => openModalEl(document.getElementById('contactModal')));
  }
  document.getElementById('btnCloseContact').addEventListener('click', () => {
    closeModalById('contactModal');
  });

  const btnToggleDevice = document.getElementById('btnToggleDeviceView');
  const deviceStageWrap = document.getElementById('deviceStageWrap');
  if (btnToggleDevice && deviceStageWrap) {
    btnToggleDevice.addEventListener('click', () => {
      const hidden = deviceStageWrap.style.display === 'none';
      deviceStageWrap.style.display = hidden ? '' : 'none';
      btnToggleDevice.textContent = hidden ? 'Hide Device View' : 'Show Device View';
    });
  }
  document.querySelectorAll('.device-hotspot').forEach(el => {
    const activateHotspot = () => {
      const target = el.dataset.target;
      const terminal = el.dataset.terminal || null;
      if (target) selectTarget(target, terminal);
      const panel = document.getElementById('inspectorTabBar');
      if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    el.addEventListener('click', activateHotspot);
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        activateHotspot();
      }
    });
  });

  // Exports
  document.getElementById('btnExportCV').addEventListener('click', () => exportCsv('cv'));
  document.getElementById('btnExportDPV').addEventListener('click', () => exportCsv('dpv'));
  const btnExportEis = document.getElementById('btnExportEIS');
  if (btnExportEis) btnExportEis.addEventListener('click', () => exportCsv('eis'));
  document.getElementById('btnExportJPG').addEventListener('click', exportHighResJpg);

  // Inspector Tabs
  document.querySelectorAll('#inspectorTabBar .tab-pill').forEach(btn => {
    btn.addEventListener('click', () => selectTarget(btn.dataset.tab));
  });

  // SVG Blocks & Terminals (select + smooth zoom in + keyboard/ARIA accessibility)
  document.querySelectorAll('.hw-block').forEach(el => {
    el.addEventListener('click', e => {
      e.stopPropagation();
      const target = el.dataset.target;
      if (target === 'oled' && state.activeTarget === 'oled') {
        applyOledMode(state.oledMode === 'numeric' ? 'bar' : 'numeric');
        selectTarget(target);
        if (svgZoom.zoomedEl !== el) zoomSchematicToElement(el);
        return;
      }
      selectTarget(target);
      if (svgZoom.zoomedEl === el) resetSchematicZoom();
      else zoomSchematicToElement(el);
    });
  });
  document.querySelectorAll('.terminal-node').forEach(el => {
    el.addEventListener('click', e => {
      e.stopPropagation();
      selectTarget(el.dataset.target, el.dataset.terminal);
      if (svgZoom.zoomedEl === el) resetSchematicZoom();
      else zoomSchematicToElement(el);
    });
  });

  const svgInteractiveNodes = Array.from(document.querySelectorAll('#circuitSvg .hw-block, #circuitSvg .terminal-node'));
  svgInteractiveNodes.forEach((el, idx) => {
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
    if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
    if (!el.hasAttribute('aria-label')) {
      const lbl = el.dataset.tip || (el.dataset.terminal ? `Terminal ${el.dataset.terminal}` : `Circuit block ${el.dataset.target || el.id || ''}`);
      el.setAttribute('aria-label', lbl.trim());
    }
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        svgInteractiveNodes[(idx + 1) % svgInteractiveNodes.length].focus();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        svgInteractiveNodes[(idx - 1 + svgInteractiveNodes.length) % svgInteractiveNodes.length].focus();
      }
    });
  });

  document.getElementById('circuitSvg').addEventListener('click', () => {
    if (svgZoom.zoomedEl) resetSchematicZoom();
  });
  document.getElementById('btnSvgResetZoom').addEventListener('click', resetSchematicZoom);
  document.getElementById('pcbZoomPill').addEventListener('click', resetSchematicZoom);

  // Hover Tooltips
  const tip = document.getElementById('svgTooltip');
  document.querySelectorAll('[data-tip]').forEach(el => {
    el.addEventListener('mouseenter', () => { tip.textContent = el.dataset.tip; tip.style.display = 'block'; });
    el.addEventListener('mousemove', e => { tip.style.left = `${e.clientX + 14}px`; tip.style.top = `${e.clientY - 34}px`; });
    el.addEventListener('mouseleave', () => { tip.style.display = 'none'; });
  });

  // Interactive Hover Crosshair + Scroll Zoom + Drag Pan + Double-Click Reset on all Chart Canvases (CV, DPV & EIS)
  const ALL_INTERACTIVE_CHARTS = [
    ...CHART_SPECS,
    { mainId: 'canvasEisNyquist', popId: 'popCanvasEisNyquist', key: 'eisNyq',  padR: 16 },
    { mainId: 'canvasEisBode',    popId: 'popCanvasEisBode',    key: 'eisBode', padR: 42 },
  ];
  ALL_INTERACTIVE_CHARTS.forEach(spec => {
    [spec.mainId, spec.popId].forEach(cid => {
      const canvas = document.getElementById(cid);
      if (!canvas) return;
      const padL = 54, padR = spec.padR || 16, padT = 14, padB = 34;

      canvas.addEventListener('wheel', e => {
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const pw = Math.max(40, rect.width - padL - padR);
        const ph = Math.max(40, rect.height - padT - padB);
        if (x < padL || x > padL + pw || y < padT || y > padT + ph) return;

        const baseB = chartBaseBounds[spec.key];
        if (!baseB) return;
        e.preventDefault();

        const cur = chartViewports[spec.key] || { ...baseB };
        const xFrac = (x - padL) / pw;
        const yFrac = 1 - (y - padT) / ph;
        const focusX = cur.xMin + xFrac * (cur.xMax - cur.xMin);
        const focusY = cur.yMin + yFrac * (cur.yMax - cur.yMin);

        const scale = e.deltaY < 0 ? 0.84 : 1.18;
        const baseW = baseB.xMax - baseB.xMin;
        const baseH = baseB.yMax - baseB.yMin;
        const newW = Math.max(baseW * 0.05, Math.min(baseW, (cur.xMax - cur.xMin) * scale));
        const newH = Math.max(baseH * 0.05, Math.min(baseH, (cur.yMax - cur.yMin) * scale));

        if (newW >= baseW * 0.99 && newH >= baseH * 0.99) {
          chartViewports[spec.key] = null;
        } else {
          chartViewports[spec.key] = {
            xMin: focusX - xFrac * newW,
            xMax: focusX + (1 - xFrac) * newW,
            yMin: focusY - yFrac * newH,
            yMax: focusY + (1 - yFrac) * newH,
          };
        }
        syncChartZoomButtons();
        chartHover.needsRedraw = true;
      }, { passive: false });

      canvas.addEventListener('mousedown', e => {
        if (e.button !== 0) return;
        const rect = canvas.getBoundingClientRect();
        const pw = Math.max(40, rect.width - padL - padR);
        const ph = Math.max(40, rect.height - padT - padB);
        if (!chartViewports[spec.key]) {
          const baseB = chartBaseBounds[spec.key];
          if (baseB) chartViewports[spec.key] = { ...baseB };
        }
        chartDrag.active = true;
        chartDrag.canvasId = cid;
        chartDrag.key = spec.key;
        chartDrag.lastX = e.clientX;
        chartDrag.lastY = e.clientY;
        chartDrag.pw = pw;
        chartDrag.ph = ph;
        canvas.style.cursor = 'grabbing';
      });

      canvas.addEventListener('mousemove', e => {
        const rect = canvas.getBoundingClientRect();
        if (chartDrag.active && chartDrag.canvasId === cid && chartViewports[spec.key]) {
          const vp = chartViewports[spec.key];
          const dxPx = e.clientX - chartDrag.lastX;
          const dyPx = e.clientY - chartDrag.lastY;
          chartDrag.lastX = e.clientX;
          chartDrag.lastY = e.clientY;
          const dxVal = (dxPx / chartDrag.pw) * (vp.xMax - vp.xMin);
          const dyVal = (dyPx / chartDrag.ph) * (vp.yMax - vp.yMin);
          vp.xMin -= dxVal; vp.xMax -= dxVal;
          vp.yMin += dyVal; vp.yMax += dyVal;
          syncChartZoomButtons();
          chartHover.needsRedraw = true;
          return;
        }
        chartHover.canvasId = cid;
        chartHover.x = e.clientX - rect.left;
        chartHover.y = e.clientY - rect.top;
        chartHover.active = true;
        chartHover.needsRedraw = true;
      });

      const endDrag = () => {
        if (chartDrag.active && chartDrag.canvasId === cid) {
          chartDrag.active = false;
          chartDrag.canvasId = null;
          canvas.style.cursor = 'crosshair';
          chartHover.needsRedraw = true;
        }
      };
      canvas.addEventListener('mouseup', endDrag);
      canvas.addEventListener('mouseleave', () => {
        endDrag();
        if (chartHover.canvasId === cid) {
          chartHover.active = false;
          chartHover.canvasId = null;
          chartHover.needsRedraw = true;
        }
      });

      canvas.addEventListener('dblclick', () => {
        if (chartViewports[spec.key]) {
          chartViewports[spec.key] = null;
          syncChartZoomButtons();
          chartHover.needsRedraw = true;
          showToast('Chart zoom reset');
        }
      });
    });
  });

  // Close modals on backdrop click
  ALL_MODAL_IDS.forEach(id => {
    const m = document.getElementById(id);
    if (!m) return;
    m.addEventListener('click', e => {
      if (e.target === m) closeModalById(id);
    });
  });

  // Global Keyboard Shortcuts (Escape to close modals or reset schematic zoom, Space to pause/resume sweep)
  document.addEventListener('keydown', e => {
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    if (e.key === 'Escape') {
      let closedModal = false;
      ALL_MODAL_IDS.forEach(id => {
        if (closeModalById(id)) closedModal = true;
      });
      if (!closedModal && svgZoom.zoomedEl) {
        resetSchematicZoom();
      }
    } else if (e.code === 'Space' && !isTyping && !(e.target && e.target.closest && e.target.closest('.hw-block, .terminal-node, button, a'))) {
      if (anim.running) {
        e.preventDefault();
        toggleSweepPauseFn();
      }
    }
  });

  window.addEventListener('resize', () => {
    renderChartsFrame(anim.progress, performance.now());
    if (document.getElementById('mathModal').classList.contains('open') && currentRun) {
      drawMiniCalibrationCanvas(currentRun.metricsGlu, currentRun.metricsCor);
    }
    if (document.getElementById('studentMathModal').classList.contains('open')) {
      drawStudentMiniVisual(studentState.kpi, studentState.channel);
    }
    if (document.getElementById('zoneSpotlightModal').classList.contains('open')) {
      drawZoneSpotlightCanvas(performance.now());
    }
  });
}

// =========================================================================
// 10. BOOTSTRAP
// =========================================================================
window.addEventListener('DOMContentLoaded', () => {
  const restoredStorage = loadStateFromStorage();
  const restoredUrl = loadStateFromUrl();
  loadHistoryFromStorage();
  setupEvents();
  applyTheme(state.theme, false);
  document.getElementById('scanSpeedSelect').value = state.scanSpeed;
  applyOledMode(state.oledMode);
  syncDeconvButtons();
  selectTarget(state.activeTarget || 'we1', state.activeTerminal || 'WE1 GLUCOSE');
  updateStaticSvg();
  updateHwLinkUI();
  // Run baseline scan immediately on load (embedded dashboard) so charts & metrics populate right away
  startScan(false, false, true);
  if (restoredUrl) showToast('Loaded shared configuration from URL');
  else if (restoredStorage) showToast('Restored saved workbench parameters');
  requestAnimationFrame(masterLoop);
});
