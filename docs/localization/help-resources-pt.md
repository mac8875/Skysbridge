# professional-help-pt.html: new resources (checked 2026-12-13)

Each URL was checked with `curl -sSL -o /dev/null -w '%{http_code} %{url_effective}' --max-time 20`. The page text was then fetched and grepped for the claims and phone numbers used on the card. All 11 cards carry `data-verification="url-checked-2026-12-13"`. None needed `unreachable-from-build`.

## Brazil (`#help-brazil`)

| Organisation | URL | HTTP | What the fetched page confirmed |
|---|---|---|---|
| CVV — Centro de Valorização da Vida | https://cvv.org.br/ | 200 | "LIGUE 188"; free calls, 24 hours, all of Brazil; telephone, chat, e-mail and some in-person locations; confidential ("sigiloso/sigilosa"). The **188** number comes from this page. |
| Ministério da Saúde — CAPS | https://www.gov.br/saude/pt-br/composicao/saes/desmad/raps/caps | 200 | Title "Centros de Atenção Psicossocial — Ministério da Saúde"; free through the SUS; "apoio psicológico e terapias ... individuais e em grupo"; direct walk-in ("porta aberta"). The URL suggested in the brief (`.../saes/raps/caps`) returned 404. |
| Instituto do Luto Parental | https://institutodolutoparental.org/ | 200 | Covers gestational, perinatal, neonatal and infant loss (/quem-somos/). /rodasdeapoioaoluto/ says "As rodas são gratuitas e realizadas online". The site menu lists "Apoio Psicoterapêutico" and "Grupos de Partilha no WhatsApp". The `.com.br` domains do not resolve. |
| Amada Helena (ONG) | https://amada-helena.org/ | 200 | "Para pais enlutados, familiares e profissionais de saúde"; /sobre/: "organização sem fins lucrativos fundada em junho de 2013 ... cuidado e orientação a pais e mães enlutados"; free booklets ("acesso gratuito"); campaigns for rights and public policy. Warning: **amadahelena.org (no hyphen) is an unrelated, parked or spam site.** Do not use it. |
| Rede API — Apoio a Perdas (Ir)reparáveis | https://redeapi.org.br/ | 200 | Began as meetings of couples who had lost children in Belo Horizonte/MG; now a national and international support network for bereaved people, with a meetings calendar. |

## Portugal (`#help-portugal`)

| Organisation | URL | HTTP | What the fetched page confirmed |
|---|---|---|---|
| SNS 24 — Aconselhamento psicológico | https://www.sns24.gov.pt/pt/servico/aconselhamento-psicologico-no-sns-24/ (redirected from /guia/...) | 200 | "808242424 ... selecionar a opção 4"; "24 horas por dia, 7 dias por semana"; calls are answered by "psicólogos clínicos". The home page also shows "Linha 808 24 24 24". The page does not say the call is free, so the card makes no claim about cost. |
| SOS Voz Amiga | https://www.sosvozamiga.org/ | 200 | "213 544 545* ... Diariamente das 15h30 às 00h30 (*rede fixa)" and "em anonimato". Only the landline number is shown on the card. The mobile numbers 912 802 669, 963 524 660 and 930 712 500 are also on the page but were left out. |
| Acreditar | https://acreditar.org.pt/oquefazemos/apoio-luto/ | 200 | "Grupo aberto de pais em luto, de periodicidade mensal; Apoio psicológico – consulta de apoio ao luto para pais e irmãos; Apoio social; Clínica jurídica". Described on the site as an association of parents of children with cancer. The card says "doença oncológica" so it works for both BR ("câncer") and PT ("cancro"). |
| Associação Portuguesa do Luto Perinatal (APLP) | https://www.aplp.pt/ | 200 | Body text reads "Associação Portuguesa do Luto Perinatal". Offers "Grupos terapêuticos ... espaços seguros de partilha, escuta e apoio mútuo para quem vive o luto perinatal", plus resources and events. The page title has a typo ("Associão"). The guessed URL /grupos-terapeuticos returned 404 (the real path is /grupos-teraputicos), so the card links to the home page. |
| Associação Pais Coragem | https://paiscoragem.pt/ | 200 | Non-profit; supports gestational, neonatal and parental grief; "Reuniões mensais facilitadas por profissionais especializados em luto"; "grupos de partilha (WhatsApp e telefone)". |
| InLuto — Associação Portuguesa de Cuidados Integrados no Luto | https://inluto.pt/ | 200 | "entidade de natureza científica, sem fins lucrativos, criada em 2021 por profissionais de saúde"; the site menu lists Consulta, Grupo Terapêutico and Intervenção em Crise. Costs are not stated, so the card tells readers to confirm them. |

## Checked and omitted

| Candidate | Result | Reason |
|---|---|---|
| amadahelena.org / amadahelena.com.br | 200 parked page / DNS failure | Wrong domain. The real site is amada-helena.org (included). |
| Instituto Entrelaços (institutoentrelacos.org, .org.br) | DNS failure | Official domain could not be found or verified. |
| Do Luto à Luta (dolutoalutaapoioaperdagestacional.wordpress.com) | 200 | Latest post dated 2021-10-31, so it looks inactive. |
| "Rede Nacional de Luto Gestacional e Neonatal" | not found | No official site identified. |
| ANCP — Academia Nacional de Cuidados Paliativos (paliativo.org.br) | 200 | Professional body. Its "onde encontrar" directory shows placeholder data ("Centro Médico XPTO"). Not reliable. (No "Associação Brasileira de Cuidados Paliativos" site was found.) |
| APCP — Associação Portuguesa de Cuidados Paliativos (apcp.com.pt) | 200 | Only the page title could be checked (JavaScript-only site). It is a professional body and offers no direct support for bereaved parents. |
| Mães d'Água, Laços de Luto, Anjos Amigos (guessed .pt domains) | DNS failure | Could not verify that they exist. |
| SNS 24 / 1411 suicide-prevention line | guide URL 404 | Not confirmed on an official page I fetched. Left out (no numbers that were not verified). |
| Ministério da Saúde home page | 200 | Replaced by the more specific CAPS page. |
