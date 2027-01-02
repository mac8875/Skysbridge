#!/usr/bin/env node
// Localization regression tests for the five supported languages (EN, DE, ES, FR, PT).
// No dependencies, no network, no database. Run: node scripts/test-localization.mjs
import { readFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(await readFile(path.join(root, 'scripts/localized-pages.json'), 'utf8'));
const { base, languages, names, clusters } = config;
const failures = [];
const warnings = [];
let passed = 0;
const check = (condition, message) => { if (condition) passed += 1; else failures.push(message); };
const read = file => readFile(path.join(root, file), 'utf8');
const exists = file => access(path.join(root, file)).then(() => true, () => false);
const url = page => (page === 'index.html' ? base : base + page);
const decode = value => value.replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"');

function visibleText(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .split(/<[^>]+>/)
    .map(part => decode(part).replace(/\s+/g, ' ').trim())
    .filter(part => part.split(' ').filter(word => /\p{L}{2,}/u.test(word)).length >= 4);
}

// 1. Page clusters: files, lang, canonical, reciprocal hreflang, selector, localized metadata.
for (const [clusterName, cluster] of Object.entries(clusters)) {
  const englishHtml = await read(cluster.en);
  const englishTitle = englishHtml.match(/<title>([^<]*)<\/title>/i)?.[1];
  const englishText = new Set(visibleText(englishHtml));
  for (const lang of languages) {
    const page = cluster[lang];
    if (!(await exists(page))) { failures.push(`${clusterName}/${lang}: missing ${page}`); continue; }
    const html = await read(page);
    check(new RegExp(`<html\\b[^>]*\\blang="${lang}"`, 'i').test(html), `${page}: <html lang="${lang}"> expected`);
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/i)?.[1];
    check(canonical === url(page) || (page === 'index.html' && canonical === base), `${page}: canonical is ${canonical}`);
    for (const alt of languages) {
      const href = html.match(new RegExp(`<link rel="alternate" hreflang="${alt}" href="([^"]+)"`, 'i'))?.[1];
      check(href === url(cluster[alt]), `${page}: hreflang ${alt} is ${href}, expected ${url(cluster[alt])}`);
    }
    const xDefault = html.match(/<link rel="alternate" hreflang="x-default" href="([^"]+)"/i)?.[1];
    check(xDefault === url(cluster.en), `${page}: x-default is ${xDefault}`);
    check(!/hreflang="zh|data-language-link="zh/i.test(html), `${page}: no Chinese locale expected`);
    check(!/[\u{1F1E6}-\u{1F1FF}]/u.test(html), `${page}: no flag emoji in language selector`);
    const links = [...html.matchAll(/<a href="([^"]+)" data-language-link="([a-z]+)"[^>]*>([^<]*)<\/a>/g)];
    if (clusterName === 'psychological-support') {
      // These existing public pages use full native language names in the nav.
      const nav = html.match(/<nav>([\s\S]*?)<\/nav>/i)?.[1] || '';
      const choices = [...nav.matchAll(/<a lang="([a-z]+)" href="([^"]+)"[^>]*>([^<]*)<\/a>/g)];
      check(choices.length === languages.length, `${page}: missing language links`);
      for (const code of languages) {
        const choice = choices.find(m => m[1] === code);
        check(choice?.[2] === cluster[code] && choice?.[3] === names[code], `${page}: invalid ${code} link`);
        check(!!choice?.[0].includes('aria-current="page"') === (code === lang), `${page}: active state of ${code}`);
      }
    } else if (links.length || clusterName !== 'worldwide-candle-lighting') {
      check(links.map(m => m[2]).join() === languages.join(), `${page}: selector order ${links.map(m => m[2]).join()}`);
      for (const [tag, href, code, label] of links) {
        check(href === cluster[code], `${page}: ${code} selector link → ${href}, expected ${cluster[code]}`);
        check(tag.includes(`aria-label="${names[code]}"`) && tag.includes(`lang="${code}"`), `${page}: ${code} link needs native name + lang`);
        check(label === code.toUpperCase(), `${page}: ${code} link label ${label}`);
        check(tag.includes('is-active') === (code === lang), `${page}: active state of ${code}`);
      }
    }
    const title = html.match(/<title>([^<]*)<\/title>/i)?.[1];
    const description = html.match(/<meta name="description" content="([^"]*)"/i)?.[1];
    check(Boolean(title && description), `${page}: title and meta description required`);
    if (lang === 'fr' || lang === 'pt') {
      check(title !== englishTitle, `${page}: title still English`);
      const ld = [...html.matchAll(/"inLanguage"\s*:\s*"([a-z-]+)"/g)].map(m => m[1]);
      if (/application\/ld\+json/.test(englishHtml) && /inLanguage/.test(englishHtml)) {
        check(ld.length && ld.every(value => value.startsWith(lang)), `${page}: JSON-LD inLanguage ${ld.join()}`);
      }
      const leftovers = visibleText(html).filter(text => englishText.has(text) && !/Sky’s Bridge|Skysbridge/.test(text));
      if (leftovers.length) warnings.push(`${page}: ${leftovers.length} text block(s) identical to English (often organisation names): ${leftovers.slice(0, 3).join(' | ')}`);
      // Internal links on FR/PT pages must stay in the same language where a localized page exists.
      for (const other of Object.values(clusters)) {
        if (other.en === 'index.html') continue;
        const englishHref = new RegExp(`href="${other.en.replace('.', '\\.')}(?:[#?][^"]*)?"`);
        const content = clusterName === 'psychological-support' ? html.replace(/<nav>[\s\S]*?<\/nav>/i, '') : html;
        if (englishHref.test(content.replace(/<a [^>]*data-language-link[^>]*>/g, '').replace(/<link [^>]*>/g, ''))) {
          failures.push(`${page}: links to English ${other.en} instead of ${other[lang]}`);
        }
      }
    }
  }
}

// 2. Sitemap: every localized URL with a complete alternate set.
const sitemap = await read('sitemap.xml');
for (const cluster of Object.values(clusters)) {
  for (const lang of languages) {
    const loc = url(cluster[lang]);
    const block = sitemap.split('<url>').find(part => part.includes(`<loc>${loc}</loc>`));
    check(Boolean(block), `sitemap: missing ${loc}`);
    if (!block) continue;
    for (const alt of [...languages, 'x-default']) {
      const target = alt === 'x-default' ? url(cluster.en) : url(cluster[alt]);
      check(block.includes(`hreflang="${alt}" href="${target}"`), `sitemap: ${loc} lacks ${alt}`);
    }
  }
}

// 3. Language preference and redirects (site-language.js).
const siteLanguage = await read('js/site-language.js');
function simulate({ saved = null, browser = ['en'], pathname = '/', hash = '', search = '' }) {
  let redirected = null;
  const storage = { getItem: () => saved, setItem() {} };
  runInNewContext(siteLanguage, {
    window: { localStorage: storage, sessionStorage: storage, location: { pathname, hash, search, replace: value => { redirected = value; } } },
    navigator: { languages: browser, language: browser[0] },
    document: { addEventListener() {} },
  });
  return redirected;
}
check(simulate({ browser: ['fr-CA', 'en'] }) === 'index-fr.html', 'fr-CA browser should open index-fr.html');
check(simulate({ browser: ['fr-BE'] }) === 'index-fr.html', 'fr-BE browser should open index-fr.html');
check(simulate({ browser: ['pt-PT'] }) === 'index-pt.html', 'pt-PT browser should open index-pt.html');
check(simulate({ browser: ['pt-BR'] }) === 'index-pt.html', 'pt-BR browser should open index-pt.html');
check(simulate({ browser: ['de-DE'] }) === 'index-de.html', 'legacy: de browser should open index-de.html');
check(simulate({ browser: ['es-MX'] }) === 'index-es.html', 'legacy: es browser should open index-es.html');
check(simulate({ browser: ['en-US'] }) === null, 'legacy: en browser stays on /');
check(simulate({ browser: ['zh-CN'] }) === null, 'zh browser falls back to English (no Chinese)');
check(simulate({ saved: 'en', browser: ['fr-FR'] }) === null, 'saved English choice beats browser French');
check(simulate({ saved: 'pt', browser: ['de-DE'] }) === 'index-pt.html', 'saved Portuguese choice persists');
check(simulate({ saved: 'fr', hash: '#access_token=x' }) === null, 'auth/deep-link hashes are never redirected');
check(simulate({ saved: 'fr', search: '?invite=abc' }) === null, 'invitation query links are never redirected');
check(simulate({ saved: 'fr', pathname: '/privacy.html' }) === null, 'subpage deep links are never redirected');

// 4. Shared scripts: syntax and presence of fr/pt strings.
const jsFiles = ['js/app-fr.js', 'js/app-pt.js', 'js/language-switch.js', 'js/site-language.js', 'js/family-candles.js', 'js/family-welcome.js',
  'js/memorial-card.js', 'js/sky-map.js', 'js/platform-ui.js', 'js/christmas-special.js', 'js/worldwide-candle-lighting.js',
  'js/localized-file-picker.js', 'js/app-intro.js', 'js/web-first-visit.js', 'js/map-fullscreen.js', 'js/professional-help-country.js'];
for (const file of jsFiles) {
  if (!(await exists(file))) { failures.push(`missing ${file}`); continue; }
  const result = spawnSync(process.execPath, ['--check', path.join(root, file)], { encoding: 'utf8' });
  check(result.status === 0, `${file}: syntax error ${result.stderr}`);
  if (!file.startsWith('js/app-') && file !== 'js/site-language.js') {
    const source = await read(file);
    check(/\bfr\s*:/.test(source) && /\bpt\s*:/.test(source), `${file}: fr and pt strings expected`);
  }
}
for (const [lang, file] of [['fr', 'index-fr.html'], ['pt', 'index-pt.html']]) {
  const html = await read(file);
  check(html.includes(`js/app-${lang}.js`), `${file}: must load js/app-${lang}.js`);
  check(!/js\/app\.js\?/.test(html), `${file}: must not load the English app bundle`);
  check((html.match(/class="trust-icon"/g) || []).length === 4, `${file}: four trust icons (CI check)`);
  check(html.includes('homepage-trust-styles') && html.includes('js/christmas-special.js'), `${file}: CI-required homepage markers`);
}

// 5. Family role labels and #115 candle copy in every language.
{
  const source = await read('js/family-welcome.js');
  const window = {};
  try {
    runInNewContext(source, { window, document: { documentElement: { lang: 'en' }, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] }, setTimeout() {}, MutationObserver: class { observe() {} } });
  } catch (_) { /* DOM-dependent tail may throw; labels are published first. */ }
  const labels = window.SkysbridgeRelationshipLabels;
  check(Boolean(labels), 'family-welcome.js: SkysbridgeRelationshipLabels exported');
  if (labels) for (const lang of languages) {
    check(labels[lang] && Object.keys(labels[lang]).length === Object.keys(labels.en).length, `role labels: ${lang} has ${Object.keys(labels[lang] || {}).length}/${Object.keys(labels.en).length}`);
  }
  const candles = await read('js/family-candles.js');
  // #115 candle visibility (family-visible by default, optional public light): same keys and
  // approved copy in all five languages, no leftover family-sharing checkbox text.
  const block = lang => {
    const start = candles.indexOf(`\n    ${lang}: {`);
    const end = candles.indexOf('\n    }', start);
    return start < 0 || end < 0 ? '' : candles.slice(start, end);
  };
  const keys = lang => [...block(lang).matchAll(/^\s{6}([A-Za-z]+):/gm)].map(m => m[1]).sort().join();
  const approved = {
    en: ['Show my candle publicly too.', 'Your candle slowly burns down and goes out after 24 hours. Your family can see your light. If you wish, you can also share it publicly.', 'Only you can see this candle. Relight it to let your family see your light.'],
    de: ['Meine Kerze auch öffentlich zeigen.', 'Deine Kerze brennt langsam herunter und erlischt nach 24 Stunden. Deine Familie kann dein Licht sehen. Wenn du möchtest, kannst du es auch öffentlich zeigen.', 'Nur du siehst diese Kerze. Zünde sie neu an, damit deine Familie dein Licht sehen kann.'],
    es: ['Mostrar también mi vela públicamente.', 'Tu vela se consume lentamente y se apaga al cabo de 24 horas. Tu familia puede ver tu luz. Si lo deseas, también puedes compartirla públicamente.', 'Solo tú ves esta vela. Vuelve a encenderla para que tu familia pueda ver tu luz.'],
    fr: ['Montrer aussi ma bougie publiquement.', 'Votre bougie se consume lentement et s’éteint au bout de 24 heures. Votre famille peut voir votre lumière. Si vous le souhaitez, vous pouvez aussi la montrer publiquement.', 'Cette bougie n’est visible que par vous. Rallumez-la pour que votre famille puisse voir votre lumière.'],
    pt: ['Mostrar também a minha vela publicamente.', 'A sua vela vai se consumindo lentamente e apaga-se após 24 horas. A sua família pode ver a sua luz. Se quiser, também pode mostrá-la publicamente.', 'Só você vê esta vela. Acenda-a de novo para que a sua família possa ver a sua luz.']
  };
  for (const lang of languages) {
    check(keys(lang) && keys(lang) === keys('en'), `family-candles.js: ${lang} candle keys match en (${keys(lang)})`);
    const [share, howText, privateNote] = approved[lang];
    check(block(lang).includes(`share: "${share}"`), `family-candles.js: ${lang} public-consent checkbox copy`);
    check(block(lang).includes(`howText: "${howText}"`), `family-candles.js: ${lang} how-it-works copy`);
    check(block(lang).includes(`privateNote: "${privateNote}"`), `family-candles.js: ${lang} legacy-private hint`);
  }
  for (const old of ['Let my family see my light.', 'Meine Familie darf mein Licht sehen.', 'Permitir que mi familia vea mi luz.', 'Permettre à ma famille de voir ma lumière.', 'Permitir que a minha família veja a minha luz.', 'publicConsent', 'visibilityExplanation', 'p_share_with_family']) {
    check(!candles.includes(old), `family-candles.js: obsolete candle text/flag removed: ${old}`);
  }
  for (const rpc of ['family_star_candles_v2', 'light_family_star_candle_v2', 'set_family_star_candle_public_v2', 'extinguish_family_star_candle_v2', 'public_star_candle_lights_v2']) {
    check(candles.includes(`"${rpc}"`), `family-candles.js: uses ${rpc}`);
  }
  for (const page of ['index.html', 'index-de.html', 'index-es.html', 'index-fr.html', 'index-pt.html']) {
    check((await read(page)).includes('js/family-candles.js?v=7'), `${page}: loads js/family-candles.js?v=7`);
  }
  const workflow = await read('.github/workflows/mobile-build.yml');
  for (const lang of languages) check(workflow.includes(`grep -qF '${approved[lang][0]}'`), `mobile-build.yml: bundled candle copy checked for ${lang}`);
  check(workflow.includes('index.html index-de.html index-es.html index-fr.html index-pt.html; do\n            grep -q \'js/family-candles.js?v=7\''), 'mobile-build.yml: candle cache version checked on all five homepages');
}

// 6. Help resources by country, independent of page language.
{
  const country = await read('js/professional-help-country.js');
  for (const [code, id, page] of [['FR', 'help-france', 'professional-help-fr.html'], ['BE', 'help-belgium', 'professional-help-fr.html'], ['CA', 'help-canada-quebec', 'professional-help-fr.html'], ['BR', 'help-brazil', 'professional-help-pt.html'], ['PT', 'help-portugal', 'professional-help-pt.html']]) {
    check(country.includes(`${code}: "${id}"`), `professional-help-country.js maps ${code}`);
    const html = await read(page);
    check(html.includes(`id="${id}"`) && html.includes(`aria-labelledby="${id}"`), `${page}: section ${id}`);
    check(html.includes(`<option value="${code}"`), `${page}: picker option ${code}`);
  }
  for (const page of Object.values(clusters['professional-help'])) {
    const html = await read(page);
    const ids = [...html.matchAll(/aria-labelledby="(help-[^"]+)"/g)].map(m => m[1]);
    for (const id of ids) check(html.includes(`id="${id}"`), `${page}: heading for ${id}`);
  }
}

// 7. Mobile builds (Christmas + Classic) bundle every language.
{
  const mobile = await read('scripts/prepare-mobile.mjs');
  const workflow = await read('.github/workflows/mobile-build.yml');
  check(/'index-fr\.html', 'index-pt\.html'/.test(mobile), 'prepare-mobile.mjs: intro guard on FR/PT homepages');
  check(/\['en', 'de', 'es', 'fr', 'pt'\]/.test(mobile), 'prepare-mobile.mjs: candle smoke test covers FR/PT');
  check((workflow.match(/index-fr\.html index-pt\.html/g) || []).length >= 3, 'mobile-build.yml: FR/PT pages verified in APKs');
  check(workflow.includes('node scripts/test-localization.mjs'), 'mobile-build.yml runs localization tests');
}

for (const warning of warnings) console.warn('WARN', warning);
if (failures.length) {
  for (const failure of failures) console.error('FAIL', failure);
  console.error(`\n${failures.length} failed, ${passed} passed`);
  process.exit(1);
}
console.log(`Localization tests passed: ${passed} checks across ${languages.length} languages (${warnings.length} warnings).`);
