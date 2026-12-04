// Renders design/*.html into public/textures/*.webp (1384 × 1957) with headless Chrome.
// Usage: node scripts/render-textures.mjs [name ...]
//   CHROME=/path/to/chrome  (defaults to Playwright's Chromium on Linux)
// No npm dependencies — talks to Chrome through the DevTools protocol.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { homedir } from 'node:os';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const designDir = join(root, 'design');
const outDir = join(root, 'public', 'textures');
// cover.webp / back.webp come from the supplied cover PDF (see README), not from design/
const all = ['endpaper', 'title', 'colophon'];
const names = process.argv.slice(2).length ? process.argv.slice(2) : all;

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const pw = join(homedir(), '.cache', 'ms-playwright');
  if (existsSync(pw)) {
    for (const d of readdirSync(pw).filter(d => d.startsWith('chromium-')).sort().reverse()) {
      const p = join(pw, d, 'chrome-linux', 'chrome');
      if (existsSync(p)) return p;
    }
  }
  throw new Error('Chrome not found — set CHROME=/path/to/chrome');
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
const port = 9400 + Math.floor(Math.random() * 400);
const chrome = spawn(findChrome(), ['--headless=new', '--no-sandbox', `--remote-debugging-port=${port}`, '--hide-scrollbars', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });

try {
  let list;
  for (let i = 0; i < 60; i++) {
    try { list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); if (list.length) break; } catch { /* starting */ }
    await sleep(200);
  }
  const ws = new WebSocket(list.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
  const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1384, height: 1957, deviceScaleFactor: 1, mobile: false });
  mkdirSync(outDir, { recursive: true });
  for (const name of names) {
    await send('Page.navigate', { url: pathToFileURL(join(designDir, `${name}.html`)).href });
    await sleep(1500);
    await send('Runtime.evaluate', { expression: 'document.fonts.ready', awaitPromise: true });
    const r = await send('Page.captureScreenshot', { format: 'webp', quality: 92, clip: { x: 0, y: 0, width: 1384, height: 1957, scale: 1 } });
    writeFileSync(join(outDir, `${name}.webp`), Buffer.from(r.result.data, 'base64'));
    console.log('rendered', name);
  }
  ws.close();
} finally {
  chrome.kill();
}
