/*
 * Sky's Bridge — personal family candles on a star card (website and native apps).
 *
 * Every signed-in owner or accepted family member can keep one candle burning on a
 * star for 24 hours. All reads and writes go through the versioned (v2) Supabase RPC
 * functions (supabase/migrations/20261213200000_family_star_candles_public_consent.sql)
 * that verify the caller on the server; this file never sends a user id or a label for
 * anyone but the caller's own, confirmed choice, and it never stores candle data locally.
 *
 *  - A candle lit here is always visible to the authorised family.
 *  - Showing it publicly too is a separate, explicit, unticked-by-default choice that
 *    can be withdrawn at any time without changing the candle's 24 hours.
 *  - A candle lit privately with an older version stays private until it is relit here.
 *  - A family member's title is the one the star owner gave them on their invite;
 *    the owner may confirm a title for themselves.
 *  - Visitors who are not family see only anonymous public lights (server count, no
 *    names, roles, times or burn steps). Family never sees a candle twice.
 *  - Only the caller gets their own remaining seconds. Other candles retain a
 *    coarse server step (0…7, about 3 hours each) for family-visible candles only.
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
      howText: "Your candle slowly burns down and goes out after 24 hours. Your family can see your light. If you wish, you can also share it publicly.",
      share: "Show my candle publicly too.",
      privateNote: "Only you can see this candle. Relight it to let your family see your light.",
      ownerTitle: "My title (optional)",
      noTitle: "No title",
      ownTitle: "My own title…",
      ownTitleInput: "My own title",
      light: "Light my candle",
      relight: "Relight for 24 hours",
      saveShare: "Save settings",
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
      howText: "Deine Kerze brennt langsam herunter und erlischt nach 24 Stunden. Deine Familie kann dein Licht sehen. Wenn du möchtest, kannst du es auch öffentlich zeigen.",
      share: "Meine Kerze auch öffentlich zeigen.",
      privateNote: "Nur du siehst diese Kerze. Zünde sie neu an, damit deine Familie dein Licht sehen kann.",
      ownerTitle: "Meine Anrede (freiwillig)",
      noTitle: "Ohne Namen",
      ownTitle: "Eigener Name …",
      ownTitleInput: "Eigener Name",
      light: "Meine Kerze anzünden",
      relight: "Für 24 Stunden neu anzünden",
      saveShare: "Einstellung speichern",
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
      howText: "Tu vela se consume lentamente y se apaga al cabo de 24 horas. Tu familia puede ver tu luz. Si lo deseas, también puedes compartirla públicamente.",
      share: "Mostrar también mi vela públicamente.",
      privateNote: "Solo tú ves esta vela. Vuelve a encenderla para que tu familia pueda ver tu luz.",
      ownerTitle: "Mi nombre afectivo (opcional)",
      noTitle: "Sin nombre",
      ownTitle: "Mi propio nombre…",
      ownTitleInput: "Mi propio nombre",
      light: "Encender mi vela",
      relight: "Volver a encender 24 horas",
      saveShare: "Guardar configuración",
      putOut: "Apagar mi vela",
      lit: "Tu vela está encendida.",
      relit: "Tu vela arde otras 24 horas.",
      saved: "Tu elección se ha guardado.",
      out: "Tu vela se ha apagado.",
      error: "No ha funcionado. Inténtalo de nuevo.",
      titleMissing: "Escribe tu nombre o elige «Sin nombre»."
    },
    fr: {
      heading: "Votre bougie",
      warm: name => name ? `Votre lumière brille pour ${name}.` : "Votre lumière brille.",
      start: "Allumer une bougie",
      manage: "Gérer ma bougie",
      how: "Comment ça fonctionne",
      howText: "Votre bougie se consume lentement et s’éteint au bout de 24 heures. Votre famille peut voir votre lumière. Si vous le souhaitez, vous pouvez aussi la montrer publiquement.",
      share: "Montrer aussi ma bougie publiquement.",
      privateNote: "Cette bougie n’est visible que par vous. Rallumez-la pour que votre famille puisse voir votre lumière.",
      ownerTitle: "Mon nom affectueux (facultatif)",
      noTitle: "Sans nom",
      ownTitle: "Mon propre nom…",
      ownTitleInput: "Mon propre nom",
      light: "Allumer ma bougie",
      relight: "Rallumer pour 24 heures",
      saveShare: "Enregistrer les réglages",
      putOut: "Éteindre ma bougie",
      lit: "Votre bougie est allumée.",
      relit: "Votre bougie brûle encore 24 heures.",
      saved: "Votre choix a été enregistré.",
      out: "Votre bougie a été éteinte.",
      error: "Cela n’a pas fonctionné. Veuillez réessayer.",
      titleMissing: "Veuillez saisir votre nom ou choisir « Sans nom »."
    },
    pt: {
      heading: "A sua vela",
      warm: name => name ? `A sua luz brilha por ${name}.` : "A sua luz brilha.",
      start: "Acender uma vela",
      manage: "Opções da minha vela",
      how: "Como funciona",
      howText: "A sua vela vai se consumindo lentamente e apaga-se após 24 horas. A sua família pode ver a sua luz. Se quiser, também pode mostrá-la publicamente.",
      share: "Mostrar também a minha vela publicamente.",
      privateNote: "Só você vê esta vela. Acenda-a de novo para que a sua família possa ver a sua luz.",
      ownerTitle: "O meu nome carinhoso (opcional)",
      noTitle: "Sem nome",
      ownTitle: "O meu próprio nome…",
      ownTitleInput: "O meu próprio nome",
      light: "Acender a minha vela",
      relight: "Acender de novo por 24 horas",
      saveShare: "Salvar as configurações",
      putOut: "Apagar a minha vela",
      lit: "A sua vela está acesa.",
      relit: "A sua vela fica acesa por mais 24 horas.",
      saved: "A sua escolha foi salva.",
      out: "A sua vela foi apagada.",
      error: "Algo não funcionou. Tente novamente, por favor.",
      titleMissing: "Escreva o seu nome ou escolha “Sem nome”."
    }
  };

  // Versioned server API. Legacy RPCs keep their old meaning for installed older apps.
  const RPC = Object.freeze({
    read: "family_star_candles_v2",
    light: "light_family_star_candle_v2",
    setPublic: "set_family_star_candle_public_v2",
    out: "extinguish_family_star_candle_v2",
    publicLights: "public_star_candle_lights_v2"
  });
  const MAX_PUBLIC_LIGHTS = 8;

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

  let waxTimer;
  function trackWax(card,state) {
    clearTimeout(waxTimer);
    const left=state.mine?.seconds_left;
    if(!Number.isInteger(left)||left<0||left>86400)return;
    const ctx=activeCtx;
    const deadline=Date.now()+left*1000;
    function tick(){
      if(!ctx || activeCtx!==ctx || !isCurrent(ctx) || ctx.card!==card)return;
      const node=card.querySelector('[data-candle-key="self"]:not(.is-leaving) .sb-candle');
      const ms=Math.max(0,deadline-Date.now());
      if(node){
        const remaining=ms/86400000;
        node.style.setProperty('--sb-wax',String(.06+.94*remaining));
        const late=Math.min(1,remaining*12);
        const flame=node.querySelector('.sb-candle__flame');
        if(flame){
          flame.style.scale=String(.72+.28*late);
          flame.style.transformOrigin='50% 34%';
        }
        if(ms===0)node.classList.add('is-out');
      }
      if(ms===0){ctx.stale=true;refresh(ctx);return}
      waxTimer=setTimeout(tick,Math.min(ms,node?15000:3000));
    }
    tick();
  }

  function renderCandles(card, state, annual) {
    const candles = annual ? [{ kind: "annual" }] : [];
    for (const item of state.candles || []) {
      const label = labelOf(item);
      // "burn" is the server's coarse step (0…7, ≈3 h each); no times are ever received.
      const burn = Number.isInteger(item.burn) && item.burn >= 0 && item.burn <= 7 ? item.burn : 0;
      candles.push({ kind: "family", key:item.mine===true?"self":undefined, mine: item.mine === true, label, sharedWithFamily: Boolean(label), burn });
    }
    window.SkysbridgeMemorialCard?.setCandles?.(card, candles, "family");
    trackWax(card,state);
  }

  /** Anonymous public lights for visitors without family access: no labels, no burn steps. */
  function renderPublic(card, data, annual) {
    const n = Number.isInteger(data?.lights) ? Math.max(0, Math.min(MAX_PUBLIC_LIGHTS, data.lights)) : 0;
    const candles = annual ? [{ kind: "annual" }] : [];
    for (let i = 0; i < n; i++) candles.push({ kind: "public" });
    window.SkysbridgeMemorialCard?.setCandles?.(card, candles, "public");
  }

  function buildPanel(card, state, ctx) {
    const t = T[lang()];
    const uid = ++idSeq;
    const name = card.querySelector("#modalTitle")?.textContent?.trim() || "";
    const mine = state.mine || null;
    // Lit privately with an older version: stays private until relit here.
    const legacyPrivate = Boolean(mine) && mine.shared !== true;
    const panel = el("section", "sb-fc-panel");
    panel.setAttribute("aria-labelledby", `sbFcHeading${uid}`);
    const heading = el("h3", "sb-fc-heading sb-visually-hidden", t.heading);
    heading.id = `sbFcHeading${uid}`;
    panel.append(heading);

    // Invited members always use their server-authorized invitation label.
    // Owners reuse their personal greeting; an existing candle title is a fallback.
    const preferred = state.is_owner
      ? window.SkysbridgeFamilyWelcome?.candleTitle?.(ctx.userId, ctx.target.p_star_slug === "sky")
      : null;
    const existing = state.is_owner && mine
      ? (cleanTitle(mine.title) ? {key:null,title:cleanTitle(mine.title)}
        : roleLabel(mine.title_key) ? {key:mine.title_key,title:null} : null)
      : null;
    const fixedTitle = preferred || existing;

    // Main view: one short warm line (own lit candle only) and a single disclosure.
    // Keep the settings short; sharing remains an explicit choice.
    if (mine) panel.append(el("p", "sb-fc-warm", t.warm(name)));
    if (legacyPrivate) panel.append(el("p", "sb-fc-note", t.privateNote));
    const settings = el("details", mine ? "sb-fc-settings sb-fc-settings--manage" : "sb-fc-settings sb-fc-settings--start");
    settings.open = Boolean(ctx.open);
    const summary = el("summary", "sb-fc-summary", mine ? t.manage : t.start);
    settings.append(summary);
    settings.addEventListener("toggle", () => { ctx.open = settings.open; });
    panel.append(settings);

    const form = el("form", "sb-fc-form");
    form.noValidate = true;
    const shareLabel = el("label", "sb-fc-check");
    const share = el("input");
    share.type = "checkbox";
    share.name = "share";
    // Public visibility only: never pre-ticked for a new candle, and only shown ticked
    // when the server reports this person's own explicit public consent.
    share.checked = Boolean(mine) && !legacyPrivate && mine.public === true;
    shareLabel.append(share, el("span", "", t.share));
    form.append(shareLabel);

    let select = null; let custom = null; let customWrap = null; let titleWrap = null;
    // Ask only if no existing title is available: when lighting a new candle,
    // or when a previously private, untitled candle is relit for the family.
    if (state.is_owner && !fixedTitle && (!mine || !mine.shared)) {
      titleWrap = el("label", "sb-fc-field");
      titleWrap.append(el("span", "", t.ownerTitle));
      select = el("select");
      select.name = "title_key";
      select.append(new Option(t.noTitle, ""));
      Object.entries(roles()).filter(([key]) => key !== "other")
        .forEach(([key, label]) => select.append(new Option(label, key)));
      select.append(new Option(t.ownTitle, "__custom"));
      titleWrap.append(select);
      customWrap = el("label", "sb-fc-field");
      customWrap.append(el("span", "", t.ownTitleInput));
      custom = el("input");
      custom.type = "text"; custom.name = "title"; custom.maxLength = 40; custom.autocomplete = "off";
      customWrap.append(custom);
      form.append(titleWrap, customWrap);
    }
    const sync = () => {
      if (select) {
        titleWrap.hidden = false;
        select.disabled = false;
        customWrap.hidden = select.value !== "__custom";
        custom.disabled = customWrap.hidden;
      }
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
    if (legacyPrivate) {
      actions.append(button(t.relight, "light", true), button(t.putOut, "out", false));
    } else if (mine) {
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
      if (!state.is_owner) return { ok: true, key: null, title: null };
      if (fixedTitle) return { ok: true, ...fixedTitle };
      if (!select || select.disabled) return { ok: true, key: null, title: null };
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
      const fn = action === "out" ? RPC.out : action === "share" ? RPC.setPublic : RPC.light;
      const args = { p_star_slug: ctx.target.p_star_slug, p_memorial_id: ctx.target.p_memorial_id };
      // Public consent is sent only as an explicit boolean from the unticked-by-default box.
      if (action === "share") args.p_share_publicly = share.checked === true;
      if (action === "light") Object.assign(args, { p_share_publicly: share.checked === true,
        p_title_key: picked.key, p_title: picked.title });
      const message = action === "out" ? t.out : action === "share" ? t.saved : mine ? t.relit : t.lit;
      // Saving or relighting keeps the settings as they were; lighting or putting out collapses them.
      const keepOpen = Boolean(mine) && action !== "out";
      try {
        const { data, error } = await ctx.db.rpc(fn, args);
        if (error || !data || data.access !== true || data.api !== 2) throw new Error("candle request failed");
        if (!isCurrent(ctx)) return;
        if (action !== "out" && state.is_owner && !preferred && (picked.key || picked.title)) {
          window.SkysbridgeFamilyWelcome?.rememberCandleTitle?.(ctx.userId, picked);
        }
        ctx.candleChanged?.();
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
    if (ctx.mode === "public") return refreshPublic(ctx);
    try {
      const { data, error } = await ctx.db.rpc(RPC.read, {
        p_star_slug: ctx.target.p_star_slug, p_memorial_id: ctx.target.p_memorial_id
      });
      if (!isCurrent(ctx)) return;
      if (error || !data || data.access !== true || data.api !== 2) {
        ctx.disconnectLive?.();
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

  async function loadPublic(ctx) {
    const { data, error } = await ctx.db.rpc(RPC.publicLights, {
      p_star_slug: ctx.target.p_star_slug, p_memorial_id: ctx.target.p_memorial_id
    });
    return error || !data || typeof data !== "object" ? { lights: 0 } : data;
  }

  async function refreshPublic(ctx) {
    try {
      const data = await loadPublic(ctx);
      if (!isCurrent(ctx)) return;
      renderPublic(ctx.card, data, ctx.annual);
    } catch {
      if (!isCurrent(ctx)) return;
      renderPublic(ctx.card, { lights: 0 }, ctx.annual); // fail closed
    }
    scheduleRefresh(ctx, null);
  }

  document.addEventListener("visibilitychange", () => {
    const ctx = activeCtx;
    if (document.visibilityState === "visible" && ctx && (ctx.stale || ctx.state?.mine)) { ctx.stale = false; refresh(ctx); }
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
  const liveLabels = {
  "de": [
    "Gemeinsam erinnern",
    "Familienmitglieder, die diese Karte gerade geöffnet haben, sehen deine Herzen, Flügel und Sternenstaub live.",
    "Nur auf diesem Gerät sichtbar"
  ],
  "en": [
    "Remember together",
    "Family members with this card open can see your hearts, wings and stardust live.",
    "Only visible on this device"
  ],
  "es": [
    "Recordar juntos",
    "Los familiares con esta tarjeta abierta ven tus corazones, alas y polvo de estrellas en directo.",
    "Solo visible en este dispositivo"
  ],
  "fr": [
    "Se souvenir ensemble",
    "Les proches qui ont cette carte ouverte voient tes cœurs, tes ailes et ta poussière d’étoiles en direct.",
    "Visible uniquement sur cet appareil"
  ],
  "pt": [
    "Recordar juntos",
    "Os familiares com este cartão aberto veem os teus corações, asas e poeira de estrelas em tempo real.",
    "Visível apenas neste dispositivo"
  ]
};

  const visibilityCopy={
    de:['Meine Sichtbarkeit für die Familie','Wenn du die Sichtbarkeit einschaltest, sieht die bestätigte Familie des jeweiligen Sterns deinen Namen bei jedem Besuch und bis zu 15 Minuten danach. Das gilt in der App und auf der Website, bis du es ausschaltest.','Angezeigter Name','Sichtbarkeit einschalten','Sichtbarkeit ausschalten','Du bist nicht sichtbar.','Sichtbar als ','Erneut versuchen','Name ändern'],
    en:['My visibility to family','When you turn this on, each star’s confirmed family can see your name during every visit and for up to 15 minutes afterwards. This applies in the app and on the website until you turn it off.','Display name','Turn visibility on','Turn visibility off','You are hidden.','Visible as ','Try again','Change name'],
    es:['Mi visibilidad para la familia','Si activas esta opción, la familia confirmada de cada estrella verá tu nombre en cada visita y hasta 15 minutos después. Se aplica en la app y en la web hasta que la desactives.','Nombre visible','Activar visibilidad','Desactivar visibilidad','No eres visible.','Visible como ','Reintentar','Cambiar nombre'],
    fr:['Ma visibilité pour la famille','Si vous activez cette option, les proches confirmés de chaque étoile verront votre nom à chaque visite et jusqu’à 15 minutes après. Ce choix reste actif dans l’application et sur le site jusqu’à sa désactivation.','Nom affiché','Activer la visibilité','Désactiver la visibilité','Vous êtes invisible.','Visible sous le nom de ','Réessayer','Modifier le nom'],
    pt:['Minha visibilidade para a família','Ao ativar esta opção, a família confirmada de cada estrela verá seu nome em cada visita e por até 15 minutos depois. A opção vale no aplicativo e no site até você desativá-la.','Nome exibido','Ativar visibilidade','Desativar visibilidade','Você está invisível.','Visível como ','Tentar novamente','Alterar nome']
  }
  function visitSettings(c,panel){
    const v=visibilityCopy[lang()]||visibilityCopy.en
    const box=document.createElement('details');box.className='sb-welcome-settings';box.id='sbVisitSetting'
    document.getElementById(box.id)?.remove()
    const add=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;box.appendChild(n);return n}
    add('summary',v[0]);add('p',v[1])
    const state=add('div');state.setAttribute('role','status')
    const label=add('label',v[2]),field=document.createElement('input')
    field.type='text';field.maxLength=40;field.autocomplete='off';field.style.cssText='display:block;width:100%;box-sizing:border-box;min-height:48px;font-size:16px'
    label.appendChild(field)
    const save=add('button',v[3]),off=add('button',v[4]),again=add('button',v[7])
    for(const button of [save,off,again]){button.type='button';button.className='button button-outline';button.style.cssText='min-height:46px;white-space:normal;margin:6px 0'}
    function show(el,on){el.hidden=!on;el.style.setProperty('display',on?'block':'none','important')}
    for(const n of [save,off,again,label])show(n,false)
    panel.appendChild(box)
    let pending=false
    async function request(action){
      if(pending||!box.isConnected)return
      const value=cleanTitle(field.value)
      if(action==='enable'&&!value){field.focus();return}
      pending=true;save.disabled=off.disabled=again.disabled=true
      try{
        const {data,error}=await c.db.rpc('sb_visit_setting',{account_in:c.id,action_in:action,name_in:action==='enable'?value:null})
        if(error||!data)throw Error()
        if(!box.isConnected)return
        state.textContent=data.enabled?v[6]+data.displayLabel:v[5]
        field.value=data.displayLabel||''
        show(label,true);show(save,true);show(off,!!data.enabled);show(again,false)
        save.textContent=data.enabled?v[8]:v[3]
        if(action!=='get')window.dispatchEvent(new Event('sb-visibility-updated'))
      }catch{state.textContent=v[7];show(again,true)}
      finally{save.disabled=off.disabled=again.disabled=false;pending=false}
    }
    save.onclick=()=>request('enable');off.onclick=()=>request('disable');again.onclick=()=>request('get')
    box.ontoggle=()=>{if(box.open)request('get')}
    window.addEventListener('sb-visibility-updated',function update(){
      if(!box.isConnected)window.removeEventListener('sb-visibility-updated',update)
      else if(box.open)request('get')
    })
  }

  function cardVisit(ctx,room,box,notify){
    const names={
      de:['Schön, dass du da bist','ist auch gerade bei mir.','sind auch gerade bei mir.','war gerade bei mir.','waren gerade bei mir.','Gerade bei','Für die Familie sichtbar','Meine Anwesenheit verbergen','Deine Familie sieht deinen Namen während dieses Besuchs und bis zu 15 Minuten danach.','So sieht dich deine Familie','Jetzt sichtbar sein','Abbrechen','Verbindung unterbrochen. Bitte erneut versuchen.'],
      en:['I’m glad you’re here','is here with me too.','are here with me too.','was just here with me.','were just here with me.','Here with','Visible to family','Hide my presence','Your family can see your name during this visit and for up to 15 minutes afterwards.','Name shown to your family','Show my presence','Cancel','Connection lost. Please try again.'],
      es:['Me alegra que estés aquí','también está conmigo.','también están conmigo.','acaba de estar conmigo.','acaban de estar conmigo.','Ahora con','Visible para la familia','Ocultar mi presencia','Tu familia verá tu nombre durante esta visita y hasta 15 minutos después.','Nombre que verá tu familia','Mostrar mi presencia','Cancelar','Se perdió la conexión. Inténtalo de nuevo.'],
      fr:['Ça me fait plaisir de te voir','est aussi là avec moi.','sont aussi là avec moi.','vient de passer me voir.','viennent de passer me voir.','En ce moment avec','Visible pour la famille','Masquer ma présence','Votre famille verra votre nom pendant cette visite et jusqu’à 15 minutes après.','Nom visible par votre famille','Afficher ma présence','Annuler','Connexion interrompue. Veuillez réessayer.'],
      pt:['Que bom que você está aqui','também está aqui comigo.','também estão aqui comigo.','acabou de me visitar.','acabaram de me visitar.','Agora com','Visível para a família','Ocultar minha presença','Sua família verá seu nome durante esta visita e por até 15 minutos depois.','Nome que a família verá','Mostrar minha presença','Cancelar','Conexão interrompida. Tente novamente.']
    }
    const code=lang(),w=names[code]||names.en
    const v=visibilityCopy[code]||visibilityCopy.en
    w[7]=v[4];w[8]=v[1];w[10]=v[3]
    const add=(parent,tag,text='')=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el}
    const root=add(box,'section');root.className='sb-visit';root.style.cssText='text-align:center;padding:4px 0;overflow-wrap:anywhere'
    const hello=add(root,'div'),now=add(root,'div'),identity=add(root,'small'),action=add(root,'button'),err=add(root,'div')
    const gold='font:600 22px/1.28 "Cormorant Garamond",Georgia,serif;color:#f4d99f;white-space:pre-line;'
    hello.style.cssText=gold+'transition:opacity .6s ease';now.style.cssText=gold+'font-size:20px'
    hello.setAttribute('role','status');now.setAttribute('aria-live','polite');hello.hidden=now.hidden=action.hidden=true
    action.type='button';action.style.cssText='background:transparent;border:1px solid #bea473;border-radius:26px;min-height:44px;max-width:100%;padding:9px 15px;margin-top:8px;color:#ffe2ad;font:500 15px/1.4 Inter,sans-serif;white-space:normal'
    const session=crypto.randomUUID(),me=ctx.userId
    let opted=false,closed=false,shown=false,hidden=false,serial=Promise.resolve(),name='',timer,fade,drop,dialog,busy=false
    const current=()=>!closed&&isCurrent(ctx)&&box.isConnected&&!document.hidden&&!hidden
    const rpc=async(op,label)=>{
      const action=op==='join'?'enable':op==='off'?'disable':op==='leave'?'leave':'sync'
      const {data,error}=await ctx.db.rpc('sb_visit_setting',{account_in:me,room_in:room,action_in:action,session_id_in:session,name_in:action==='enable'?label:null})
      if(error||!data)throw Error()
      return data
    }
    function draw(data){
      const people=data.people||[],others=people.filter(p=>!p.mine),live=others.filter(p=>p.live)
      let suggested=data.owner?window.SkysbridgeFamilyWelcome?.candleTitle?.(me,room==='sb-live:sky'):null
      const role=data.owner?suggested?.key:data.role
      const mine=people.find(p=>p.mine&&p.live)
      if(!name)name=suggested?.title||(role&&role!=='other'&&Object.hasOwn(roles(),role)?roles()[role]:'')
      if(!shown){
        shown=true
        const list=live.length?live:others
        const group=list.length?new Intl.ListFormat(code,{type:'conjunction'}).format(list.map(p=>p.label))+' '+w[(live.length?1:3)+(list.length>1?1:0)]:''
        hello.textContent=w[0]+(name?', '+name:'')+'. ♡'+(group?'\n'+group:'')
        hello.hidden=false
        fade=setTimeout(()=>hello.style.opacity='0',7400);drop=setTimeout(()=>hello.hidden=true,8000)
      }
      now.hidden=!live.length
      now.textContent=live.length?w[5]+' '+data.child+'\n♡ '+people.filter(p=>p.live).map(p=>p.label).join(' · '):''
      identity.style.display='block';identity.textContent=opted?v[6]+name:''
      action.hidden=false;action.textContent=opted||mine?w[7]:w[10]
      action.dataset.active=opted||mine?'yes':'no'
      err.textContent=''
    }
    function queue(op,label){
      const run=async()=>{
        if(op==='leave'&&!opted)return
        if(!current()&&op!=='leave'&&op!=='off')return
        try{
          const data=await rpc(op,label)
          const changed=opted!==data.enabled
          opted=!!data.enabled
          if(opted)name=data.displayLabel
          if(op==='join'||op==='off')window.dispatchEvent(new Event('sb-visibility-updated'))
          if(op==='join'||op==='off'||op==='leave'||changed)notify()
          if(!current()||op==='leave')return
          if(op==='off')hello.hidden=true
          draw(data)
        }catch{
          if(!current())return
          hello.hidden=now.hidden=true
          err.textContent=w[12]
        }
      }
      serial=serial.then(run,run);return serial
    }
    async function change(op,label){
      if(busy)return
      busy=true;action.disabled=true
      try{await queue(op,label)}finally{busy=false;action.disabled=false}
    }
    action.onclick=()=>{
      if(action.dataset.active==='yes')return change('off')
      if(dialog?.open)return
      const d=dialog=add(root,'dialog')
      d.style.cssText='box-sizing:border-box;background:#091c2c;color:#fff0d5;padding:22px;width:min(92vw,390px);max-height:90dvh;overflow:auto;border-radius:20px;border:1px solid #bca474;text-align:center;margin:auto;font:16px/1.45 Inter,sans-serif'
      d.setAttribute('aria-label',w[6]);d.onclose=()=>d.remove()
      const f=add(d,'form');add(f,'div',w[6]).style.cssText=gold
      add(f,'p',w[8]);const input=add(add(f,'label',w[9]),'input')
      input.required=true;input.maxLength=40;input.value=name;input.autocomplete='off'
      input.style.cssText=action.style.cssText+';width:100%;color:white;box-sizing:border-box;text-align:center'
      const yes=add(f,'button',w[10]),no=add(f,'button',w[11])
      yes.style.cssText=action.style.cssText+';background:#f5d48a;color:#091c2c;width:100%';no.style.cssText=action.style.cssText
      no.type='button';no.onclick=()=>d.close()
      f.onsubmit=e=>{e.preventDefault();const value=cleanTitle(input.value);if(!value)return input.focus();d.close();change('join',value)}
      d.showModal()
    }
    function pause(){
      if(hidden)return;hidden=true;clearInterval(timer);hello.hidden=now.hidden=true
      if(dialog?.open)dialog.close()
      queue('leave')
    }
    function resume(){
      if(closed||document.hidden)return
      hidden=false;clearInterval(timer)
      queue('read')
      timer=setInterval(()=>{if(current()&&!busy)queue(opted?'beat':'read')},8000)
    }
    function visibility(){document.hidden?pause():resume()}
    const changedSetting=()=>{if(current()&&!busy)queue('read')}
    window.addEventListener('sb-visibility-updated',changedSetting)
    document.addEventListener('visibilitychange',visibility)
    window.addEventListener('pagehide',pause);window.addEventListener('pageshow',resume)
    resume()
    let debounce
    return {update(){clearTimeout(debounce);debounce=setTimeout(()=>{if(current())queue('read')},300)},
      close(){if(closed)return;window.removeEventListener('sb-visibility-updated',changedSetting);pause();closed=true;clearTimeout(debounce);clearTimeout(fade);clearTimeout(drop)
        document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',pause);window.removeEventListener('pageshow',resume)
        root.remove()}}
  }

  function connectFamily(ctx) {
    const {card,db,userId,target} = ctx;
    const controls = card.querySelector(".memorial-greeting-controls");
    if (ctx.mode !== "family" || !userId || !controls || !db.channel || !window.WebSocket) return;
    const room = "sb-live:" + (target.p_memorial_id || target.p_star_slug);
    const [title,notice,local] = liveLabels[document.documentElement.lang.slice(0,2)] || liveLabels.en;
    const label=document.createElement("div");
    label.setAttribute("aria-label",title);
    label.style.cssText="max-width:32em;margin:8px auto;text-align:center;font:inherit;font-size:16px;line-height:1.4";
    const caption = document.createElement("small");
    caption.style.display = "block";caption.setAttribute("role","status");
    label.append(title,caption);
    controls.after(label);
    label.style.gridColumn = "1 / -1";
    let channel, pending=null, ready = false, receiving = false, last = 0;
    const visit=cardVisit(ctx,room,label,()=>{
      if(ready&&channel)channel.send({type:'broadcast',event:'visit-update',payload:{}}).catch(()=>{})
    })
    const effects = new Map();
    for (const el of controls.querySelectorAll("[data-greeting],[data-seasonal]")) {
      const name = el.dataset.greeting || el.dataset.seasonal;
      if (["heart","wings","dust"].includes(name)) effects.set(name,el);
    }
    function valid() {
      return isCurrent(ctx) && label.isConnected && !document.hidden && ctx.mode === "family";
    }
    function stop() {
      const old = channel;
      pending=null;channel = null;
      ready = false;
      caption.textContent = local;
      if (old) db.removeChannel(old).catch(()=>{});
    }
    function send(effect) {
      if (receiving || !valid()) return;
      if (!ready) { if(channel) pending=effect; return; }
      channel.send({type:"broadcast",event:"gesture",payload:{effect}}).catch(()=>{});
    }
    function sync() {
      if (!valid()) return stop();
      if (channel) return;
      const ch = db.channel(room,{config:{private:true,broadcast:{self:false}}});
      channel = ch;
      ch.on("broadcast",{event:"visit-update"},()=>{if(channel===ch&&valid())visit.update()})
      ch.on("broadcast",{event:"gesture"},({payload})=>{
        if (channel !== ch || !ready || !valid() || Date.now()-last < 350) return;
        last = Date.now();
        if (payload?.effect === "candle") return void refresh(ctx);
        const el = effects.get(payload?.effect);
        if (!el?.isConnected) return;
        receiving = true;
        try { el.click(); } finally { receiving = false; }
      }).subscribe(status=>{
        if (channel !== ch) return;
        ready = status === "SUBSCRIBED";
        caption.textContent = ready ? notice : local;
        if(ready && pending){const effect=pending;pending=null;send(effect)}
      });
    }
    const events = new AbortController();
    const opts = {signal:events.signal};
    for (const [name,el] of effects) el.addEventListener("click",()=>send(name),opts);
    ctx.candleChanged = ()=>send("candle");
    document.addEventListener("visibilitychange",sync,opts);
    window.addEventListener("pagehide",stop,opts);
    window.addEventListener("pageshow",sync,opts);
    const observer = new MutationObserver(()=>{ if (!label.isConnected || !isCurrent(ctx)) ctx.disconnectLive(); });
    const auth = db.auth.onAuthStateChange((event,session)=>{
      if (session?.user?.id !== userId) ctx.disconnectLive?.();
    });
    ctx.disconnectLive = ()=>{
      visit.close();events.abort();
      observer.disconnect();
      auth.data.subscription.unsubscribe();
      label.remove();
      stop();
    };
    observer.observe(card,{childList:true,subtree:true});
    stop();
    sync();
  }

  async function attach(card, options = {}) {
    if (!card) return;
    const ctx = { card, db: options.db, annual: Boolean(options.annual), generation: ++generation, target: target(options), seq: card.dataset.sbMcSeq, open: false };
    clearTimeout(waxTimer);
    clearTimeout(refreshTimer);
    activeCtx?.disconnectLive?.();
    activeCtx = ctx;
    card.querySelector(".sb-fc-panel")?.remove();
    delete card.dataset.sbFcTarget;
    if (!ctx.target || !options.signedIn || !ctx.db?.rpc) return;
    if (!window.SkysbridgeMemorialCard?.isEnabled?.() || !card.classList.contains("sb-memorial-card")) return;
    card.dataset.sbFcTarget = ctx.target.key;
    try {
      // Match the preference to the actual signed-in account, not another local profile.
      try {
        const session = await ctx.db.auth?.getSession?.();
        ctx.userId = session?.data?.session?.user?.id || null;
      } catch { ctx.userId = null; }
      if (!isCurrent(ctx)) return;
      const { data, error } = await ctx.db.rpc(RPC.read, {
        p_star_slug: ctx.target.p_star_slug, p_memorial_id: ctx.target.p_memorial_id
      });
      if (!isCurrent(ctx)) return;
      if (!error && data && data.access === true && data.api === 2) {
        ctx.mode = "family";
        // Family view: every family-visible candle once, public ones included.
        apply(card, data, ctx, "");
        connectFamily(ctx);
        return;
      }
      // Fail closed: an error shows nothing extra. A verified "no family access"
      // shows only the anonymous public lights the server allows for this visitor.
      if (error || !data || data.access !== false) return;
      ctx.mode = "public";
      await refreshPublic(ctx);
    } catch {
      /* fail closed, no details */
    }
  }

  window.SkysbridgeFamilyCandles = Object.freeze({ attach,visitSettings });
})();
