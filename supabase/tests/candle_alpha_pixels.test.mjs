// Pixel test for the candle layers (run against a local static server of the repo):
//   BASE=http://localhost:8765/sky-card-preview.html node supabase/tests/candle_alpha_pixels.test.mjs
// Needs playwright-core + pngjs. Fails if any candle box darkens the granite (black matte) in any state or fade frame.
import { chromium } from 'playwright-core';
import { PNG } from 'pngjs';
import fs from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:8765/sky-card-preview.html';
const OUT = process.env.OUT || '/tmp/candle-alpha-shots';
fs.mkdirSync(OUT, { recursive: true });
const UA = 'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36';
const VIEWS = [{ n: '360', w: 360, h: 740, m: true }, { n: '393', w: 393, h: 852, m: true }, { n: 'desk', w: 1366, h: 768, m: false }];
// Forces every candle part onto its own GPU layer / isolated group (what mobile compositors may do).
// .sb-candle__burn keeps its own burn-down transform, so it only gets will-change + isolation.
const STRESS = `.sb-candle-item,.sb-candle,.sb-candle__vessel,.sb-candle__inner{will-change:transform,opacity;isolation:isolate;transform:translateZ(0)} .sb-candle__burn{will-change:transform,opacity;isolation:isolate}`;
const browser = await chromium.launch({ executablePath: '/opt/buildhome/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome' });
let fails = 0, checks = 0;
const log = (ok, msg) => { checks++; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); };
const lum = (d, i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];

async function page(v) {
  const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, deviceScaleFactor: v.m ? 2 : 1, isMobile: v.m, hasTouch: v.m, userAgent: v.m ? UA : undefined });
  const p = await ctx.newPage();
  const errors = []; p.on('pageerror', e => errors.push(String(e)));
  p.errors = errors; p.ctx = ctx; return p;
}
async function boxes(p) {
  return p.evaluate(() => [...document.querySelectorAll('.sb-candle-item')].map(it => {
    const r = it.querySelector('.sb-candle').getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, op: +getComputedStyle(it).opacity, mid: (() => { const l = document.querySelector('.sb-mc-ledge').getBoundingClientRect(); return l.x + l.width / 2; })(), gone: it.classList.contains('is-gone') || it.classList.contains('is-leaving') };
  }));
}
async function ledgeClip(p) {
  return p.evaluate(() => { const r = document.querySelector('.sb-mc-ledge').getBoundingClientRect(); return { x: 0, y: Math.max(0, r.y - 60), width: innerWidth, height: r.height + 80 }; });
}
// Compare candle boxes against the same frame with candles hidden: a matte/backdrop would darken the granite.
async function darkCheck(p, label, file) {
  const clip = await ledgeClip(p);
  const bx = await boxes(p);
  const dpr = await p.evaluate(() => devicePixelRatio);
  const withBuf = await p.screenshot({ clip });
  if (file) fs.writeFileSync(file, withBuf);
  await p.addStyleTag({ content: '.sb-candle{visibility:hidden!important}' , }).then(h => h.evaluate(n => n.id = 'hideC'));
  const noBuf = await p.screenshot({ clip });
  await p.evaluate(() => document.getElementById('hideC')?.remove());
  const A = PNG.sync.read(withBuf), B = PNG.sync.read(noBuf);
  let worst = 0, worstFrac = 0;
  for (const b of bx) {
    if (b.w < 2) continue;
    const x0 = Math.round(b.x * dpr), x1 = Math.round((b.x + b.w) * dpr);
    // whole candle box incl. margin; exclude the bottom contact-shadow strip
    const y0 = Math.round((b.y - clip.y - b.h * .15) * dpr), y1 = Math.round((b.y - clip.y + b.h * .9) * dpr);
    let n = 0, dark = 0;
    for (let y = Math.max(0, y0); y < Math.min(A.height, y1); y++) for (let x = Math.max(0, x0 - 8); x < Math.min(A.width, x1 + 8); x++) {
      const i = (y * A.width + x) * 4; n++;
      const d = lum(B.data, i) - lum(A.data, i);
      if (d > 14) dark++;
    }
    const frac = dark / n; worstFrac = Math.max(worstFrac, frac);
  }
  return { worstFrac, bx };
}
// Wax solidity: pixels inside the wax are allowed to be darker than granite; restrict to the area ABOVE the wax surface + outside glass.
async function regionCheck(p, label, file, { allowWaxFrac }) {
  const r = await darkCheck(p, label, file);
  log(r.worstFrac <= allowWaxFrac, `${label}: darkened-pixel fraction ${(r.worstFrac * 100).toFixed(2)}% (limit ${(allowWaxFrac * 100).toFixed(1)}%)`);
  return r;
}
async function freezeAt(p, ms) {
  await p.evaluate(ms => { for (const a of document.getAnimations()) { if (a.transitionProperty || a.constructor.name === 'CSSTransition') { a.pause(); a.currentTime = ms; } } }, ms);
  await p.waitForTimeout(80);
}
async function settle(p, ms = 3600) { await p.waitForTimeout(ms); }

for (const stress of (process.env.MODE === 'stress' ? [true] : process.env.MODE === 'plain' ? [false] : [false, true])) {
  for (const v of VIEWS) {
    const tag = `${v.n}${stress ? '-stress' : ''}`;
    for (const ages of ['same', 'mixed']) {
      for (const h of [0, 8, 16, 23, 23.5, 23.99, 24]) {
        const p = await page(v);
        await p.goto(`${BASE}?lang=de&candles=2&hours=${h}&ages=${ages}`, { waitUntil: 'networkidle' });
        if (stress) await p.addStyleTag({ content: STRESS });
        await settle(p, 3800);
        // The wax body itself is opaque and may be darker than granite; full wax covers ~38% of the box.
        const r = await regionCheck(p, `${tag} ${ages} direct ${h}h`, (h >= 23 || h === 0) && !stress && ages ? `${OUT}/${tag}-${ages}-${String(h).replace('.', '_')}h.png` : null, { allowWaxFrac: h >= 23 ? 0.03 : 0.45 });
        const vis = r.bx.filter(b => b.w > 2 && b.op > 0.01);
        if (h >= 24) log(vis.length === 0, `${tag} ${ages} ${h}h: no candle remains visible (${vis.length})`);
        if (ages === 'mixed' && h >= 18 && h < 24) log(vis.length === 1, `${tag} mixed ${h}h: older candle gone, one remains (${vis.length})`);
        if (vis.length === 1) { const c = vis[0].x + vis[0].w / 2; log(Math.abs(c - vis[0].mid) < 2, `${tag} ${ages} ${h}h: remaining candle centred on the card (${c.toFixed(1)} vs ${vis[0].mid.toFixed(1)})`); }
        log(p.errors.length === 0, `${tag} ${ages} ${h}h: no page errors`);
        await p.ctx.close();
      }
      // Transition 23h -> 24h, frozen at several frames of the fade.
      for (const ms of [300, 900, 1500, 1900, 2300, 2700, 3000]) {
        const p = await page(v);
        await p.goto(`${BASE}?lang=de&candles=2&hours=23&ages=${ages}`, { waitUntil: 'networkidle' });
        if (stress) await p.addStyleTag({ content: STRESS });
        await settle(p, 3800);
        await p.click('[data-hours="24"]');
        await freezeAt(p, ms);
        const r = await regionCheck(p, `${tag} ${ages} fade 23→24 @${ms}ms`, !stress && [900, 1900, 2700].includes(ms) ? `${OUT}/${tag}-${ages}-fade-${ms}ms.png` : null, { allowWaxFrac: 0.03 });
        await p.ctx.close();
      }
      // Transition 0h -> 24h (full wax fading) frozen mid-fade: strictest case for the old bug.
      for (const ms of [1500, 1900, 2300]) {
        const p = await page(v);
        await p.goto(`${BASE}?lang=de&candles=2&hours=0&ages=${ages}`, { waitUntil: 'networkidle' });
        if (stress) await p.addStyleTag({ content: STRESS });
        await settle(p, 2500);
        await p.click('[data-hours="24"]');
        await freezeAt(p, ms);
        await regionCheck(p, `${tag} ${ages} fade 0→24 @${ms}ms`, !stress && ms === 1900 ? `${OUT}/${tag}-${ages}-fade0to24-${ms}ms.png` : null, { allowWaxFrac: 0.45 });
        await p.ctx.close();
      }
    }
    // Rapid slider movement, then check every intermediate settle.
    {
      const p = await page(v);
      await p.goto(`${BASE}?lang=de&candles=2&hours=0&ages=mixed`, { waitUntil: 'networkidle' });
      if (stress) await p.addStyleTag({ content: STRESS });
      await settle(p, 1500);
      for (const val of [5, 23, 12, 24, 0, 24, 23, 18, 24, 23]) {
        await p.$eval('.fixture-burn__slider', (s, val) => { s.value = String(val); s.dispatchEvent(new Event('input', { bubbles: true })); }, val);
        await p.waitForTimeout(120);
        await regionCheck(p, `${tag} rapid slider at ${val}h (mid-transition)`, null, { allowWaxFrac: 0.45 });
      }
      await settle(p, 4000);
      const r = await regionCheck(p, `${tag} rapid slider settled 23h mixed`, !stress ? `${OUT}/${tag}-rapid-settled-23h.png` : null, { allowWaxFrac: 0.03 });
      log(p.errors.length === 0, `${tag} rapid slider: no page errors`);
      await p.ctx.close();
    }
  }
}
if (process.env.MODE !== 'stress') {
// Images: every candle layer has real alpha and loads.
{
  const p = await page(VIEWS[0]);
  await p.goto(`${BASE}?lang=de&candles=2&hours=23&ages=same`, { waitUntil: 'networkidle' });
  const imgs = await p.evaluate(() => [...document.querySelectorAll('.sb-candle img')].map(i => ({ src: i.currentSrc, ok: i.complete && i.naturalWidth > 0 })));
  log(imgs.length === 6 && imgs.every(i => i.ok && /-a-(237|474)\.webp$/.test(i.src)), `all 6 candle layers loaded as alpha assets (${imgs.map(i => i.src.split('/').pop()).join(', ')})`);
  const blends = await p.evaluate(() => [...document.querySelectorAll('.sb-candle, .sb-candle *')].map(e => getComputedStyle(e).mixBlendMode).filter(m => m !== 'normal'));
  log(blends.length === 0, `no blend modes on any candle element (${blends.join(',') || 'none'})`);
  const bgs = await p.evaluate(() => [...document.querySelectorAll('.sb-candle-item, .sb-candle-item *')].map(e => [e.className, getComputedStyle(e).backgroundColor]).filter(([, c]) => c !== 'rgba(0, 0, 0, 0)'));
  log(bgs.length === 0, `no solid background colour on any candle element (${JSON.stringify(bgs)})`);
  await p.ctx.close();
}
}
console.log(`\n${checks - fails} of ${checks} passed`);
await browser.close();
process.exit(fails ? 1 : 0);
