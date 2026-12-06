import { execFileSync } from 'node:child_process';
import { existsSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FRONTEND = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(FRONTEND, 'public', 'og-image.png');
const TMP_HTML = join(FRONTEND, '.og-image-render.html');

const BROWSER_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      body {
        margin: 0;
        width: 1200px;
        height: 630px;
        background: #faf8f5;
        color: #1c1917;
        font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 56px 64px;
        box-sizing: border-box;
        border: 14px solid #9a3412;
      }
      .tag {
        display: inline-block;
        padding: 8px 16px;
        border-radius: 6px;
        background: #9a3412;
        color: #ffffff;
        font-family: ui-monospace, monospace;
        font-size: 22px;
        font-weight: 700;
      }
      h1 {
        font-size: 62px;
        line-height: 1.1;
        margin: 24px 0 16px;
      }
      p {
        font-size: 28px;
        color: #57534e;
        margin: 0;
        max-width: 980px;
      }
      .footer {
        display: flex;
        justify-content: space-between;
        font-family: ui-monospace, monospace;
        font-size: 22px;
        color: #57534e;
        border-top: 2px solid #d6cfc4;
        padding-top: 20px;
      }
    </style>
  </head>
  <body>
    <div>
      <span class="tag">KEYLESS REST API · WIKIDATA P1371 (CC0)</span>
      <h1>India Protected Monuments API</h1>
      <p>7,789 Monuments · 34 States &amp; UTs · National &amp; State Protection · Nearby Geo</p>
    </div>
    <div class="footer">
      <span>GET /v1/monuments · /v1/monuments/nearby · /v1/states</span>
      <span>india-monuments-api.vercel.app</span>
    </div>
  </body>
</html>`;

const browser = BROWSER_CANDIDATES.find((p) => existsSync(p));
if (!browser) {
  throw new Error('No headless browser executable found. Set CHROME_PATH.');
}

writeFileSync(TMP_HTML, html, 'utf8');
try {
  execFileSync(
    browser,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--hide-scrollbars',
      '--window-size=1200,630',
      `--screenshot=${OUT}`,
      `file://${TMP_HTML.replace(/\\/g, '/')}`,
    ],
    { stdio: 'pipe' },
  );
  console.log(`Saved ${OUT} (${statSync(OUT).size} bytes)`);
} finally {
  if (existsSync(TMP_HTML)) unlinkSync(TMP_HTML);
}
