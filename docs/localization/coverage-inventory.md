# FR/PT translation coverage inventory (#116)

Compiled 13 December 2026. **Status of every FR/PT string: machine-assisted draft, not certified.** A native
French and a native Portuguese reviewer must read all of it before release; privacy text needs qualified
legal review. Nothing here claims certification.

Automated check: `node scripts/test-localization.mjs` (1,658 checks: lang, canonical, reciprocal hreflang,
selector order/links/active state, localized title/description/JSON-LD, FR/PT pages not linking to English
pages, sitemap, locale detection, script syntax, fr/pt dictionaries present, role labels, #115 candle key parity and approved copy in all five languages, help
sections, mobile build wiring).

## Pages (indexable, real URLs)

| Cluster | FR | PT | Notes |
|---|---|---|---|
| Home (public + signed-in shell) | `index-fr.html` | `index-pt.html` | loads `js/app-fr.js` / `js/app-pt.js` |
| How it works / FAQ | `how-it-works-fr.html` | `how-it-works-pt.html` | |
| Sky’s story | `skys-story-fr.html` | `skys-story-pt.html` | |
| Child-loss memorial | `child-loss-memorial-fr.html` | `child-loss-memorial-pt.html` | |
| Community guidelines | `community-guidelines-fr.html` | `community-guidelines-pt.html` | |
| Privacy | `privacy-fr.html` | `privacy-pt.html` | **legal review required** (GDPR / LGPD / nLPD terminology) |
| Professional help | `professional-help-fr.html` | `professional-help-pt.html` | new country sections, see below |
| Worldwide Candle Lighting | `worldwide-candle-lighting-fr.html` | `worldwide-candle-lighting-pt.html` | |
| Christmas (noindex) | `christmas.html?lang=fr` | `christmas.html?lang=pt` | Christmas APK + web only; removed from Classic APK by CI |

EN/DE/ES pages changed only by: FR/PT selector links, FR/PT hreflang alternates, WebSite JSON-LD language
list, and script cache-busting versions.

## Scripts

| File | Coverage |
|---|---|
| `js/app-fr.js`, `js/app-pt.js` | full forks of `js/app.js`: sign-up/in, password reset, validation and Supabase error mapping, account/name settings, memorial creation, star cards and modals, memories/photos, greetings, family invitations/requests/access, community rooms, admin moderation, pager words, Intl locale |
| `js/language-switch.js` | subpage navigation, memory-photo texts, home link |
| `js/site-language.js` | `fr`, `pt` detection (any regional variant: fr-CA, fr-BE, fr-CH, pt-PT, pt-BR …) and persistence |
| `js/family-welcome.js` | 39 role labels, personal welcomes (one/several stars), settings labels |
| `js/family-candles.js` | candle controls, 24-hour explanation, errors; #115 public-consent checkbox, explanation and legacy-private hint (FR/PT translated; same keys as EN) |
| `js/memorial-card.js`, `js/sky-map.js`, `js/platform-ui.js`, `js/localized-file-picker.js`, `js/map-fullscreen.js`, `js/app-intro.js`, `js/web-first-visit.js`, `js/admin-room-post-delete-v48.js` | all strings |
| `js/christmas-special.js`, `christmas.html` | all strings, FR/PT switch buttons |
| `js/worldwide-candle-lighting.js` | all strings, page maps, number/date formats; country names via `Intl.DisplayNames` |
| `js/professional-help-country.js` | FR/BE/CH/CA defaults on FR, BR/PT on PT; on every page, countries whose listings exist only in another language are offered with a link there |
| `scripts/stamp-version.py` | FR/PT version labels |

Modules with no user-facing strings (unchanged): `greeting-sounds.js`, `sky-remembrance.js`,
`community-rooms-nav.js` (labels from HTML), `sky-3d.js`.

## Not translated / not covered — disclosed

| Item | Reason |
|---|---|
| **Transactional emails** (`netlify/functions/review-request.js`, `notify-request.js`, `notify-room-message.js`) | English-only today for every language. Localizing needs a stored per-user language (schema change), which is out of scope (no production DB changes). |
| **Supabase Auth emails** (confirmation, password reset) | Configured in the Supabase dashboard, not in this repository. Sign-up sets no `emailRedirectTo` in any language, so confirmation returns to the default site URL. Password reset already returns to the FR/PT page. |
| **Terms of use page, accessibility statement** | Do not exist in any language today; none were invented. |
| **Wordmark SVG tagline** “BUILDING BRIDGES THROUGH GRIEF” | Only EN and ES artwork exists; DE also shows the English one. FR/PT artwork is a design decision. |
| “WORLDWIDE CANDLE LIGHTING · 2026” eyebrow | Hardcoded English in every language (international event name); unchanged. |
| `js/admin-star-delete.js` | English-only for every language (admin tool). |
| User-authored content | Intentionally never translated. |
| Database-provided system text | The 9 known community-room names/descriptions are mapped (as ES does). Sky’s own story is rendered from the translated script, not the English database copy (as ES/DE do). Other DB text shows as stored. |
| Fallback values written to the DB (“Membre de Skysbridge”, “Membro da Skysbridge”, rejection reason) | Same pattern as ES; stored in the language of the person acting. |
| Francophone Africa, Angola, Mozambique, Cabo Verde etc. help sections | No resources could be verified from the build environment; none were added. |
| Signed-in flows end-to-end | Not exercised against Supabase (no test accounts; production DB must not be mutated). Verified by code review, syntax checks and logged-out rendering only. |
| Android APKs | Wiring updated and tested statically; the APKs themselves are built by the GitHub Actions workflow, not in this environment. |
| #115 candle visibility | Reconciled with `integration/candle-visibility-115` @ `eac2b54`; #115 logic, migration, tests and EN/DE/ES copy kept verbatim. Signed-in owner/family/outsider flows verified only with jsdom + PGlite fakes, not against a real Supabase database. The v2 migration is not applied to production by this work. |

## Help resources added

Verification logs: `help-resources-fr.md`, `help-resources-pt.md` (URL, HTTP status, what the page states).
Phone numbers appear only where the fetched official page states them. Every new card carries
`data-verification="url-checked-2026-12-13"`.

* France 10, Belgium 4, Canada/Québec 6, French-speaking Switzerland 2, Brazil 5, Portugal 6.
* Omitted because unreachable/blocked or unverifiable: SPAMA, Suicide Action Montréal, Apprivoiser l’Absence,
  Deuil-Jeunesse, Parents orphelins, Jeunesse J’écoute, Instituto Entrelaços, Mães d’Água, Laços de Luto,
  Rede Nacional de Luto Gestacional e Neonatal, Portugal 1411 line.
* **Warning:** `amiscompatissants.org` (often cited for Les Amis Compatissants du Québec) now hosts an
  unrelated gambling site. It is not linked anywhere.

## Points flagged for native review (selection)

FR: « vous » in the child’s voice for family welcomes (DE/ES use du/tú), « Allumage mondial des bougies »
(no established French name for the event), role labels « Mamounette », « Papounet », « Mémé », « Pépé »,
« Belle-sœur / Beau-frère » for step-siblings (ambiguous with in-laws), « mort in utero », « deuil périnatal »,
« Relecture humaine », « responsable de l’étoile » for owner.

PT: Brazilian -ndo forms (« Carregando… »), « gêmea » (PT-PT « gémea »), « Contato », « senha », « Salvar »,
« Excluir », « Amo você », « Irmã/Irmão de coração » for step-siblings, « Mãe/Pai de acolhimento », « Espaço
para pais » (pais = fathers/parents), feminine « a Skysbridge », « Versão do app ».

Legal (privacy FR/PT): GDPR right names (rectification/effacement/limitation; retificação/apagamento vs LGPD
correção/eliminação/bloqueio), « responsável pela estrela » vs « responsável pelo tratamento ».

## Pre-existing issues noticed (not changed)

* Help pages: “BAT — Bundesarbeitsgemeinschaft Trauerbegleitung” and “Familientrauerbegleitung.ch” headings
  overflow at 360 px in every language.
* `js/app.js` (and forks): the admin list of pending memories references `memorialNames`, which is not defined
  there; it would throw for a memory without `star_slug`.
* `supabase/tests/*.test.mjs` need `@electric-sql/pglite` / `playwright-core`, which are not in `package.json`.
* Language links are 22 px wide on phones ≤ 420 px (existing design, below the 24 px WCAG 2.2 target size).
