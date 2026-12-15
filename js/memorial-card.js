/*
 * Sky's Bridge — shared memorial detail card (website).
 *
 * One responsive template for every personal star card: Sky's card (showStar),
 * all approved / private / family memorial cards (openApprovedMemorial) and the
 * name-only private-star notice. The language scripts (app.js, app-de-v41.js,
 * app-es.js) keep rendering their existing markup and handlers; this module only
 * re-arranges those nodes into the redesigned layout and adds decorative layers.
 *
 * Truthfulness rules for candles:
 *  - Real callers only pass candles that the existing data model actually knows
 *    about (today: the annual remembrance candle on the date of passing).
 *  - Relationship labels are rendered only when the viewer is the owner or an
 *    accepted family member AND the candle explicitly carries
 *    `sharedWithFamily: true`. No counts, times, history or empty placeholders
 *    are ever rendered.
 *  - The native apps (Capacitor bundle of these same files) use the same card.
 */
(() => {
  const STRINGS = {
    en: {
      candles: "Candles",
      candle: "Candle",
      yours: "Your candle",
      annual: "A remembrance candle is lit on this anniversary",
      from: label => `Candle from ${label}`,
      ledge: "Natural stone ledge"
    },
    de: {
      candles: "Kerzen",
      candle: "Kerze",
      yours: "Deine Kerze",
      annual: "Zum Jahrestag brennt eine Erinnerungskerze",
      from: label => `Kerze von ${label}`,
      ledge: "Natürlicher Steinsims"
    },
    es: {
      candles: "Velas",
      candle: "Vela",
      yours: "Tu vela",
      annual: "En este aniversario arde una vela de recuerdo",
      from: label => `Vela de ${label}`,
      ledge: "Repisa de piedra natural"
    },
    fr: {
      candles: "Bougies",
      candle: "Bougie",
      yours: "Votre bougie",
      annual: "Une bougie du souvenir brûle en ce jour anniversaire",
      from: label => `Bougie de ${label}`,
      ledge: "Rebord en pierre naturelle"
    },
    pt: {
      candles: "Velas",
      candle: "Vela",
      yours: "A sua vela",
      annual: "Neste aniversário, uma vela de memória está acesa",
      from: label => `Vela de ${label}`,
      ledge: "Parapeito de pedra natural"
    }
  };

  const LABEL_AUDIENCES = new Set(["owner", "family"]);
  const MAX_VISIBLE_CANDLES = 8;
  let openSeq = 0;

  function language() {
    const lang = String(document.documentElement.lang || "en").slice(0, 2).toLowerCase();
    return STRINGS[lang] ? lang : "en";
  }

  function isEnabled() {
    // Website and native apps (Android standard/Classic, iOS) share this card and its family candles.
    return !document.documentElement.hasAttribute("data-memorial-card-legacy");
  }

  function el(tag, className, attrs = {}) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
    return node;
  }

  function cleanLabel(value) {
    return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, 24);
  }

  // Layered photographic candle (all derived from the same studio photo):
  //  glass = the empty clear glass, fixed in size and position;
  //  wax   = the ivory wax body with its surface and wick, which sinks inside the glass;
  //  flame = the flame light (photo minus empty glass), moving down with the wax.
  // Each layer is a true-alpha image (no black backdrop, no blend modes needed).
  const IMG = name => ({
    src: `assets/memorial-card/candle-${name}-a-237.webp`,
    srcset: `assets/memorial-card/candle-${name}-a-237.webp 237w, assets/memorial-card/candle-${name}-a-474.webp 474w`
  });
  const BURN_STEPS = 8; // the server reports burn progress only in these coarse steps (≈3 h each)

  /** Remaining wax (1 = full glass, 0.06 = tiny remnant) for a coarse burn step 0…7. */
  function waxLevel(step) {
    const n = Number(step);
    if (!Number.isFinite(n)) return 1;
    const s = Math.max(0, Math.min(BURN_STEPS - 1, Math.round(n)));
    return Math.round((1 - s * (0.94 / (BURN_STEPS - 1))) * 1000) / 1000;
  }

  function layer(name, className) {
    const { src, srcset } = IMG(name);
    return el("img", className, {
      src, srcset, sizes: "(min-width:600px) 124px, 112px",
      width: "237", height: "316", alt: "", decoding: "async", draggable: "false"
    });
  }

  const CANDLE_MASK = "assets/memorial-card/candle-clip.png";
  const retryImageURL = path => path + "?retry=" + Math.floor(Date.now() / 1000);
  let candleMaskReady;

  function loadCandleLayer(img) {
    return img.decode().catch(() => {
      // Retry with the smaller copy and a new URL so a cached error does not block it.
      const fallback = img.getAttribute("src");
      img.removeAttribute("srcset");
      img.src = retryImageURL(fallback);
      return img.decode();
    });
  }

  function loadCandleMask() {
    if (!candleMaskReady) {
      const mask = new Image();
      mask.src = CANDLE_MASK;
      candleMaskReady = loadCandleLayer(mask).then(() => mask.src).catch(error => {
        candleMaskReady = null;
        throw error;
      });
    }
    return candleMaskReady;
  }

  function buildCandle(candle, index, strings, audience) {
    const showLabel = Boolean(
      LABEL_AUDIENCES.has(audience) &&
      candle?.sharedWithFamily === true &&
      cleanLabel(candle.label)
    );
    const label = showLabel ? cleanLabel(candle.label) : "";
    const item = el("li", "sb-candle-item");
    item.style.setProperty("--sb-candle-i", String(index));
    if (candle?.key) item.dataset.candleKey = String(candle.key);
    const candleNode = el("span", "sb-candle", { "aria-hidden": "true" });
    candleNode.style.opacity = "0";
    candleNode.style.setProperty("--sb-wax", String(candle?.kind === "annual" ? 1 : waxLevel(candle?.burn)));
    if (candle?.out === true) candleNode.classList.add("is-out");
    const vessel = el("span", "sb-candle__vessel");
    const inner = el("span", "sb-candle__inner");
    const waxBurn = el("span", "sb-candle__burn");
    const wax = layer("wax", "sb-candle__wax");
    waxBurn.append(wax);
    inner.append(waxBurn);
    // The flame is outside the masked group so its light adds onto the glass and wax.
    const flameBurn = el("span", "sb-candle__burn sb-candle__burn--flame");
    const flame = layer("flame", "sb-candle__flame");
    const glass = layer("glass", "sb-candle__glass");
    flameBurn.append(flame);
    vessel.append(glass, inner, flameBurn);
    // Show the whole candle at its current burn step, never a bare flame or broken image.
    Promise.all([loadCandleMask(), ...[wax, flame, glass].map(loadCandleLayer)])
      .then(([maskURL]) => {
        if (maskURL.includes("?retry=")) {
          inner.style.webkitMaskImage = inner.style.maskImage = 'url("' + maskURL + '")';
        }
        candleNode.style.removeProperty("opacity");
      }).catch(() => { /* Leave the visual hidden if a layer still cannot be loaded. */ });
    candleNode.append(el("span", "sb-candle__pool"), vessel, el("span", "sb-candle__glow"));
    item.append(candleNode);
    const srText = el("span", "sb-visually-hidden");
    srText.textContent = candle?.kind === "annual" ? strings.annual : label ? strings.from(label) : candle?.mine ? strings.yours : strings.candle;
    item.append(srText);
    if (label) {
      const caption = el("span", "sb-candle__label", { "aria-hidden": "true" });
      caption.textContent = label;
      item.append(caption);
    }
    return item;
  }

  /** Move an already rendered candle to a new burn step or extinguish it, without rebuilding. */
  function setBurn(item, step, out = false) {
    const node = item?.querySelector?.(".sb-candle");
    if (!node) return false;
    node.style.setProperty("--sb-wax", String(waxLevel(step)));
    node.classList.toggle("is-out", Boolean(out));
    return true;
  }

  function buildLedge(candles, strings, audience) {
    const ledge = el("div", "sb-mc-ledge");
    const visible = (Array.isArray(candles) ? candles : []).filter(Boolean).slice(0, MAX_VISIBLE_CANDLES);
    if (visible.length) {
      const list = el("ul", "sb-candle-row", { "aria-label": strings.candles });
      list.dataset.count = String(visible.length);
      list.style.setProperty("--sb-candle-n", String(visible.length));
      visible.forEach((candle, index) => list.append(buildCandle(candle, index, strings, audience)));
      ledge.append(list);
      ledge.classList.add("has-candles");
      ledge.style.setProperty("--sb-candle-n-ledge", String(visible.length));
      if (visible.length >= 4) ledge.classList.add("is-snug");
      if (visible.length >= 5) ledge.classList.add("is-dense");
      if (visible.some(c => c?.kind !== "annual" && LABEL_AUDIENCES.has(audience) && c?.sharedWithFamily === true && cleanLabel(c.label))) {
        ledge.classList.add("has-labels");
        // Keep every glass on the same line: unlabeled candles get an invisible spacer of label height.
        list.querySelectorAll(".sb-candle-item:not(:has(.sb-candle__label))").forEach(item => {
          const spacer = el("span", "sb-candle__label sb-candle__label--spacer", { "aria-hidden": "true" });
          spacer.textContent = "\u00a0";
          item.append(spacer);
        });
      }
    }
    return ledge;
  }

  function moveInto(target, nodes) {
    nodes.filter(Boolean).forEach(node => target.append(node));
  }

  // Always open the card at its very top (star, name, date, candles), also after
  // late layout changes such as fonts or the footprints photo finishing loading.
  function resetScroll(card) {
    const top = () => { card.scrollTop = 0; card.closest(".modal")?.scrollTo?.(0, 0); };
    top();
    requestAnimationFrame(() => { top(); requestAnimationFrame(top); });
    let userScrolled = false;
    const mark = () => { userScrolled = true; };
    card.addEventListener("touchstart", mark, { once: true, passive: true });
    card.addEventListener("wheel", mark, { once: true, passive: true });
    card.addEventListener("keydown", mark, { once: true });
    const settle = () => { if (!userScrolled) top(); };
    card.querySelectorAll("img").forEach(img => { if (!img.complete) img.addEventListener("load", settle, { once: true }); });
    document.fonts?.ready?.then(settle).catch(() => {});
    setTimeout(settle, 350);
  }

  /**
   * @param {HTMLElement} card  The .modal-card element that holds #modalContent.
   * @param {{kind?: "sky"|"memorial"|"notice", state?: string, audience?: string,
   *          candles?: Array<{kind?: string, label?: string, sharedWithFamily?: boolean,
   *                           burn?: number, out?: boolean}>}} options  (burn: coarse server step 0…7)
   */
  function enhance(card, options = {}) {
    if (!card || !isEnabled()) return false;
    const content = card.querySelector("#modalContent") || card;
    const article = content.querySelector(":scope > article.star-remembrance, :scope > article.memorial-detail-card");
    const kind = options.kind || (article?.classList.contains("star-remembrance") ? "sky" : article ? "memorial" : "notice");
    const state = ["birthday", "anniversary"].includes(options.state) ? options.state : "standard";
    const strings = STRINGS[language()];
    const audience = String(options.audience || "member");

    // Every opened card gets a new sequence number; late async results for a
    // previously opened star compare against it and are discarded.
    card.dataset.sbMcSeq = String(++openSeq);
    delete card.dataset.sbFcTarget;
    card.classList.add("sb-memorial-card", `sb-mc-kind-${kind}`, `sb-mc-state-${state}`);

    if (kind === "notice") {
      const hero = el("div", "sb-mc-hero sb-mc-hero--compact");
      hero.append(el("span", "sb-mc-plate", { "aria-hidden": "true" }));
      const body = el("div", "sb-mc-hero__body");
      moveInto(body, Array.from(content.childNodes));
      hero.append(body);
      content.append(hero);
      resetScroll(card);
      return true;
    }

    if (!article || article.querySelector(":scope > .sb-mc-hero")) return false;
    article.classList.add("sb-mc-article");

    // First screen: photographic plate, existing star, name, date(s), candles on the stone.
    const hero = el("section", "sb-mc-hero");
    hero.setAttribute("aria-labelledby", "modalTitle");
    hero.append(el("span", "sb-mc-plate", { "aria-hidden": "true" }));
    const body = el("div", "sb-mc-hero__body");
    const actions = el("div", "sb-mc-actions");
    const story = el("div", "sb-mc-story");

    if (kind === "sky") {
      const header = article.querySelector(":scope > .star-remembrance-header");
      const pick = selector => header?.querySelector(`:scope > ${selector}`);
      moveInto(body, [
        pick(".eyebrow"),
        pick(".star-remembrance-symbol"),
        pick("#modalTitle"),
        pick(".memorial-detail-meta")
      ]);
      moveInto(actions, [pick(".memorial-greeting-controls"), pick(".memorial-love-status")]);
      moveInto(story, [
        pick(".star-remembrance-subtitle"),
        article.querySelector(":scope > .star-story-copy"),
        article.querySelector(":scope > .sky-footprints")
      ]);
      // Anything else the header may carry later stays with the story, never lost.
      if (header) { moveInto(story, Array.from(header.children)); header.remove(); }
      article.querySelector(":scope > .star-story-divider")?.remove();
    } else {
      const memory = article.querySelector(":scope > .memory-section");
      const pick = selector => article.querySelector(`:scope > ${selector}`);
      moveInto(body, [
        pick(".eyebrow"),
        pick(".memorial-detail-symbol"),
        pick("#modalTitle"),
        ...article.querySelectorAll(":scope > .memorial-detail-meta")
      ]);
      moveInto(actions, [pick(".memorial-greeting-controls"), pick(".memorial-love-status"), pick(".memorial-star-style-settings")]);
      article.querySelector(":scope > .star-story-divider")?.remove();
      moveInto(story, Array.from(article.children).filter(node => node !== memory));
    }

    hero.append(body, buildLedge(options.candles, strings, audience));
    const after = [actions, story].filter(node => node.childElementCount);
    article.prepend(hero, ...after);
    resetScroll(card);
    return true;
  }

  const reducedMotion = () => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  const candleSig = item => `${item.dataset.candleKey || ""}|${item.textContent}`;
  const LEAVE_MS = 2600; // flame fades, then the glass fades away (see .is-out / .is-leaving)

  /**
   * Replace the candles on an enhanced card's stone ledge (family candles loaded
   * from the server after the card opened). Never adds placeholders.
   * When the same candles are shown again with new burn steps, the existing glasses
   * stay in place and only the wax and flame glide down. Candles that are gone
   * (burned out after 24 hours, or put out) go out gently before the row re-centres.
   */
  function setCandles(card, candles, audience = "family") {
    const ledge = card?.querySelector(".sb-mc-hero > .sb-mc-ledge");
    if (!ledge) return false;
    clearTimeout(ledge.sbLeaveTimer);
    const next = buildLedge(candles, STRINGS[language()], String(audience));
    const oldItems = Array.from(ledge.querySelectorAll(".sb-candle-item:not(.is-leaving)"));
    const newItems = Array.from(next.querySelectorAll(".sb-candle-item"));
    const sameSet = oldItems.length === newItems.length && oldItems.every((item, i) => candleSig(item) === candleSig(newItems[i]));
    if (sameSet && oldItems.length) {
      oldItems.forEach((item, i) => {
        const fresh = newItems[i].querySelector(".sb-candle");
        const node = item.querySelector(".sb-candle");
        node.style.setProperty("--sb-wax", fresh.style.getPropertyValue("--sb-wax"));
        node.classList.toggle("is-out", fresh.classList.contains("is-out"));
      });
      return true;
    }
    // Which of the current candles are no longer in the new set?
    const remaining = new Map();
    newItems.forEach(item => remaining.set(candleSig(item), (remaining.get(candleSig(item)) || 0) + 1));
    const leaving = oldItems.filter(item => {
      const left = remaining.get(candleSig(item)) || 0;
      if (left > 0) { remaining.set(candleSig(item), left - 1); return false; }
      return true;
    });
    const onlyRemovals = [...remaining.values()].every(n => n === 0);
    if (leaving.length && onlyRemovals && !reducedMotion() && document.visibilityState !== "hidden") {
      leaving.forEach(item => { item.classList.add("is-leaving"); item.querySelector(".sb-candle")?.classList.add("is-out"); });
      ledge.sbLeaveTimer = setTimeout(() => { if (ledge.isConnected) ledge.replaceWith(next); }, LEAVE_MS);
      return true;
    }
    ledge.replaceWith(next);
    return true;
  }

  window.SkysbridgeMemorialCard = Object.freeze({ enhance, isEnabled, setCandles, setBurn, waxLevel, BURN_STEPS });
})();
