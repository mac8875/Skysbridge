# Family candles: family-visible by default, optional public light (issue #115)

## What changed

- New migration `supabase/migrations/20261213200000_family_star_candles_public_consent.sql` (additive).
  - New column `star_family_candles.share_publicly` (default `false`; every existing row gets `false`).
  - Check constraint: `share_publicly` requires `share_with_family`.
  - New RPCs (v2): `family_star_candles_v2`, `light_family_star_candle_v2`,
    `set_family_star_candle_public_v2`, `extinguish_family_star_candle_v2` (authenticated only) and
    `public_star_candle_lights_v2` (anon + authenticated, returns only `{"lights": n}`, n ≤ 8).
  - Legacy RPCs keep their names, signatures, grants and response shape. They can no longer set or
    keep a public light by accident: a legacy relight clears it, a legacy "stop sharing" clears it,
    a legacy "share" never creates it.
- `js/family-candles.js` (cache `?v=7` in `index.html`, `index-de.html`, `index-es.html`,
  `index-fr.html`, `index-pt.html`) uses only the v2 RPCs. Shared by the website and both Android editions (Classic and Christmas).
- Tests: `supabase/tests/family_star_candles_public.test.mjs` (SQL, PGlite),
  `supabase/tests/family_candles_ui.test.mjs` (UI, jsdom); the existing legacy suite now also runs
  with the new migration applied.

## Running the tests (isolated, no network database)

```sh
npm i --prefix /tmp/pgt @electric-sql/pglite jsdom
export PGLITE_PATH=/tmp/pgt/node_modules/@electric-sql/pglite/dist/index.js
export JSDOM_PATH=/tmp/pgt/node_modules/jsdom/lib/api.js
node supabase/tests/family_star_candles.test.mjs                     # legacy API with v2 applied
FSC_LEGACY_ONLY=1 node supabase/tests/family_star_candles.test.mjs   # legacy API before v2
node supabase/tests/family_star_candles_public.test.mjs              # v2 consent + public projection
node supabase/tests/family_candles_ui.test.mjs                       # candle panel UI
```

## Safe rollout sequence

1. **Review** the migration and this change; run the four test commands above.
2. **Staging / branch database first** (Supabase branch or a restored copy, never production):
   apply the migration, then run these checks as the service role:
   ```sql
   select count(*) filter (where share_publicly) as public_rows, count(*) from public.star_family_candles;  -- public_rows must be 0
   select has_function_privilege('anon', 'public.family_star_candles_v2(text,uuid)', 'execute');            -- false
   select has_function_privilege('anon', 'public.public_star_candle_lights_v2(text,uuid)', 'execute');      -- true
   select has_function_privilege('authenticated', 'public.star_candle_publicly_visible(text,uuid)', 'execute'); -- false
   ```
   Open the deploy preview against that database and test as owner, accepted family, unrelated
   signed-in member and logged-out guest.
3. **Production database** (after approval): apply the migration once, in the SQL editor or with
   `supabase db push`. It runs in one transaction, stops on its own precheck if the earlier candle
   migrations or the memorial visibility columns are missing, and can be re-run safely. The website
   that is live now and every installed APK keep working, because the legacy RPCs keep their meaning.
4. **Website**: publish the deploy only after step 3. Until the v2 RPCs exist, the new candle panel
   fails closed (no panel, no extra candles), which is why the database goes first.
5. **Android**: run the mobile workflow for both editions. The step "Verify family candle
   public-consent UI is bundled (both editions)" checks the bundled script, its RPC names, the five
   languages (EN, DE, ES, FR, PT) and `?v=7`.

## Rollback

- Website or APK: republish the previous deploy / build. The database change can stay; the legacy
  API behaves as before.
- Turn off only the public projection immediately (visitors then see no public lights, fail closed):
  ```sql
  revoke execute on function public.public_star_candle_lights_v2(text, uuid) from anon, authenticated;
  ```
- Withdraw every public consent without touching lifetimes:
  `update public.star_family_candles set share_publicly = false;`
