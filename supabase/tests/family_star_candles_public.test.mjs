// Isolated RLS / authorisation tests for 20261213200000_family_star_candles_public_consent.sql
// (API v2: family-visible by default, separate explicit public consent, anonymous public lights).
// Runs on an in-process PGlite (WASM Postgres) database with synthetic accounts only.
// Never connects to Supabase or any production database.
//
//   npm i --prefix /tmp/pgt @electric-sql/pglite
//   PGLITE_PATH=/tmp/pgt/node_modules/@electric-sql/pglite/dist/index.js node supabase/tests/family_star_candles_public.test.mjs
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const { PGlite } = await import(process.env.PGLITE_PATH || "@electric-sql/pglite");
const here = path.dirname(fileURLToPath(import.meta.url));
const load = name => readFile(path.join(here, name), "utf8");
const stub = await load("family_star_candles.stub.sql");
const m1 = await load("../migrations/20261213090000_family_star_candles.sql");
const m2 = await load("../migrations/20261213120000_family_star_candle_burn_progress.sql");
const m3 = await load("../migrations/20261213200000_family_star_candles_public_consent.sql");

const db = new PGlite();
await db.exec(stub);
await db.exec(m1);
await db.exec(m2);

const U = {
  owner: "00000000-0000-4000-8000-000000000001",
  father: "00000000-0000-4000-8000-000000000002",
  nana: "00000000-0000-4000-8000-000000000003",
  outsider: "00000000-0000-4000-8000-000000000005",
  anonAuth: "00000000-0000-4000-8000-000000000006",
  revoked: "00000000-0000-4000-8000-000000000007",
  inviteRevoked: "00000000-0000-4000-8000-00000000000a",
  legacy: "00000000-0000-4000-8000-00000000000b"
};
const MANY = Array.from({ length: 10 }, (_, i) => `00000000-0000-4000-8000-0000000001${String(i).padStart(2, "0")}`);
const MP = "10000000-0000-4000-8000-000000000001";       // approved public memorial
const MPRIV = "10000000-0000-4000-8000-000000000002";    // private memorial (name only)
const MHIDDEN = "10000000-0000-4000-8000-000000000003";  // approved public but hidden from wall
const MPEND = "10000000-0000-4000-8000-000000000004";    // public requested, not approved yet
const MARCH = "10000000-0000-4000-8000-000000000005";    // approved public but archived
const MREJ = "10000000-0000-4000-8000-000000000006";     // rejected

await db.exec(`
  insert into auth.users(id,email,is_anonymous) values
   ('${U.owner}','owner@example.test',false),('${U.father}','father@example.test',false),
   ('${U.nana}','nana@example.test',false),('${U.outsider}','outsider@example.test',false),
   ('${U.anonAuth}',null,true),('${U.revoked}','revoked@example.test',false),
   ('${U.inviteRevoked}','inv@example.test',false),('${U.legacy}','legacy@example.test',false)
   ${MANY.map(id => `,('${id}','${id.slice(-3)}@example.test',false)`).join("")};
  insert into public.stars(slug,child_name,created_by,is_public) values
   ('sky','Test Star','${U.owner}',true),('privstar','Private Star','${U.owner}',false),('orphan','No owner',null,true);
  insert into public.memorials(id,user_id,child_name,approved,public_requested,hidden_from_wall,archived,rejection_reason) values
   ('${MP}','${U.owner}','Fictional Public',true,true,false,false,null),
   ('${MPRIV}','${U.owner}','Fictional Private',false,false,false,false,null),
   ('${MHIDDEN}','${U.owner}','Fictional Hidden',true,true,true,false,null),
   ('${MPEND}','${U.owner}','Fictional Pending',false,true,false,false,null),
   ('${MARCH}','${U.owner}','Fictional Archived',true,true,false,true,null),
   ('${MREJ}','${U.owner}','Fictional Rejected',true,true,false,false,'test');
`);
async function invite(member, rel, custom) {
  const inv = await db.query(
    "insert into public.memorial_family_invites(owner_user_id,invited_email,family_relationship,family_custom_greeting) values($1,$2,$3,$4) returning id",
    [U.owner, `${member}@invite.test`, rel, custom]);
  await db.query("insert into public.memorial_family_members(invite_id,owner_user_id,member_user_id) values($1,$2,$3)",
    [inv.rows[0].id, U.owner, member]);
  return inv.rows[0].id;
}
await invite(U.father, "father", null);
await invite(U.nana, "grandmother", "Nana");
await invite(U.revoked, "aunt", null);
await invite(U.legacy, "uncle", null);
const revocableInvite = await invite(U.inviteRevoked, "brother", null);
for (const id of MANY) await invite(id, "female_cousin", null);

let passed = 0; const failures = [];
function check(name, cond, detail) {
  if (cond) passed++; else failures.push(`${name}${detail === undefined ? "" : " → " + JSON.stringify(detail)}`);
}
async function as(user, { anonymous = false } = {}) {
  await db.exec("reset role");
  if (!user) {
    await db.exec(`select set_config('request.jwt.claims', '{"role":"anon"}', false); select set_config('request.jwt.claim.sub', '', false); set role anon`);
    return;
  }
  const claims = JSON.stringify({ sub: user, role: "authenticated", is_anonymous: anonymous });
  await db.query("select set_config('request.jwt.claims', $1, false), set_config('request.jwt.claim.sub', $2, false)", [claims, user]);
  await db.exec("set role authenticated");
}
async function su() { await db.exec("reset role"); }
async function rpc(fn, args = []) {
  const ph = args.map((_, i) => `$${i + 1}`).join(",");
  const r = await db.query(`select public.${fn}(${ph}) as r`, args);
  return r.rows[0].r;
}
async function fails(fn, args) {
  try { await rpc(fn, args); return null; } catch (e) { return { code: e.code, message: e.message }; }
}
// Legacy API (installed older apps)
const readL = (slug, mid = null) => rpc("family_star_candles", [slug, mid]);
const lightL = (slug, mid, share, key = null, title = null) => rpc("light_family_star_candle", [slug, mid, share, key, title]);
const shareL = (slug, mid, s, key = null, title = null) => rpc("set_family_star_candle_sharing", [slug, mid, s, key, title]);
// API v2 (new UI)
const read = (slug, mid = null) => rpc("family_star_candles_v2", [slug, mid]);
const light = (slug, mid, pub, key = null, title = null) => rpc("light_family_star_candle_v2", [slug, mid, pub, key, title]);
const setPublic = (slug, mid, pub) => rpc("set_family_star_candle_public_v2", [slug, mid, pub]);
const putOut = (slug, mid = null) => rpc("extinguish_family_star_candle_v2", [slug, mid]);
const lights = async (slug, mid = null) => rpc("public_star_candle_lights_v2", [slug, mid]);
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const TIME_RE = /\d{4}-\d{2}-\d{2}T?\s?\d{2}:\d{2}/;
async function row(who, where) {
  await su();
  return (await db.query(`select share_with_family, share_publicly, lit_at, expires_at, burn_offset_seconds
    from public.star_family_candles where participant_user_id = $1 and ${where}`, [who])).rows[0];
}
const onSky = "star_slug = 'sky'";
const onMP = `memorial_id = '${MP}'`;
async function rowCount(where = "true") { await su(); return Number((await db.query(`select count(*)::int n from public.star_family_candles where ${where}`)).rows[0].n); }
function publicShape(name, res, n) {
  check(`${name}: only {"lights"}`, res && Object.keys(res).length === 1 && Object.keys(res)[0] === "lights", res);
  if (n !== undefined) check(`${name}: lights = ${n}`, res?.lights === n, res);
  const text = JSON.stringify(res);
  check(`${name}: no ids / times / labels / burn`, !UUID_RE.test(text) && !TIME_RE.test(text) && !/label|burn|mine|title|@/.test(text), text);
}

// ---- 0. Candles already burning before the migration (lit with the old UI) ----
await as(U.father); await lightL("sky", null, false);              // private
await as(U.nana); await lightL("sky", null, true);                 // shared with family
await as(U.legacy); await lightL(null, MP, false);                 // private on a public memorial
await su();
const preRows = (await db.query("select participant_user_id, share_with_family, lit_at, expires_at, burn_offset_seconds from public.star_family_candles order by participant_user_id")).rows;
await db.exec(m3);
check("migration: idempotent re-run", await db.exec(m3).then(() => true, e => e.message));
const postRows = (await db.query("select participant_user_id, share_with_family, share_publicly, lit_at, expires_at, burn_offset_seconds from public.star_family_candles order by participant_user_id")).rows;
check("migration: every existing candle has share_publicly = false", postRows.length === 3 && postRows.every(r => r.share_publicly === false), postRows);
check("migration: share_with_family / lifetime / offset untouched", postRows.every((r, i) =>
  r.share_with_family === preRows[i].share_with_family && +r.lit_at === +preRows[i].lit_at && +r.expires_at === +preRows[i].expires_at && r.burn_offset_seconds === preRows[i].burn_offset_seconds), [preRows, postRows]);
await as(U.outsider);
publicShape("pre-existing: outsider on public star", await lights("sky"), 0);
publicShape("pre-existing: outsider on public memorial", await lights(null, MP), 0);
await as(U.owner);
let r = await read("sky");
check("pre-existing private candle stays invisible to family (v2)", r.candles.length === 1 && r.candles[0].label === "Nana", r);
await as(U.father);
r = await read("sky");
check("pre-existing private: participant sees own, not shared, not public", r.mine?.shared === false && r.mine?.public === false && r.api === 2, r);

// ---- 1. Grants / RLS / private helpers ----
for (const [who, user, opts] of [["authenticated", U.owner, {}], ["anon", null, {}], ["anonymous session", U.anonAuth, { anonymous: true }]]) {
  await as(user, opts);
  for (const sql of ["select share_publicly from public.star_family_candles",
    "update public.star_family_candles set share_publicly = true",
    `insert into public.star_family_candles(star_slug,participant_user_id,share_with_family,share_publicly) values ('sky','${U.owner}',true,true)`]) {
    let err = null; try { await db.query(sql); } catch (e) { err = e; }
    check(`${who}: direct "${sql.split(" ")[0]}" denied`, err?.code === "42501", err?.message);
  }
  let err = null; try { await db.query("select public.star_candle_publicly_visible('sky', null)"); } catch (e) { err = e; }
  check(`${who}: private helper star_candle_publicly_visible not executable`, err?.code === "42501", err?.message);
}
await as(null);
for (const [fn, args] of [["family_star_candles_v2", ["sky", null]], ["light_family_star_candle_v2", ["sky", null, true, null, null]],
  ["set_family_star_candle_public_v2", ["sky", null, true]], ["extinguish_family_star_candle_v2", ["sky", null]]]) {
  check(`anon: ${fn} not executable`, (await fails(fn, args))?.code === "42501");
}
publicShape("anon: public lights callable, fail closed", await lights("sky"), 0);
await su();
const grants = (await db.query(`select p.proname, r.rolname, has_function_privilege(r.oid, p.oid, 'execute') ok
  from pg_proc p cross join pg_roles r where p.pronamespace = 'public'::regnamespace and r.rolname in ('anon','authenticated')
  and p.proname in ('family_star_candles_v2','light_family_star_candle_v2','set_family_star_candle_public_v2','extinguish_family_star_candle_v2','public_star_candle_lights_v2','star_candle_publicly_visible')`)).rows;
const g = (fn, role) => grants.find(x => x.proname === fn && x.rolname === role)?.ok;
check("grants: v2 family RPCs authenticated only", ["family_star_candles_v2", "light_family_star_candle_v2", "set_family_star_candle_public_v2", "extinguish_family_star_candle_v2"].every(f => g(f, "authenticated") === true && g(f, "anon") === false), grants);
check("grants: public lights for anon + authenticated", g("public_star_candle_lights_v2", "anon") === true && g("public_star_candle_lights_v2", "authenticated") === true, grants);
check("grants: helper for nobody", g("star_candle_publicly_visible", "anon") === false && g("star_candle_publicly_visible", "authenticated") === false, grants);
const rls = (await db.query("select relrowsecurity from pg_class where oid = 'public.star_family_candles'::regclass")).rows[0];
check("RLS still enabled, no policies", rls.relrowsecurity === true && Number((await db.query("select count(*)::int n from pg_policies where tablename='star_family_candles'")).rows[0].n) === 0);
let cerr = null; try { await db.query(`update public.star_family_candles set share_publicly = true where participant_user_id = '${U.father}'`); } catch (e) { cerr = e; }
check("constraint: public without family consent impossible", cerr?.code === "23514", cerr?.message);

// ---- 2. New UI: lighting is family-visible by default, public off by default ----
await as(U.owner);
r = await light("sky", null, false, "mother");
check("owner v2 light: family-visible, not public", r.mine?.shared === true && r.mine?.public === false && r.is_owner === true, r);
await as(U.father);
r = await light("sky", null, false);
check("father v2 relight of legacy private candle: now family-visible", r.mine?.shared === true && r.mine?.public === false, r);
await as(U.nana);
r = await read("sky");
check("family sees owner (title) and father (invite label)", r.candles.some(c => c.label_key === "mother") && r.candles.some(c => c.label_key === "father"), r);
await as(U.outsider);
publicShape("default off: outsider sees no public lights", await lights("sky"), 0);
check("outsider: no family access (v2)", JSON.stringify(await read("sky")) === JSON.stringify({ access: false }));

// ---- 3. Explicit public consent ----
await as(U.father);
const fBefore = await row(U.father, onSky);
r = await setPublic("sky", null, true);
check("father opts in: mine.public true", r.mine?.public === true && r.mine?.shared === true, r);
const fAfter = await row(U.father, onSky);
check("opt-in keeps lit_at / expires_at / offset", +fBefore.lit_at === +fAfter.lit_at && +fBefore.expires_at === +fAfter.expires_at && fBefore.burn_offset_seconds === fAfter.burn_offset_seconds, [fBefore, fAfter]);
await as(U.outsider);
publicShape("authenticated outsider on public star", await lights("sky"), 1);
await as(U.anonAuth, { anonymous: true });
publicShape("anonymous session (guest) on public star", await lights("sky"), 0);
await as(null);
publicShape("anon visitor on public star", await lights("sky"), 0);
await as(U.owner);
r = await read("sky");
check("family view: no double render (3 candles, father once)", r.candles.length === 3 && r.candles.filter(c => c.label_key === "father").length === 1, r);
check("family view: other people's public consent not revealed", r.candles.every(c => !("public" in c)), r);
check("family view: coarse burn steps retained", r.candles.every(c => Number.isInteger(c.burn) && c.burn >= 0 && c.burn <= 7), r);
await as(U.nana);
r = await light("sky", null, true);
check("nana relights with public on", r.mine?.public === true, r);
await as(U.outsider);
publicShape("outsider sees 2 anonymous public lights", await lights("sky"), 2);

// ---- 4. Private and ineligible stars / memorials ----
await as(U.owner); await light("privstar", null, true); await light(null, MPRIV, true, "mother");
await light(null, MHIDDEN, true); await light(null, MPEND, true); await light(null, MP, true, "mother");
check("archived memorial: cannot light", (await fails("light_family_star_candle_v2", [null, MARCH, true, null, null]))?.code === "42501");
check("rejected memorial: cannot light", (await fails("light_family_star_candle_v2", [null, MREJ, true, null, null]))?.code === "42501");
await su(); await db.exec(`insert into public.star_family_candles(memorial_id,participant_user_id,share_with_family,share_publicly) values ('${MARCH}','${U.owner}',true,true),('${MREJ}','${U.owner}',true,true)`);
for (const [user, opts, label] of [[U.outsider, {}, "outsider"], [U.father, {}, "family member"], [U.anonAuth, { anonymous: true }, "anonymous session"], [null, {}, "anon"]]) {
  await as(user, opts);
  publicShape(`${label}: private star → 0`, await lights("privstar"), 0);
  publicShape(`${label}: private memorial → 0`, await lights(null, MPRIV), 0);
  publicShape(`${label}: hidden memorial → 0`, await lights(null, MHIDDEN), 0);
  publicShape(`${label}: pending memorial → 0`, await lights(null, MPEND), 0);
  publicShape(`${label}: archived memorial → 0`, await lights(null, MARCH), 0);
  publicShape(`${label}: rejected memorial → 0`, await lights(null, MREJ), 0);
  publicShape(`${label}: missing star → 0`, await lights("does-not-exist"), 0);
  publicShape(`${label}: ownerless star → 0`, await lights("orphan"), 0);
  publicShape(`${label}: bad target → 0`, await lights("sky", MP), 0);
  publicShape(`${label}: no target → 0`, await lights(null, null), 0);
}
await as(U.outsider);
publicShape("outsider: approved public memorial → 1", await lights(null, MP), 1);
await as(U.father);
r = await read(null, MPRIV);
check("family keeps private memorial access (owner's public candle shown once)", r.access === true && r.candles.length === 1 && r.candles[0].label_key === "mother", r);
await as(U.outsider);
check("outsider: no family access to private memorial", (await read(null, MPRIV)).access === false);

// ---- 5. Withdrawal of public consent (lifetime unchanged) ----
await su(); await db.exec(`update public.star_family_candles set lit_at = now() - interval '8 hours', expires_at = now() + interval '16 hours', burn_offset_seconds = 0 where participant_user_id = '${U.father}' and star_slug = 'sky'`);
const w0 = await row(U.father, onSky);
await as(U.father);
r = await setPublic("sky", null, false);
check("withdraw: mine.public false, still family-visible, burn kept", r.mine?.public === false && r.mine?.shared === true && r.mine?.burn === 2, r);
const w1 = await row(U.father, onSky);
check("withdraw: lit_at / expires_at / offset unchanged", +w0.lit_at === +w1.lit_at && +w0.expires_at === +w1.expires_at && w0.burn_offset_seconds === w1.burn_offset_seconds, [w0, w1]);
await as(U.outsider);
publicShape("withdraw: outsider count drops at once", await lights("sky"), 1);
await as(U.owner);
check("withdraw: family still sees father", (await read("sky")).candles.some(c => c.label_key === "father"));
await as(U.father); r = await setPublic("sky", null, true);
check("re-consent: lifetime still unchanged", +(await row(U.father, onSky)).expires_at === +w0.expires_at && r.mine?.burn === 2, r);
await as(U.outsider);
publicShape("re-consent: back to 2", await lights("sky"), 2);

// ---- 6. Legacy clients can never publish ----
await as(U.father);
r = await readL("sky");
check("legacy read: unchanged shape (no api / public)", r.api === undefined && r.mine && !("public" in r.mine) && r.mine.shared === true, r);
check("legacy read: candles carry no public flag", r.candles.every(c => Object.keys(c).every(k => ["mine", "burn", "label_key", "label"].includes(k))), r);
await shareL("sky", null, true);
check("legacy share(true) keeps an existing explicit public consent", (await row(U.father, onSky)).share_publicly === true);
await shareL("sky", null, false);
let fr = await row(U.father, onSky);
check("legacy share(false) withdraws family AND public", fr.share_with_family === false && fr.share_publicly === false, fr);
await as(U.outsider); publicShape("legacy withdraw: outsider count drops", await lights("sky"), 1);
await as(U.father); await shareL("sky", null, true);
fr = await row(U.father, onSky);
check("legacy share(true) never re-creates public consent", fr.share_with_family === true && fr.share_publicly === false, fr);
check("legacy share keeps lifetime", +fr.expires_at === +w0.expires_at);
await as(U.nana); await lightL("sky", null, true);
check("legacy relight clears public consent", (await row(U.nana, onSky)).share_publicly === false);
await as(U.outsider); publicShape("legacy relight: no public lights left", await lights("sky"), 0);
await as(U.legacy);
r = await lightL(null, MP, true);
check("legacy light with share_with_family=true is never public", (await row(U.legacy, onMP)).share_publicly === false && r.api === undefined, r);
// Legacy callers that try to pass extra arguments cannot reach a public flag.
check("legacy light has no public parameter", (await fails("light_family_star_candle", [null, MP, true, null, null, true]))?.code !== undefined);

// ---- 7. Candle lit privately under the old UI stays private until relit here ----
await as(U.legacy); await lightL(null, MP, false);
const lp0 = await row(U.legacy, onMP);
r = await read(null, MP);
check("legacy private: v2 reports not shared, not public", r.mine?.shared === false && r.mine?.public === false, r);
const e = await fails("set_family_star_candle_public_v2", [null, MP, true]);
check("legacy private: cannot be made public without relight", e?.code === "22023", e);
const lp1 = await row(U.legacy, onMP);
check("legacy private: unchanged after refused opt-in", lp1.share_with_family === false && lp1.share_publicly === false && +lp1.expires_at === +lp0.expires_at, lp1);
r = await setPublic(null, MP, false);
check("legacy private: withdrawing (false) is a harmless no-op", r.mine?.shared === false && r.mine?.public === false, r);
await as(U.owner);
check("legacy private: owner cannot see it", !(await read(null, MP)).candles.some(c => c.label_key === "uncle"));
await as(U.outsider); publicShape("legacy private: not public", await lights(null, MP), 1);
await as(U.legacy); r = await light(null, MP, false);
check("relit under new UI: family-visible, still not public", r.mine?.shared === true && r.mine?.public === false, r);
await as(U.owner);
check("relit under new UI: owner sees it once", (await read(null, MP)).candles.filter(c => c.label_key === "uncle").length === 1);

// ---- 8. Labels, titles and spoofing stay as before ----
await as(U.father);
r = await light("sky", null, true, "mother", "Mama (spoofed)");
check("family v2: spoofed title ignored, invite label used", r.candles.find(c => c.mine)?.label_key === "father" && !r.candles.find(c => c.mine)?.label, r);
await as(U.owner);
check("owner v2: unknown title key rejected", (await fails("light_family_star_candle_v2", ["sky", null, false, "queen", null]))?.code === "22023");
check("owner v2: over-long title rejected", (await fails("light_family_star_candle_v2", ["sky", null, false, null, "x".repeat(41)]))?.code === "22023");
r = await light("sky", null, false, null, "Mum");
check("owner v2: personal title kept for family view", r.candles.find(c => c.mine)?.label === "Mum", r);
check("owner v2: public flag only on own candle", r.mine?.public === false, r);
check("null public argument treated as off", (await light("sky", null, null)).mine?.public === false);

// ---- 9. Outsiders and anonymous sessions cannot use the family API ----
for (const [who, user, opts] of [["outsider", U.outsider, {}], ["anonymous session", U.anonAuth, { anonymous: true }], ["owner id flagged anonymous", U.owner, { anonymous: true }]]) {
  await as(user, opts);
  check(`${who}: v2 read denied`, (await read("sky")).access === false);
  check(`${who}: v2 light denied`, (await fails("light_family_star_candle_v2", ["sky", null, true, null, null]))?.code === "42501");
  check(`${who}: v2 set public denied`, (await fails("set_family_star_candle_public_v2", ["sky", null, true]))?.code === "42501");
  const before = await rowCount(onSky);
  await as(user, opts);
  await fails("extinguish_family_star_candle_v2", ["sky", null]);
  check(`${who}: v2 extinguish cannot touch others`, (await rowCount(onSky)) === before);
}

// ---- 10. Expiry ----
await as(U.father); await setPublic("sky", null, true);
await as(U.outsider); const beforeExpiry = (await lights("sky")).lights;
await su(); await db.exec(`update public.star_family_candles set lit_at = now() - interval '25 hours', expires_at = now() - interval '1 hour' where participant_user_id = '${U.father}' and star_slug = 'sky'`);
await as(U.outsider);
publicShape("expired public candle disappears", await lights("sky"), beforeExpiry - 1);
await as(U.father);
r = await setPublic("sky", null, true);
check("expired: set public is a no-op, nothing returned as mine", r.mine === undefined && r.access === true, r);
check("expired: not reactivated", +(await row(U.father, onSky)).expires_at < Date.now());
await as(U.owner);
check("expired: not in family view", !(await read("sky")).candles.some(c => c.label_key === "father"));

// ---- 11. Membership revocation ----
await as(U.revoked); await light("sky", null, true); await light(null, MP, true);
await as(U.outsider); const beforeRevoke = (await lights("sky")).lights;
await su(); await db.exec(`delete from public.memorial_family_members where member_user_id = '${U.revoked}'`);
check("revocation: trigger deleted the candles", (await rowCount(`participant_user_id = '${U.revoked}'`)) === 0);
await as(U.outsider);
publicShape("revocation: public count drops", await lights("sky"), beforeRevoke - 1);
await as(U.revoked);
check("revocation: no v2 access", (await read("sky")).access === false && (await fails("light_family_star_candle_v2", ["sky", null, true, null, null]))?.code === "42501");
await as(U.inviteRevoked); await light("sky", null, true);
await as(U.outsider); const beforeInvite = (await lights("sky")).lights;
await su(); await db.exec("alter table public.memorial_family_members disable trigger star_family_candles_member_removed");
await db.query("delete from public.memorial_family_invites where id = $1", [revocableInvite]);
await db.exec("alter table public.memorial_family_members enable trigger star_family_candles_member_removed");
check("revocation (trigger disabled): row survived for the filter test", (await rowCount(`participant_user_id = '${U.inviteRevoked}'`)) === 1);
await as(U.outsider);
publicShape("revocation: read-time membership filter in public projection", await lights("sky"), beforeInvite - 1);

// ---- 12. Star loses its public status / owner ----
await su(); await db.exec("update public.stars set is_public = false where slug = 'sky'");
await as(U.outsider); publicShape("star made private: public lights vanish", await lights("sky"), 0);
await as(U.father); check("star made private: family access unchanged", (await read("sky")).access === true);
await su(); await db.exec("update public.stars set is_public = true where slug = 'sky'");
await su(); await db.exec(`update public.memorials set hidden_from_wall = true where id = '${MP}'`);
await as(U.outsider); publicShape("memorial hidden: public lights vanish", await lights(null, MP), 0);
await su(); await db.exec(`update public.memorials set hidden_from_wall = false where id = '${MP}'`);

// ---- 13. Put out removes the public light; cap at 8 ----
await as(U.outsider); const beforeOut = (await lights(null, MP)).lights;
await as(U.owner); r = await putOut(null, MP);
check("extinguish v2: own candle gone, api 2", r.api === 2 && !r.candles.some(c => c.mine), r);
await as(U.outsider); publicShape("extinguish v2: public light gone", await lights(null, MP), beforeOut - 1);
for (const id of MANY) { await as(id); await light(null, MP, true); }
await as(U.outsider);
publicShape("public lights are capped at 8", await lights(null, MP), 8);
await as(U.owner);
r = await read(null, MP);
check("family view lists each candle once (no duplicates from public)", r.candles.length === MANY.length + 1, r.candles.length);

await su();
console.log(`${passed} passed, ${failures.length} failed`);
if (failures.length) { console.log(failures.map(f => " ✗ " + f).join("\n")); process.exit(1); }
