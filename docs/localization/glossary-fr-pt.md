# Sky’s Bridge — French and Portuguese style guide and glossary

Status: machine-assisted draft, written for Sky’s Bridge by an AI agent. **Not certified.** Every FR and PT
string still needs review by a native speaker, and every legal or clinical text needs review by a qualified
person, before release (see `coverage-inventory.md`).

## Locales

| Code | Name shown in selector | Basis | Intl locale |
|------|------------------------|-------|-------------|
| `fr` | Français | International neutral French: natural in France, Québec, Belgium, Switzerland and francophone Africa. No France-only slang, no Québec-only idioms, no Belgian/Swiss numerals (use *soixante-dix*, *quatre-vingt-dix* only where unavoidable; prefer digits). | `fr` |
| `pt` | Português | Brazilian Portuguese as the base, avoiding region-specific vocabulary where a neutral option exists, so that it reads naturally in Portugal, Angola, Mozambique and other Lusophone regions. | `pt` |

No flags anywhere. The selector shows the compact codes `DE EN ES FR PT`; each link carries the language’s
own name (`Deutsch`, `English`, `Español`, `Français`, `Português`) as its accessible name and tooltip, and
`lang`/`hreflang` attributes.

## Tone

* Gentle, warm, unhurried, dignified. These are bereaved parents and families. Never cheerful marketing
  tone, never clinical coldness, never euphemisms that sound like greeting cards.
* Translate meaning and feeling, not words. Re-read every sentence aloud: if it sounds translated, rewrite.
* Do not translate anything a user typed (names, stories, messages, titles they chose).
* Keep the brand names `Sky’s Bridge` / `Skysbridge` and the child’s name `Sky` unchanged.
* Keep typographic apostrophes as in the source (’).

### French

* Address the reader as **vous** (respectful, universal across regions). Use inclusive but readable
  forms: prefer epicene wording (« les personnes », « votre famille », « chaque parent ») over
  « parent·e·s ». Do not use point médian.
* French typography: non-breaking space before `: ; ! ?` and inside « guillemets ». Use ` ` (or
  `&nbsp;` in HTML) — a regular space is acceptable in JS strings if NBSP would be awkward, but be consistent
  within a file.
* Avoid: « mail » (use « courriel » or « adresse e-mail »; « e-mail » is understood everywhere), « portable »
  for phone (use « téléphone »), « week-end » in Québec contexts is fine. Use « connexion »,
  « se connecter », « créer un compte », « mot de passe ».

### Portuguese

* Address the reader as **você** sparingly; prefer impersonal or imperative-free constructions when
  natural (« Crie a sua conta » is natural in both PT-BR and PT-PT thanks to the possessive with article —
  use **“a sua / o seu”** with the article, which is correct in Brazil and the norm in Portugal).
* Avoid Brazil-only or Portugal-only vocabulary when a shared term exists:
  * « celular » / « telemóvel » → « telefone »
  * « tela » / « ecrã » → « página », « visualização »
  * « cadastrar » / « registar » → « criar conta »
  * « usuário » / « utilizador » → « pessoa », « membro », « conta »
  * « arquivo » / « ficheiro » → « arquivo » is understood in PT but prefer « foto » / « imagem » when
    the file is an image; for the generic file picker use « arquivo ».
  * « time » / « equipa » → « equipe » is BR; prefer « nós », « a Sky’s Bridge ».
* Use gender-inclusive phrasing where natural (« cada família », « as pessoas »).

## Core glossary

| EN | DE | FR | PT |
|----|----|----|----|
| Sky’s Bridge | Sky’s Bridge | Sky’s Bridge | Sky’s Bridge |
| star / memorial star | Stern / Erinnerungsstern | étoile / étoile du souvenir | estrela / estrela de memória |
| A sky full of stars | Ein Himmel voller Sterne | Un ciel rempli d’étoiles | Um céu cheio de estrelas |
| memorial | Gedenkseite | hommage / page de souvenir | homenagem / página de memória |
| remembrance | Erinnerung | souvenir | lembrança / memória |
| memory (posted entry) | Erinnerung | souvenir | lembrança |
| candle | Kerze | bougie | vela |
| light a candle | eine Kerze anzünden | allumer une bougie | acender uma vela |
| burns down, goes out after 24 hours | brennt herunter, erlischt nach 24 Stunden | se consume lentement et s’éteint au bout de 24 heures | consome-se lentamente e apaga-se após 24 horas |
| family member | Familienmitglied | membre de la famille | familiar |
| family access | Familienzugang | accès familial | acesso familiar |
| invite | einladen | inviter | convidar |
| invitation | Einladung | invitation | convite |
| owner (of a star) | Besitzer | responsable de l’étoile | responsável pela estrela |
| sign in | Anmelden | Se connecter | Entrar |
| sign out | Abmelden | Se déconnecter | Sair |
| create account | Konto erstellen | Créer un compte | Criar conta |
| member area | Mitgliederbereich | espace membre | área de membros |
| password | Passwort | mot de passe | senha |
| email | E-Mail | adresse e-mail | e-mail |
| private | privat | privé | privado |
| public | öffentlich | public | público |
| community | Gemeinschaft | communauté | comunidade |
| room (community room) | Raum | espace | espaço |
| child loss | Kindsverlust | perte d’un enfant | perda de um filho |
| pregnancy loss / stillbirth | Fehlgeburt / Totgeburt | perte de grossesse / mort in utero | perda gestacional / natimorto |
| star child (DE: Sternenkind) | Sternenkind | enfant parti trop tôt (also « enfant étoile ») | filho que partiu cedo (also « bebê/bebé estrela » is regional — avoid) |
| bereaved parents | verwaiste Eltern | parents endeuillés | pais enlutados |
| grief | Trauer | deuil | luto |
| Professional help | Professionelle Hilfe | Aide professionnelle | Ajuda profissional |
| How it works | So funktioniert es | Comment ça fonctionne | Como funciona |
| Sky’s story | Skys Geschichte | L’histoire de Sky | A história de Sky |
| Community guidelines | Gemeinschaftsrichtlinien | Règles de la communauté | Diretrizes da comunidade |
| Privacy | Datenschutz | Confidentialité | Privacidade |
| Worldwide Candle Lighting | Weltweites Kerzenleuchten | Allumage mondial des bougies | Acendimento Mundial de Velas |
| wave of light | Lichterwelle | vague de lumière | onda de luz |
| Christmas in the Stars | Weihnachten im Sternenhimmel | Noël parmi les étoiles | Natal entre as estrelas |
| Forever loved. Forever remembered. | Für immer geliebt. Für immer unvergessen. | Aimé pour toujours. À jamais dans nos cœurs. | Amado para sempre. Para sempre lembrado. |
| Home | Startseite | Accueil | Início |

## Family role labels (personal greeting titles)

These are terms of endearment that a family member sees in a personal welcome
(“Welcome, Grandma”). Use the warm, everyday form, not the formal one.

| key | EN | FR | PT |
|-----|----|----|----|
| mother | Mom | Maman | Mãe |
| father | Dad | Papa | Pai |
| grandmother | Grandma | Mamie | Avó |
| grandfather | Grandpa | Papi | Avô |
| greatgrandmother | Great-Grandma | Arrière-grand-mère | Bisavó |
| greatgrandfather | Great-Grandpa | Arrière-grand-père | Bisavô |
| sister | Sister | Sœur | Irmã |
| brother | Brother | Frère | Irmão |
| aunt | Aunt | Tata / Tante → use « Tante » (Tata is France/Belgium-colloquial) | Tia |
| uncle | Uncle | Tonton / Oncle → use « Oncle » | Tio |
| godmother | Godmother | Marraine | Madrinha |
| godfather | Godfather | Parrain | Padrinho |
| cousin (f/m) | Cousin | Cousine / Cousin | Prima / Primo |

PT note: « Vovó / Vovô » are Brazil-only; « Avó / Avô » are understood and natural everywhere.
FR note: « Mamie / Papi » are used across France, Belgium, Switzerland and Québec (Québec also says
« Grand-maman / Grand-papa »); reviewers may prefer regional variants.

## #115 candle visibility copy (in `js/family-candles.js` since reconciliation with `eac2b54`)

Keys: `share` (checkbox), `howText` (explanation), `privateNote` (hint for a candle lit privately with
an older app version). FR `privateNote` avoids the point médian by using « n’est visible que par vous ».

| | Checkbox | Explanation |
|---|---|---|
| EN | Show my candle publicly too. | Your candle slowly burns down and goes out after 24 hours. Your family can see your light. If you wish, you can also share it publicly. |
| DE | Meine Kerze auch öffentlich zeigen. | Deine Kerze brennt langsam herunter und erlischt nach 24 Stunden. Deine Familie kann dein Licht sehen. Wenn du möchtest, kannst du es auch öffentlich zeigen. |
| ES | Mostrar también mi vela públicamente. | Tu vela se consume lentamente y se apaga al cabo de 24 horas. Tu familia puede ver tu luz. Si lo deseas, también puedes compartirla públicamente. |
| FR | Montrer aussi ma bougie publiquement. | Votre bougie se consume lentement et s’éteint au bout de 24 heures. Votre famille peut voir votre lumière. Si vous le souhaitez, vous pouvez aussi la montrer publiquement. |
| PT | Mostrar também a minha vela publicamente. | A sua vela vai se consumindo lentamente e apaga-se após 24 horas. A sua família pode ver a sua luz. Se quiser, também pode mostrá-la publicamente. |

| | Legacy-private hint (`privateNote`) |
|---|---|
| EN | Only you can see this candle. Relight it to let your family see your light. |
| DE | Nur du siehst diese Kerze. Zünde sie neu an, damit deine Familie dein Licht sehen kann. |
| ES | Solo tú ves esta vela. Vuelve a encenderla para que tu familia pueda ver tu luz. |
| FR | Cette bougie n’est visible que par vous. Rallumez-la pour que votre famille puisse voir votre lumière. |
| PT | Só você vê esta vela. Acenda-a de novo para que a sua família possa ver a sua luz. |

## URLs

| Page | EN | DE | ES | FR | PT |
|---|---|---|---|---|---|
| Home | `/` (`index.html`) | `index-de.html` | `index-es.html` | `index-fr.html` | `index-pt.html` |
| How it works | `how-it-works.html` | `how-it-works-de.html` | `how-it-works-es.html` | `how-it-works-fr.html` | `how-it-works-pt.html` |
| Sky’s story | `skys-story.html` | `skys-story-de.html` | `skys-story-es.html` | `skys-story-fr.html` | `skys-story-pt.html` |
| Child loss | `child-loss-memorial.html` | `sternenkind-kindsverlust.html` | `child-loss-memorial-es.html` | `child-loss-memorial-fr.html` | `child-loss-memorial-pt.html` |
| Community guidelines | `community-guidelines.html` | `-de` | `-es` | `-fr` | `-pt` |
| Privacy | `privacy.html` | `-de` | `-es` | `-fr` | `-pt` |
| Professional help | `professional-help.html` | `-de` | `-es` | `-fr` | `-pt` |
| Worldwide Candle Lighting | `worldwide-candle-lighting.html` | `-de` | `-es` | `-fr` | `-pt` |
| Christmas (noindex) | `christmas.html?lang=xx` | | | | |
