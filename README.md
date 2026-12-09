# Wearable Sweat Bi-Potentiostat Workbench

Interactive browser-based digital twin and real-time hardware bridge for a dual-channel wearable epidermal sweat bi-potentiostat (**Seeed Studio XIAO ESP32-S3 + OPA4197ID Quad TIA + MCP4728 12-bit DAC + ADS1115 16-bit ADC + MCP1700 3.3V LDO**), supporting **Cyclic Voltammetry (CV)**, **Differential Pulse Voltammetry (DPV)**, and **Electrochemical Impedance Spectroscopy (EIS)** for simultaneous **WE1 Glucose** and **WE2 Cortisol** sensing.

---

## Features

- **Hardware-Accurate Electrochemical Physics Engine (`js/physics.js`)**:
  - Microfluidic channel geometry ($L \times W$) computing active electrode area and temperature-adjusted solution resistance $R_u$.
  - **CV**: Randles–Ševčík scan-rate ($\nu$) Faradaic ($\propto \sqrt{\nu}$) vs. capacitive ($\propto \nu$) scaling, quasi-reversible peak separation $\Delta E_p$, and Nernstian sweat pH / enzymatic temperature effects.
  - **DPV**: Pulse-width RC capacitive decay ($e^{-t_p/\tau_{RC}}$), optional linear baseline subtraction, and trapezoidal Peak Area Under Curve (AUC).
  - **EIS**: Randles equivalent circuit ($R_s + C_{dl} \parallel (R_{ct} + Z_W)$) with Nyquist ($Z'$ vs $-Z''$) & Bode ($|Z|$ and $-\theta$ vs $\log f$) plots, WE1 GOx catalytic turnover vs. WE2 cortisol affinity blocking, and high-bandwidth $\le 10\,\text{k}\Omega$ AC TIA range.
  - **AFE & Power Limits**: MCP1700 LDO dropout below `3.478 V`, OPA4197ID rail saturation detection, 12-bit DAC / 16-bit signed ADS1115 quantization, `we1_dummy` resistor calibration, and XIAO auto-ranging mux.
- **Interactive Visualization & Workbench UI (`js/charts.js`, `js/diagnostics.js`, `styles.css`)**:
  - Wearable epidermal patch + wrist pod physical twin illustration with live OLED sync and clickable subsystem hotspots.
  - Interactive SVG schematic with smooth click-to-zoom, keyboard navigation (`Tab`, Arrow keys, `Enter`, `Space`, `Escape`), and ARIA semantics.
  - 90 FPS High-DPI canvases with hover crosshairs, analyte/interferent/background deconvolution (`An / Int / Bg`), scroll zoom / drag pan, and up to 5 ghost run comparisons.
  - Curve-Zone Diagnostics (9 CV, DPV, and EIS zones) with pulsing Zone Spotlight modal and one-click optimizations.
  - Light / Lab-Print and Dark CAD themes, `localStorage` persistence, and shareable `#cfg=...` URL links.
- **Hardware Connectivity & Data Exchange (`js/diagnostics.js`, `js/exports.js`)**:
  - **Web Serial (USB-C CDC)** & **Web Bluetooth (BLE 5.0 Nordic UART)** live packet streaming from XIAO ESP32-S3, plus built-in packet simulator and Arduino sketch modal.
  - Experimental CSV import as ghost traces and CSV / 2400×1750 Hi-Res JPG exports.

---

## Project Structure

```text
├── index.html                        # Application shell, inline device/PCB SVGs & modals
├── styles.css                        # Dark CAD & Light/Lab-Print styles
├── package.json                      # Test & single-file build scripts
├── .nojekyll                         # Disables Jekyll processing for GitHub Pages
├── .github/workflows/ci.yml          # GitHub Actions CI running unit tests & bundle build
├── js/
│   ├── physics.js                    # Pure zero-DOM UMD electrochemical & hardware engine
│   ├── state.js                      # State management, localStorage, share URLs & presets
│   ├── charts.js                     # 90 FPS CV, DPV & EIS Nyquist/Bode canvas renderers
│   ├── diagnostics.js                # Schematic zoom, Inspector, Math/Student & Zone Spotlight
│   ├── exports.js                    # Experimental CSV import & CSV/JPG exports
│   └── main.js                       # Orchestration, keyboard shortcuts & bootstrap
├── scripts/
│   └── build-singlefile.js           # Builds standalone dist/wearable-bipotentiostat.single.html
├── tests/
│   └── physics.test.js               # Node built-in unit & regression tests
└── dist/
    └── wearable-bipotentiostat.single.html
```

---

## Running Tests & Building Locally

Requires **Node.js 18+** (uses built-in `node:test`, zero npm dependencies required):

```bash
# Run automated physics & regression unit tests
npm test

# Build single-file portable HTML bundle (dist/wearable-bipotentiostat.single.html)
npm run build
```

You can also open `index.html` directly in any Chromium-based browser (`Edge`, `Chrome`). For **Web Serial**, **Web Bluetooth**, and clipboard sharing, serve over `https://` (such as GitHub Pages) or `http://localhost`.

---

## GitHub Pages Deployment

1. Push this repository to GitHub (branch `main`).
2. Go to **Settings → Pages → Build and deployment**.
3. Set **Source** to **Deploy from a branch**, select **`main`** and **`/ (root)`**, then save.

---

## Contact

**Dr. Pradeep Singh Thakur**  
Ph.D. (IIT Roorkee), M.S. (Pharm.)-NIPER Mohali  
Email: [pradeep.thakur1995@gmail.com](mailto:pradeep.thakur1995@gmail.com)  
Website: [pradeepsthakur.github.io](https://pradeepsthakur.github.io)
