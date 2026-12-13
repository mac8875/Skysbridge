// UI tests for js/family-candles.js (new candle UI, API v2) in jsdom with a fake Supabase client.
// No network, no real accounts. Verifies the RPCs and arguments the panel sends, the default-off
// public checkbox, the approved copy in DE / EN / ES / FR / PT, fail-closed behaviour and that family
// viewers never get a second (public) copy of candles.
//
//   npm i --prefix /tmp/pgt jsdom
//   JSDOM_PATH=/tmp/pgt/node_modules/jsdom/lib/api.js node supabase/tests/family_candles_ui.test.mjs
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { JSDOM } = require(process.env.JSDOM_PATH || "jsdom");
const here = path.dirname(fileURLToPath(import.meta.url));
const source = await readFile(path.join(here, "../../js/family-candles.js"), "utf8");

let passed = 0; const failures = [];
function check(name, cond, detail) {
  if (cond) passed++; else failures.push(`${name}${detail === undefined ? "" : " → " + JSON.stringify(detail)}`);
}
const windows = [];
const tick = () => new Promise(r => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 6; i++) await tick(); };

const COPY = {
  de: ["Meine Kerze auch öffentlich zeigen.", "Deine Kerze brennt langsam herunter und erlischt nach 24 Stunden. Deine Familie kann dein Licht sehen. Wenn du möchtest, kannst du es auch öffentlich zeigen."],
  en: ["Show my candle publicly too.", "Your candle slowly burns down and goes out after 24 hours. Your family can see your light. If you wish, you can also share it publicly."],
  es: ["Mostrar también mi vela públicamente.", "Tu vela se consume lentamente y se apaga al cabo de 24 horas. Tu familia puede ver tu luz. Si lo deseas, también puedes compartirla públicamente."],
  fr: ["Montrer aussi ma bougie publiquement.", "Votre bougie se consume lentement et s’éteint au bout de 24 heures. Votre famille peut voir votre lumière. Si vous le souhaitez, vous pouvez aussi la montrer publiquement."],
  pt: ["Mostrar também a minha vela publicamente.", "A sua vela vai se consumindo lentamente e apaga-se após 24 horas. A sua família pode ver a sua luz. Se quiser, também pode mostrá-la publicamente."]
};
const PRIVATE_NOTE = {
  en: "Only you can see this candle. Relight it to let your family see your light.",
  de: "Nur du siehst diese Kerze. Zünde sie neu an, damit deine Familie dein Licht sehen kann.",
  es: "Solo tú ves esta vela. Vuelve a encenderla para que tu familia pueda ver tu luz.",
  fr: "Cette bougie n’est visible que par vous. Rallumez-la pour que votre famille puisse voir votre lumière.",
  pt: "Só você vê esta vela. Acenda-a de novo para que a sua família possa ver a sua luz."
};
const LANGS = Object.keys(COPY);
const LEGACY_RPCS = ["family_star_candles", "light_family_star_candle", "set_family_star_candle_sharing", "extinguish_family_star_candle"];

/** Fresh page + card; `handlers` maps RPC name → (args) => {data, error}. */
async function setup({ lang = "en", handlers = {}, signedIn = true, annual = false, memorialId = null, preferred = null } = {}) {
  const dom = new JSDOM(`<!doctype html><html lang="${lang}"><body>
    <div class="modal-card sb-memorial-card" data-sb-mc-seq="1">
      <div class="sb-mc-hero"><h2 id="modalTitle">Test Child</h2><div class="sb-mc-ledge"></div></div>
    </div></body></html>`, { runScripts: "outside-only", pretendToBeVisual: true });
  const { window } = dom;
  windows.push(window);
  const calls = []; const ledger = [];
  window.SkysbridgeRelationshipLabels = { en: { mother: "Mum", father: "Dad", other: "Other" }, de: { mother: "Mama", father: "Papa" }, es: { mother: "Mamá", father: "Papá" } };
  window.SkysbridgeMemorialCard = { isEnabled: () => true, setCandles: (card, candles, audience) => { ledger.push({ candles, audience }); return true; } };
  window.SkysbridgeFamilyWelcome = { candleTitle: () => preferred, rememberCandleTitle: () => {} };
  const db = {
    auth: { getSession: async () => ({ data: { session: { user: { id: "u-1" } } } }) },
    rpc: async (fn, args) => {
      calls.push({ fn, args: JSON.parse(JSON.stringify(args)) });
      const h = handlers[fn];
      if (!h) return { data: null, error: { message: "missing" } };
      return h(args);
    }
  };
  window.eval(source);
  const card = window.document.querySelector(".modal-card");
  await window.SkysbridgeFamilyCandles.attach(card, memorialId ? { db, memorialId, signedIn, annual } : { db, starSlug: "sky", signedIn, annual });
  await settle();
  return { window, card, calls, ledger, doc: window.document };
}
const ok = data => () => ({ data, error: null });
const fam = (extra = {}) => ({ access: true, api: 2, is_owner: false, candles: [], burn_hours: 24, burn_steps: 8, ...extra });
const noLegacy = (name, calls) => check(`${name}: never calls a legacy RPC`, calls.every(c => !LEGACY_RPCS.includes(c.fn)), calls);
const noFamilyFlag = (name, calls) => check(`${name}: never sends p_share_with_family`, calls.every(c => !("p_share_with_family" in (c.args || {}))), calls);

// ---- Logged-out visitor: nothing is requested or shown ----
{
  const t = await setup({ signedIn: false });
  check("guest: no RPC calls", t.calls.length === 0, t.calls);
  check("guest: no panel", !t.card.querySelector(".sb-fc-panel"));
  check("guest: candles untouched", t.ledger.length === 0, t.ledger);
}

// ---- Authenticated outsider: anonymous public lights only ----
{
  const t = await setup({ handlers: { family_star_candles_v2: ok({ access: false }), public_star_candle_lights_v2: ok({ lights: 2 }) } });
  check("outsider: reads family v2 then public lights", t.calls.map(c => c.fn).join() === "family_star_candles_v2,public_star_candle_lights_v2", t.calls);
  check("outsider: no panel / no controls", !t.card.querySelector(".sb-fc-panel, input, button"));
  const last = t.ledger.at(-1);
  check("outsider: 2 anonymous lights with public audience", last?.audience === "public" && last.candles.length === 2 && last.candles.every(c => c.kind === "public"), last);
  check("outsider: no labels, mine or burn", last.candles.every(c => Object.keys(c).join() === "kind"), last);
  noLegacy("outsider", t.calls);
}
{
  const t = await setup({ annual: true, handlers: { family_star_candles_v2: ok({ access: false }), public_star_candle_lights_v2: ok({ lights: 99 }) } });
  const last = t.ledger.at(-1);
  check("outsider: annual candle kept, public lights capped at 8", last.candles[0].kind === "annual" && last.candles.length === 9, last);
}
{
  const t = await setup({ annual: true, handlers: { family_star_candles_v2: ok({ access: false }), public_star_candle_lights_v2: () => ({ data: null, error: { message: "x" } }) } });
  const last = t.ledger.at(-1);
  check("outsider: public RPC error → fail closed (annual only)", last.candles.length === 1 && last.candles[0].kind === "annual", last);
}
{
  const t = await setup({ handlers: { family_star_candles_v2: ok({ access: false }), public_star_candle_lights_v2: ok({ lights: "3" }) } });
  check("outsider: malformed count → 0 lights", t.ledger.at(-1).candles.length === 0, t.ledger);
}

// ---- Fail closed on the family read ----
{
  const t = await setup({ handlers: { family_star_candles_v2: () => ({ data: null, error: { message: "function does not exist" } }), public_star_candle_lights_v2: ok({ lights: 2 }) } });
  check("v2 read error (e.g. migration missing): no panel, no public call, no candles", !t.card.querySelector(".sb-fc-panel") && t.calls.length === 1 && t.ledger.length === 0, t.calls);
}
{
  const t = await setup({ handlers: { family_star_candles_v2: ok({ access: true, candles: [] }), public_star_candle_lights_v2: ok({ lights: 2 }) } });
  check("read without api 2: fail closed", !t.card.querySelector(".sb-fc-panel") && t.calls.length === 1 && t.ledger.length === 0, t.calls);
}

// ---- Family member (accepted), no own candle yet ----
for (const lang of LANGS) {
  let lightArgs = null;
  const t = await setup({ lang, handlers: {
    family_star_candles_v2: ok(fam({ candles: [{ mine: false, label_key: "mother", burn: 1 }] })),
    light_family_star_candle_v2: args => { lightArgs = args; return { data: fam({ mine: { shared: true, public: false, burn: 0 }, candles: [{ mine: false, label_key: "mother", burn: 1 }, { mine: true, label_key: "father", burn: 0 }] }), error: null }; }
  } });
  const box = t.doc.querySelector(".sb-fc-panel input[type=checkbox]");
  check(`${lang}: family panel shown`, Boolean(t.card.querySelector(".sb-fc-panel")));
  check(`${lang}: public checkbox unticked by default`, box && box.checked === false, box?.checked);
  check(`${lang}: checkbox copy`, box?.closest("label")?.textContent.trim() === COPY[lang][0], box?.closest("label")?.textContent);
  check(`${lang}: how-it-works copy`, t.doc.querySelector(".sb-fc-how__text")?.textContent === COPY[lang][1], t.doc.querySelector(".sb-fc-how__text")?.textContent);
  check(`${lang}: family member gets no title choice`, !t.doc.querySelector(".sb-fc-panel select"));
  check(`${lang}: family view uses family audience`, t.ledger.at(-1)?.audience === "family" && t.ledger.at(-1).candles.length === 1, t.ledger);
  t.doc.querySelector(".sb-fc-form").dispatchEvent(new t.window.Event("submit", { cancelable: true }));
  await settle();
  check(`${lang}: light → light_family_star_candle_v2 with public false`, lightArgs && lightArgs.p_share_publicly === false && lightArgs.p_star_slug === "sky", lightArgs);
  check(`${lang}: family never sends a title`, lightArgs && lightArgs.p_title_key === null && lightArgs.p_title === null, lightArgs);
  const last = t.ledger.at(-1);
  check(`${lang}: own candle rendered once (no public duplicate)`, last.candles.length === 2 && last.candles.filter(c => c.mine).length === 1, last);
  check(`${lang}: public lights never requested for family`, !t.calls.some(c => c.fn === "public_star_candle_lights_v2"), t.calls);
  noLegacy(lang, t.calls); noFamilyFlag(lang, t.calls);
}

// ---- Opting in when lighting ----
{
  let lightArgs = null;
  const t = await setup({ handlers: {
    family_star_candles_v2: ok(fam()),
    light_family_star_candle_v2: args => { lightArgs = args; return { data: fam({ mine: { shared: true, public: true, burn: 0 }, candles: [{ mine: true, burn: 0 }] }), error: null }; }
  } });
  const box = t.doc.querySelector(".sb-fc-panel input[type=checkbox]");
  box.checked = true; box.dispatchEvent(new t.window.Event("change"));
  t.doc.querySelector(".sb-fc-form").dispatchEvent(new t.window.Event("submit", { cancelable: true }));
  await settle();
  check("opt-in: p_share_publicly true only when ticked", lightArgs?.p_share_publicly === true, lightArgs);
  check("opt-in: box stays ticked after server confirms", t.doc.querySelector(".sb-fc-panel input[type=checkbox]")?.checked === true);
}

// ---- Owner without a title: choice offered; owner with a personal greeting: automatic ----
{
  let lightArgs = null;
  const t = await setup({ handlers: {
    family_star_candles_v2: ok(fam({ is_owner: true })),
    light_family_star_candle_v2: args => { lightArgs = args; return { data: fam({ is_owner: true, mine: { shared: true, public: false, title_key: "mother", burn: 0 }, candles: [{ mine: true, label_key: "mother", burn: 0 }] }), error: null }; }
  } });
  const select = t.doc.querySelector(".sb-fc-panel select");
  check("untitled owner: title choice offered", Boolean(select) && !select.closest("label").hidden && !select.disabled);
  select.value = "mother"; select.dispatchEvent(new t.window.Event("change"));
  t.doc.querySelector(".sb-fc-form").dispatchEvent(new t.window.Event("submit", { cancelable: true }));
  await settle();
  check("untitled owner: chosen title sent even with public off", lightArgs?.p_title_key === "mother" && lightArgs?.p_share_publicly === false, lightArgs);
}
{
  let lightArgs = null;
  const t = await setup({ preferred: { key: null, title: "Mama Bär" }, handlers: {
    family_star_candles_v2: ok(fam({ is_owner: true })),
    light_family_star_candle_v2: args => { lightArgs = args; return { data: fam({ is_owner: true, mine: { shared: true, public: false, burn: 0 } }), error: null }; }
  } });
  check("owner with personal greeting: no title choice", !t.doc.querySelector(".sb-fc-panel select"));
  t.doc.querySelector(".sb-fc-form").dispatchEvent(new t.window.Event("submit", { cancelable: true }));
  await settle();
  check("owner with personal greeting: title applied automatically", lightArgs?.p_title === "Mama Bär" && lightArgs?.p_title_key === null, lightArgs);
}

// ---- Burning, family-visible candle: change / withdraw public visibility ----
{
  let setArgs = null; let relightArgs = null;
  const t = await setup({ memorialId: "10000000-0000-4000-8000-000000000001", handlers: {
    family_star_candles_v2: ok(fam({ mine: { shared: true, public: true, burn: 3 }, candles: [{ mine: true, label_key: "father", burn: 3 }] })),
    set_family_star_candle_public_v2: args => { setArgs = args; return { data: fam({ mine: { shared: true, public: false, burn: 3 }, candles: [{ mine: true, label_key: "father", burn: 3 }] }), error: null }; },
    light_family_star_candle_v2: args => { relightArgs = args; return { data: fam({ mine: { shared: true, public: false, burn: 0 }, candles: [{ mine: true, burn: 0 }] }), error: null }; }
  } });
  const box = t.doc.querySelector(".sb-fc-panel input[type=checkbox]");
  check("public candle: box reflects own consent", box?.checked === true);
  check("public candle: save, relight and put out offered", ["share", "light", "out"].every(a => t.doc.querySelector(`.sb-fc-panel button[data-action=${a}]`)));
  box.checked = false; box.dispatchEvent(new t.window.Event("change"));
  t.doc.querySelector(".sb-fc-form").dispatchEvent(new t.window.Event("submit", { cancelable: true }));
  await settle();
  check("withdraw: set_family_star_candle_public_v2(false), memorial target", setArgs && setArgs.p_share_publicly === false && setArgs.p_memorial_id === "10000000-0000-4000-8000-000000000001" && setArgs.p_star_slug === null, setArgs);
  check("withdraw: only target + consent sent (lifetime untouched)", setArgs && Object.keys(setArgs).sort().join() === "p_memorial_id,p_share_publicly,p_star_slug", setArgs);
  check("withdraw: box now unticked", t.doc.querySelector(".sb-fc-panel input[type=checkbox]")?.checked === false);
  check("withdraw: no relight happened", relightArgs === null);
  noLegacy("withdraw", t.calls); noFamilyFlag("withdraw", t.calls);
}

// ---- Candle lit privately with an older app: stays private until relit ----
for (const lang of LANGS) {
  let relightArgs = null;
  const t = await setup({ lang, handlers: {
    family_star_candles_v2: ok(fam({ mine: { shared: false, public: false, burn: 2 }, candles: [{ mine: true, burn: 2 }] })),
    light_family_star_candle_v2: args => { relightArgs = args; return { data: fam({ mine: { shared: true, public: false, burn: 0 }, candles: [{ mine: true, burn: 0 }] }), error: null }; }
  } });
  check(`${lang} legacy private: hint shown`, t.doc.querySelector(".sb-fc-panel .sb-fc-note")?.textContent === PRIVATE_NOTE[lang], t.doc.querySelector(".sb-fc-panel .sb-fc-note")?.textContent);
  check(`${lang} legacy private: box unticked`, t.doc.querySelector(".sb-fc-panel input[type=checkbox]")?.checked === false);
  check(`${lang} legacy private: no "save" (cannot go public without relight)`, !t.doc.querySelector(".sb-fc-panel button[data-action=share]"));
  check(`${lang} legacy private: relight is the main action`, t.doc.querySelector(".sb-fc-panel button[type=submit]")?.dataset.action === "light");
  t.doc.querySelector(".sb-fc-form").dispatchEvent(new t.window.Event("submit", { cancelable: true }));
  await settle();
  check(`${lang} legacy private: relight via v2`, relightArgs?.p_share_publicly === false, relightArgs);
  check(`${lang} legacy private: hint gone after relight`, !t.doc.querySelector(".sb-fc-panel .sb-fc-note"));
}

// ---- Put out ----
{
  let outArgs = null;
  const t = await setup({ handlers: {
    family_star_candles_v2: ok(fam({ mine: { shared: true, public: true, burn: 1 }, candles: [{ mine: true, burn: 1 }] })),
    extinguish_family_star_candle_v2: args => { outArgs = args; return { data: fam(), error: null }; }
  } });
  t.doc.querySelector(".sb-fc-panel button[data-action=out]").click();
  await settle();
  check("put out: extinguish_family_star_candle_v2 with target only", outArgs && Object.keys(outArgs).sort().join() === "p_memorial_id,p_star_slug", outArgs);
  check("put out: no own candle left, new-candle box unticked", t.ledger.at(-1).candles.length === 0 && t.doc.querySelector(".sb-fc-panel input[type=checkbox]")?.checked === false);
}

// ---- Server refuses a write: nothing changes silently ----
{
  const t = await setup({ handlers: {
    family_star_candles_v2: ok(fam()),
    light_family_star_candle_v2: () => ({ data: null, error: { code: "42501" } })
  } });
  const before = t.ledger.length;
  t.doc.querySelector(".sb-fc-form").dispatchEvent(new t.window.Event("submit", { cancelable: true }));
  await settle();
  check("write refused: error shown, controls re-enabled, candles unchanged", t.doc.querySelector(".sb-fc-status")?.textContent.length > 0 && !t.doc.querySelector(".sb-fc-panel button").disabled && t.ledger.length === before);
}

windows.forEach(w => w.close()); // stop the panel's periodic refresh timers
console.log(`${passed} passed, ${failures.length} failed`);
if (failures.length) { console.log(failures.map(f => " ✗ " + f).join("\n")); process.exit(1); }
