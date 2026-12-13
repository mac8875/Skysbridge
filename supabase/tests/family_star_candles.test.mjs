// Isolated RLS / authorisation tests for 20261213090000_family_star_candles.sql and
// 20261213120000_family_star_candle_burn_progress.sql (coarse burn steps), run by default
// with 20261213200000_family_star_candles_public_consent.sql applied (legacy clients).
// Runs on an in-process PGlite (WASM Postgres) database with synthetic accounts only.
// Never connects to Supabase or any production database.
//
//   npm i --prefix /tmp/pgt @electric-sql/pglite
//   PGLITE_PATH=/tmp/pgt/node_modules/@electric-sql/pglite/dist/index.js node supabase/tests/family_star_candles.test.mjs
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const { PGlite } = await import(process.env.PGLITE_PATH || "@electric-sql/pglite");
const here = path.dirname(fileURLToPath(import.meta.url));
const stub = await readFile(path.join(here, "family_star_candles.stub.sql"), "utf8");
const migration = await readFile(path.join(here, "../migrations/20261213090000_family_star_candles.sql"), "utf8");
const burnMigration = await readFile(path.join(here, "../migrations/20261213120000_family_star_candle_burn_progress.sql"), "utf8");
// The legacy API must behave identically once the v2 public-consent migration is applied
// (set FSC_LEGACY_ONLY=1 to run against the first two migrations only).
const publicMigration = process.env.FSC_LEGACY_ONLY ? "" : await readFile(path.join(here, "../migrations/20261213200000_family_star_candles_public_consent.sql"), "utf8");

const db = new PGlite();
await db.exec(stub);
await db.exec(migration);
await db.exec(burnMigration);
if (publicMigration) await db.exec(publicMigration);

// Synthetic accounts (fixed UUIDs, fictional e-mails).
const U = {
  owner: "00000000-0000-4000-8000-000000000001",
  father: "00000000-0000-4000-8000-000000000002",
  nana: "00000000-0000-4000-8000-000000000003",
  other: "00000000-0000-4000-8000-000000000004",
  outsider: "00000000-0000-4000-8000-000000000005",
  anonAuth: "00000000-0000-4000-8000-000000000006",
  revoked: "00000000-0000-4000-8000-000000000007",
  soloOwner: "00000000-0000-4000-8000-000000000008",
  admin: "00000000-0000-4000-8000-000000000009",
  inviteRevoked: "00000000-0000-4000-8000-00000000000a"
};
const M1 = "10000000-0000-4000-8000-000000000001"; // owner's personal memorial star
const M2 = "10000000-0000-4000-8000-000000000002"; // solo owner's star (no family)
const M3 = "10000000-0000-4000-8000-000000000003"; // owner's archived star

await db.exec(`
  insert into auth.users(id,email,is_anonymous) values
   ('${U.owner}','owner@example.test',false),('${U.father}','father@example.test',false),
   ('${U.nana}','nana@example.test',false),('${U.other}','other@example.test',false),
   ('${U.outsider}','outsider@example.test',false),('${U.anonAuth}',null,true),
   ('${U.revoked}','revoked@example.test',false),('${U.soloOwner}','solo@example.test',false),
   ('${U.admin}','admin@example.test',false),('${U.inviteRevoked}','inv@example.test',false);
  insert into public.profiles(id,is_admin) values ('${U.admin}',true);
  insert into public.stars(slug,child_name,created_by) values ('sky','Test Star','${U.owner}'),('orphan','No owner',null);
  insert into public.memorials(id,user_id,child_name) values ('${M1}','${U.owner}','Fictional A'),('${M2}','${U.soloOwner}','Fictional B');
  insert into public.memorials(id,user_id,child_name,archived) values ('${M3}','${U.owner}','Fictional C',true);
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
await invite(U.other, "other", null);
await invite(U.revoked, "aunt", null);
const revocableInvite = await invite(U.inviteRevoked, "uncle", null);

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
const read = (slug, mid = null) => rpc("family_star_candles", [slug, mid]);
const light = (slug, mid, share, key = null, title = null) => rpc("light_family_star_candle", [slug, mid, share, key, title]);
const share = (slug, mid, s, key = null, title = null) => rpc("set_family_star_candle_sharing", [slug, mid, s, key, title]);
const putOut = (slug, mid = null) => rpc("extinguish_family_star_candle", [slug, mid]);
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const TIME_RE = /\d{4}-\d{2}-\d{2}T?\s?\d{2}:\d{2}/;
function minimal(name, res) {
  const text = JSON.stringify(res);
  check(`${name}: no ids in response`, !UUID_RE.test(text), text);
  check(`${name}: no timestamps in response`, !TIME_RE.test(text), text);
  check(`${name}: no e-mail in response`, !/@/.test(text), text);
  for (const c of res.candles || []) {
    check(`${name}: candle has only mine/burn/label fields`, Object.keys(c).every(k => ["mine", "burn", "label_key", "label"].includes(k)), c);
    check(`${name}: burn is a coarse step 0…7`, Number.isInteger(c.burn) && c.burn >= 0 && c.burn <= 7, c);
  }
}
async function rowCount(where = "true") { await su(); return Number((await db.query(`select count(*)::int n from public.star_family_candles where ${where}`)).rows[0].n); }

// ---- 1. Direct table access is denied for every client role ----
for (const [who, user] of [["authenticated owner", U.owner], ["anon", null]]) {
  await as(user);
  for (const sql of ["select * from public.star_family_candles",
    `insert into public.star_family_candles(star_slug,participant_user_id) values ('sky','${U.owner}')`,
    "update public.star_family_candles set share_with_family = true",
    "delete from public.star_family_candles"]) {
    let err = null; try { await db.query(sql); } catch (e) { err = e; }
    check(`${who}: direct "${sql.split(" ")[0]}" denied`, err?.code === "42501", err?.message);
  }
  for (const helper of ["star_candle_burn_step(now(), 0)", "star_candle_owner('sky', null)", `star_candle_member('${U.owner}','${U.owner}')`, "star_candle_caller()"]) {
    let err = null; try { await db.query(`select public.${helper}`); } catch (e) { err = e; }
    check(`${who}: private helper ${helper.split("(")[0]} not executable`, err?.code === "42501", err?.message);
  }
}

// ---- 2. anon role cannot call the RPCs at all ----
await as(null);
check("anon: read RPC not executable", (await fails("family_star_candles", ["sky", null]))?.code === "42501");
check("anon: light RPC not executable", (await fails("light_family_star_candle", ["sky", null, true, null, null]))?.code === "42501");

// ---- 3. Anonymous (guest) Supabase session ----
await as(U.anonAuth, { anonymous: true });
check("anonymous session: no access", (await read("sky")).access === false);
check("anonymous session: cannot light", (await fails("light_family_star_candle", ["sky", null, true, null, null]))?.code === "42501");
// Owner id with an anonymous flag must not pass either.
await as(U.owner, { anonymous: true });
check("owner id with is_anonymous=true: no access", (await read("sky")).access === false);

// ---- 4. Owner: light privately, then share with a confirmed title ----
await as(U.owner);
let r = await light("sky", null, false);
check("owner: access", r.access === true && r.is_owner === true, r);
check("owner: own private candle visible to self", r.candles.length === 1 && r.candles[0].mine === true && !r.candles[0].label_key, r);
minimal("owner read", r);
await as(U.father);
r = await read("sky");
check("family: owner's unshared candle invisible", r.access === true && r.candles.length === 0, r);
check("family: not owner", r.is_owner === false, r);
check("family: own invite label offered (father)", r.invite_label_key === "father" && r.mine === undefined, r);
await as(U.owner);
r = await share("sky", null, true, "mother");
check("owner: share with title key", r.mine?.shared === true && r.mine?.title_key === "mother", r);
check("owner: unknown title key rejected", (await fails("light_family_star_candle", ["sky", null, true, "queen", null]))?.code === "22023");
check("owner: over-long title rejected", (await fails("light_family_star_candle", ["sky", null, true, null, "x".repeat(41)]))?.code === "22023");
await as(U.father);
r = await read("sky");
check("family: sees owner's shared candle with label key", r.candles.length === 1 && r.candles[0].label_key === "mother" && r.candles[0].mine === false, r);
minimal("family read", r);

// ---- 5. Family members: label always from the owner's invite, never client supplied ----
await as(U.father);
r = await light("sky", null, true, "mother", "Mama (spoofed)");
const fatherMine = r.candles.find(c => c.mine);
check("family: spoofed title ignored, invite label used", fatherMine?.label_key === "father" && !fatherMine.label, r);
check("family: mine has no owner title", r.mine?.shared === true && !r.mine.title && !r.mine.title_key, r);
await as(U.nana);
r = await light("sky", null, true);
check("family: custom greeting from invite wins", r.candles.find(c => c.mine)?.label === "Nana" && !r.candles.find(c => c.mine)?.label_key, r);
await as(U.other);
r = await light("sky", null, true);
check("family: 'other' relationship gives an unlabeled shared candle", r.candles.find(c => c.mine) && !r.candles.find(c => c.mine).label_key && !r.candles.find(c => c.mine).label, r);
await as(U.owner);
r = await read("sky");
check("owner: sees 4 distinct shared candles", r.candles.length === 4 && r.candles.filter(c => c.mine).length === 1, r);
minimal("owner read 4", r);

// ---- 6. One candle per participant and star; relight keeps one ----
await as(U.father); await light("sky", null, true); await light("sky", null, true);
check("relight: still one row for father on sky", (await rowCount(`participant_user_id='${U.father}' and star_slug='sky'`)) === 1);

// ---- 7. Consent withdrawal ----
await su(); const before = (await db.query(`select expires_at from public.star_family_candles where participant_user_id='${U.father}' and star_slug='sky'`)).rows[0].expires_at;
await as(U.father);
r = await share("sky", null, false);
check("withdraw: father still sees own candle, unlabeled", r.candles.find(c => c.mine) && !r.candles.find(c => c.mine).label_key && r.mine.shared === false, r);
await su(); const after = (await db.query(`select expires_at from public.star_family_candles where participant_user_id='${U.father}' and star_slug='sky'`)).rows[0].expires_at;
check("withdraw: burn time unchanged", +before === +after);
await as(U.owner);
r = await read("sky");
check("withdraw: owner no longer sees father's candle or label", r.candles.length === 3 && !r.candles.some(c => c.label_key === "father"), r);
await as(U.nana);
r = await read("sky");
check("withdraw: other family no longer sees it", !r.candles.some(c => c.label_key === "father"), r);
await as(U.father); r = await share("sky", null, true);
check("re-consent: label back", r.candles.find(c => c.mine)?.label_key === "father", r);

// ---- 8. Extinguish own only ----
await as(U.other);
r = await putOut("sky");
check("extinguish: own candle removed", !r.candles.some(c => c.mine), r);
check("extinguish: others untouched", (await rowCount("star_slug='sky'")) === 3);

// ---- 9. Outsider, admin and nonexistent stars ----
for (const [who, user] of [["outsider", U.outsider], ["admin (no bypass)", U.admin]]) {
  await as(user);
  check(`${who}: no access to sky`, JSON.stringify(await read("sky")) === '{"access": false}' || (await read("sky")).access === false);
  check(`${who}: no access to memorial`, (await read(null, M1)).access === false);
  const e1 = await fails("light_family_star_candle", ["sky", null, true, null, null]);
  const e2 = await fails("light_family_star_candle", ["does-not-exist", null, true, null, null]);
  check(`${who}: light denied`, e1?.code === "42501", e1);
  check(`${who}: same error for existing and missing star`, e1?.message === e2?.message && e1?.code === e2?.code, [e1, e2]);
  await putOut("sky");
  check(`${who}: extinguish cannot touch others`, (await rowCount("star_slug='sky'")) === 3);
}
await as(U.outsider);
check("outsider: same response for missing star", (await read("does-not-exist")).access === false && (await read("orphan")).access === false);
check("bad target (both ids) denied", (await read("sky", M1)).access === false);
check("bad target (no id) denied", (await read(null, null)).access === false);

// ---- 10. Expired candles ----
await su(); await db.exec(`update public.star_family_candles set lit_at = now() - interval '25 hours', expires_at = now() - interval '1 hour' where participant_user_id='${U.nana}'`);
await as(U.owner);
r = await read("sky");
check("expired: not returned", !r.candles.some(c => c.label === "Nana"), r);
await as(U.nana);
r = await read("sky");
check("expired: not even to the participant", !r.candles.some(c => c.mine) && r.mine === undefined, r);
await as(U.father); await light("sky", null, true);
check("expired: purged on next light", (await rowCount(`participant_user_id='${U.nana}'`)) === 0);

// ---- 11. Revocation ----
await as(U.revoked); await light("sky", null, true); await light(null, M1, true);
await as(U.owner); r = await read("sky");
check("revocation: aunt visible before removal", r.candles.some(c => c.label_key === "aunt"), r);
await su(); await db.exec(`delete from public.memorial_family_members where member_user_id='${U.revoked}'`);
check("revocation: trigger deleted candles on owner's stars", (await rowCount(`participant_user_id='${U.revoked}'`)) === 0);
await as(U.revoked);
check("revocation: no read access", (await read("sky")).access === false && (await read(null, M1)).access === false);
check("revocation: cannot light", (await fails("light_family_star_candle", ["sky", null, true, null, null]))?.code === "42501");
await as(U.owner); r = await read("sky");
check("revocation: owner no longer sees aunt", !r.candles.some(c => c.label_key === "aunt"), r);
// Through deleting the invite (cascade), and read-time filter even if a row survived.
await as(U.inviteRevoked); await light("sky", null, true);
await as(U.owner); const beforeRevoke = (await read("sky")).candles.length;
await su(); await db.exec("alter table public.memorial_family_members disable trigger star_family_candles_member_removed");
await db.query("delete from public.memorial_family_invites where id=$1", [revocableInvite]);
await db.exec("alter table public.memorial_family_members enable trigger star_family_candles_member_removed");
check("revocation (trigger disabled): row survived for the filter test", (await rowCount(`participant_user_id='${U.inviteRevoked}'`)) === 1);
await as(U.owner); r = await read("sky");
check("revocation: read-time membership filter hides surviving candle", !r.candles.some(c => c.label_key === "uncle") && r.candles.length === beforeRevoke - 1, [beforeRevoke, r]);
await as(U.inviteRevoked);
check("revocation via invite deletion: no access", (await read("sky")).access === false);

// ---- 12. Star switching and isolation between stars ----
await as(U.father);
await light(null, M1, false);
r = await read(null, M1);
check("switch: memorial shows only memorial candle", r.candles.length === 1 && r.candles[0].mine, r);
r = await read("sky");
check("switch: sky unaffected by memorial candle", r.candles.filter(c => c.mine).length === 1, r);
check("switch: no access to another family's star", (await read(null, M2)).access === false);
check("switch: archived star denied", (await read(null, M3)).access === false);

// ---- 13. Owner without family (single parent / solo) ----
await as(U.soloOwner);
r = await light(null, M2, true, null, "Mum");
check("solo owner: candle with confirmed personal title", r.candles.length === 1 && r.candles[0].label === "Mum" && r.is_owner, r);
check("solo owner: no access to other owner's sky", (await read("sky")).access === false);
await as(U.owner);
check("other owner cannot see solo owner's star", (await read(null, M2)).access === false);

// ---- 14. Two simultaneous participants: interleaved operations ----
await as(U.owner); await light(null, M1, true, "father");
await as(U.father); const fView = await share(null, M1, true);
await as(U.owner); const oView = await read(null, M1);
check("simultaneous: father view – 2 candles, one mine", fView.candles.length === 2 && fView.candles.filter(c => c.mine).length === 1 && fView.candles.find(c => c.mine).label_key === "father", fView);
check("simultaneous: owner view – 2 candles, one mine", oView.candles.length === 2 && oView.candles.find(c => c.mine).label_key === "father" && oView.candles.find(c => !c.mine).label_key === "father", oView);
check("simultaneous: stable ordering for both viewers", JSON.stringify(fView.candles.map(c => c.label_key)) === JSON.stringify(oView.candles.map(c => c.label_key)));

// ---- 15. Ownership change on the special star (no hard-coded identity) ----
await su(); await db.exec(`update public.stars set created_by = '${U.soloOwner}' where slug='sky'`);
await as(U.owner);
check("sky owner change: previous owner loses access", (await read("sky")).access === false);
await as(U.father);
check("sky owner change: previous owner's family loses access", (await read("sky")).access === false);
await su(); await db.exec(`update public.stars set created_by = null where slug='sky'`);
await as(U.soloOwner);
check("sky without owner: fail closed", (await read("sky")).access === false);

// ---- 16. Coarse burn progress (server clock, consented candles only) ----
await su(); await db.exec(`update public.stars set created_by = '${U.owner}' where slug='sky'; delete from public.star_family_candles;`);
await as(U.owner); r = await light("sky", null, true, "mother");
check("burn: freshly lit candle is at step 0 (full wax)", r.candles[0]?.burn === 0 && r.mine?.burn === 0, r);
minimal("burn fresh", r);
await as(U.father); await light("sky", null, true);
await as(U.nana); await light("sky", null, false); // private candle
const setAge = async (who, hours, offset) => { await su(); await db.query(
  `update public.star_family_candles set lit_at = now() - make_interval(secs => $2), expires_at = now() - make_interval(secs => $2) + interval '24 hours', burn_offset_seconds = $3 where participant_user_id = $1 and star_slug = 'sky'`,
  [who, hours * 3600, offset]); };
for (const [hours, offset, step] of [[0, 0, 0], [2.9, 0, 0], [8, 0, 2], [16, 0, 5], [23, 0, 7], [23.9, 10799, 7], [1, 10799, 1], [8, 7200, 3]]) {
  await setAge(U.father, hours, offset);
  await as(U.owner); r = await read("sky");
  const f = r.candles.find(c => c.label_key === "father");
  check(`burn: ${hours} h (offset ${offset}s) → step ${step}`, f?.burn === step, r);
}
await setAge(U.father, 8, 0);
await as(U.father); r = await read("sky");
check("burn: own candle step in 'mine' matches", r.mine?.burn === 2 && r.candles.find(c => c.mine)?.burn === 2, r);
const fatherStepBefore = r.mine.burn;
r = await share("sky", null, false);
check("burn: withdrawing consent keeps the burn step", r.mine?.burn === fatherStepBefore, r);
await as(U.owner); r = await read("sky");
check("burn: withdrawn candle (and its progress) not visible to others", !r.candles.some(c => c.label_key === "father") && r.candles.length === 1, r);
await as(U.father); r = await share("sky", null, true);
check("burn: re-consent keeps the burn step", r.mine?.burn === fatherStepBefore, r);
await as(U.owner); r = await read("sky");
check("burn: nana's private candle never shown with progress", r.candles.length === 2, r);
minimal("burn owner view", r);
check("burn: no lit_at / expires_at / offset in payload", !/lit_at|expires|offset|seconds/.test(JSON.stringify(r)), r);
check("burn: payload advertises 8 coarse steps", r.burn_steps === 8 && r.burn_hours === 24, r);
await setAge(U.father, 24.2, 0);
await as(U.owner); r = await read("sky");
check("burn: after 24 h the candle is gone (not a step 8)", !r.candles.some(c => c.label_key === "father"), r);
await as(U.father); r = await light("sky", null, true);
await su(); const off = Number((await db.query(`select burn_offset_seconds o from public.star_family_candles where participant_user_id='${U.father}' and star_slug='sky'`)).rows[0].o);
check("burn: relight starts at step 0 with a fresh 0–3 h offset", r.mine?.burn === 0 && off >= 0 && off < 10800, [r.mine, off]);
await as(U.outsider);
r = await read("sky"); check("burn: outsider still gets nothing", r.access === false && Object.keys(r).length === 1, r);

await su();
console.log(`${passed} passed, ${failures.length} failed`);
if (failures.length) { console.log(failures.map(f => " ✗ " + f).join("\n")); process.exit(1); }
