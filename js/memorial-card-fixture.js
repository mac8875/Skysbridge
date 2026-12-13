/*
 * TEST FIXTURE ONLY — memorial-card-preview.html
 * Renders the redesigned memorial card with fictional data so the design can be
 * reviewed without any account. Relationship labels here are SIMULATED; the
 * production scripts never pass labelled candles (see the results summary).
 * This file never loads Supabase and never reads or writes any data.
 *
 * Burn-down review (sky-card-preview.html, or ?burn=1): a panel with SIMULATED time
 * since lighting (0 / 8 / 16 / 23 / 24 h and a slider). Hours are converted to the same
 * coarse steps the server sends for real candles (0…7, 3 h each); 24 h = burned out.
 * Options: &hours=0..24  &ages=mixed|same (mixed: candles of different ages).
 */
(() => {
  const query = new URLSearchParams(location.search);
  // Page-level defaults (e.g. sky-card-preview.html opens Sky with two candles); the URL wins.
  const defaults = document.documentElement.dataset;
  const params = { get: key => query.has(key) ? query.get(key) : (defaults["fixture" + key[0].toUpperCase() + key.slice(1)] ?? null) };
  const lang = ["en", "de", "es"].includes(params.get("lang")) ? params.get("lang") : "en";
  document.documentElement.lang = lang;
  const kind = ["memorial", "sky", "notice"].includes(params.get("kind")) ? params.get("kind") : "memorial";
  const role = ["owner", "family", "member", "guest"].includes(params.get("role")) ? params.get("role") : "owner";
  const state = ["standard", "birthday", "anniversary"].includes(params.get("state")) ? params.get("state") : "standard";
  const style = String(params.get("style") || "radiant").replace(/[^a-z0-9_]/g, "");
  const candleCount = Math.max(0, Math.min(6, Number.parseInt(params.get("candles") || "0", 10) || 0));
  if (params.get("full") === "1") document.documentElement.classList.add("fixture-full");
  const burnReview = params.get("burn") === "1" || query.has("hours");
  const startHours = Math.max(0, Math.min(24, Number.parseFloat(params.get("hours") || "0") || 0));
  const mixedAges = candleCount > 1 && params.get("ages") !== "same";
  // Simulated extra age per candle when "different ages" is on (hours older than the first).
  const AGE_OFFSETS = [0, 6, 13, 3, 18, 9];
  const stepFor = hours => Math.min(7, Math.floor(hours / 3));

  const T = {
    en: {
      banner: "Test fixture · simulated candles & labels · no real account",
      burnTitle: "Simulated time since lighting", burnHours: h => `${h} h`, burnSlider: "Hours since the candle was lit",
      burnAges: "Two candles of different ages", burnNote: "Real cards show the same coarse steps (about 3 hours), computed by the server. Fictional data only.",
      burnStep: (h, out) => out ? `${h} h · burned out` : `${h} h · step ${stepFor(h) + 1} of 8`,
      eyebrow: { standard: "A light remembered", birthday: "Remembering their birthday", anniversary: "Remembering today" },
      name: "Lina", dates: "14 March 2021 — 2 June 2021",
      story: "Our little Lina, you were with us for a spring and taught us a love that has no end.\n\nWe carry you in every quiet evening and every bright star.",
      relatives: ["Mama", "Papa", "Grandma", "Grandpa", "Aunt", "Brother"], close: "Close",
      changeStyle: "Change star style", chooseStyle: "Choose another star style", saveStyle: "Save star style",
      heart: "Heart", wings: "Wings", snow: "Snowfall", greet: "Choose a greeting", soundOff: "Turn sound off", soundOn: "Turn sound on",
      greetStatus: "Choose a greeting for this star",
      memEyebrow: "Words of remembrance", memHeading: "Memories",
      memIntro: "Memories and photos remain private to the star’s owner and accepted family members.",
      yourName: "Your name", yourMemory: "Your memory", save: "Save memory",
      memNotice: "Your memory is saved immediately and remains private to your family.",
      privateEyebrow: "The memories are private", privateText: "The remembrance behind this star is private and can only be viewed by the child’s family.",
      request: "Sign in to request family access",
      skyEyebrow: "A light remembered", skySubtitle: "His life was short. His light remains.", skyBorn: "Born on", skyDate: "9 February 2019",
      skyStory: "Sky was born on February 9, 2019. We had only a few months with him, but those months changed our lives forever.\n\nSky is the first star in A Sky Full of Stars.",
      footprints: "Sky’s footprints", footprintsAlt: "Sky’s two blue footprints, preserved on paper"
    },
    de: {
      banner: "Testseite · simulierte Kerzen & Namen · kein echtes Konto",
      burnTitle: "Simulierte Zeit seit dem Anzünden", burnHours: h => `${h} Std.`, burnSlider: "Stunden seit dem Anzünden",
      burnAges: "Zwei Kerzen unterschiedlichen Alters", burnNote: "Echte Karten zeigen dieselben groben Stufen (etwa 3 Stunden), berechnet vom Server. Nur erfundene Daten.",
      burnStep: (h, out) => out ? `${h} Std. · erloschen` : `${h} Std. · Stufe ${stepFor(h) + 1} von 8`,
      eyebrow: { standard: "Ein Licht, das bleibt", birthday: "Wir erinnern uns an den Geburtstag", anniversary: "Heute erinnern wir uns" },
      name: "Lina", dates: "14. März 2021 — 2. Juni 2021",
      story: "Unsere kleine Lina, du warst einen Frühling lang bei uns und hast uns eine Liebe geschenkt, die nicht endet.\n\nWir tragen dich in jedem stillen Abend und in jedem hellen Stern.",
      relatives: ["Mama", "Papa", "Oma", "Opa", "Tante", "Bruder"], close: "Schließen",
      changeStyle: "Sternform ändern", chooseStyle: "Andere Sternform wählen", saveStyle: "Sternform speichern",
      heart: "Herz", wings: "Flügel", snow: "Schneefall", greet: "Gruß auswählen", soundOff: "Ton ausschalten", soundOn: "Ton einschalten",
      greetStatus: "Wähle einen Gruß – nur für dich und deine Familie",
      memEyebrow: "Persönliche Worte", memHeading: "Erinnerungen",
      memIntro: "Erinnerungen und Fotos bleiben für die Sterninhaber und bestätigte Familienmitglieder privat.",
      yourName: "Dein Name", yourMemory: "Deine Erinnerung", save: "Erinnerung speichern",
      memNotice: "Deine Erinnerung wird sofort gespeichert und bleibt in deiner Familie.",
      privateEyebrow: "Die Erinnerungen sind privat", privateText: "Die Erinnerungen hinter diesem Stern sind privat und nur für die Familie des Kindes sichtbar.",
      request: "Anmelden, um Familienzugang anzufragen",
      skyEyebrow: "Ein Licht, das bleibt", skySubtitle: "Sein Leben war kurz. Sein Licht bleibt.", skyBorn: "Geboren am", skyDate: "9. Februar 2019",
      skyStory: "Sky kam am 9. Februar 2019 zur Welt. Wir hatten nur wenige Monate mit ihm, aber diese Monate haben unser Leben für immer verändert.\n\nSky ist der erste Stern im Himmel voller Sterne.",
      footprints: "Skys Fußabdrücke", footprintsAlt: "Skys zwei blaue Fußabdrücke auf Papier"
    },
    es: {
      banner: "Página de prueba · velas y nombres simulados · sin cuenta real",
      burnTitle: "Tiempo simulado desde que se encendió", burnHours: h => `${h} h`, burnSlider: "Horas desde que se encendió la vela",
      burnAges: "Dos velas de distinta antigüedad", burnNote: "Las tarjetas reales muestran los mismos pasos aproximados (unas 3 horas), calculados por el servidor. Solo datos ficticios.",
      burnStep: (h, out) => out ? `${h} h · consumida` : `${h} h · paso ${stepFor(h) + 1} de 8`,
      eyebrow: { standard: "Una luz recordada", birthday: "Recordando su cumpleaños", anniversary: "Hoy le recordamos" },
      name: "Lina", dates: "14 de marzo de 2021 — 2 de junio de 2021",
      story: "Nuestra pequeña Lina, estuviste con nosotros una primavera y nos enseñaste un amor que no termina.\n\nTe llevamos en cada tarde tranquila y en cada estrella brillante.",
      relatives: ["Mamá", "Papá", "Abuela", "Abuelo", "Tía", "Hermano"], close: "Cerrar",
      changeStyle: "Cambiar estilo de estrella", chooseStyle: "Elige otro estilo de estrella", saveStyle: "Guardar estilo",
      heart: "Corazón", wings: "Alas", snow: "Nevada", greet: "Elige un saludo", soundOff: "Desactivar sonido", soundOn: "Activar sonido",
      greetStatus: "Elige un saludo para esta estrella",
      memEyebrow: "Palabras de recuerdo", memHeading: "Recuerdos",
      memIntro: "Los recuerdos y las fotos son privados para quien creó la estrella y los familiares aceptados.",
      yourName: "Tu nombre", yourMemory: "Tu recuerdo", save: "Guardar recuerdo",
      memNotice: "Tu recuerdo se guarda al instante y permanece privado para tu familia.",
      privateEyebrow: "Los recuerdos son privados", privateText: "El recuerdo detrás de esta estrella es privado y solo puede verlo la familia del niño.",
      request: "Inicia sesión para solicitar acceso familiar",
      skyEyebrow: "Una luz recordada", skySubtitle: "Su vida fue breve. Su luz permanece.", skyBorn: "Nació el", skyDate: "9 de febrero de 2019",
      skyStory: "Sky nació el 9 de febrero de 2019. Solo pudimos estar con él unos pocos meses, pero esos meses cambiaron nuestras vidas para siempre.\n\nSky es la primera luz del cielo lleno de estrellas.",
      footprints: "Las huellas de Sky", footprintsAlt: "Las dos huellas azules de Sky, conservadas en papel"
    }
  }[lang];

  document.querySelector("#fixtureBanner").textContent = T.banner;
  document.querySelector(".modal-close").setAttribute("aria-label", T.close);

  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[c]);
  const paragraphs = text => text.split(/\n\s*\n/).map(p => `<p>${esc(p)}</p>`).join("");

  // Mirrors memorialSymbolMarkup() in js/app.js (unchanged star rendering).
  const allowedStyles = ["radiant","classic","guiding","halo","signature","comet","petal","north","morning","evening","heart","spark","christmas","snow","six_point","seven_point","eight_point","north_star","double_star","silver","amber","radiant_v2","classic_v2","guiding_v2","north_v2","heart_v2","spark_v2"];
  function starMarkup(requested) {
    const s = allowedStyles.includes(requested) ? requested : "radiant";
    const flat = ["radiant_v2","classic_v2","guiding_v2","north_v2","heart_v2","spark_v2","six_point","seven_point","eight_point","north_star","double_star","silver","amber","halo"].includes(s);
    const depth = flat ? "" : [1, 2, 3, 4, 5].map(layer => `<span class="memorial-star-depth star-${s}" style="--star-depth:${layer}px"></span>`).join("");
    return `<span class="memorial-star-volume" aria-hidden="true">${depth}<span class="memorial-star-shape star-${s}"></span></span>`;
  }

  const greetingControls = `<div class="memorial-greeting-controls"><div class="memorial-greeting-choices" role="group" aria-label="${esc(T.greet)}"><button type="button" class="memorial-love-button memorial-love-choice" data-greeting="heart"><span aria-hidden="true">♡</span>${esc(T.heart)}</button><button type="button" class="memorial-love-button memorial-love-choice" data-greeting="wings"><span aria-hidden="true">✦</span>${esc(T.wings)}</button><button type="button" class="memorial-love-button memorial-seasonal-choice" data-seasonal="snow" aria-label="${esc(T.snow)}" aria-pressed="false"><span aria-hidden="true">❄</span>${esc(T.snow)}</button></div><button type="button" class="memorial-greeting-sound-toggle is-enabled" data-greeting-sound-toggle aria-pressed="true" aria-label="${esc(T.soundOff)}" title="${esc(T.soundOff)}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 10v4h3l5 4V6l-5 4H4Z"></path><path class="memorial-sound-waves" d="M16 9a5 5 0 0 1 0 6M18.5 6.5a8.5 8.5 0 0 1 0 11"></path><path class="memorial-sound-muted" d="m16 9 5 6m0-6-5 6"></path></svg></button></div><p class="memorial-love-status" id="memorialLoveStatus" aria-live="polite">${esc(T.greetStatus)}</p>`;
  const effects = '<span class="memorial-greeting-effects" aria-hidden="true"><span class="memorial-love-orbit"><i>♡</i><i>♡</i><i>♡</i></span><span class="memorial-wing-orbit"><img src="assets/memorial-angel-wings.svg" alt=""></span></span>';
  const memoryForm = `<p class="memory-intro">${esc(T.memIntro)}</p><form class="form-grid memory-form" id="memoryForm" onsubmit="return false"><label>${esc(T.yourName)}<input type="text" name="author_name" required maxlength="80" autocomplete="name"></label><label>${esc(T.yourMemory)}<textarea name="message" required maxlength="800"></textarea></label><button class="button button-gold" type="submit">${esc(T.save)}</button><div class="notice" id="memoryStatus">${esc(T.memNotice)}</div></form>`;

  const canGreet = role === "owner" || role === "family";
  const canWrite = role === "owner" || role === "family";
  // SIMULATED candle participants (fixture only). The second candle opts out of
  // label sharing when ?optout=1, to show that its label is never rendered.
  const ageOf = (index, hours) => hours + (mixedAges ? AGE_OFFSETS[index % AGE_OFFSETS.length] : 0);
  const candles = T.relatives.slice(0, candleCount).map((label, index) => ({
    label, sharedWithFamily: !(params.get("optout") === "1" && index === 1),
    ...(burnReview ? { burn: stepFor(Math.min(23.99, ageOf(index, startHours))), out: ageOf(index, startHours) >= 24 } : {})
  }));
  if (state === "anniversary") candles.unshift({ kind: "annual" });

  const content = document.querySelector("#modalContent");
  const card = document.querySelector(".modal-card");

  if (kind === "notice" || role === "guest") {
    card.className = "modal-card star-access-card";
    content.innerHTML = `<p class="eyebrow">${esc(T.privateEyebrow)}</p><h2 id="modalTitle">${esc(kind === "sky" ? "Sky" : T.name)}</h2><p>${esc(T.privateText)}</p><button class="button button-gold family-access-request-button" type="button">${esc(T.request)}</button>`;
    window.SkysbridgeMemorialCard.enhance(card, { kind: "notice" });
    return;
  }

  card.className = "modal-card star-modal-card";
  if (kind === "sky") {
    content.innerHTML = `<article class="star-remembrance is-sky is-${state}"><header class="star-remembrance-header"><p class="eyebrow">${esc(T.skyEyebrow)}</p><span class="star-remembrance-symbol${canGreet ? " memorial-love-target" : ""}" aria-hidden="true"><img class="memorial-star-image" src="assets/memorial-star.svg?v=55" alt="">${canGreet ? effects : ""}</span><h2 id="modalTitle">Sky</h2><p class="star-remembrance-subtitle">${esc(T.skySubtitle)}</p><p class="memorial-detail-meta">${esc(T.skyBorn)} <time datetime="2019-02-09">${esc(T.skyDate)}</time></p>${canGreet ? greetingControls : ""}</header><figure class="sky-footprints"><div class="sky-footprints-image"><img src="assets/sky-footprints-original.jpg" width="864" height="1536" alt="${esc(T.footprintsAlt)}" decoding="async"></div><figcaption>${esc(T.footprints)}</figcaption></figure><div class="star-story-copy">${paragraphs(T.skyStory)}</div><div class="star-story-divider" aria-hidden="true"><span>✦</span></div><section class="memory-section" aria-labelledby="memoryHeading"><p class="eyebrow">${esc(T.memEyebrow)}</p><h3 id="memoryHeading">${esc(T.memHeading)}</h3>${memoryForm}</section></article>`;
  } else {
    content.innerHTML = `<article class="memorial-detail-card is-${state}"><p class="eyebrow">${esc(T.eyebrow[state])}</p><div class="memorial-detail-symbol${canGreet ? " memorial-love-target" : ""}">${starMarkup(style)}${canGreet ? effects : ""}</div><h2 id="modalTitle">${esc(T.name)}</h2>${role === "owner" ? `<details class="memorial-star-style-settings"><summary>${esc(T.changeStyle)}</summary><form onsubmit="return false"><fieldset class="star-picker"><legend>${esc(T.chooseStyle)}</legend></fieldset><button class="button button-gold" type="submit">${esc(T.saveStyle)}</button></form></details>` : ""}<p class="memorial-detail-meta">${esc(T.dates)}</p>${canGreet ? greetingControls : ""}<div class="star-story-divider" aria-hidden="true"><span>✦</span></div><div class="memorial-detail-story">${paragraphs(T.story)}</div><section class="memory-section" id="memorySection" aria-labelledby="memoryHeading"${canWrite ? "" : " hidden"}><p class="eyebrow">${esc(T.memEyebrow)}</p><h3 id="memoryHeading">${esc(T.memHeading)}</h3>${canWrite ? memoryForm : ""}</section></article>`;
  }

  window.SkysbridgeMemorialCard.enhance(card, {
    kind: kind === "sky" ? "sky" : "memorial",
    state,
    audience: role,
    candles
  });

  if (burnReview && candleCount > 0) setupBurnReview();

  function setupBurnReview() {
    const api = window.SkysbridgeMemorialCard;
    const items = () => Array.from(document.querySelectorAll(".sb-mc-ledge .sb-candle-item")).slice(state === "anniversary" ? 1 : 0);
    let hours = startHours;
    let mixed = mixedAges;
    const panel = document.createElement("section");
    panel.className = "fixture-burn";
    panel.setAttribute("aria-label", T.burnTitle);
    const presets = [0, 8, 16, 23, 24];
    panel.innerHTML = `<div class="fixture-burn__head"><span class="fixture-burn__title">${esc(T.burnTitle)}</span><output class="fixture-burn__out" id="fixtureBurnOut" aria-live="polite"></output></div>`
      + `<div class="fixture-burn__presets" role="group" aria-label="${esc(T.burnTitle)}">${presets.map(h => `<button type="button" data-hours="${h}">${esc(T.burnHours(h))}</button>`).join("")}</div>`
      + `<input class="fixture-burn__slider" type="range" min="0" max="24" step="1" value="${Math.round(hours)}" aria-label="${esc(T.burnSlider)}">`
      + (candleCount > 1 ? `<label class="fixture-burn__ages"><input type="checkbox"${mixed ? " checked" : ""}> ${esc(T.burnAges)}</label>` : "")
      + `<p class="fixture-burn__note">${esc(T.burnNote)}</p>`;
    const banner = document.querySelector("#fixtureBanner");
    panel.append(banner);
    document.body.append(panel);
    const out = panel.querySelector("output");
    const slider = panel.querySelector("input[type=range]");
    const update = () => {
      items().forEach((item, index) => {
        const age = ageOf2(index);
        const gone = age >= 24;
        api.setBurn(item, stepFor(Math.min(23.99, age)), gone);
        item.classList.toggle("is-gone", gone);
      });
      out.textContent = T.burnStep(hours, hours >= 24);
      slider.value = String(hours);
      slider.setAttribute("aria-valuetext", T.burnStep(hours, hours >= 24));
      panel.querySelectorAll("[data-hours]").forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.hours) === hours)));
      const url = new URL(location.href);
      url.searchParams.set("hours", String(hours));
      if (candleCount > 1) url.searchParams.set("ages", mixed ? "mixed" : "same");
      history.replaceState(null, "", url);
    };
    const ageOf2 = index => hours + (mixed ? AGE_OFFSETS[index % AGE_OFFSETS.length] : 0);
    panel.querySelectorAll("[data-hours]").forEach(b => b.addEventListener("click", () => { hours = Number(b.dataset.hours); update(); }));
    slider.addEventListener("input", () => { hours = Number(slider.value); update(); });
    panel.querySelector(".fixture-burn__ages input")?.addEventListener("change", event => { mixed = event.target.checked; update(); });
    const fit = () => document.documentElement.style.setProperty("--fixture-panel", `${panel.offsetHeight}px`);
    fit();
    window.addEventListener("resize", fit);
    document.documentElement.classList.add("fixture-has-burn");
    update();
  }

  // Minimal greeting feedback so the moved controls can be exercised in the fixture.
  const target = content.querySelector(".memorial-love-target");
  content.querySelectorAll(".memorial-love-choice").forEach(button => button.addEventListener("click", () => {
    if (!target) return;
    target.classList.remove("is-sending-love", "is-sending-wings");
    void target.offsetWidth;
    target.classList.add(button.dataset.greeting === "wings" ? "is-sending-wings" : "is-sending-love");
  }));
})();
