import { cp, mkdir, readdir, rm, stat, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';
import { spawnSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'www');
const icon = await sharp(path.join(root, 'assets/icon-source.jpg'))
  .resize(1024, 1024, { fit: 'cover' })
  .png()
  .toBuffer();
await Promise.all([
  writeFile(path.join(root, 'assets/icon-only.png'), icon),
  writeFile(path.join(root, 'assets/icon-foreground.png'), icon),
  sharp({ create: { width: 1024, height: 1024, channels: 4, background: '#061827' } })
    .png()
    .toFile(path.join(root, 'assets/icon-background.png')),
]);
const excludedDirectories = new Set([
  '.git', '.github', '.netlify', 'android', 'ios', 'node_modules', 'supabase', 'www', 'mobile-assets'
]);
const excludedFiles = new Set([
  'capacitor.config.json', 'package.json', 'package-lock.json', 'README.md', 'README.txt', 'skysbridge-android.apk', 'new-year.html'
]);
const excludedExtensions = new Set(['.md', '.sql', '.txt']);

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
async function copyPublicFiles(source, destination) {
  await mkdir(destination, { recursive: true });
  for (const entry of await readdir(source, { withFileTypes: true })) {
    const name = entry.name;
    if (name.startsWith('.') || excludedDirectories.has(name) || excludedFiles.has(name)) continue;
    if (!entry.isDirectory() && (excludedExtensions.has(path.extname(name).toLowerCase()) || name.startsWith('DEPLOY_VERSION_'))) continue;
    const from = path.join(source, name);
    const to = path.join(destination, name);
    if (entry.isDirectory()) await copyPublicFiles(from, to);
    else await cp(from, to);
  }
}

await copyPublicFiles(root, output);

// The seasonal New Year addition is web-only. Restore the previous article link in mobile output.
const oldChristmas={"de":{"href":"weihnachten-ohne-mein-kind.html","text":"Weihnachten ohne mein Kind"},"en":{"href":"christmas-without-my-child.html","text":"Christmas without my child"},"es":{"href":"navidad-sin-mi-hijo.html","text":"Navidad sin mi hijo"},"fr":{"href":"noel-sans-mon-enfant.html","text":"Noël sans mon enfant"},"pt":{"href":"natal-sem-meu-filho.html","text":"Natal sem meu filho"}};
async function restoreMobileSeasonLinks(rootDir) {
  for (const entry of await readdir(rootDir, {withFileTypes:true})) {
    const file=path.join(rootDir,entry.name);
    if(entry.isDirectory()) await restoreMobileSeasonLinks(file);
    else if(entry.isFile()&&entry.name.endsWith(".html")) {
      const original=await readFile(file,"utf8");
      let html=original.replace(/<div\s+data-new-year-link\b[^>]*>[\s\S]*?<\/div\s*>/gi,"");
      html=html.replace(/<a\s+data-new-year-article="([a-z]{2})"[^>]*>[\s\S]*?<\/a\s*>/gi,(match,lang)=>{
        const old=oldChristmas[lang]; if(!old)return "";
        return match.replace(/\sdata-new-year-article="[a-z]{2}"/i,"").replace(/\bhref\s*=\s*["'][^"']*["']/i,'href="'+old.href+'"').replace(/>[\s\S]*?<\/a\s*>$/i,'>'+old.text+'</a>');
      });
      if(html!==original)await writeFile(file,html);
    }
  }
}
await restoreMobileSeasonLinks(output);

await mkdir(path.join(output, 'assets'), { recursive: true });
const introVideo = path.join(output, 'assets/skysbridge-app-intro.mp4');
await cp(
  path.join(root, 'mobile-assets/skysbridge-app-intro.mp4'),
  introVideo
);
if ((await stat(introVideo)).size === 0) throw new Error('Mobile intro video is missing or empty');
// Extract a matching first-frame poster from the exact MP4 bundled into the APK.
const poster = path.join(output, 'assets/skysbridge-intro-poster.jpg');
const posterResult = spawnSync('ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-y', '-i', introVideo,
  '-frames:v', '1', '-q:v', '2', poster
], { encoding: 'utf8' });
if (posterResult.status !== 0 || !(await stat(poster).catch(() => null))?.size) {
  throw new Error('Unable to generate intro poster from bundled video: ' + (posterResult.stderr || 'ffmpeg unavailable'));
}

const entry = await stat(path.join(output, 'index.html')).catch(() => null);
if (!entry?.isFile()) throw new Error('Mobile web bundle is missing index.html');

const introBootstrap = `
  <style>
    html.skysbridge-intro-pending,html.skysbridge-intro-pending body{background:#020914!important}
    html.skysbridge-intro-pending body>:not(.app-intro){opacity:0!important;visibility:hidden!important;pointer-events:none!important}
  </style>
  <script>
    (() => {
      const c = window.Capacitor;
      const native = Boolean(c?.isNativePlatform?.() || ['android','ios'].includes(c?.getPlatform?.()) ||
        ['localhost','127.0.0.1'].includes(location.hostname.toLowerCase()) ||
        ['capacitor:','ionic:'].includes(location.protocol) || /\\bCapacitor\\b/i.test(navigator.userAgent));
      if (native) document.documentElement.classList.add('skysbridge-native');
      if (!native) return;
      try { if (sessionStorage.getItem('skysbridge-intro-shown') === '1') return; } catch {}
      document.documentElement.classList.add('skysbridge-intro-pending');
      setTimeout(() => {
        if (!document.querySelector('.app-intro')) document.documentElement.classList.remove('skysbridge-intro-pending');
      }, 15000);
    })();
  </script>
  <link id="app-intro-stylesheet" rel="stylesheet" href="/css/app-intro.css?v=18">`;
// Language redirects create a new document before the intro runs. Guard every landing page.
for (const page of ['index.html', 'index-de.html', 'index-es.html', 'index-fr.html', 'index-pt.html']) {
  const mobileIndexPath = path.join(output, page);
  let mobileIndex = await readFile(mobileIndexPath, 'utf8');
  if (!/<head[^>]*>/i.test(mobileIndex)) throw new Error('Mobile index is missing its head element: ' + page);
  mobileIndex = mobileIndex.replace(/<head[^>]*>/i, match => match + introBootstrap);
  await writeFile(mobileIndexPath, mobileIndex);
}

// Keep the APK's typography independent from the public website layout.
async function addNativeTypography(source) {
  const nativeMarker = `<script>
    (() => {
      const c = window.Capacitor;
      const native = Boolean(c?.isNativePlatform?.() || ['android','ios'].includes(c?.getPlatform?.()) ||
        ['localhost','127.0.0.1'].includes(location.hostname.toLowerCase()) ||
        ['capacitor:','ionic:'].includes(location.protocol) || /\\bCapacitor\\b/i.test(navigator.userAgent));
      if (native) document.documentElement.classList.add('skysbridge-native');
    })();
  </script>`;
  for (const entry of await readdir(source, { withFileTypes: true })) {
    const file = path.join(source, entry.name);
    if (entry.isDirectory()) {
      await addNativeTypography(file);
    } else if (entry.isFile() && path.extname(entry.name).toLowerCase() === '.html') {
      let html = await readFile(file, 'utf8');
      const link = '<link rel="stylesheet" href="/css/native-app-typography.css?v=10">';
      if (!html.includes('native-app-typography.css') && /<\/head>/i.test(html)) {
        html = html.replace(/<\/head>/i, `${link}\n</head>`);
      }
      if (!html.includes("classList.add('skysbridge-native')") && /<head[^>]*>/i.test(html)) {
        html = html.replace(/<head[^>]*>/i, match => `${match}\n${nativeMarker}`);
      }
      await writeFile(file, html);
    }
  }
}
await addNativeTypography(output);

// Regression smoke test: the native candle page must mount its actual interactive markup,
// not silently fall back to the static SEO text. No network calls or candles are created.
const candleScript = await readFile(path.join(output, 'js/worldwide-candle-lighting.js'), 'utf8');
for (const asset of ['assets/wcl-natural-earth-land.json', 'assets/wcl-natural-earth-countries.json', 'css/worldwide-candle-lighting.css']) {
  if (!(await stat(path.join(output, asset))).size) throw new Error('Missing candle asset: ' + asset);
}
for (const language of ['en', 'de', 'es', 'fr', 'pt']) {
  const page = language === 'en' ? 'worldwide-candle-lighting.html' : 'worldwide-candle-lighting-' + language + '.html';
  const html = await readFile(path.join(output, page), 'utf8');
  if (!html.includes('js/worldwide-candle-lighting.js') || !html.includes('id="wcl-mount"')) {
    throw new Error('Candle page not wired: ' + page);
  }
  for (const protocol of ['https:', 'capacitor:']) {
    const stop = new Error('Candle markup captured');
    let markup = '';
    const mount = { set innerHTML(value) { markup = value; throw stop; } };
    try {
      runInNewContext(candleScript, {
        window: { Capacitor: { isNativePlatform: () => true } },
        location: { protocol },
        document: {
          documentElement: { lang: language },
          body: { classList: { contains: value => value === 'sb-wcl-page' } },
          createElement: () => ({}),
          head: { append() {} },
          querySelector: selector => selector === '#wcl-mount' ? mount : null,
        },
        sessionStorage: { removeItem() {} },
      }, { timeout: 2000 });
    } catch (error) {
      if (error !== stop) throw error;
    }
    if (!markup.includes('class="wcl-candle"') || !markup.includes('class="wcl-light"') || !markup.includes('<canvas') || !markup.includes('class="wcl-total"')) {
      throw new Error('Native candle UI did not initialize: ' + language + ' ' + protocol);
    }
  }
}
console.log('Native candle markup smoke tests passed (EN, DE, ES, FR, PT).');

console.log(`Prepared ${output} with early native intro cover`);
