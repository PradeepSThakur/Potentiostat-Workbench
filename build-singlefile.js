/**
 * Bundles the modular index.html + styles.css + js/*.js back into a single
 * self-contained HTML file (dist/wearable-bipotentiostat.single.html) for
 * Google Sites embedding or offline single-file distribution.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const OUT_FILE = path.join(DIST_DIR, 'wearable-bipotentiostat.single.html');

function buildSingleFile() {
  let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  // Inline styles.css
  const css = fs.readFileSync(path.join(ROOT, 'styles.css'), 'utf8');
  html = html.replace(
    /<link\s+rel="stylesheet"\s+href="styles\.css"\s*\/?>/i,
    () => `<style>\n${css.trimEnd()}\n  </style>`
  );

  // Collect and inline all local <script src="js/..."></script> tags in order
  const scriptTagRe = /<script\s+src="(js\/[^"]+)"><\/script>\s*/gi;
  const scripts = [];
  let firstMatchIndex = -1;
  html = html.replace(scriptTagRe, (match, relPath, offset) => {
    if (firstMatchIndex === -1) firstMatchIndex = offset;
    const code = fs.readFileSync(path.join(ROOT, relPath), 'utf8').trimEnd();
    scripts.push(`// --- ${relPath} ---\n${code}`);
    return '<!-- __INLINE_SCRIPT_SLOT__ -->';
  });

  if (scripts.length === 0) {
    throw new Error('No <script src="js/..."> tags found in index.html');
  }

  // Keep only the first slot and replace with one consolidated <script> block
  let replacedFirst = false;
  html = html.replace(/<!-- __INLINE_SCRIPT_SLOT__ -->/g, () => {
    if (replacedFirst) return '';
    replacedFirst = true;
    const bundleBody = scripts.join('\n\n');
    return `<script>\n${bundleBody}\n  </script>\n`;
  });

  // Remove the modular scripts comment if present right before the inlined bundle
  html = html.replace(/\n\s*<!-- Modular Application Scripts[^>]*-->\s*\n/i, '\n  ');

  fs.mkdirSync(DIST_DIR, { recursive: true });
  fs.writeFileSync(OUT_FILE, html, 'utf8');
  const bytes = fs.statSync(OUT_FILE).size;
  console.log(`Built single-file bundle: ${OUT_FILE} (${bytes} bytes, ${scripts.length} scripts inlined)`);
  return OUT_FILE;
}

if (require.main === module) {
  buildSingleFile();
}

module.exports = { buildSingleFile, OUT_FILE };
