# FR/PT localization (#116) — integration and release plan

This branch adds French and Portuguese to Sky’s Bridge. It was built from `main` at `ab8a238` and
has been **reconciled with the #115 candle-visibility commit**
`eac2b544afb4b33f72dcd1709fe3d73344d51c64` (branch `integration/candle-visibility-115`, whose
parent is also `ab8a238`). It is meant to be committed on top of that commit.

## What the reconciliation kept from #115 (unchanged)

* `supabase/migrations/20261213200000_family_star_candles_public_consent.sql` (byte-identical).
* `docs/family-candles-public-consent.md` (only the `?v=` number and language list updated).
* `supabase/tests/family_star_candles.stub.sql`, `family_star_candles.test.mjs`,
  `family_star_candles_public.test.mjs` (byte-identical).
* `js/family-candles.js`: all logic, the v2 RPCs, old-client compatibility (a candle lit privately
  with an older app stays private until relit) and the EN/DE/ES strings, byte-for-byte.
* `.github/workflows/mobile-build.yml`: the #115 bundle-check step, extended (see below).

Visibility rules as confirmed by Marco: the authorised family always sees new candles; showing a
candle publicly is a separate, unticked-by-default choice; signed-in visitors who are not family
see only anonymous opted-in lights (no names, roles, times or burn state); logged-out visitors see
only stars and names (the client makes no candle request for them).

## What #116 added on top

* `fr` / `pt` dictionaries in `js/family-candles.js` with exactly the EN key set, including the new
  `privateNote` key and the new `share` / `howText` copy. The old family-sharing checkbox text
  (“Permettre à ma famille…”, “Permitir que a minha família…”) and the placeholder keys
  `publicConsent` / `visibilityExplanation` were removed.
* `js/family-candles.js?v=7` on all five homepages (both sides had bumped to `v=6`; the merged file
  differs from both, so the cache key moved on).
* Tests: `supabase/tests/family_candles_ui.test.mjs` now runs the per-language family-panel and
  legacy-private checks for EN/DE/ES/FR/PT and checks the exact hint text;
  `scripts/test-localization.mjs` checks key parity, the approved copy, removal of obsolete text,
  the v2 RPC names and `?v=7` on all five homepages.
* `mobile-build.yml`: the #115 step also checks the FR/PT copy, the absence of the old FR/PT
  family-sharing text, and `?v=7` on all five homepages, in both editions.

## Release order (nothing here is applied to production)

1. Review the deploy preview of this branch. Note: until the v2 migration exists in the database the
   preview is pointed at, the new candle panel fails closed (no panel, no extra candles).
2. Follow `docs/family-candles-public-consent.md`: apply the migration to a **staging / branch
   database first**, run its checks, and test owner, accepted family, unrelated signed-in member and
   logged-out guest in all five languages.
3. Native review (FR, PT) of all new copy, and qualified legal review of `privacy-fr.html` /
   `privacy-pt.html`. The privacy pages in all five languages describe only Worldwide Candle
   Lighting candles, not family star candles or the optional public light; decide with legal review
   whether they must.
4. Run the **Skysbridge mobile builds** workflow for both editions; install both APKs and walk the
   checklist below.
5. Only then: production migration, merge, production deploy, submit `sitemap.xml`.

## Running the tests

```sh
node scripts/test-localization.mjs
python3 scripts/test-stamp-version.py
npm i --prefix /tmp/pgt @electric-sql/pglite jsdom
export PGLITE_PATH=/tmp/pgt/node_modules/@electric-sql/pglite/dist/index.js
export JSDOM_PATH=/tmp/pgt/node_modules/jsdom/lib/api.js
node supabase/tests/family_star_candles.test.mjs
FSC_LEGACY_ONLY=1 node supabase/tests/family_star_candles.test.mjs
node supabase/tests/family_star_candles_public.test.mjs
node supabase/tests/family_candles_ui.test.mjs
```

## FR/PT smoke checklist (web + both APKs)

* Browser in fr-CA / fr-BE / pt-PT / pt-BR opens the FR/PT homepage; a saved choice wins; invite,
  password-reset and confirmation links (hash/query) are never redirected.
* Selector order DE EN ES FR PT on every page, correct active state, deep link preserved on the
  homepage (`#stars`, `#community`).
* Sign-up, sign-in, password reset, validation errors, member area, family invitation accept,
  personal welcome with role title, memorial creation, memories/photos, community rooms, Christmas
  page (Christmas APK only), Worldwide Candle Lighting, help page country picker.
* Candles in every language: family sees a new candle without ticking anything; the public box is
  unticked; a legacy private candle shows the hint and only “relight”; a signed-in outsider sees
  only unlabeled lights; a logged-out guest sees no candle lights.
* Classic APK: no Christmas page/script on any page.
* 320 / 360 / 393 px: header, selector, candle panel and buttons do not overflow.

## Rollback

Website / APK: republish the previous deploy or build. Database rollback for #115 is described in
`docs/family-candles-public-consent.md`. The localization itself is static files only.
