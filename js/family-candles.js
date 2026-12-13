/*
 * Sky's Bridge — personal family candles on a star card (website and native apps).
 *
 * Every signed-in owner or accepted family member can keep one candle burning on a
 * star for 24 hours. All reads and writes go through Supabase RPC functions
 * (supabase/migrations/20261213090000_family_star_candles.sql) that verify the
 * caller on the server; this file never sends a user id or a label for anyone but
 * the caller's own, confirmed choice, and it never stores candle data locally.
 *
 *  - Unshared candles are visible only to the person who lit them.
 *  - Sharing with the family is an explicit, unticked-by-default choice.
 *  - A family member's title is the one the star owner gave them on their invite;
 *    the owner may confirm a title for themselves.
 *  - No times, counts, history or notifications are shown or sent. Burn-down is a
 *    coarse server step (0…7, about 3 hours each) for visible candles only; the
 *    consent text says that family members see roughly how far a candle has burned.
 */
(() => {
  "use strict";

  const T = {
    en: {
      heading: "Your candle",
      warm: name => name ? `Your light is burning for ${name}.` : "Your light is burning.",
      start: "Light a candle",
      manage: "Manage my candle",
      how: "How it works",
      howText: "Your candle burns for 24 hours, slowly growing smaller. If you wish, your family can see your light too, allowing you to feel connected no matter where in the world you are.\n\nYou choose who you share your light with. You can relight or extinguish your candle at any time.",
      share: "Let my family see my candle and roughly how far it has burned down",
      burnNote: "Your family then sees the candle burn down in steps of about 3 hours – never the exact time you lit it.",
      privateNote: "If you leave this unticked, only you can see your candle.",
      asLabel: label => `Your family will see it with the title “${label}”.`,
      noLabel: "Your family will see it without a title.",
      ownerTitle: "Show me as",
      noTitle: "No title",
      ownTitle: "My own title…",
      ownTitleInput: "My own title",
      visibleAs: label => `Your family can see it as “${label}” and roughly how far it has burned down.`,
      visibleNoLabel: "Your family can see it and roughly how far it has burned down.",
      onlyYou: "Only you can see it.",
      light: "Light my candle",
      relight: "Relight for 24 hours",
      saveShare: "Save my choice",
      putOut: "Put out my candle",
      lit: "Your candle is lit.",
      relit: "Your candle burns for another 24 hours.",
      saved: "Your choice has been saved.",
      out: "Your candle has been put out.",
      error: "That didn’t work. Please try again.",
      titleMissing: "Please enter your title or choose “No title”."
    },
    de: {
      heading: "Deine Kerze",
      warm: name => name ? `Dein Licht brennt für ${name}.` : "Dein Licht brennt.",
      start: "Kerze anzünden",
      manage: "Meine Kerze verwalten",
      how: "So funktioniert es",
      howText: "Deine Kerze brennt 24 Stunden und wird dabei langsam kleiner. Wenn du möchtest, kann deine Familie dein Licht ebenfalls sehen. So könnt ihr euch miteinander verbunden fühlen, ganz gleich, wo auf der Welt ihr gerade seid.\n\nDu entscheidest selbst, mit wem du dein Licht teilst. Du kannst deine Kerze jederzeit erneut anzünden oder erlöschen lassen.",
      share: "Meine Familie darf meine Kerze sehen – und ungefähr, wie weit sie heruntergebrannt ist",
      burnNote: "Deine Familie sieht die Kerze dann in Schritten von etwa 3 Stunden herunterbrennen – nie die genaue Uhrzeit, zu der du sie angezündet hast.",
      privateNote: "Ohne Häkchen siehst nur du deine Kerze.",
      asLabel: label => `Deine Familie sieht sie mit dem Namen „${label}“.`,
      noLabel: "Deine Familie sieht sie ohne Namen.",
      ownerTitle: "Zeige mich als",
      noTitle: "Ohne Namen",
      ownTitle: "Eigener Name …",
      ownTitleInput: "Eigener Name",
      visibleAs: label => `Deine Familie sieht sie als „${label}“ und ungefähr, wie weit sie heruntergebrannt ist.`,
      visibleNoLabel: "Deine Familie sieht sie und ungefähr, wie weit sie heruntergebrannt ist.",
      onlyYou: "Nur du siehst sie.",
      light: "Meine Kerze anzünden",
      relight: "Für 24 Stunden neu anzünden",
      saveShare: "Auswahl speichern",
      putOut: "Meine Kerze löschen",
      lit: "Deine Kerze brennt.",
      relit: "Deine Kerze brennt weitere 24 Stunden.",
      saved: "Deine Auswahl wurde gespeichert.",
      out: "Deine Kerze wurde gelöscht.",
      error: "Das hat leider nicht geklappt. Bitte versuche es noch einmal.",
      titleMissing: "Bitte gib deinen Namen ein oder wähle „Ohne Namen“."
    },
    es: {
      heading: "Tu vela",
      warm: name => name ? `Tu luz arde por ${name}.` : "Tu luz arde.",
      start: "Encender una vela",
      manage: "Gestionar mi vela",
      how: "Cómo funciona",
      howText: "Tu vela permanece encendida durante 24 horas y se consume lentamente. Si lo deseas, tu familia también puede ver tu luz. Así podéis sentiros unidos, sin importar en qué lugar del mundo os encontréis.\n\nTú decides con quién compartir tu luz. Puedes volver a encender o apagar tu vela en cualquier momento.",
      share: "Mi familia puede ver mi vela y aproximadamente cuánto se ha consumido",
      burnNote: "Tu familia verá entonces cómo se consume la vela en pasos de unas 3 horas, nunca la hora exacta en que la encendiste.",
      privateNote: "Si no marcas esta casilla, solo tú verás tu vela.",
      asLabel: label => `Tu familia la verá con el nombre «${label}».`,
      noLabel: "Tu familia la verá sin nombre.",
      ownerTitle: "Mostrarme como",
      noTitle: "Sin nombre",
      ownTitle: "Mi propio nombre…",
      ownTitleInput: "Mi propio nombre",
      visibleAs: label => `Tu familia la ve como «${label}» y aproximadamente cuánto se ha consumido.`,
      visibleNoLabel: "Tu familia la ve y aproximadamente cuánto se ha consumido.",
      onlyYou: "Solo tú la ves.",
      light: "Encender mi vela",
      relight: "Volver a encender 24 horas",
      saveShare: "Guardar mi elección",
      putOut: "Apagar mi vela",
      lit: "Tu vela está encendida.",
      relit: "Tu vela arde otras 24 horas.",
      saved: "Tu elección se ha guardado.",
      out: "Tu vela se ha apagado.",
      error: "No ha funcionado. Inténtalo de nuevo.",
      titleMissing: "Escribe tu nombre o elige «Sin nombre»."
    }
  };

  let generation = 0;
  let refreshTimer = 0;
  let activeCtx = null;
  const REFRESH_MS = 10 * 60 * 1000; // re-read the coarse burn steps while the card stays open
  let idSeq = 0;

  const lang = () => {
    const code = String(document.documentElement.lang || "en").slice(0, 2).toLowerCase();
    return T[code] ? code : "en";
  };
  const roles = () => window.SkysbridgeRelationshipLabels?.[lang()] || window.SkysbridgeRelationshipLabels?.en || {};
  const roleLabel = key => (key && key !== "other" && Object.prototype.hasOwnProperty.call(roles(), key)) ? roles()[key] : "";
  const cleanTitle = value => Array.from(String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim()).slice(0, 40).join("");
  const labelOf = item => cleanTitle(item?.label) || roleLabel(item?.label_key);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function target(options) {
    if (typeof options?.starSlug === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(options.starSlug)) {
      return { p_star_slug: options.starSlug, p_memorial_id: null, key: "s:" + options.starSlug };
    }
    if (typeof options?.memorialId === "string" && /^[0-9a-f-]{36}$/i.test(options.memorialId)) {
      return { p_star_slug: null, p_memorial_id: options.memorialId, key: "m:" + options.memorialId };
    }
    return null;
  }

  function renderCandles(card, state, annual) {
    const candles = annual ? [{ kind: "annual" }] : [];
    for (const item of state.candles || []) {
      const label = labelOf(item);
      // "burn" is the server's coarse step (0…7, ≈3 h each); no times are ever received.
      const burn = Number.isInteger(item.burn) && item.burn >= 0 && item.burn <= 7 ? item.burn : 0;
      candles.push({ kind: "family", mine: item.mine === true, label, sharedWithFamily: Boolean(label), burn });
    }
    window.SkysbridgeMemorialCard?.setCandles?.(card, candles, "family");
  }

  function buildPanel(card, state, ctx) {
    const t = T[lang()];
    const uid = ++idSeq;
    const name = card.querySelector("#modalTitle")?.textContent?.trim() || "";
    const mine = state.mine || null;
    const panel = el("section", "sb-fc-panel");
    panel.setAttribute("aria-labelledby", `sbFcHeading${uid}`);
    const heading = el("h3", "sb-fc-heading sb-visually-hidden", t.heading);
    heading.id = `sbFcHeading${uid}`;
    panel.append(heading);

    const ownLabel = state.is_owner
      ? (mine?.shared ? cleanTitle(mine.title) || roleLabel(mine.title_key) : "")
      : cleanTitle(state.invite_label) || roleLabel(state.invite_label_key);

    // Main view: one short warm line (own lit candle only) and a single disclosure.
    // Everything about sharing, titles and the ≈3 h steps lives inside the settings.
    if (mine) panel.append(el("p", "sb-fc-warm", t.warm(name)));
    const settings = el("details", mine ? "sb-fc-settings sb-fc-settings--manage" : "sb-fc-settings sb-fc-settings--start");
    settings.open = Boolean(ctx.open);
    const summary = el("summary", "sb-fc-summary", mine ? t.manage : t.start);
    settings.append(summary);
    settings.addEventListener("toggle", () => { ctx.open = settings.open; });
    panel.append(settings);

    const form = el("form", "sb-fc-form");
    form.noValidate = true;
    if (mine) {
      form.append(el("p", "sb-fc-note sb-fc-note--state",
        mine.shared ? (ownLabel ? t.visibleAs(ownLabel) : t.visibleNoLabel) : t.onlyYou));
    }
    const shareLabel = el("label", "sb-fc-check");
    const share = el("input");
    share.type = "checkbox";
    share.name = "share";
    share.checked = Boolean(mine?.shared); // never pre-ticked for a new candle
    shareLabel.append(share, el("span", "", t.share));
    form.append(shareLabel, el("p", "sb-fc-hint sb-fc-hint--burn", t.burnNote));

    let select = null; let custom = null; let customWrap = null;
    const hint = el("p", "sb-fc-hint");
    if (state.is_owner) {
      const titleWrap = el("label", "sb-fc-field");
      titleWrap.append(el("span", "", t.ownerTitle));
      select = el("select");
      select.name = "title_key";
      select.append(new Option(t.noTitle, ""));
      Object.entries(roles()).filter(([key]) => key !== "other")
        .forEach(([key, label]) => select.append(new Option(label, key)));
      select.append(new Option(t.ownTitle, "__custom"));
      if (mine?.title_key && roleLabel(mine.title_key)) select.value = mine.title_key;
      else if (mine?.title) select.value = "__custom";
      titleWrap.append(select);
      customWrap = el("label", "sb-fc-field");
      customWrap.append(el("span", "", t.ownTitleInput));
      custom = el("input");
      custom.type = "text"; custom.name = "title"; custom.maxLength = 40; custom.autocomplete = "off";
      custom.value = cleanTitle(mine?.title);
      customWrap.append(custom);
      form.append(titleWrap, customWrap);
    }
    form.append(hint);

    const sync = () => {
      const on = share.checked;
      if (select) {
        select.disabled = !on;
        customWrap.hidden = !on || select.value !== "__custom";
      }
      if (!on) { hint.textContent = t.privateNote; return; }
      const label = state.is_owner
        ? (select.value === "__custom" ? cleanTitle(custom.value) : roleLabel(select.value))
        : ownLabel;
      hint.textContent = label ? t.asLabel(label) : t.noLabel;
    };
    share.addEventListener("change", sync);
    select?.addEventListener("change", sync);
    custom?.addEventListener("input", sync);
    sync();

    const actions = el("div", "sb-fc-actions");
    const status = el("p", "sb-fc-status");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    const button = (text, action, primary) => {
      const b = el("button", primary ? "button button-gold sb-fc-button" : "sb-fc-button sb-fc-button--quiet", text);
      b.type = primary ? "submit" : "button";
      b.dataset.action = action;
      return b;
    };
    if (mine) {
      actions.append(button(t.saveShare, "share", true), button(t.relight, "light", false), button(t.putOut, "out", false));
    } else {
      actions.append(button(t.light, "light", true));
    }
    form.append(actions);
    settings.append(form);

    const how = el("details", "sb-fc-how");
    how.append(el("summary", "sb-fc-how__summary", t.how), el("p", "sb-fc-how__text", t.howText));
    panel.append(how, status);

    const choice = () => {
      const on = share.checked;
      if (!state.is_owner || !on) return { ok: true, key: null, title: null };
      if (select.value === "__custom") {
        const title = cleanTitle(custom.value);
        return title ? { ok: true, key: null, title } : { ok: false };
      }
      return { ok: true, key: roleLabel(select.value) ? select.value : null, title: null };
    };

    const run = async action => {
      const picked = choice();
      if (action !== "out" && !picked.ok) { status.textContent = t.titleMissing; custom?.focus(); return; }
      form.querySelectorAll("button,input,select").forEach(node => { node.disabled = true; });
      const fn = action === "out" ? "extinguish_family_star_candle"
        : action === "share" ? "set_family_star_candle_sharing" : "light_family_star_candle";
      const args = { p_star_slug: ctx.target.p_star_slug, p_memorial_id: ctx.target.p_memorial_id };
      if (action !== "out") Object.assign(args, { p_share_with_family: share.checked, p_title_key: picked.key, p_title: picked.title });
      const message = action === "out" ? t.out : action === "share" ? t.saved : mine ? t.relit : t.lit;
      // Saving or relighting keeps the settings as they were; lighting or putting out collapses them.
      const keepOpen = Boolean(mine) && action !== "out";
      try {
        const { data, error } = await ctx.db.rpc(fn, args);
        if (error || !data || data.access !== true) throw new Error("candle request failed");
        if (!isCurrent(ctx)) return;
        ctx.open = keepOpen && settings.open;
        apply(card, data, ctx, message, keepOpen ? "submit" : "summary");
      } catch {
        if (!isCurrent(ctx)) return;
        form.querySelectorAll("button,input,select").forEach(node => { node.disabled = false; });
        sync();
        status.textContent = t.error;
      }
    };
    form.addEventListener("submit", event => { event.preventDefault(); run(form.querySelector("button[type=submit]")?.dataset.action || "light"); });
    actions.addEventListener("click", event => {
      const b = event.target.closest("button[type=button][data-action]");
      if (b) run(b.dataset.action);
    });
    return { panel, status, summary };
  }

  function isCurrent(ctx) {
    return ctx.generation === generation && ctx.card.isConnected && ctx.card.dataset.sbFcTarget === ctx.target.key && ctx.card.dataset.sbMcSeq === ctx.seq;
  }

  function scheduleRefresh(ctx, state) {
    clearTimeout(refreshTimer);
    ctx.state = state;
    refreshTimer = setTimeout(() => refresh(ctx), REFRESH_MS);
  }

  async function refresh(ctx) {
    if (!isCurrent(ctx)) return;
    if (document.visibilityState === "hidden") { ctx.stale = true; return; }
    try {
      const { data, error } = await ctx.db.rpc("family_star_candles", {
        p_star_slug: ctx.target.p_star_slug, p_memorial_id: ctx.target.p_memorial_id
      });
      if (!isCurrent(ctx)) return;
      if (error || !data || data.access !== true) {
        // Access ended (e.g. membership removed): remove everything extra, fail closed.
        ctx.card.querySelector(".sb-fc-panel")?.remove();
        window.SkysbridgeMemorialCard?.setCandles?.(ctx.card, ctx.annual ? [{ kind: "annual" }] : [], "family");
        return;
      }
      const panel = ctx.card.querySelector(".sb-fc-panel");
      const busy = panel?.contains(document.activeElement);
      if (Boolean(data.mine) !== Boolean(ctx.state?.mine) && !busy) { ctx.open = false; apply(ctx.card, data, ctx, ""); }
      else { renderCandles(ctx.card, data, ctx.annual); scheduleRefresh(ctx, busy ? ctx.state : data); }
    } catch {
      if (isCurrent(ctx)) scheduleRefresh(ctx, ctx.state);
    }
  }

  document.addEventListener("visibilitychange", () => {
    const ctx = activeCtx;
    if (document.visibilityState === "visible" && ctx?.stale) { ctx.stale = false; refresh(ctx); }
  });

  function apply(card, state, ctx, message, focusTarget = "summary") {
    renderCandles(card, state, ctx.annual);
    scheduleRefresh(ctx, state);
    card.querySelector(".sb-fc-panel")?.remove();
    const { panel, status, summary } = buildPanel(card, state, ctx);
    // Keep the memorial greetings directly below the candle ledge, before settings.
    const hero = card.querySelector(".sb-mc-hero");
    const actions = hero?.nextElementSibling;
    (actions?.classList.contains("sb-mc-actions") ? actions : hero)?.after(panel);
    if (message) {
      status.textContent = message;
      const focus = focusTarget === "submit" && ctx.open ? panel.querySelector("button[type=submit]") : summary;
      focus?.focus({ preventScroll: true });
    }
  }

  /**
   * @param {HTMLElement} card  enhanced .modal-card
   * @param {{db: object, signedIn: boolean, starSlug?: string, memorialId?: string, annual?: boolean}} options
   */
  async function attach(card, options = {}) {
    if (!card) return;
    const ctx = { card, db: options.db, annual: Boolean(options.annual), generation: ++generation, target: target(options), seq: card.dataset.sbMcSeq, open: false };
    clearTimeout(refreshTimer);
    activeCtx = ctx;
    card.querySelector(".sb-fc-panel")?.remove();
    delete card.dataset.sbFcTarget;
    if (!ctx.target || !options.signedIn || !ctx.db?.rpc) return;
    if (!window.SkysbridgeMemorialCard?.isEnabled?.() || !card.classList.contains("sb-memorial-card")) return;
    card.dataset.sbFcTarget = ctx.target.key;
    try {
      const { data, error } = await ctx.db.rpc("family_star_candles", {
        p_star_slug: ctx.target.p_star_slug, p_memorial_id: ctx.target.p_memorial_id
      });
      // Fail closed: anything but a verified grant shows nothing extra.
      if (error || !data || data.access !== true || !isCurrent(ctx)) return;
      apply(card, data, ctx, "");
    } catch {
      /* fail closed, no details */
    }
  }

  window.SkysbridgeFamilyCandles = Object.freeze({ attach });
})();
