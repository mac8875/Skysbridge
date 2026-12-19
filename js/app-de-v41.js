// SKYBRIDGE V41 DE — vollständig überarbeitete deutsche Benutzeroberfläche
(() => {
  const cfg = window.SKYSBRIDGE_CONFIG || {};
  const configured =
    cfg.SUPABASE_URL &&
    cfg.SUPABASE_ANON_KEY &&
    !cfg.SUPABASE_ANON_KEY.includes("PASTE_");

  const db = configured
    ? supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY)
    : null;
  const wallDb = configured
    ? supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
      })
    : null;

  let currentUser = null;
  let currentProfile = null;
  let activeRoomId = null;
  let modalPhotoUrl = null;
  let modalRequestGeneration = 0;
  let familySharingGeneration = 0;
  const reviewPhotoUrls = new Set();

  function clearReviewPhotoUrls() {
    document.querySelectorAll('.memorial-review-photo').forEach(img => img.removeAttribute('src'));
    reviewPhotoUrls.forEach(url => URL.revokeObjectURL(url));
    reviewPhotoUrls.clear();
  }

  const modal = document.querySelector("#modal");
  const modalContent = document.querySelector("#modalContent");
  const modalCard = modal?.querySelector(".modal-card");
  const menuButton = document.querySelector(".menu-button");
  const nav = document.querySelector(".main-nav");
  const authButtons = Array.from(document.querySelectorAll("[data-open-auth]"));
  const headerAuthButton = document.querySelector("[data-header-auth]");
  let activeGreetingAudio = null;
  let greetingFadeFrame = 0;

  function stopGreetingAudio(fadeMs = 0) {
    if (greetingFadeFrame) window.cancelAnimationFrame(greetingFadeFrame);
    greetingFadeFrame = 0;
    const player = activeGreetingAudio;
    if (!player) return;
    if (fadeMs > 0 && !player.paused) {
      const startingVolume = player.volume;
      const startedAt = window.performance.now();
      const fadeFrame = now => {
        if (activeGreetingAudio !== player) {
          greetingFadeFrame = 0;
          return;
        }
        const progress = Math.min(1, (now - startedAt) / fadeMs);
        player.volume = Math.max(0, startingVolume * (1 - progress));
        if (progress < 1) {
          greetingFadeFrame = window.requestAnimationFrame(fadeFrame);
          return;
        }
        greetingFadeFrame = 0;
        try {
          player.pause();
          player.currentTime = 0;
          player.volume = startingVolume;
        } catch {}
        activeGreetingAudio = null;
      };
      greetingFadeFrame = window.requestAnimationFrame(fadeFrame);
      return;
    }
    try {
      player.pause();
      player.currentTime = 0;
      player.volume = .45;
    } catch {}
    activeGreetingAudio = null;
  }

  function playGreetingSound(greeting) {
    const source = window.SkysbridgeGreetingSounds?.[greeting];
    if (!source) return;
    stopGreetingAudio();
    const player = new Audio(source);
    player.volume = 0.45;
    activeGreetingAudio = player;
    player.addEventListener("ended", () => {
      if (activeGreetingAudio === player) activeGreetingAudio = null;
      if (greetingFadeFrame) window.cancelAnimationFrame(greetingFadeFrame);
      greetingFadeFrame = 0;
    }, { once: true });
    const playback = player.play();
    if (playback?.catch) playback.catch(() => {
      if (activeGreetingAudio === player) activeGreetingAudio = null;
    });
  }

  function setHidden(element, hidden) {
    if (!element) return;

    element.hidden = hidden;

    if (hidden) {
      element.style.setProperty("display", "none", "important");
    } else {
      element.style.removeProperty("display");
    }
  }

  function rememberAuthButtonLabels() {
    authButtons.forEach(button => {
      if (!button.dataset.guestLabel) {
        button.dataset.guestLabel = button.textContent.trim();
      }
    });
  }

  function updateAuthButtons(isSignedIn) {
    rememberAuthButtonLabels();

    authButtons.forEach(button => {
      button.textContent = isSignedIn
        ? "Mitgliederbereich öffnen"
        : button.dataset.guestLabel;
    });

    if (headerAuthButton) {
      const headerSignedIn = Boolean(isSignedIn && currentUser && !currentUser.is_anonymous);
      headerAuthButton.textContent = headerSignedIn
        ? headerAuthButton.dataset.memberLabel
        : headerAuthButton.dataset.guestLabel;
      headerAuthButton.dataset.signedIn = String(headerSignedIn);
      headerAuthButton.setAttribute("aria-label", headerAuthButton.textContent);
    }
  }

  function openMemberArea() {
    nav?.classList.remove("open");
    menuButton?.setAttribute("aria-expanded", "false");

    const memberPanel = document.querySelector("#memberPanel");
    const target =
      memberPanel && !memberPanel.hidden
        ? memberPanel
        : document.querySelector("#community");

    target?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  menuButton?.addEventListener("click", () => {
    nav?.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", nav?.classList.contains("open"));
  });

  headerAuthButton?.addEventListener("click", async () => {
    if (headerAuthButton.dataset.signedIn !== "true") {
      showAuth(false, "login");
      return;
    }
    if (!db) return;

    headerAuthButton.disabled = true;
    const { error } = await db.auth.signOut();
    if (error) {
      console.error("Header sign-out error:", error);
    } else {
      await refreshSession();
      window.dispatchEvent(new Event("skysbridge:guest-signed-out"));
    }
    headerAuthButton.disabled = false;
  });

  document.querySelector(".modal-close")?.addEventListener("click", closeModal);
  modal?.addEventListener("click", event => {
    if (event.target === modal) closeModal();
  });

  let previousModalFocus = null;
  document.addEventListener("keydown", event => {
    if (!modal || modal.hidden) return;
    if (event.key === "Escape") { event.preventDefault(); closeModal(); return; }
    if (event.key !== "Tab") return;
    const focusable = Array.from(modal.querySelectorAll("a[href],button,input,select,textarea,[tabindex]:not([tabindex=\"-1\"])")).filter(el => !el.disabled && el.getClientRects().length);
    if (!focusable.length) { event.preventDefault(); modalCard?.focus(); return; }
    const first=focusable[0], last=focusable[focusable.length-1];
    if (event.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
  });
  function openModal(html, cardClass = "") {
    if (!modal || !modalContent) return;
    stopGreetingAudio();
    modalRequestGeneration += 1;

    if (modalPhotoUrl) URL.revokeObjectURL(modalPhotoUrl);
    modalPhotoUrl = null;
    modalContent.innerHTML = html;

    if (modalCard) {
      modalCard.className = `modal-card ${cardClass}`.trim();
      modalCard.scrollTop = 0;
    }

    if (modal.hidden) previousModalFocus = document.activeElement;
    setHidden(modal, false);
    document.body.style.overflow = "hidden";
    modalCard?.setAttribute("tabindex", "-1");
    modalCard?.focus({preventScroll:true});
  }

  function closeModal() {
    if (!modal || !modalContent) return;
    stopGreetingAudio();
    modalRequestGeneration += 1;

    setHidden(modal, true);
    modalContent.innerHTML = "";
    if (modalPhotoUrl) URL.revokeObjectURL(modalPhotoUrl);
    modalPhotoUrl = null;

    if (modalCard) {
      modalCard.className = "modal-card";
      modalCard.scrollTop = 0;
    }

    document.body.style.overflow = "";
    if (previousModalFocus?.isConnected) previousModalFocus.focus({preventScroll:true});
    previousModalFocus = null;
  }

  function setStatus(element, message, type = "") {
    if (!element) return;
    setHidden(element, false);
    element.className = `notice ${type}`.trim();
    element.textContent = message;
  }

  function requireDatabase(element) {
    if (db) return true;
    setStatus(element, "Supabase ist in js/config.js nicht konfiguriert.", "error");
    return false;
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function formatDate(value) {
    if (!value) return "";
    return new Intl.DateTimeFormat("de-DE", {
      dateStyle: "medium",
      timeStyle: "short"
    }).format(new Date(value));
  }

  function normalizeEmail(value) {
    return String(value || "").trim().toLowerCase();
  }

  function translateRoomText(value) {
    const translations = {
      "Newly Bereaved": "Neu Trauernde",
      "A gentle room for the first days and months.": "Ein behutsamer Raum für die ersten Tage und Monate.",
      "A gentle room for the first days and months after loss.": "Ein behutsamer Raum für die ersten Tage und Monate nach dem Verlust.",
      "Fathers' Space": "Raum für Väter",
      "A protected room for fathers to speak without judgment.": "Ein geschützter Raum, in dem Väter ohne Bewertung sprechen können.",
      "A protected room for fathers to speak openly without judgment.": "Ein geschützter Raum, in dem Väter offen und ohne Bewertung sprechen können.",
      "Grieving Together": "Gemeinsam trauern", "Remembering Together": "Gemeinsam trauern", "A space for parents and other family members to share their feelings, experiences and the challenges of living with grief.": "Für Eltern und Angehörige, die ihre Gefühle, Erfahrungen und Herausforderungen miteinander teilen möchten.",
      "A place for anniversaries, memories and rituals of remembrance.": "Für Eltern und Angehörige, die ihre Gefühle, Erfahrungen und Herausforderungen miteinander teilen möchten.",
      "Share anniversaries, memories and rituals of remembrance.": "Für Eltern und Angehörige, die ihre Gefühle, Erfahrungen und Herausforderungen miteinander teilen möchten."
    };
    return translations[String(value || "")] || value;
  }

  function renderStoryParagraphs(value) {
    const story = String(value || "Für immer geliebt. Für immer unvergessen.")
      .replaceAll("\\\\n", "\n")
      .replaceAll("\\n", "\n")
      .replaceAll("\\\\r", "\r")
      .replaceAll("\\r", "\r")
      .trim();
    const paragraphRestoredStory = story.replace(
      /\s+(Nach seinem Tod|Aus der Liebe zu Sky|Sky ist der erste Stern)/g,
      "\n\n$1"
    );
    const explicitParagraphs = paragraphRestoredStory
      .split(/\n\s*\n/)
      .map(paragraph => paragraph.trim())
      .filter(Boolean);

    let paragraphs = explicitParagraphs;

    if (explicitParagraphs.length === 1) {
      const sentences = story
        .match(/[^.!?]+[.!?]+(?:["'’”])?|[^.!?]+$/g)
        ?.map(sentence => sentence.trim())
        .filter(Boolean) || [story];

      if (sentences.length > 2) {
        paragraphs = [];

        for (let index = 0; index < sentences.length; index += 2) {
          paragraphs.push(sentences.slice(index, index + 2).join(" "));
        }
      }
    }

    return paragraphs
      .map(paragraph => `<p>${escapeHtml(paragraph)}</p>`)
      .join("");
  }


  authButtons.forEach(button => {
    button.addEventListener("click", () => {
      if (currentUser) {
        openMemberArea();
        return;
      }

      showAuth(false, "login", Boolean(button.closest("#guestCommunity")));
    });
  });

  function showStarAccessPrompt() {
    openModal(`
      <p class="eyebrow">Eine behutsame Einladung</p>
      <h2 id="modalTitle">Hinter jedem Stern steckt eine Geschichte</h2>
      <p>Melde dich an oder erstelle ein kostenloses Konto, um die Erinnerungen hinter öffentlich freigegebenen Sternen zu lesen.</p>
      <div class="tabs">
        <button class="button button-gold" id="starAccessLogin" type="button">Anmelden</button>
        <button class="button button-outline" id="starAccessSignup" type="button">Konto erstellen</button>
      </div>
    `, "star-access-card");
    document.querySelector("#starAccessLogin")?.addEventListener("click", () => showAuth(false, "login"));
    document.querySelector("#starAccessSignup")?.addEventListener("click", () => showAuth(false, "signup"));
  }

  function hasSignedInWallAccess() {
    return Boolean((currentUser && !currentUser.is_anonymous) || wallIsMember);
  }

  function addPasswordVisibilityToggles(form) {
    const language = document.documentElement.lang || "en";
    const words = {
      de: { show: "Passwort anzeigen", hide: "Passwort verbergen" },
      en: { show: "Show password", hide: "Hide password" },
      es: { show: "Mostrar contraseña", hide: "Ocultar contraseña" }
    }[language] || { show: "Show password", hide: "Hide password" };

    form?.querySelectorAll('input[type="password"]').forEach((input, index) => {
      const field = input.closest("label");
      if (!field) return;

      const fieldLabel = field.textContent.trim();
      const inputId = input.id || `password-field-${index + 1}`;
      input.id = inputId;

      const fieldContainer = document.createElement("div");
      fieldContainer.className = "password-field";
      const label = document.createElement("label");
      label.htmlFor = inputId;
      label.textContent = fieldLabel;

      const inputWrap = document.createElement("div");
      inputWrap.className = "password-input-wrap";
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "password-toggle";
      toggle.setAttribute("aria-label", words.show);
      toggle.setAttribute("aria-pressed", "false");
      toggle.title = words.show;
      toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
      toggle.addEventListener("mousedown", event => event.preventDefault());
      toggle.addEventListener("click", () => {
        const visible = input.type === "password";
        input.type = visible ? "text" : "password";
        toggle.setAttribute("aria-pressed", String(visible));
        toggle.setAttribute("aria-label", visible ? words.hide : words.show);
        toggle.title = visible ? words.hide : words.show;
        input.focus();
      });

      inputWrap.append(input, toggle);
      fieldContainer.append(label, inputWrap);
      field.replaceWith(fieldContainer);
    });
  }

  function showAuth(forMemorial = false, initialMode = "login", returnToRooms = false) {
    openModal(`
      <h2 id="modalTitle">${forMemorial ? "Anmelden, um ein Kind zu ehren" : "Skysbridge beitreten"}</h2>
      ${forMemorial ? "<p>Zum Schutz jeder Geschichte melde dich bitte an oder erstelle ein Konto, bevor du einen Gedenkstern anlegst.</p>" : ""}
      <div class="tabs">
        <button class="button button-gold" id="loginTab">Anmelden</button>
        <button class="button button-outline" id="signupTab">Konto erstellen</button>
      </div>
      <form class="form-grid" id="authForm">
        <label id="signupCountryField" hidden>Wohnsitzland (freiwillig)
          <select name="residence_country" autocomplete="country" aria-describedby="signupCountryHint" disabled><option value="">Keine Angabe</option></select>
          <small id="signupCountryHint">Privat. Hilft uns zu verstehen, in welchen Ländern Sky’s Bridge Menschen erreicht.</small>
        </label>
        <label id="signupNameField" hidden>Vollständiger Name
          <input type="text" name="display_name" maxlength="80" autocomplete="name">
        </label>
        <label>E-Mail-Adresse
          <input type="email" name="email" required autocomplete="email">
        </label>
        <label>Passwort
          <input type="password" name="password" required autocomplete="current-password">
          <small id="signupPasswordHint" hidden>Verwende mindestens 12 Zeichen.</small>
        </label>
        <button class="text-link auth-recovery-link" type="button" id="forgotPassword">Passwort vergessen?</button>
        <button class="button button-gold" type="submit">Anmelden</button>
        <div class="notice" id="authStatus">${forMemorial ? "Nach der Anmeldung öffnet sich das Formular für den Gedenkstern automatisch." : "Dein Konto und deine Aktivitäten in den Räumen sind standardmäßig privat."}</div>
      </form>
    `, "auth-modal-card");

    let mode = initialMode === "signup" ? "signup" : "login";
    const form = document.querySelector("#authForm");
    addPasswordVisibilityToggles(form);
    const status = document.querySelector("#authStatus");
    const forgotLink = document.querySelector("#forgotPassword");
    const signupNameField = document.querySelector("#signupNameField");
    const emailLanguage = window.SBMailLanguage?.signup(signupNameField);
    const signupNameInput = form.querySelector('input[name="display_name"]');
    const countryField = form.querySelector("#signupCountryField");
    const countryInput = form.querySelector('select[name="residence_country"]');
    const countryCodes = "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" ");
    const countryNames = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["de"], { type: "region" }) : null;
    countryCodes.map(code => ({ code, name: countryNames?.of(code) || code }))
      .sort((a,b) => a.name.localeCompare(b.name, "de"))
      .forEach(({code,name}) => countryInput.add(new Option(name,code)));

    document.querySelector("#loginTab").onclick = () => setMode("login");
    document.querySelector("#signupTab").onclick = () => setMode("signup");

    function setMode(nextMode) {
      mode = nextMode;
      form.querySelector("button[type=submit]").textContent =
        mode === "login" ? "Anmelden" : "Konto erstellen";
      document.querySelector("#loginTab").className =
        `button ${mode === "login" ? "button-gold" : "button-outline"}`;
      document.querySelector("#signupTab").className =
        `button ${mode === "signup" ? "button-gold" : "button-outline"}`;
      if (forgotLink) forgotLink.hidden = mode !== "login";
      setHidden(signupNameField, mode !== "signup");
      setHidden(countryField, mode !== "signup");
      countryInput.disabled = mode !== "signup";
      if (signupNameInput) signupNameInput.required = mode === "signup";
      const passwordInput = form.querySelector('input[name="password"]');
      const passwordHint = form.querySelector("#signupPasswordHint");
      if (passwordInput) {
        if (mode === "signup") {
          passwordInput.minLength = 12;
          passwordInput.autocomplete = "new-password";
          passwordInput.setAttribute("aria-describedby", "signupPasswordHint");
        } else {
          passwordInput.removeAttribute("minlength");
          passwordInput.autocomplete = "current-password";
          passwordInput.removeAttribute("aria-describedby");
        }
      }
      setHidden(passwordHint, mode !== "signup");
    }

    setMode(mode);

    forgotLink?.addEventListener("click", async () => {
      if (!requireDatabase(status)) return;
      const emailInput = form.querySelector('input[name="email"]');
      const email = String(emailInput?.value || "").trim();
      if (!email || !emailInput?.validity.valid) {
        setStatus(status, "Gib oben die E-Mail-Adresse deines Kontos ein.", "error");
        emailInput?.focus();
        return;
      }

      forgotLink.disabled = true;
      setStatus(status, "Passwort-Reset-Link wird gesendet …");
      const isNativeApp = Boolean(
        window.Capacitor?.isNativePlatform?.() ||
        ["android", "ios"].includes(window.Capacitor?.getPlatform?.())
      );
      const redirectBase = isNativeApp ? "https://skysbridge.org" : window.location.origin;
      const redirectUrl = new URL(window.location.pathname, redirectBase);
      redirectUrl.searchParams.set("auth", "recovery");
      if (forMemorial) redirectUrl.searchParams.set("memorial", "1");
      try {
        const { error } = await db.auth.resetPasswordForEmail(email, {
          redirectTo: redirectUrl.toString()
        });
        if (error) throw error;
        setStatus(status, "Falls es ein Konto mit dieser E-Mail-Adresse gibt, haben wir einen Link zum Zurücksetzen des Passworts gesendet. Prüfe auch den Spam-Ordner.", "success");
      } catch (_) {
        setStatus(status, "Der Link konnte nicht gesendet werden. Bitte versuche es später erneut.", "error");
      } finally {
        forgotLink.disabled = false;
      }
    });

    form.onsubmit = async event => {
      event.preventDefault();
      if (!requireDatabase(status)) return;

      setStatus(status, "Bitte warten …");
      const values = new FormData(form);
      const email = values.get("email");
      const password = String(values.get("password") || "");
      if (mode === "signup" && password.length < 12) {
        setStatus(status, "Verwende mindestens 12 Zeichen.", "error");
        return;
      }
      const displayName = String(values.get("display_name") || "").trim();
      const selectedCountry = String(values.get("residence_country") || "");
      const residenceCountry = countryCodes.includes(selectedCountry) ? selectedCountry : null;

      const result = mode === "login"
        ? await db.auth.signInWithPassword({ email, password })
        : await db.auth.signUp({
            email,
            password,
            options: { data: { display_name: displayName, email_language: emailLanguage?.value || document.documentElement.lang.slice(0,2), ...(residenceCountry ? { residence_country: residenceCountry } : {}) } }
          });

      if (result.error) {
        const emailLimitReached = result.error.code === "over_email_send_rate_limit" || /email rate limit exceeded/i.test(result.error.message || "");
        setStatus(status, emailLimitReached ? 'Bestätigungs-E-Mails können vorübergehend nicht versendet werden, weil das Versandlimit erreicht ist. Bitte versuche es später erneut. Wenn du bereits ein bestätigtes Konto hast, wähle Anmelden.' : result.error.message, "error");
        return;
      }

      setStatus(
        status,
        mode === "signup"
          ? "Bitte prüfe deine E-Mails, um dein Konto zu bestätigen."
          : "Erfolgreich angemeldet.",
        "success"
      );

      if (mode === "signup" && !result.data?.session) return;
      setTimeout(async () => {
        closeModal();
        await refreshSession({ welcomeLogin: !forMemorial });
        if (forMemorial && currentUser && !currentUser.is_anonymous) {
          showMemorial();
        } else if (returnToRooms) {
          window.dispatchEvent(new Event("skysbridge:open-rooms"));
        } else {
          openMemberArea();
        }
      }, 700);
    };
  }

  function showPasswordRecovery(forMemorial = false) {
    openModal(
      "<h2 id=\"modalTitle\">Neues Passwort festlegen</h2>" +
      "<form class=\"form-grid\" id=\"passwordRecoveryForm\">" +
      "<label>Neues Passwort (mindestens 12 Zeichen)<input type=\"password\" name=\"password\" required minlength=\"12\" autocomplete=\"new-password\"></label>" +
      "<label>Neues Passwort bestätigen<input type=\"password\" name=\"confirm_password\" required minlength=\"12\" autocomplete=\"new-password\"></label>" +
      "<button class=\"button button-gold\" type=\"submit\">Neues Passwort speichern</button>" +
      "<div class=\"notice\" id=\"authStatus\" aria-live=\"polite\"></div>" +
      "</form>",
      "auth-modal-card"
    );

    const form = document.querySelector("#passwordRecoveryForm");
    addPasswordVisibilityToggles(form);
    const status = document.querySelector("#authStatus");
    form.onsubmit = async event => {
      event.preventDefault();
      if (!requireDatabase(status)) return;
      const values = new FormData(form);
      const password = String(values.get("password") || "");
      const confirmation = String(values.get("confirm_password") || "");
      if (password.length < 12) {
        setStatus(status, "Verwende mindestens 12 Zeichen.", "error");
        return;
      }
      if (password !== confirmation) {
        setStatus(status, "Die Passwörter stimmen nicht überein.", "error");
        return;
      }

      const submitButton = form.querySelector('button[type="submit"]');
      submitButton.disabled = true;
      setStatus(status, "Passwort wird gespeichert …");
      try {
        const { error } = await db.auth.updateUser({ password });
        if (error) throw error;
        setStatus(status, "Dein Passwort wurde geändert. Du bist angemeldet.", "success");
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("auth");
        cleanUrl.searchParams.delete("memorial");
        cleanUrl.hash = "";
        window.history.replaceState({}, document.title, cleanUrl.toString());
        window.setTimeout(async () => {
          closeModal();
          await refreshSession();
          if (forMemorial) showMemorial();
          else openMemberArea();
        }, 700);
      } catch (_) {
        submitButton.disabled = false;
        setStatus(status, "Das Passwort konnte nicht geändert werden. Der Link ist möglicherweise abgelaufen; fordere einen neuen an.", "error");
      }
    };
  }

  document.querySelectorAll("[data-open-memorial]").forEach(button => {
    button.addEventListener("click", async () => {
      if (!currentUser && db) {
        const { data: { user } } = await db.auth.getUser();
        if (user) currentUser = user;
      }

      if (currentUser && !currentUser.is_anonymous) {
        showMemorial();
      } else {
        showAuth(true, "signup");
      }
    });
  });

  function showMemorial() {
    openModal(`
      <h2 id="modalTitle">Gedenkstern erstellen</h2>
      <p>Stern und Anzeigename erscheinen am gemeinsamen Himmel und sind für alle sichtbar. Du kannst einen Vornamen oder Spitznamen wählen.</p>
      <form class="form-grid" id="memorialForm">
        <label>Anzeigename am Stern
          <input name="child_name" required maxlength="80">
        </label>
        <label>Deine Geschichte oder Erinnerung (freiwillig)
          <textarea name="remembrance" maxlength="5000"></textarea>
        </label>
        <div class="date-grid">
          <label>Geburtsdatum (optional)
            <input type="date" name="birth_date">
          </label>
          <label>Tag des Abschieds (optional)
            <input type="date" name="passing_date">
          </label>
        </div>
        <label>Land (optional)
          <input name="country" maxlength="80">
        </label>
        <label>Foto deines Kindes (freiwillig, JPEG, PNG oder WebP, bis 5 MB)
          <input type="file" name="photo" accept="image/jpeg,image/png,image/webp">
        </label>
        <p class="muted">Dein Foto bleibt privat, bis du die Freigabe beantragst und es für angemeldete Mitglieder freigegeben wird.</p>
        <fieldset class="star-picker">
          <legend>Sternform auswählen</legend>
          <div class="star-picker-grid">${starStyleOptionsMarkup("radiant")}</div>
        </fieldset>
        <fieldset class="star-picker" style="min-width:0">
          <legend>Wer darf die weiteren Angaben sehen?</legend>
          <label class="public-request-option">
            <input type="radio" name="visibility_mode" value="name" checked>
            <span class="public-request-option__copy">Geschichte, Daten, Land und Foto privat halten</span>
          </label>
          <label class="public-request-option">
            <input type="radio" name="visibility_mode" value="public">
            <span class="public-request-option__copy">Freigabe für angemeldete Mitglieder beantragen</span>
          </label>
        </fieldset>
        <button class="button button-gold">Stern und Namen anzeigen</button>
        <div class="notice" id="memorialStatus" hidden></div>
      </form>
    `);

    const form = document.querySelector("#memorialForm");
    const status = document.querySelector("#memorialStatus");

    form.onsubmit = async event => {
      event.preventDefault();
      if (!requireDatabase(status)) return;

      const { data: { user } } = await db.auth.getUser();
      if (!user) {
        setStatus(status, "Bitte melde dich an, bevor du einen Gedenkstern einreichst.", "error");
        return;
      }

      const values = new FormData(form);
      const displayName = String(values.get("child_name") || "").trim();
      if (!displayName) {
        setStatus(status, "Gib den Namen ein, der am Stern erscheinen soll.", "error");
        return;
      }
      const payload = {
        user_id: user.id,
        child_name: displayName,
        remembrance: values.get("remembrance"),
        country: values.get("country") || null,
        star_style: values.get("star_style") || "radiant",
        birth_date: values.get("birth_date") || null,
        passing_date: values.get("passing_date") || null,
        public_requested: values.get("visibility_mode") === "public",
        hidden_from_wall: false,
        public_name_confirmed: true
      };

      const photo = values.get("photo");
      let photoPath = null;
      if (photo instanceof File && photo.size) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(photo.type) || photo.size > 5 * 1024 * 1024) {
          setStatus(status, "Bitte wähle ein JPEG-, PNG- oder WebP-Bild mit höchstens 5 MB.", "error");
          return;
        }
        const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[photo.type];
        photoPath = `${user.id}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await db.storage.from("memorial-photos").upload(photoPath, photo, {
          contentType: photo.type,
          upsert: false
        });
        if (uploadError) {
          setStatus(status, "Das Foto konnte nicht hochgeladen werden: " + uploadError.message, "error");
          return;
        }
        payload.photo_path = photoPath;
      }

      let { error } = await db.from("memorials").insert(payload);

      if (error && !photoPath && /birth_date|passing_date|star_style/i.test(error.message || "") && !/23514|check constraint/i.test(String(error.code || "") + " " + (error.message || ""))) {
        delete payload.birth_date;
        delete payload.passing_date;
        delete payload.star_style;
        ({ error } = await db.from("memorials").insert(payload));
      }

      if (error) {
        if (photoPath) await db.storage.from("memorial-photos").remove([photoPath]);
        setStatus(status, error.message, "error");
        return;
      }

      form.reset();
      setStatus(status, payload.public_requested ? "Stern und Name sind sichtbar. Die weiteren Angaben erscheinen erst nach Freigabe." : "Stern und Name sind sichtbar; die persönlichen Angaben bleiben privat.", "success");
      await loadApprovedMemorials();
    };
  }

  document.querySelectorAll("[data-star]").forEach(element => {
    element.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!hasSignedInWallAccess()) {
        showStarAccessPrompt();
        return;
      }
      showStar(element.dataset.star);
    });
  });

  async function canCurrentUserSendLoveToStar(slug) {
    if (currentProfile?.is_admin) return true;
    if (!db || !currentUser || currentUser.is_anonymous) return false;

    try {
      const { data: star, error: starError } = await db
        .from("stars")
        .select("created_by")
        .eq("slug", slug)
        .maybeSingle();
      if (starError || !star?.created_by) return false;
      if (star.created_by === currentUser.id) return true;

      const { data: membership, error: membershipError } = await db
        .from("memorial_family_members")
        .select("invite_id")
        .eq("owner_user_id", star.created_by)
        .eq("member_user_id", currentUser.id)
        .not("accepted_at", "is", null)
        .maybeSingle();

      return !membershipError && Boolean(membership);
    } catch (error) {
      console.warn("Could not verify family access for Sky's star:", error);
      return false;
    }
  }

  async function showStar(slug) {
    const germanSkyStory =
      "Als wir erfuhren, dass es Sky gibt, war das einer der glücklichsten Momente unseres Lebens. Ihn wieder loslassen zu müssen, wurde zu unserem tiefsten Schmerz.\n\nSky kam am 9. Februar 2019 zur Welt. Wir hatten nur wenige Monate mit ihm, aber diese Monate haben unser Leben für immer verändert. Für seine Mutter und mich wird er immer unser geliebter Sohn bleiben. Durch ihn haben wir erfahren, dass es nicht darauf ankommt, wie viel Zeit wir mit einem Menschen verbringen dürfen, sondern wie sehr wir ihn lieben. Und diese Liebe wird uns ein Leben lang mit ihm verbinden.\n\nNach seinem Tod haben wir erlebt, wie still und einsam Trauer werden kann. Viele Eltern tragen ihren Schmerz allein, weil sie glauben, niemand könne wirklich verstehen, was sie verloren haben.\n\nAus der Liebe zu Sky entstand Skysbridge: ein würdevoller Ort, an dem Kinder, die viel zu früh gehen mussten, einen Namen, einen Stern und einen sichtbaren Platz in unserer Erinnerung behalten.\n\nSky ist der erste Stern im Himmel voller Sterne. Sein Licht steht am Anfang eines Ortes, an dem die Geschichten vieler Kinder weiterleuchten dürfen.";

    let star = {
      name: "Sky",
      story: germanSkyStory
    };

    const rawStarName = slug === "sky" ? "Sky" : String(star.name || "").trim();
    const starName = escapeHtml(rawStarName || "Ein geliebtes Kind");
    const memoryHeading = rawStarName
      ? `Eine Erinnerung an ${starName} teilen`
      : "Eine persönliche Erinnerung teilen";
    const storyHtml = slug === "sky" ? "" : renderStoryParagraphs(star.story);
    const canSendLove = await canCurrentUserSendLoveToStar(slug);

    openModal(`
      <article class="star-remembrance ${slug === "sky" ? `is-sky is-${window.SkyRemembrance.state()}` : ""}">
        <header class="star-remembrance-header">
          <p class="eyebrow">Ein Licht, das bleibt</p>
          <span class="star-remembrance-symbol${canSendLove ? " memorial-love-target" : ""}" aria-hidden="true">${slug === "sky" ? window.SkyRemembrance.symbol(true, undefined, Boolean(window.SkysbridgeMemorialCard?.isEnabled?.())) : '<img src="assets/memorial-star.svg?v=55" alt="">'}${canSendLove ? '<span class="memorial-greeting-effects" aria-hidden="true"><span class="memorial-love-orbit"><i>♡</i><i>♡</i><i>♡</i></span><span class="memorial-wing-orbit"><img src="assets/memorial-angel-wings.svg" alt=""></span></span>' : ""}</span>
          <h2 id="modalTitle">${starName}</h2>
          <p class="star-remembrance-subtitle">Sein Leben war kurz. Sein Licht bleibt.</p>
          ${slug === "sky" ? '<p class="memorial-detail-meta">Geboren am <time datetime="2019-02-09">9. Februar 2019</time></p>' : ""}
          ${canSendLove ? '<div class="memorial-greeting-controls"><div class="memorial-greeting-choices" role="group" aria-label="Gruß und saisonale Effekte auswählen"><button type="button" class="memorial-love-button memorial-love-choice" data-greeting="heart"><span aria-hidden="true">♡</span>Herz</button><button type="button" class="memorial-love-button memorial-love-choice" data-greeting="wings"><span aria-hidden="true">✦</span>Flügel</button><button type="button" class="memorial-love-button memorial-seasonal-choice" data-seasonal="snow" aria-label="Schneefall" aria-pressed="false"><span aria-hidden="true">❄</span>Schneefall</button></div><button type="button" class="memorial-greeting-sound-toggle is-enabled" data-greeting-sound-toggle aria-pressed="true" aria-label="Ton ausschalten" title="Ton ausschalten" data-sound-on-label="Ton ausschalten" data-sound-off-label="Ton einschalten"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 10v4h3l5 4V6l-5 4H4Z"></path><path class="memorial-sound-waves" d="M16 9a5 5 0 0 1 0 6M18.5 6.5a8.5 8.5 0 0 1 0 11"></path><path class="memorial-sound-muted" d="m16 9 5 6m0-6-5 6"></path></svg></button></div><p class="memorial-love-status" id="memorialLoveStatus" aria-live="polite">Wähle einen Gruß – nur für dich und deine Familie</p>' : ""}
        </header>

        ${slug === "sky" ? `<figure class="sky-footprints">
          <div class="sky-footprints-image"><img src="assets/sky-footprints-original.jpg" width="864" height="1536" alt="Skys zwei blaue Fußabdrücke auf Papier" decoding="async"></div>
          <figcaption>Skys Fußabdrücke</figcaption>
        </figure>` : ""}

        ${slug === "sky" ? "" : `<div class="star-story-copy">${storyHtml}</div>\n        <div class="star-story-divider" aria-hidden="true"><span>✦</span></div>`}

        <section class="memory-section" aria-labelledby="memoryHeading">
          <p class="eyebrow">Persönliche Worte</p>
          <h3 id="memoryHeading">${memoryHeading}</h3>
          <p class="memory-intro">
            Du und deine bestätigten Familienmitglieder könnt hier private Erinnerungen hinterlassen.
          </p>

          <form class="form-grid memory-form" id="memoryForm">
            <label>Dein Name
              <input name="author_name" maxlength="80" autocomplete="name" required>
            </label>
            <label>Deine persönlichen Worte
              <textarea name="message" maxlength="800" required></textarea>
            </label>
            <button class="button button-gold" type="submit">Erinnerung speichern</button>
            <div class="notice memory-notice" id="memoryStatus">
              Deine Erinnerung wird sofort gespeichert und bleibt in deiner Familie.
            </div>
          </form>
        </section>
      </article>
    `, "star-modal-card");
    {
      const skyState = slug === "sky" ? window.SkyRemembrance.state() : "standard";
      window.SkysbridgeMemorialCard?.enhance(modalCard, {
        kind: "sky",
        state: skyState,
        audience: canSendLove ? "owner" : "member",
        // Only the existing annual remembrance candle is shown; no participation is inferred.
        candles: skyState === "anniversary" ? [{ kind: "annual" }] : []
      });
      // Personal family candles: authorised and resolved on the server (owner / accepted family only).
      window.SkysbridgeFamilyCandles?.attach(modalCard, {
        db, starSlug: slug, annual: skyState === "anniversary",
        signedIn: Boolean(currentUser && !currentUser.is_anonymous)
      });
    }

    const loveButtons = modalContent.querySelectorAll(".memorial-love-choice");
    const loveTarget = modalContent.querySelector(".memorial-love-target");
    const loveStatus = modalContent.querySelector("#memorialLoveStatus");
    const snowButton = modalContent.querySelector("[data-seasonal=\"snow\"]");
    const soundToggle = modalContent.querySelector("[data-greeting-sound-toggle]");
    let greetingSoundsEnabled = true;
    soundToggle?.addEventListener("click", () => {
      greetingSoundsEnabled = !greetingSoundsEnabled;
      soundToggle.setAttribute("aria-pressed", String(greetingSoundsEnabled));
      soundToggle.classList.toggle("is-enabled", greetingSoundsEnabled);
      const label = greetingSoundsEnabled
        ? soundToggle.dataset.soundOnLabel
        : soundToggle.dataset.soundOffLabel;
      soundToggle.setAttribute("aria-label", label);
      soundToggle.title = label;
      if (!greetingSoundsEnabled) stopGreetingAudio();
    });
    let skySnowTimer = null;
    snowButton?.addEventListener("click", () => {
      if (!canSendLove || !modalCard) return;
      window.clearTimeout(skySnowTimer);
      modalCard.querySelector(".memorial-card-snowfall")?.remove();
      modalCard.classList.remove("is-snowing");
      const snowfall = document.createElement("span");
      snowfall.className = "memorial-card-snowfall";
      snowfall.setAttribute("aria-hidden", "true");
      snowfall.style.setProperty("--snowfall-distance", Math.max(280, modalCard.clientHeight + 24) + "px");
      for (let index = 0; index < 18; index += 1) {
        const flake = document.createElement("i");
        flake.textContent = "❄";
        flake.style.setProperty("--flake-x", (Math.random() * 100).toFixed(2) + "%");
        flake.style.setProperty("--flake-size", (9 + Math.random() * 9).toFixed(1) + "px");
        flake.style.setProperty("--flake-duration", (3.1 + Math.random() * 1.5).toFixed(2) + "s");
        flake.style.setProperty("--flake-delay", (Math.random() * 1.05).toFixed(2) + "s");
        flake.style.setProperty("--flake-drift", (Math.random() * 44 - 22).toFixed(1) + "px");
        snowfall.append(flake);
      }
      modalCard.append(snowfall);
      modalCard.classList.add("is-snowing");
      snowButton.setAttribute("aria-pressed", "true");
      if (loveStatus) loveStatus.textContent = "Schnee fällt über Skys Karte.";
      skySnowTimer = window.setTimeout(() => {
        snowfall.remove();
        modalCard.classList.remove("is-snowing");
        snowButton.setAttribute("aria-pressed", "false");
        if (loveStatus) loveStatus.textContent = "Wähle einen Gruß – nur für dich und deine Familie";
        skySnowTimer = null;
      }, 5200);
    });
    let loveAnimationTimer = null;
    loveButtons.forEach(button => button.addEventListener("click", () => {
      if (!canSendLove || !loveTarget) return;
      const greeting = button.dataset.greeting;
      const classByGreeting = {
        heart: "is-sending-love",
        wings: "is-sending-wings"
      };
      const statusByGreeting = {
        heart: "Ein Herzgruß umkreist den Stern.",
        wings: "Schützende Engelsflügel entfalten sich hinter dem Stern."
      };
      const greetingDuration = greeting === "wings" ? 3600 : 3800;
      const nextClass = classByGreeting[greeting];
      if (!nextClass) return;
      window.clearTimeout(loveAnimationTimer);
      ["is-sending-love", "is-sending-wings"].forEach(className => {
        loveTarget.classList.remove(className);
      });
      void loveTarget.offsetWidth;
      loveTarget.classList.add(nextClass);
      if (greetingSoundsEnabled) playGreetingSound(greeting);
      loveButtons.forEach(choice => choice.classList.toggle("is-active", choice === button));
      if (loveStatus) loveStatus.textContent = statusByGreeting[greeting];
      loveAnimationTimer = window.setTimeout(() => {
        stopGreetingAudio(420);
        ["is-sending-love", "is-sending-wings"].forEach(className => {
          loveTarget.classList.remove(className);
        });
        loveButtons.forEach(choice => choice.classList.remove("is-active"));
        if (loveStatus) loveStatus.textContent = "Nur für dich und deine Familie";
      }, greetingDuration);
    }));
    const form = document.querySelector("#memoryForm");
    const status = document.querySelector("#memoryStatus");

    form.onsubmit = async event => {
      event.preventDefault();
      if (!requireDatabase(status)) return;

      const { data: { user } } = await db.auth.getUser();
      if (!user) {
        setStatus(status, "Bitte melde dich an, bevor du persönliche Worte einreichst.", "error");
        return;
      }

      const values = new FormData(form);
      const { error } = await db.from("memories").insert({
        star_slug: slug,
        user_id: user.id,
        author_name: values.get("author_name"),
        message: values.get("message")
      });

      if (error) {
        setStatus(status, error.message, "error");
        return;
      }

      form.reset();
      setStatus(status, "Deine Erinnerung wurde privat gespeichert.", "success");
    };
    const starModalGeneration = modalRequestGeneration;
    if (db && slug !== "sky") {
      db.from("stars")
        .select("name,story")
        .eq("slug", slug)
        .eq("is_public", true)
        .maybeSingle()
        .then(({ data }) => {
          if (!data || starModalGeneration !== modalRequestGeneration || modal.hidden) return;
          const storyCopy = modalContent.querySelector(".star-story-copy");
          const legacyGermanOpening = "Als ich von Sky erfuhr, war das der glücklichste Moment meines Lebens. Ihn wieder gehen lassen zu müssen, wurde zu meinem tiefsten Schmerz.";
          const currentGermanOpening = "Als ich erfuhr, dass es Sky gibt, war das einer der glücklichsten Momente meines Lebens. Ihn wieder loslassen zu müssen, wurde zu meinem tiefsten Schmerz.";
          const story = String(data.story || "").replace(legacyGermanOpening, currentGermanOpening);
          if (storyCopy) storyCopy.innerHTML = renderStoryParagraphs(story);
          const title = modalContent.querySelector("#modalTitle");
          if (title) title.textContent = data.name || "Ein geliebtes Kind";
          const heading = modalContent.querySelector("#memoryHeading");
          if (heading) heading.textContent = data.name
            ? `Eine Erinnerung an ${data.name} teilen`
            : "Eine persönliche Erinnerung teilen";
        })
        .catch(error => console.warn("Der Sterntext konnte nicht geladen werden:", error));
    }
  }


  function buildCelestialSky() {
    const sky = document.querySelector(".celestial-wall");
    if (!sky || sky.querySelector(".ambient-star")) return;

    let seed = 8875;
    const random = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    for (let index = 0; index < 118; index += 1) {
      const star = document.createElement("span");
      const size = random() < .82 ? .7 + random() * 1.25 : 2 + random() * 1.8;
      star.className = "ambient-star";
      star.setAttribute("aria-hidden", "true");
      star.style.setProperty("--x", `${(random() * 100).toFixed(2)}%`);
      star.style.setProperty("--y", `${(random() * 100).toFixed(2)}%`);
      star.style.setProperty("--size", `${size.toFixed(2)}px`);
      star.style.setProperty("--alpha", (.28 + random() * .66).toFixed(2));
      star.style.setProperty("--duration", `${(3.8 + random() * 7.4).toFixed(2)}s`);
      star.style.setProperty("--delay", `${(-random() * 9).toFixed(2)}s`);
      star.style.setProperty("--warmth", random() > .82 ? "#f7e4b0" : random() > .55 ? "#d9ecff" : "#ffffff");
      sky.appendChild(star);
    }

    for (let index = 0; index < 72; index += 1) {
      const star = document.createElement("span");
      const x = random() * 112 - 6;
      const diagonalCenter = 82 - x * .58;
      const spread = random() < .78 ? 9 : 16;
      const y = diagonalCenter + (random() - .5) * spread;
      star.className = "ambient-star milky-star";
      star.setAttribute("aria-hidden", "true");
      star.style.setProperty("--x", `${x.toFixed(2)}%`);
      star.style.setProperty("--y", `${y.toFixed(2)}%`);
      star.style.setProperty("--size", `${(.5 + random() * 1.25).toFixed(2)}px`);
      star.style.setProperty("--alpha", (.22 + random() * .5).toFixed(2));
      star.style.setProperty("--duration", `${(5.5 + random() * 8).toFixed(2)}s`);
      star.style.setProperty("--delay", `${(-random() * 10).toFixed(2)}s`);
      star.style.setProperty("--warmth", random() > .74 ? "#f3e6c5" : "#dfefff");
      sky.appendChild(star);
    }


  }

  buildCelestialSky();

  let approvedMemorials = [];
  let viewerMemorialIds = new Set();
  let memorialLoadGeneration = 0;
  let wallUserId;
  let wallIsMember = false;
  const offlineWallEnabled = document.documentElement.classList.contains("native-app");

  function updateSkyCardAccess(isMember) {
    const skyCard = document.querySelector('[data-star="sky"]');
    if (skyCard) {
      if (!skyCard.dataset.memberMarkup) skyCard.dataset.memberMarkup = skyCard.innerHTML;
      skyCard.disabled = false;
      skyCard.setAttribute("aria-label", isMember ? "Skys Geschichte öffnen" : "Anmelden, um Skys Geschichte zu entdecken");
      skyCard.innerHTML = isMember
        ? skyCard.dataset.memberMarkup
        : `<span class="memorial-symbol"><span class="sky-symbol">✦</span></span><strong>Sky</strong>`;
    }
    setHidden(document.querySelector(".wall-controls"), false);
    setHidden(document.querySelector("#memorialSort")?.closest("label"), !isMember);
  }

  function setWallLoading(loading) {
    document.querySelector("#memorialGrid")?.setAttribute("aria-busy", String(loading));
  }

  const publicWallCacheKey = "skysbridge-public-stars-v4";
  const memberWallCachePrefix = "skysbridge-member-stars-v4:";
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key === "skysbridge-public-stars-v3" || key?.startsWith("skysbridge-member-stars-v3:")) localStorage.removeItem(key);
    }
  } catch (_) {}

  function readWallCache(key) {
    try {
      const cache = JSON.parse(localStorage.getItem(key) || "null");
      return cache && Array.isArray(cache.items) ? cache : null;
    } catch {
      return null;
    }
  }

  function writeWallCache(key, cache) {
    try {
      localStorage.setItem(key, JSON.stringify({ ...cache, saved_at: Date.now() }));
    } catch (error) {
      console.warn("Saved star cache unavailable:", error);
    }
  }

  function restoreWallCache(user) {
    wallIsMember = Boolean(user && !user.is_anonymous);
    wallUserId = wallIsMember ? user.id : null;

    const memberCache = wallIsMember
      ? readWallCache(`${memberWallCachePrefix}${user.id}`)
      : null;
    if (memberCache && memberCache.user_id === user.id) {
      approvedMemorials = memberCache.items;
      viewerMemorialIds = new Set(Array.isArray(memberCache.viewer_ids) ? memberCache.viewer_ids : []);
    } else {
      const publicCache = readWallCache(publicWallCacheKey);
      approvedMemorials = publicCache
        ? publicCache.items.map(item => ({ id: item.id, child_name: item.child_name, star_style: item.star_style, is_public: item.is_public }))
        : [];
      viewerMemorialIds = new Set();
    }

    updateSkyCardAccess(wallIsMember);
    renderApprovedMemorials(true);
    return Boolean(memberCache || readWallCache(publicWallCacheKey));
  }

  function rememberWallCache(user, publicShapes) {
    const publicItems = (publicShapes || []).map(item => ({
      id: item.id,
      child_name: item.child_name,
      star_style: item.star_style || "radiant",
      is_public: Boolean(item.public_requested && item.approved)
    }));
    writeWallCache(publicWallCacheKey, { items: publicItems });

    if (!user || user.is_anonymous) return;
    const safeMemberItems = publicItems;
    const publicViewerIds = [];
    writeWallCache(`${memberWallCachePrefix}${user.id}`, {
      user_id: user.id,
      items: safeMemberItems,
      viewer_ids: publicViewerIds
    });
  }

  function showOfflineWallStatus(status, hasSavedStars) {
    status.textContent = hasSavedStars
      ? 'Gespeicherte Sterne werden angezeigt. Bei Verbindung wird der aktuelle Stand geladen.'
      : 'Du bist offline. Sky bleibt sichtbar; die Sterne werden aktualisiert, sobald du wieder online bist.';
  }

  function sameMonthAndDay(value, today = new Date()) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || "").slice(0, 10));
    if (!match) return false;
    const [, year, month, day] = match.map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) return false;
    return month === today.getMonth() + 1 && day === today.getDate();
  }

  function formatPlainDate(value) {
    if (!value) return "";
    const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", year: "numeric" }).format(date);
  }

  function memorialDateLine(item) {
    const birth = formatPlainDate(item.birth_date);
    const passing = formatPlainDate(item.passing_date);
    if (birth && passing) return `${birth} — ${passing}`;
    if (birth) return `Geboren am ${birth}`;
    if (passing) return `In Erinnerung seit ${passing}`;
    return "";
  }

  function memorialDayState(item, today = new Date()) {
    // The remembrance anniversary takes priority when both dates share the same month and day.
    if (sameMonthAndDay(item.passing_date, today)) return "anniversary";
    if (sameMonthAndDay(item.birth_date, today)) return "birthday";
    return "standard";
  }

  function memorialSymbolMarkup(state, detailed = false, requestedStyle = "radiant") {
    if (state === "anniversary") {
      return `<img class="memorial-candle-image" src="assets/memorial-candle.svg" alt="${detailed ? "Eine brennende Gedenkkerze" : ""}">`;
    }

    const allowedStyles = ["radiant","classic","guiding","halo","signature","comet","petal","north","morning","evening","heart","spark","christmas","snow","six_point","seven_point","eight_point","north_star","double_star","silver","amber","radiant_v2","classic_v2","guiding_v2","north_v2","heart_v2","spark_v2"];
    const style = allowedStyles.includes(requestedStyle) ? requestedStyle : "radiant";
    const depth = ["radiant_v2","classic_v2","guiding_v2","north_v2","heart_v2","spark_v2","six_point","seven_point","eight_point","north_star","double_star","silver","amber","halo"].includes(style) ? "" : [1, 2, 3, 4, 5].map((layer) => `<span class="memorial-star-depth star-${style}" style="--star-depth:${layer}px"></span>`).join("");
    return `<span class="memorial-star-volume" aria-hidden="true">${depth}<span class="memorial-star-shape star-${style}"></span></span>`;
  }

  function starStyleOptionsMarkup(requestedStyle = "radiant") {
    const optionsByLanguage = {"de":[["radiant","Strahlend"],["classic","Klassisch"],["guiding","Wegweiser"],["north","Polarstern"],["heart","Herzensstern"],["spark","Funkenstern"],["evening","Abendstern"],["radiant_v2","Strahlend – facettiert"],["classic_v2","Klassisch – facettiert"],["guiding_v2","Wegweiser – facettiert"],["six_point","Sechszackig"],["seven_point","Siebenzackig"],["north_star","Nordstern"],["signature","Skys Stern"],["double_star","Doppelstern"],["heart_v2","Herzensstern – facettiert"],["spark_v2","Funkenstern – facettiert"],["north_v2","Polarstern – facettiert"],["silver","Silberstern"],["amber","Bernsteinstern"]],"en":[["radiant","Radiant"],["classic","Classic"],["guiding","Guiding"],["north","Polar Star"],["heart","Heart Star"],["spark","Sparkle Star"],["evening","Evening Star"],["radiant_v2","Radiant – faceted"],["classic_v2","Classic – refined"],["guiding_v2","Guiding – faceted"],["six_point","Six-Pointed"],["seven_point","Seven-Pointed"],["north_star","North Star"],["signature","Sky’s Star"],["double_star","Double Star"],["heart_v2","Heart Star – refined"],["spark_v2","Sparkle Star – faceted"],["north_v2","Polar Star – faceted"],["silver","Silver Star"],["amber","Amber Star"]],"es":[["radiant","Brillante"],["classic","Clásica"],["guiding","Guía"],["north","Estrella polar"],["heart","Estrella corazón"],["spark","Estrella chispeante"],["evening","Estrella vespertina"],["radiant_v2","Brillante – facetada"],["classic_v2","Clásica – refinada"],["guiding_v2","Guía – facetada"],["six_point","Seis puntas"],["seven_point","Siete puntas"],["north_star","Estrella del norte"],["signature","Estrella de Sky"],["double_star","Estrella doble"],["heart_v2","Estrella corazón – refinada"],["spark_v2","Estrella chispeante – facetada"],["north_v2","Estrella polar – facetada"],["silver","Estrella plateada"],["amber","Estrella ámbar"]]};
    const legacyByLanguage = {"de":[["morning","Morgenstern"],["comet","Komet"],["petal","Blütenstern"],["christmas","Weihnachtsstern"],["snow","Schneestern"],["eight_point","Achtzackig"],["halo","Halostern"]],"en":[["morning","Morning Star"],["comet","Comet"],["petal","Blossom Star"],["christmas","Christmas Star"],["snow","Snow Star"],["eight_point","Eight-Pointed"],["halo","Halo Star"]],"es":[["morning","Estrella matutina"],["comet","Cometa"],["petal","Estrella flor"],["christmas","Estrella navideña"],["snow","Estrella de nieve"],["eight_point","Ocho puntas"],["halo","Estrella halo"]]};
    const lang = (document.documentElement.lang || "en").slice(0, 2);
    const options = [...(optionsByLanguage[lang] || optionsByLanguage.en)];
    const legacy = (legacyByLanguage[lang] || legacyByLanguage.en).find(([value]) => value === requestedStyle);
    if (legacy) options.push(legacy);
    const selectedStyle = options.some(([value]) => value === requestedStyle) ? requestedStyle : "radiant";
    return options.map(([value, label]) => {
      return `<label class="star-choice"><input type="radio" name="star_style" value="${value}"${value === selectedStyle ? " checked" : ""} required><span class="star-choice-preview star-${value}" aria-hidden="true"></span><span>${label}</span></label>`;
    }).join("");
  }

  async function memorialPhotoUrl(path) {
    if (!path || !db) return null;
    const { data: before } = await db.auth.getUser();
    if (!before?.user) return null;
    const { data, error } = await db.storage.from("memorial-photos").download(path);
    if (error || !data) {
      if (error) console.warn("Memorial photo unavailable:", error);
      return null;
    }
    const { data: after } = await db.auth.getUser();
    if (after?.user?.id !== before.user.id) return null;
    return URL.createObjectURL(data);
  }

  function openApprovedMemorial(item) {
    const state = memorialDayState(item);
    const dayLabel =
      state === "anniversary"
        ? "Heute in liebevoller Erinnerung"
        : state === "birthday"
          ? "Zum Geburtstag in liebevoller Erinnerung"
          : "Ein Licht, das bleibt";
    const dateLine = memorialDateLine(item);
    const canWriteMemory = Boolean(item.is_star_owner || item.is_family);
    const canSendLove = Boolean(item.is_owner || currentProfile?.is_admin);

    openModal(`
      <article class="memorial-detail-card is-${state}">
        <p class="eyebrow">${dayLabel}</p>
        <div class="memorial-detail-symbol${canSendLove ? " memorial-love-target" : ""}">
          ${memorialSymbolMarkup(state === "anniversary" && window.SkysbridgeMemorialCard?.isEnabled?.() ? "standard" : state, true, item.star_style)}
          ${canSendLove ? '<span class="memorial-greeting-effects" aria-hidden="true"><span class="memorial-love-orbit"><i>♡</i><i>♡</i><i>♡</i></span><span class="memorial-wing-orbit"><img src="assets/memorial-angel-wings.svg" alt=""></span><span class="memorial-snowfall"><i>❄</i><i>❄</i><i>❄</i><i>❄</i><i>❄</i><i>❄</i><i>❄</i><i>❄</i></span></span>' : ""}
        </div>
        <h2 id="modalTitle">${escapeHtml(item.child_name || "Für immer geliebt")}</h2>
        ${item.is_star_owner ? `
        <details class="memorial-star-style-settings">
          <summary>Sternform anpassen</summary>
          <form id="memorialStarStyleForm">
            <fieldset class="star-picker">
              <legend>Wähle eine andere Sternform</legend>
              <div class="star-picker-grid">${starStyleOptionsMarkup(item.star_style || "radiant")}</div>
            </fieldset>
            <button class="button button-gold" type="submit">Sternform speichern</button>
            <div class="notice" id="memorialStarStyleStatus" role="status"></div>
          </form>
        </details>` : ""}
        ${dateLine ? `<p class="memorial-detail-meta">${escapeHtml(dateLine)}</p>` : ""}
        ${item.country ? `<p class="memorial-detail-meta">${escapeHtml(item.country)}</p>` : ""}
        ${canSendLove ? '<div class="memorial-greeting-controls"><div class="memorial-greeting-choices" role="group" aria-label="Gruß auswählen"><button type="button" class="memorial-love-button memorial-love-choice" data-greeting="heart"><span aria-hidden="true">♡</span>Herz</button><button type="button" class="memorial-love-button memorial-love-choice" data-greeting="wings"><span aria-hidden="true">✦</span>Flügel</button><button type="button" class="memorial-love-button memorial-seasonal-choice" data-seasonal="snow" aria-label="Schneefall"><span aria-hidden="true">❄</span>Schneefall</button></div><button type="button" class="memorial-greeting-sound-toggle is-enabled" data-greeting-sound-toggle aria-pressed="true" aria-label="Ton ausschalten" title="Ton ausschalten" data-sound-on-label="Ton ausschalten" data-sound-off-label="Ton einschalten"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 10v4h3l5 4V6l-5 4H4Z"></path><path class="memorial-sound-waves" d="M16 9a5 5 0 0 1 0 6M18.5 6.5a8.5 8.5 0 0 1 0 11"></path><path class="memorial-sound-muted" d="m16 9 5 6m0-6-5 6"></path></svg></button></div><p class="memorial-love-status" id="memorialLoveStatus" aria-live="polite">Wähle einen Gruß – nur für dich und deine Familie</p>' : ""}
        ${item.photo_path ? '<div class="memorial-detail-photo-slot"></div>' : ""}
        <div class="star-story-divider" aria-hidden="true"><span>✦</span></div>
        <div class="memorial-detail-story">${renderStoryParagraphs(item.remembrance)}</div>
        <section class="memory-section" id="memorySection" aria-labelledby="memoryHeading"${canWriteMemory ? "" : " hidden"}>
          <p class="eyebrow">Worte der Erinnerung</p>
          <h3 id="memoryHeading">Erinnerungen</h3>
${canWriteMemory ? `          <p class="memory-intro">Erinnerungen und Fotos bleiben privat und sind nur für den Sternbesitzer und bestätigte Familienmitglieder sichtbar.</p>
          <form class="form-grid memory-form" id="memoryForm">
            <label>Dein Name<input type="text" name="author_name" required maxlength="80" autocomplete="name"></label>
            <label>Deine Erinnerung<textarea name="message" required maxlength="800"></textarea></label>
            <button class="button button-gold" type="submit">Erinnerung speichern</button>
            <div class="notice" id="memoryStatus">Deine Erinnerung wird sofort privat gespeichert.</div>
          </form>` : ""}
        </section>
      </article>
    `, "star-modal-card");
    window.SkysbridgeMemorialCard?.enhance(modalCard, {
      kind: "memorial",
      state,
      audience: item.is_star_owner ? "owner" : item.is_family ? "family" : "member",
      // Only the existing annual remembrance candle is shown; no participation is inferred.
      candles: state === "anniversary" ? [{ kind: "annual" }] : []
    });
    window.SkysbridgeFamilyCandles?.attach(modalCard, {
      db, memorialId: item.id, annual: state === "anniversary",
      signedIn: Boolean(currentUser && !currentUser.is_anonymous)
    });
    window.dispatchEvent(new CustomEvent("skysbridge:open-memorial", { detail: { memorialId: item.id } }));

    const loveButtons = modalContent.querySelectorAll(".memorial-love-choice");
    const loveTarget = modalContent.querySelector(".memorial-love-target");
    const loveStatus = modalContent.querySelector("#memorialLoveStatus");
    const soundToggle = modalContent.querySelector("[data-greeting-sound-toggle]");
    let greetingSoundsEnabled = true;
    soundToggle?.addEventListener("click", () => {
      greetingSoundsEnabled = !greetingSoundsEnabled;
      soundToggle.setAttribute("aria-pressed", String(greetingSoundsEnabled));
      soundToggle.classList.toggle("is-enabled", greetingSoundsEnabled);
      const label = greetingSoundsEnabled
        ? soundToggle.dataset.soundOnLabel
        : soundToggle.dataset.soundOffLabel;
      soundToggle.setAttribute("aria-label", label);
      soundToggle.title = label;
      if (!greetingSoundsEnabled) stopGreetingAudio();
    });
    const seasonalButtons = modalContent.querySelectorAll(".memorial-seasonal-choice");
    let seasonalAnimationTimer = null;
    seasonalButtons.forEach(button => button.addEventListener("click", () => {
      if (!canSendLove || !loveTarget) return;
      const effect = button.dataset.seasonal;
      if (effect === "snow") {
        window.clearTimeout(seasonalAnimationTimer);
        loveTarget.classList.remove("is-snowing");
        void loveTarget.offsetWidth;
        loveTarget.classList.add("is-snowing");
        if (loveStatus) loveStatus.textContent = "Schnee fällt um den Stern.";
        seasonalAnimationTimer = window.setTimeout(() => {
          loveTarget.classList.remove("is-snowing");
          if (loveStatus) loveStatus.textContent = "Wähle einen Gruß – nur für dich und deine Familie";
        }, 4600);
        return;
      }
    }));
    let loveAnimationTimer = null;
    loveButtons.forEach(button => button.addEventListener("click", () => {
      if (!canSendLove || !loveTarget) return;
      const greeting = button.dataset.greeting;
      const classByGreeting = {
        heart: "is-sending-love",
        wings: "is-sending-wings"
      };
      const statusByGreeting = {
        heart: "Ein Herzgruß umkreist den Stern.",
        wings: "Schützende Engelsflügel entfalten sich hinter dem Stern."
      };
      const greetingDuration = greeting === "wings" ? 3600 : 3800;
      const nextClass = classByGreeting[greeting];
      if (!nextClass) return;
      window.clearTimeout(loveAnimationTimer);
      ["is-sending-love", "is-sending-wings"].forEach(className => {
        loveTarget.classList.remove(className);
      });
      void loveTarget.offsetWidth;
      loveTarget.classList.add(nextClass);
      if (greetingSoundsEnabled) playGreetingSound(greeting);
      loveButtons.forEach(choice => choice.classList.toggle("is-active", choice === button));
      if (loveStatus) loveStatus.textContent = statusByGreeting[greeting];
      loveAnimationTimer = window.setTimeout(() => {
        stopGreetingAudio(420);
        ["is-sending-love", "is-sending-wings"].forEach(className => {
          loveTarget.classList.remove(className);
        });
        loveButtons.forEach(choice => choice.classList.remove("is-active"));
        if (loveStatus) loveStatus.textContent = "Nur für dich und deine Familie";
      }, greetingDuration);
    }));
    const photoGeneration = modalRequestGeneration;
    if (item.photo_path) {
      memorialPhotoUrl(item.photo_path).then(photoUrl => {
        const slot = modalContent.querySelector(".memorial-detail-photo-slot");
        if (!photoUrl) return;
        if (photoGeneration !== modalRequestGeneration || modal.hidden || !slot) {
          URL.revokeObjectURL(photoUrl);
          return;
        }
        const photo = document.createElement("img");
        photo.className = "memorial-detail-photo";
        photo.src = photoUrl;
        photo.alt = item.child_name || "";
        slot.replaceWith(photo);
        modalPhotoUrl = photoUrl;
      }).catch(error => console.warn("Could not load the memorial photo:", error));
    }
  }

  function showPrivateStarNotice(item) {
    const canRequest = Boolean(item?.id && !item.is_owner && !item.is_family);
    openModal(`
      <p class="eyebrow">Die Erinnerungen sind privat</p>
      <h2 id="modalTitle">${escapeHtml(item.child_name || "Für immer geliebt")}</h2>
      <p>Die Erinnerung hinter diesem Stern ist privat und nur für die Familie sichtbar.</p>
      ${canRequest ? `<button class="button button-gold family-access-request-button" type="button">${currentUser && !currentUser.is_anonymous ? "Familienzugang anfragen" : "Anmelden, um Familienzugang anzufragen"}</button>` : ""}
    `, "star-access-card");
    window.SkysbridgeMemorialCard?.enhance(modalCard, { kind: "notice" });
    if (!canRequest) return;
    modalContent?.querySelector(".family-access-request-button")?.addEventListener("click", async event => {
      const button = event.currentTarget;
      if (!currentUser || currentUser.is_anonymous) { showStarAccessPrompt(); return; }
      if (!db) return;
      button.disabled = true;
      const { error } = await db.from("memorial_family_requests").insert({
        memorial_id: item.id,
        requester_user_id: currentUser.id,
        requester_email: String(currentUser.email || "").trim().toLowerCase(),
        requester_name: String(currentProfile?.display_name || currentUser.email?.split("@")[0] || "Mitglied bei Skysbridge").trim().slice(0, 80)
      });
      if (error) {
        button.disabled = false;
        const notice = document.createElement("p");
        notice.className = "notice error";
        notice.textContent = error.code === "23505" ? "Du hast für diesen Stern bereits Familienzugang angefragt." : "Die Anfrage konnte nicht gesendet werden. Bitte versuche es erneut.";
        button.insertAdjacentElement("afterend", notice);
        return;
      }
      button.textContent = "Anfrage gesendet";
      button.disabled = true;
      const notice = document.createElement("p");
      notice.className = "notice success";
      notice.textContent = "Deine Anfrage wurde an die Familie gesendet. Sie kann dich zum Teilen von Erinnerungen an diesem Stern einladen.";
      button.insertAdjacentElement("afterend", notice);
    });
  }
  function renderApprovedMemorials(resolved = false) {
    const grid = document.querySelector("#memorialGrid");
    const status = document.querySelector("#wallStatus");
    if (!grid || !status) return;
    if (grid.getAttribute("aria-busy") === "true" && resolved !== true) return;

    grid.querySelectorAll("[data-public-memorial]").forEach(card => card.remove());

    const skyCard = grid.querySelector('[data-star="sky"]');
    updateSkyCardAccess(wallIsMember);
    skyCard?.classList.remove("is-secondary-light");
    skyCard?.style.removeProperty("--star-x");
    skyCard?.style.removeProperty("--star-y");

    if (!wallIsMember) {
      const plane = window.SkysbridgeSkyMap?.plane || grid;
      plane.querySelectorAll(".guest-star-only").forEach(card => card.remove());
      const guestSearch = String(document.querySelector("#memorialSearch")?.value || "").trim().toLowerCase();
      const guestRows = approvedMemorials.filter(item => !guestSearch || String(item.child_name || "").toLowerCase().includes(guestSearch));
      guestRows.forEach((item, index) => {
        const star = document.createElement("button");
        const childName = item.child_name || "Für immer geliebt";
        const isPrivate = !item.is_public;
        star.type = "button";
        star.className = `memorial-card is-standard guest-star-only${isPrivate ? " is-private-wall-star" : ""}`;
        star.dataset.publicMemorial = `guest-${index}`;
        star.setAttribute("aria-label", isPrivate
          ? `${childName}. Die Erinnerungen sind privat.`
          : `Melde dich an, um die öffentliche Erinnerung zu lesen: ${childName}.`);
        star.innerHTML = `<span class="memorial-symbol">${memorialSymbolMarkup("standard", false, item.star_style)}</span><strong>${escapeHtml(childName)}</strong>`;
        star.addEventListener("click", () => isPrivate ? showPrivateStarNotice(item) : showStarAccessPrompt());
        plane.appendChild(star);
      });
      window.SkysbridgeSkyMap?.layout([...plane.querySelectorAll(".guest-star-only")], skyCard, null);
      status.textContent = guestSearch && !guestRows.length ? "Keine passenden Sterne gefunden." : "";
      return;
    }

    const search = String(document.querySelector("#memorialSearch")?.value || "").trim().toLowerCase();
    const sort = document.querySelector("#memorialSort")?.value || "newest";
    let rows = approvedMemorials.filter(item =>
      !search ||
      String(item.child_name || "").toLowerCase().includes(search)
    );

    rows = [...rows].sort((a, b) => {
      if (sort === "az") return String(a.child_name || "").localeCompare(String(b.child_name || ""));
      const aTime = new Date(a.created_at || 0).getTime();
      const bTime = new Date(b.created_at || 0).getTime();
      return sort === "oldest" ? aTime - bTime : bTime - aTime;
    });

    const viewerCenter = rows.find(item => viewerMemorialIds.has(item.id));
    if (viewerCenter && skyCard) {
      skyCard.classList.add("is-secondary-light");
      skyCard.style.setProperty("--star-x", "72%");
      skyCard.style.setProperty("--star-y", "34%");
    }

    rows.forEach((item, index) => {
      if (!item.is_public && !item.is_owner) {
        const star = document.createElement("button");
        const childName = item.child_name || "Für immer geliebt";
        star.type = "button";
        star.className = "memorial-card is-standard is-private-wall-star";
        star.dataset.publicMemorial = item.id;
        star.setAttribute("aria-label", `${childName}. Die Erinnerungen sind privat.`);
        star.style.animationDelay = `${(index % 7) * -.65}s`;
        star.innerHTML = `<span class="memorial-symbol">${memorialSymbolMarkup("standard", false, item.star_style)}</span><strong>${escapeHtml(childName)}</strong>`;
        star.addEventListener("click", () => showPrivateStarNotice(item));
        grid.appendChild(star);
        return;
      }

      const state = item.is_public ? memorialDayState(item) : "standard";
      const card = document.createElement("button");
      card.type = "button";
      card.className = `memorial-card is-${state}${item.is_public ? "" : " is-private-owner-star"}`;
      card.dataset.publicMemorial = item.id;
      if (item.id === viewerCenter?.id) card.classList.add("is-viewer-center");
      card.setAttribute("aria-label", item.is_public
        ? `Gedenkseite für ${item.child_name || "ein Kind"} öffnen`
        : `Öffne deinen privaten Stern: ${item.child_name || "Für immer geliebt"}`);

      card.style.animationDelay = `${(index % 7) * -.65}s`;

      if (!item.is_public) {
        card.innerHTML = `<span class="memorial-symbol">${memorialSymbolMarkup("standard", false, item.star_style)}</span><strong>${escapeHtml(item.child_name || "Für immer geliebt")}</strong>`;
        card.addEventListener("click", () => openApprovedMemorial(item));
        grid.appendChild(card);
        return;
      }

      const dateLine = memorialDateLine(item);
      const dayLabel =
        state === "anniversary"
          ? "Heute erinnern wir uns"
          : state === "birthday"
            ? "Heute feiern wir"
            : "Für immer in Erinnerung";

      card.innerHTML = `
        <span class="memorial-symbol">
          ${memorialSymbolMarkup(state, false, item.star_style)}
        </span>
        <span class="memorial-kicker">${"Ein Licht in Erinnerung"}</span>
        <strong>${escapeHtml(item.child_name || "Für immer geliebt")}</strong>
        <span class="memorial-day">${dayLabel}</span>
        <span class="memorial-rule" aria-hidden="true"><i></i><b>✦</b><i></i></span>
        <small>${dateLine ? `<span class="memorial-dates">${escapeHtml(dateLine)}</span>` : "Für immer geliebt. Für immer unvergessen."}${item.country ? `<span class="memorial-dates">${escapeHtml(item.country)}</span>` : ""}</small>
      `;

      card.addEventListener("click", () => openApprovedMemorial(item));
      grid.appendChild(card);
    });

    const wallStars = [...grid.querySelectorAll(".memorial-card")];
    const centerStar = viewerCenter
      ? wallStars.find(card => card.dataset.publicMemorial === viewerCenter.id)
      : skyCard;
    window.SkysbridgeSkyMap?.layout(wallStars, centerStar, grid);

    if (search && !rows.length) status.textContent = `Kein Gedenkstern für „${document.querySelector("#memorialSearch").value.trim()}“ gefunden.`;
    else if (viewerCenter) status.textContent = `${viewerCenter.child_name || "Der Stern deines Kindes"} steht im Zentrum deines persönlichen Sternenhimmels.`;
    else if (approvedMemorials.length) status.textContent = `Sky und ${approvedMemorials.length} ${approvedMemorials.length === 1 ? "weiteres Licht" : "weitere Lichter"}.`;
    else status.textContent = "Sky ist das erste Licht. Familien können am gemeinsamen Himmel einen eigenen Stern anlegen.";
  }

  async function loadApprovedMemorials() {
    const status = document.querySelector("#wallStatus");
    if (!status) return;
    const generation = ++memorialLoadGeneration;
    setWallLoading(true);
    if (!db) {
      viewerMemorialIds = new Set();
      wallIsMember = false;
      wallUserId = null;
      updateSkyCardAccess(false);
      renderApprovedMemorials(true);
      setWallLoading(false);
      return;
    }

    let user = null;
    if (offlineWallEnabled) {
      try {
        const sessionResult = await db.auth.getSession();
        user = sessionResult.data?.session?.user || null;
      } catch (sessionError) {
        console.warn("Saved star session unavailable:", sessionError);
      }
    }
    if (generation !== memorialLoadGeneration) return;

    const hasSavedStars = offlineWallEnabled ? restoreWallCache(user) : false;
    if (offlineWallEnabled && hasSavedStars) setWallLoading(false);
    if (offlineWallEnabled && !navigator.onLine) {
      showOfflineWallStatus(status, hasSavedStars);
      setWallLoading(false);
      return;
    }

    status.textContent = 'Gedenksterne werden geladen …';
    if (!offlineWallEnabled || !hasSavedStars) setWallLoading(true);
    let nextViewerMemorialIds = new Set();

    try {
      try {
        const authResult = await db.auth.getUser();
        if (!authResult.error) user = authResult.data?.user || null;
        else if (authResult.error.name === "AuthSessionMissingError") user = null;
        else console.warn("Star ownership lookup unavailable:", authResult.error);
      } catch (authError) {
        console.warn("Star ownership lookup unavailable:", authError);
      }
      if (generation !== memorialLoadGeneration) return;
      wallIsMember = Boolean(user && !user.is_anonymous);
      wallUserId = wallIsMember ? user.id : null;
      updateSkyCardAccess(wallIsMember);

      let ownDetails = [];
      let familyDetails = [];
      let publicDetails = [];
      if (wallIsMember) {
        const ownResult = await db
          .from("memorials")
          .select("id,child_name,remembrance,country,star_style,birth_date,passing_date,photo_path,created_at,public_requested,approved,hidden_from_wall")
          .eq("user_id", user.id)
          .eq("archived", false)
          .is("rejection_reason", null);
        if (ownResult.error) throw ownResult.error;
        ownDetails = ownResult.data || [];

        const familyMembershipResult = await db
          .from("memorial_family_members")
          .select("owner_user_id")
          .eq("member_user_id", user.id)
          .not("accepted_at", "is", null);
        if (familyMembershipResult.error) throw familyMembershipResult.error;
        const familyOwnerIds = [...new Set((familyMembershipResult.data || []).map(item => item.owner_user_id))];
        if (familyOwnerIds.length) {
          const familyResult = await db
            .from("memorials")
            .select("id,child_name,remembrance,country,star_style,birth_date,passing_date,photo_path,created_at,public_requested,approved,hidden_from_wall")
            .in("user_id", familyOwnerIds)
            .eq("archived", false)
            .is("rejection_reason", null);
          if (familyResult.error) throw familyResult.error;
          familyDetails = familyResult.data || [];
        }

        const publicResult = await db
          .from("memorials")
          .select("id,child_name,remembrance,country,star_style,birth_date,passing_date,photo_path,created_at,public_requested,approved,hidden_from_wall")
          .eq("approved", true)
          .eq("public_requested", true)
          .eq("archived", false)
          .order("created_at", { ascending: false });
        if (publicResult.error) throw publicResult.error;
        publicDetails = publicResult.data || [];
        // Own memorials take precedence; otherwise use accepted family memorials.
        nextViewerMemorialIds = new Set((ownDetails.length ? ownDetails : familyDetails).map(item => item.id));
      }

      const shapeResult = await wallDb
        .from("memorials")
        .select("id,child_name,star_style,public_requested,approved");
      if (generation !== memorialLoadGeneration) return;
      if (shapeResult.error) throw shapeResult.error;

      const ownById = new Map(ownDetails.map(item => [item.id, item]));
      const familyById = new Map(familyDetails.map(item => [item.id, item]));
      const publicById = new Map(publicDetails.map(item => [item.id, item]));
      viewerMemorialIds = nextViewerMemorialIds;
      const wallShapes = new Map((shapeResult.data || []).map(item => [item.id, item]));
      // Include private stars only when their details were returned by
      // the signed-in, RLS-protected owner/family queries.
      for (const item of [...ownDetails, ...familyDetails]) {
        if (!wallShapes.has(item.id)) wallShapes.set(item.id, item);
      }
      approvedMemorials = [...wallShapes.values()].map(shape => {
        const details = ownById.get(shape.id) || familyById.get(shape.id) || publicById.get(shape.id);
        return {
          ...shape,
          ...(details || {}),
          is_star_owner: ownById.has(shape.id),
          is_owner: ownById.has(shape.id) || familyById.has(shape.id),
          is_family: familyById.has(shape.id) && !ownById.has(shape.id),
          is_public: publicById.has(shape.id) || Boolean(shape.public_requested && shape.approved)
        };
      });
      if (offlineWallEnabled) rememberWallCache(user, shapeResult.data);
      renderApprovedMemorials(true);
    } catch (error) {
      if (generation !== memorialLoadGeneration) return;
      console.error("Memorial loading error:", error);
      if (!offlineWallEnabled) {
        viewerMemorialIds = new Set();
        wallIsMember = false;
        wallUserId = null;
        updateSkyCardAccess(false);
        approvedMemorials = [];
        renderApprovedMemorials(true);
        status.textContent = 'Die öffentlichen Gedenksterne konnten gerade nicht geladen werden. Sky bleibt als erstes Licht sichtbar.';
      } else {
        restoreWallCache(user);
        status.textContent = approvedMemorials.length
          ? 'Gespeicherte Sterne werden angezeigt. Bei Verbindung wird der aktuelle Stand geladen.'
          : 'Die öffentlichen Gedenksterne konnten gerade nicht geladen werden. Sky bleibt als erstes Licht sichtbar.';
      }
    } finally {
      if (generation === memorialLoadGeneration) setWallLoading(false);
    }
  }

  document.querySelector("#memorialSearch")?.addEventListener("input", renderApprovedMemorials);
  document.querySelector("#memorialSort")?.addEventListener("change", renderApprovedMemorials);

  function getMetadataDisplayName(user) {
    const metadata = user?.user_metadata || {};
    const value = metadata.display_name || metadata.full_name || metadata.name || "";
    return String(value).trim().slice(0, 80);
  }

  function isPlaceholderDisplayName(value) {
    return /^(member|mitglied|miembro|user|usuario|benutzer)$/i.test(String(value || "").trim());
  }

  function getProfileDisplayName(profile, user) {
    const metadataName = getMetadataDisplayName(user);
    if (metadataName && !isPlaceholderDisplayName(metadataName)) return metadataName;
    const profileName = String(profile?.display_name || "").trim();
    return profileName && !isPlaceholderDisplayName(profileName) ? profileName : "";
  }

  async function ensureProfile(user) {
    const { data, error } = await db
      .from("profiles")
      .select("id,display_name,country,is_admin,private_greeting")
      .eq("id", user.id)
      .maybeSingle();

    if (error) throw error;
    if (data) {
      const metadataName = getMetadataDisplayName(user);
      if (metadataName && !isPlaceholderDisplayName(metadataName)) {
        if (data.display_name !== metadataName && !data.is_admin) {
          const { error: updateError } = await db
            .from("profiles")
            .update({ display_name: metadataName })
            .eq("id", user.id);
          if (updateError) throw updateError;
        }
        return { ...data, display_name: metadataName };
      }
      return data;
    }

    const displayName = getMetadataDisplayName(user) || null;
    const { data: inserted, error: insertError } = await db
      .from("profiles")
      .insert({ id: user.id, display_name: displayName })
      .select("id,display_name,country,is_admin,private_greeting")
      .single();

    if (insertError) throw insertError;
    return inserted;
  }

  async function loadMyMemorials() {
    const section = document.querySelector("#myMemorialSection");
    const target = document.querySelector("#myMemorials");
    const status = document.querySelector("#myMemorialsStatus");
    if (!section || !target) return;
    if (!currentUser) {
      setHidden(section, true);
      return;
    }

    const starAccount = currentUser.id;
    setHidden(section, false);
    target.innerHTML = `<p class="muted">Deine Sterne werden geladen …</p>`;
    const { data, error } = await db
      .from("memorials")
      .select("id,child_name,public_requested,approved,created_at,hidden_from_wall")
      .eq("user_id", currentUser.id)
      .eq("archived", false)
      .is("rejection_reason", null)
      .order("created_at", { ascending: false });

    if (error) {
      target.innerHTML = `<p class="notice error">Deine Sterne konnten nicht geladen werden: ${escapeHtml(error.message)}</p>`;
      return;
    }
    const memorialIds = [...new Set((data || []).map(item => item.memorial_id).filter(Boolean))];
    const memorialNames = new Map();
    if (memorialIds.length) {
      const { data: memorials } = await db
        .from("memorials")
        .select("id,child_name")
        .in("id", memorialIds);
      (memorials || []).forEach(memorial => memorialNames.set(memorial.id, memorial.child_name));
    }

    // Sky predates memorials. Only the recorded creator sees him as their own.
    const ownerId = starAccount;
    const skyResult = await db.from("stars").select("slug,created_by")
      .eq("slug", "sky").eq("created_by", ownerId).maybeSingle();
    if (currentUser?.id !== ownerId) return;
    const skyCard = skyResult.data?.created_by === ownerId && skyResult.data?.slug === "sky"
      ? `<div class="review-item personal-sky">
          <span class="owned-star-label">Dein Stern</span>
          <strong>Sky</strong>
          <p>Sky ist der erste Stern von Skysbridge und bleibt dauerhaft am Sternenhimmel sichtbar.</p>
        </div>` : "";
    if (!data?.length) {
      target.innerHTML = skyCard || `<p class="muted">Persönliche Gedenksterne, die du über „Ein Kind ehren“ anlegst, erscheinen hier zur Verwaltung.</p>`;
      return;
    }

    target.innerHTML = skyCard + data.map(item => {
      const visibility = item.hidden_from_wall ? "Vollständig privat – nur du und eingeladene Familienmitglieder." : item.public_requested ? (item.approved ? "Öffentlich – freigegeben; Angaben für angemeldete Mitglieder sichtbar." : "Öffentlich beantragt – wartet auf Freigabe.") : "Nur Name sichtbar – persönliche Angaben bleiben privat.";
      const currentMode = item.hidden_from_wall ? "hidden" : item.public_requested ? "public" : "name";
      return `
        <div class="review-item">
          <strong>${escapeHtml(item.child_name)}</strong>
          <p>${visibility}</p>
          <p class="muted">${escapeHtml(formatDate(item.created_at))}</p>
          <div class="review-actions">
            <label>Sichtbarkeit verwalten<select class="toggle-memorial-visibility" data-id="${item.id}">
              <option value="hidden" ${currentMode === "hidden" ? "selected" : ""}>Vollständig privat – nur du und ausdrücklich eingeladene Familienmitglieder</option>
              <option value="name" ${currentMode === "name" ? "selected" : ""}>Nur Name sichtbar – Stern und Name am Himmel, persönliche Angaben bleiben privat</option>
              <option value="public" ${currentMode === "public" ? "selected" : ""}>Öffentlich beantragen – Angaben nach Moderationsfreigabe für angemeldete Mitglieder sichtbar</option>
            </select></label>
          </div>
        </div>
      `;
    }).join("");

    target.querySelectorAll(".toggle-memorial-visibility").forEach(button => {
      button.onchange = async () => {
        button.disabled = true;
        const mode = button.value;
        const { error: updateError } = await db.rpc("set_memorial_visibility_mode", {
          p_memorial_id: button.dataset.id,
          p_mode: mode
        });
        if (updateError) {
          button.disabled = false;
          setStatus(status, "Dieser Stern konnte nicht aktualisiert werden: " + updateError.message, "error");
          return;
        }
        await loadMyMemorials();
        await loadApprovedMemorials();
        setStatus(status, mode === "public" ? "Öffentliche Anzeige beantragt; Angaben erscheinen erst nach Freigabe." : mode === "hidden" ? "Dein Stern ist vollständig privat." : "Stern und Name sind sichtbar; die persönlichen Angaben bleiben privat.", "success");
      };
    });
  }

  const familyRelationshipLabels = Object.freeze({"mother":"Mama","father":"Papa","grandmother":"Oma","grandfather":"Opa","greatgrandmother":"Uroma","greatgrandfather":"Uropa","sister":"Schwester","brother":"Bruder","aunt":"Tante","uncle":"Onkel","greataunt":"Großtante","greatuncle":"Großonkel","female_cousin":"Cousine","male_cousin":"Cousin","godmother":"Patentante","godfather":"Patenonkel","stepmother":"Stiefmama","stepfather":"Stiefpapa","halfsister":"Halbschwester","halfbrother":"Halbbruder","stepsister":"Stiefschwester","stepbrother":"Stiefbruder","fostermother":"Pflegemama","fosterfather":"Pflegepapa","female_friend":"Freundin","male_friend":"Freund","mommy":"Mami","daddy":"Papi","granny":"Omi","granddad":"Opi","little_sister":"Schwesterchen","little_brother":"Brüderchen","big_sister":"Große Schwester","big_brother":"Großer Bruder","twin_sister":"Zwillingsschwester","twin_brother":"Zwillingsbruder","best_female_friend":"Beste Freundin","best_male_friend":"Bester Freund","other":"Andere nahestehende Person"});
  let familyRelationshipGreeting = "";
  function familyRelationshipOptions(value = "") {
    return '<option value="">Ohne persönliche Anrede</option>' + Object.entries(familyRelationshipLabels).map(([key, label]) => '<option value="' + key + '"' + (value === key ? ' selected' : '') + '>' + label + '</option>').join("");
  }
  function readFamilyRelationship(element) {
    const key = element?.value || "";
    return Object.prototype.hasOwnProperty.call(familyRelationshipLabels, key) ? key : null;
  }
  function cleanFamilyGreeting(value) { return Array.from(String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim()).slice(0, 40).join(""); }
  function readFamilyCustomGreeting(root) { return cleanFamilyGreeting(root?.querySelector("[name=family_custom_greeting]")?.value) || null; }
  function applyFamilyRelationshipGreeting(roles) {
    const distinct = [...new Set(roles.map(item => cleanFamilyGreeting(item.family_custom_greeting) || (item.family_relationship !== "other" && Object.prototype.hasOwnProperty.call(familyRelationshipLabels,item.family_relationship) ? familyRelationshipLabels[item.family_relationship] : "")).filter(Boolean))];
    familyRelationshipGreeting = distinct.length === 1 ? "Hallo " + distinct[0] : "";
    const greeting = document.querySelector("#memberGreeting");
    const name = getProfileDisplayName(currentProfile, currentUser);
    if (greeting && currentUser && !currentUser.is_anonymous) {
      greeting.textContent = currentProfile?.private_greeting?.trim() || familyRelationshipGreeting || (name ? "Willkommen, " + name : "Willkommen bei Skysbridge");
    }
  }

  async function loadFamilySharing() {
    const section = document.querySelector("#familySharingSection");
    const outgoingList = document.querySelector("#familyShares");
    const incomingList = document.querySelector("#incomingFamilyInvites");
    const status = document.querySelector("#familySharingStatus");
    const requestsList = document.querySelector("#incomingFamilyRequests");
    if (!section || !outgoingList || !incomingList || !requestsList) return;

    const generation = ++familySharingGeneration;
    if (!currentUser || currentUser.is_anonymous) {
      setHidden(section, true);
      outgoingList.innerHTML = "";
      incomingList.innerHTML = "";
      requestsList.innerHTML = "";
      return;
    }

    setHidden(section, false);
    outgoingList.innerHTML = `<p class="muted">Familienfreigaben werden geladen…</p>`;
    incomingList.innerHTML = `<p class="muted">Familienfreigaben werden geladen…</p>`;

    const email = String(currentUser.email || "").trim().toLowerCase();
    const [invitesResult, membershipsResult, incomingResult, acceptedResult, requestsResult] = await Promise.all([
      db.from("memorial_family_invites")
        .select("id,owner_user_id,owner_name,invited_email,created_at,family_relationship,family_custom_greeting")
        .eq("owner_user_id", currentUser.id)
        .order("created_at", { ascending: false }),
      db.from("memorial_family_members")
        .select("invite_id")
        .eq("owner_user_id", currentUser.id),
      email
        ? db.from("memorial_family_invites")
            .select("id,owner_user_id,owner_name,invited_email,created_at,family_relationship,family_custom_greeting")
            .eq("invited_email", email)
        : Promise.resolve({ data: [], error: null }),
      db.from("memorial_family_members")
        .select("invite_id")
        .eq("member_user_id", currentUser.id),
      db.from("memorial_family_requests")
        .select("id,memorial_id,requester_user_id,requester_email,requester_name,created_at")
        .order("created_at", { ascending: false })
    ]);

    if (generation !== familySharingGeneration || !currentUser) return;
    const failed = [invitesResult, membershipsResult, incomingResult, acceptedResult, requestsResult].find(result => result.error);
    if (failed) {
      console.warn("Family sharing unavailable:", failed.error);
      outgoingList.innerHTML = `<p class="notice error">Familienfreigaben konnten nicht geladen werden. Bitte versuche es erneut.</p>`;
      incomingList.innerHTML = "";
      return;
    }

    const acceptedByOwner = new Set((membershipsResult.data || []).map(item => item.invite_id));
    const acceptedForUser = new Set((acceptedResult.data || []).map(item => item.invite_id));
    const outgoing = invitesResult.data || [];
    const incoming = (incomingResult.data || []).filter(item => !acceptedForUser.has(item.id));
    applyFamilyRelationshipGreeting((incomingResult.data || []).filter(item => acceptedForUser.has(item.id)).map(item => item));

    outgoingList.innerHTML = outgoing.length
      ? outgoing.map(invite => `
          <details class="family-person">
            <summary>
              <strong>${escapeHtml(invite.invited_email)}</strong>
              <span class="family-overview">
                ${Object.prototype.hasOwnProperty.call(familyRelationshipLabels, invite.family_relationship) ? '<span>' + escapeHtml(familyRelationshipLabels[invite.family_relationship]) + '</span>' : ''}
                <span class="family-access-status ${acceptedByOwner.has(invite.id) ? "is-accepted" : "is-pending"}">${acceptedByOwner.has(invite.id) ? "Zugang aktiv" : "Ausstehend"}</span>
              </span>
            </summary>
            <div class="review-item">
            
            <label>Wer ist diese Person für dein Kind? (freiwillig)<select class="family-relationship-select">${familyRelationshipOptions(invite.family_relationship)}</select></label>
            <label class="family-custom-greeting-label">Eigene Anrede (freiwillig)<input class="family-custom-greeting" name="family_custom_greeting" type="text" maxlength="40" autocomplete="off" placeholder="z. B. Nana oder Tati" value="${escapeHtml(invite.family_custom_greeting || '')}"></label>
            <button class="button button-outline family-save-relationship" type="button" data-invite-id="${escapeHtml(invite.id)}">Anrede speichern</button>
            
            <p>${acceptedByOwner.has(invite.id) ? "Kann die Sterne deiner Familie ansehen und Erinnerungen und Fotos hinzufügen" : "Einladung noch nicht angenommen"}</p>
            <button class="button button-outline family-remove-access" type="button" data-invite-id="${escapeHtml(invite.id)}">Zugriff entfernen</button>
          </div>
          </details>
        `).join("")
      : `<p class="muted">Du hast noch niemanden eingeladen.</p>`;

    incomingList.innerHTML = incoming.length
      ? incoming.map(invite => `
          <div class="review-item">
            <strong>${escapeHtml(invite.owner_name || "Skysbridge")}</strong>
            ${invite.family_custom_greeting || familyRelationshipLabels[invite.family_relationship] ? `<p>${escapeHtml(invite.family_custom_greeting || familyRelationshipLabels[invite.family_relationship])}</p>` : ""}
            <p>${escapeHtml(invite.owner_name || "Skysbridge")} hat dich eingeladen, Erinnerungen und Fotos zu den Familiengedenksternen hinzuzufügen.</p>
            <button class="button button-gold family-accept-access" type="button"
              data-invite-id="${escapeHtml(invite.id)}"
              data-owner-id="${escapeHtml(invite.owner_user_id)}">Familienfreigabe annehmen</button>
          </div>
        `).join("")
      : `<p class="muted">Du hast keine offenen Familieneinladungen.</p>`;
    const requests = (requestsResult.data || []).filter(request => request.requester_user_id !== currentUser.id);
    requestsList.innerHTML = requests.length
      ? requests.map(request => `
          <div class="review-item">
            <strong>${escapeHtml(request.requester_name || request.requester_email)}</strong>
            <p>${escapeHtml(request.requester_email)} möchte zur Familie hinzugefügt werden</p>
            <label>Wer ist diese Person für dein Kind? (freiwillig)<select class="family-relationship-select">${familyRelationshipOptions()}</select></label>
            <label class="family-custom-greeting-label">Eigene Anrede (freiwillig)<input class="family-custom-greeting" name="family_custom_greeting" type="text" maxlength="40" autocomplete="off" placeholder="z. B. Nana oder Tati"></label>
            <button class="button button-gold family-request-approve" type="button" data-request-id="${escapeHtml(request.id)}">Familieneinladung senden</button>
            <button class="button button-outline family-request-reject" type="button" data-request-id="${escapeHtml(request.id)}">Anfrage ablehnen</button>
          </div>
        `).join("")
      : `<p class="muted">Es gibt keine offenen Anfragen auf Familienzugang.</p>`;

    requestsList.querySelectorAll(".family-request-approve").forEach(button => {
      button.addEventListener("click", async () => {
        const request = requests.find(item => item.id === button.dataset.requestId);
        if (!request) return;
        button.disabled = true;
        const { error } = await db.from("memorial_family_invites").insert({
          owner_user_id: currentUser.id,
          owner_name: String(currentProfile?.display_name || currentUser.email?.split("@")[0] || "Mitglied bei Skysbridge").trim().slice(0, 80),
          invited_email: request.requester_email,
          family_relationship: readFamilyRelationship(button.closest(".review-item")?.querySelector(".family-relationship-select")),
          family_custom_greeting: readFamilyCustomGreeting(button.closest(".review-item"))
        });
        if (error) {
          button.disabled = false;
          setStatus(status, "Die Anfrage konnte nicht bearbeitet werden. Bitte versuche es erneut.", "error");
          return;
        }
        const removed = await db.from("memorial_family_requests").delete().eq("id", request.id);
        if (removed.error) {
          button.disabled = false;
          setStatus(status, "Die Anfrage konnte nicht bearbeitet werden. Bitte versuche es erneut.", "error");
          return;
        }
        setStatus(status, "Einladung gesendet. Die Person kann sie im Konto annehmen.", "success");
        await loadFamilySharing();
      });
    });
    requestsList.querySelectorAll(".family-request-reject").forEach(button => {
      button.addEventListener("click", async () => {
        button.disabled = true;
        const { error } = await db.from("memorial_family_requests").delete().eq("id", button.dataset.requestId);
        if (error) {
          button.disabled = false;
          setStatus(status, "Die Anfrage konnte nicht bearbeitet werden. Bitte versuche es erneut.", "error");
          return;
        }
        setStatus(status, "Anfrage abgelehnt.", "success");
        await loadFamilySharing();
      });
    });
    outgoingList.querySelectorAll(".family-save-relationship").forEach(button => {
      button.addEventListener("click", async () => {
        if (!currentUser || currentUser.is_anonymous) return;
        const select = button.closest(".review-item")?.querySelector(".family-relationship-select");
        button.disabled = true;
        const { data, error } = await db.from("memorial_family_invites").update({ family_relationship: readFamilyRelationship(select), family_custom_greeting: readFamilyCustomGreeting(button.closest(".review-item")) })
          .eq("id", button.dataset.inviteId).eq("owner_user_id", currentUser.id).select("id").maybeSingle();
        button.disabled = false;
        if (error || !data) { setStatus(status, "Die Anrede konnte nicht gespeichert werden.", "error"); return; }
        setStatus(status, "Anrede gespeichert.", "success");
        await loadFamilySharing();
      });
    });
    outgoingList.querySelectorAll(".family-remove-access").forEach(button => {
      button.addEventListener("click", async () => {
        button.disabled = true;
        const { error } = await db.from("memorial_family_invites")
          .delete()
          .eq("id", button.dataset.inviteId)
          .eq("owner_user_id", currentUser.id);
        if (error) {
          button.disabled = false;
          setStatus(status, "Der Zugriff konnte nicht entfernt werden. Bitte versuche es erneut.", "error");
          return;
        }
        setStatus(status, "Familienzugriff entfernt.", "success");
        await Promise.all([loadFamilySharing(), loadApprovedMemorials()]);
      });
    });

    incomingList.querySelectorAll(".family-accept-access").forEach(button => {
      button.addEventListener("click", async () => {
        button.disabled = true;
        const { error } = await db.from("memorial_family_members").insert({
          invite_id: button.dataset.inviteId,
          owner_user_id: button.dataset.ownerId,
          member_user_id: currentUser.id
        });
        if (error) {
          button.disabled = false;
          setStatus(status, "Die Einladung konnte nicht angenommen werden. Sie wurde möglicherweise entfernt oder bereits angenommen.", "error");
          return;
        }
        setStatus(status, "Familienfreigabe angenommen. Die Sterne erscheinen jetzt an deinem Himmel.", "success");
        await Promise.all([loadFamilySharing(), loadApprovedMemorials()]);
      });
    });
  }

  document.querySelector("#familyInviteForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const status = document.querySelector("#familySharingStatus");
    if (!currentUser || currentUser.is_anonymous || !requireDatabase(status)) return;

    const email = String(new FormData(form).get("family_email") || "").trim().toLowerCase();
    if (!email || email === String(currentUser.email || "").trim().toLowerCase()) {
      setStatus(status, "Gib eine andere E-Mail-Adresse als die deines eigenen Kontos ein.", "error");
      return;
    }

    const { error } = await db.from("memorial_family_invites").insert({
      owner_user_id: currentUser.id,
      owner_name: String(currentProfile?.display_name || currentUser.email?.split("@")[0] || "Mitglied bei Skysbridge").trim().slice(0, 80),
      invited_email: email,
      family_relationship: readFamilyRelationship(form.querySelector("[name=family_relationship]")),
      family_custom_greeting: readFamilyCustomGreeting(form)
    });
    if (error) {
      console.warn("Family invitation failed:", error);
      setStatus(status, error.code === "23505" ? "Für diese Person gibt es bereits eine Einladung oder Freigabe." : "Die Einladung konnte nicht erstellt werden. Bitte versuche es erneut.", "error");
      return;
    }

    form.reset();
    setStatus(status, "Einladung erstellt. Die Person sieht sie im eigenen Konto, sobald sie sich mit dieser E-Mail-Adresse anmeldet.", "success");
    await loadFamilySharing();
  });

  async function refreshSession({ welcomeLogin = false } = {}) {
    if (!db) return;

    const { data: { session }, error: sessionError } = await db.auth.getSession();

    if (sessionError) {
      console.error("Sitzungsfehler:", sessionError);
    }

    const guest = document.querySelector("#guestCommunity");
    const memberPanel = document.querySelector("#memberPanel");
    const roomArea = document.querySelector("#roomArea");
    const roomView = document.querySelector("#roomView");
    const adminPanel = document.querySelector("#adminPanel");
    const adminBadge = document.querySelector("#adminBadge");
    const memberGreeting = document.querySelector("#memberGreeting");
    const memberEmail = document.querySelector("#memberEmail");

    if (!session) {
      window.SkysbridgeFamilyWelcome?.clear();
      if (modalPhotoUrl || (currentUser && modal && !modal.hidden)) closeModal();
      clearReviewPhotoUrls();
      window.sbSupport?.reset();
      document.querySelector('#postList')?.replaceChildren();
      const oldDraft = document.querySelector('#postBody');
      if (oldDraft) oldDraft.value = '';

      currentUser = null;
      familyRelationshipGreeting = "";
      currentProfile = null;
      activeRoomId = null;

      updateAuthButtons(false);

      setHidden(guest, false);
      setHidden(memberPanel, true);
      window.SBMailLanguage?.render(db,null);
      setHidden(roomArea, true);
      setHidden(roomView, true);
      setHidden(adminPanel, true);
      setHidden(document.querySelector("#myMemorialSection"), true);
      setHidden(document.querySelector("#familySharingSection"), true);
      familySharingGeneration += 1;
      setHidden(adminBadge, true);

      if (memberGreeting) memberGreeting.textContent = "Willkommen bei Skysbridge";
      if (memberEmail) memberEmail.textContent = "";

      return;
    }

    familyRelationshipGreeting = "";
    currentUser = session.user;
    updateAuthButtons(true);

    try {
      currentProfile = await ensureProfile(currentUser);
    } catch (error) {
      console.error("Profilfehler:", error);
      currentProfile = {
        display_name: getMetadataDisplayName(currentUser),
        is_admin: false
      };
    }


    setHidden(guest, true);
    setHidden(memberPanel, false);
    window.SBMailLanguage?.render(db,currentUser);
    setHidden(roomArea, false);
    setHidden(roomView, true);

    if (memberGreeting) {
      const memberName = getProfileDisplayName(currentProfile, currentUser);
      memberGreeting.textContent = currentProfile?.private_greeting?.trim() || (memberName
        ? `Willkommen, ${memberName}`
        : "Willkommen bei Skysbridge");
      const nameInput = document.querySelector("#memberNameForm input[name=\"display_name\"]");
      if (nameInput) nameInput.value = memberName;
      setHidden(document.querySelector("#memberNameForm"), Boolean(memberName));
      setHidden(document.querySelector("#changeMemberName"), !memberName);
      setHidden(document.querySelector("#cancelMemberNameEdit"), !memberName);
    }

    if (memberEmail) {
      memberEmail.textContent = currentUser.email || "";
    }

    setHidden(adminBadge, !currentProfile.is_admin);

    window.sbSupport?.setup(db);
    await loadRooms();
    await loadMyMemorials();
    await loadFamilySharing();
    window.SkysbridgeFamilyWelcome?.start({ db, user:currentUser, profile:currentProfile, symbol:memorialSymbolMarkup, open:openModal, close:closeModal, isBlocked:()=>!modal?.hidden, explicitLogin:welcomeLogin });

    setHidden(adminPanel, !currentProfile.is_admin);

    if (currentProfile.is_admin) {
      await loadAdminDashboard();
    }
  }

  window.addEventListener("sb-role-changed",e=>{
    if(currentUser?.id===e.detail)void loadRooms();
  });
  async function loadRooms() {
    const viewer=currentUser?.id;
    if(!viewer)return;
    const roomList = document.querySelector("#roomList");
    if (!roomList) return;

    roomList.innerHTML = `<p class="notice">Geschützte Räume werden geladen …</p>`;

    const { data: rooms, error: roomError } = await db
      .from("support_groups")
      .select("id,slug,name,description,is_active")
      .eq("is_active", true)
      .order("name");

    if (roomError) {
      roomList.innerHTML = `<p class="notice error">${escapeHtml(roomError.message)}</p>`;
      return;
    }

    const { data: memberships, error: membershipError } = await db
      .from("group_members")
      .select("group_id,status,role")
      .eq("user_id", currentUser.id);

    if (membershipError) {
      roomList.innerHTML = `<p class="notice error">${escapeHtml(membershipError.message)}</p>`;
      return;
    }

    const membershipMap = Object.fromEntries(
      (memberships || []).map(item => [item.group_id, item])
    );

    if(currentUser?.id!==viewer)return;
    await window.SkysbridgeFamilyWelcome?.syncFather?.(db,viewer);
    if(currentUser?.id!==viewer)return;
    const {data:automatic,error:autoError}=await db.rpc("sb_auto_rooms");
    if(currentUser?.id!==viewer)return;
    for(const groupId of Array.isArray(automatic)?automatic:[]){
      if(!["approved","blocked"].includes(membershipMap[groupId]?.status))
        membershipMap[groupId]={group_id:groupId,status:"approved",role:"member"};
    }
    if(!autoError && activeRoomId && membershipMap[activeRoomId]?.status!=="approved")
      document.querySelector("#closeRoom")?.click();

    roomList.innerHTML = (rooms || []).map(room => {
      const membership = membershipMap[room.id];
      // Reuse the localized public card even when the database wording changes.
      const copy = room.slug === "remembering-together"
        ? document.querySelector('[data-room-copy="remembering-together"]') : null;
      const localName = copy?.querySelector("h3")?.textContent.trim() || translateRoomText(room.name);
      const localDescription = copy?.querySelector("p")?.textContent.trim() || translateRoomText(room.description);

      let action = `
        <button class="button button-gold request-room" data-room-id="${room.id}">
          Zugang beantragen
        </button>
      `;
      let status = "Nicht beigetreten";

      if (membership?.status === "pending") {
        status = "Wartet auf Prüfung";
        action = `<button class="button button-outline" disabled>Anfrage ausstehend</button>`;
      } else if (membership?.status === "approved") {
        status = membership.role === "moderator" ? "Moderation" : "Freigeschaltetes Mitglied";
        action = `
          <button class="button button-gold open-room"
            data-room-id="${room.id}"
            data-room-name="${escapeHtml(localName)}">
            Raum betreten
          </button>
        `;
      } else if (membership?.status === "blocked") {
        status = "Zugang nicht verfügbar";
        action = `<button class="button button-outline" disabled>Zugang nicht verfügbar</button>`;
      }

      return `
        <article class="dashboard-card">
          <p class="room-status">${escapeHtml(status)}</p>
          <h3>${escapeHtml(localName)}</h3>
          <p>${escapeHtml(localDescription)}</p>
          ${action}
        </article>
      `;
    }).join("");

    roomList.querySelectorAll(".request-room").forEach(button => {
      button.addEventListener("click", async () => {
        button.disabled = true;
        button.textContent = "Wird gesendet …";

        const { error } = await db.from("group_members").insert({
          group_id: button.dataset.roomId,
          user_id: currentUser.id,
          status: currentProfile.is_admin ? "approved" : "pending",
          role: currentProfile.is_admin ? "moderator" : "member"
        });

        if (error) {
          button.disabled = false;
          button.textContent = error.message;
          return;
        }

        await loadRooms();
        if (currentProfile.is_admin) await loadAdminDashboard();
      });
    });

    roomList.querySelectorAll(".open-room").forEach(button => {
      button.addEventListener("click", () => {
        openRoom(button.dataset.roomId, button.dataset.roomName);
      });
    });

  }

  async function openRoom(roomId, roomName) {
    const option = document.querySelector('#sb-request');
    if (option) option.checked = false;
    setHidden(document.querySelector("#postStatus"), true);
    activeRoomId = roomId;
    setHidden(document.querySelector("#roomArea"), true);
    setHidden(document.querySelector("#roomView"), false);
    document.querySelector("#activeRoomName").textContent = roomName;
    await loadPosts();
    document.querySelector("#roomView")?.scrollIntoView({ behavior: "smooth" });
  }

  document.querySelector("#closeRoom")?.addEventListener("click", () => {
    activeRoomId = null;
    setHidden(document.querySelector("#roomView"), true);
    setHidden(document.querySelector("#roomArea"), false);
  });

  document.querySelector("#postForm")?.addEventListener("submit", async event => {
    event.preventDefault();

    const bodyInput = document.querySelector("#postBody");
    const status = document.querySelector("#postStatus");

    if (!activeRoomId || !bodyInput?.value.trim()) return;

    setStatus(status, "Wird veröffentlicht …");

    const option = document.querySelector('#sb-request');
    if (option?.checked && option.disabled) return;
    const requested = Boolean(option?.checked);
    const form = bodyInput.form;
    if (form?.dataset.sending) return;
    if (form) form.dataset.sending = '1';
    let error;
    try {
      ({ error } = requested ? await db.rpc('sb_room_support', {
      action_name: 'publish_email_v1', room_key: activeRoomId, message_text: bodyInput.value.trim()
    }) : await db.from("group_posts").insert({
      group_id: activeRoomId,
      user_id: currentUser.id,
      body: bodyInput.value.trim()
    }));
    } finally {
      if (form) delete form.dataset.sending;
    }

    if (error) {
      setStatus(status, error.message, "error");
      return;
    }

    bodyInput.value = "";
    if (option) option.checked = false;
    setStatus(status, "Dein Beitrag ist für freigeschaltete Mitglieder dieses Raums und Marco, Skys Papa und Gründer von Sky’s Bridge, sichtbar." + (requested ? " · Antwort angefragt" : ""), "success");
    await loadPosts();
  });

  async function loadPosts() {
    const postList = document.querySelector("#postList");
    if (!postList) return;

    postList.innerHTML = `<p class="notice">Beiträge werden geladen …</p>`;

    const { data: posts, error } = await db
      .from("group_posts")
      .select("id,body,created_at,user_id")
      .eq("group_id", activeRoomId)
      .eq("is_hidden", false)
      .order("created_at", { ascending: false });

    if (error) {
      postList.innerHTML = `<p class="notice error">${escapeHtml(error.message)}</p>`;
      return;
    }

    if (!posts?.length) {
      postList.innerHTML = `<p class="notice">In diesem Raum ist es noch still. Du kannst als erste Person etwas teilen.</p>`;
      return;
    }

    const userIds = [...new Set(posts.map(post => post.user_id).filter(Boolean))];
    let profileMap = {};

    if (userIds.length) {
      const { data: profiles, error: profileError } = await db
        .from("profiles")
        .select("id,display_name")
        .in("id", userIds);

      if (!profileError) {
        profileMap = Object.fromEntries(
          (profiles || []).map(profile => [profile.id, profile.display_name])
        );
      }
    }

    postList.innerHTML = posts.map(post => `
      <article class="post-card">
        <div class="post-meta">
          <strong>${escapeHtml(profileMap[post.user_id] || "Mitglied der Gemeinschaft")}</strong>
          <span>${escapeHtml(formatDate(post.created_at))}</span>
        </div>
        <p>${escapeHtml(post.body)}</p>
      </article>
    `).join("");
    await window.sbSupport?.replies(db,activeRoomId,currentUser,posts,postList);
  }

  function ensurePublishedMemorialAdminSection() {
    const grid = document.querySelector("#adminPanel .admin-grid");
    if (!grid) return;
    if (document.querySelector("#publishedMemorials")) {
      const publishedCard = document.querySelector("#publishedMemorials").closest(".admin-card");
      if (publishedCard && !document.querySelector("#anonymousMemorials")) {
        publishedCard.insertAdjacentHTML("beforeend", `
          <hr>
          <h3>Private Sterne</h3>
          <p class="muted">Verwalte Sterne mit privaten Erinnerungen. Namen und Daten stehen hier, die Texte nicht.</p>
          <div id="anonymousMemorials"><p class="muted">Wird geladen …</p></div>
        `);
      }
      return;
    }

    const card = document.createElement("article");
    card.className = "admin-card";
    card.dataset.adminPublishedMemorials = "true";
    card.innerHTML = `
      <h3>Veröffentlichte Sterne</h3>
      <p class="muted">Verwalte Gedenksterne, die derzeit im Himmel voller Sterne sichtbar sind. Sky ist dauerhaft geschützt.</p>
      <div id="publishedMemorials"><p class="muted">Wird geladen …</p></div>
      <hr>
      <h3>Private Sterne</h3>
      <p class="muted">Verwalte Sterne mit privaten Erinnerungen. Namen und Daten stehen hier, die Texte nicht.</p>
      <div id="anonymousMemorials"><p class="muted">Wird geladen …</p></div>
    `;
    grid.appendChild(card);
  }


  // Admin-only server pagination. Keep moderation actions and database policies unchanged.
  function adminPager(root, reload, columns, defaultSort = "new") {
    const words = ["Name oder Land suchen","Name suchen","Autor oder Stern suchen","Neueste zuerst","Älteste zuerst","Alphabetisch","Zurück","Weiter","Seite","von","Einträge","Ausblenden","Anzeigen","Aktionen","Wird geladen …","Administratorzugang ist erforderlich."];
    if (!root._sbAdminPager || !root.contains(root._sbAdminPager.list)) {
      const state = { page: 0, size: 20, term: "", sort: defaultSort, request: 0 };
      const searchLabel = columns.includes("country") ? words[0] : columns.includes("author_name") ? words[2] : words[1];
      root.innerHTML = '<div class="sb-admin-overview"><span data-admin-count aria-live="polite"></span><button type="button" class="button button-outline" data-admin-toggle aria-expanded="true">'+words[11]+'</button></div><div data-admin-body><div class="sb-admin-controls">'+
        (columns.length ? '<input type="search" maxlength="100" data-admin-search aria-label="'+searchLabel+'" placeholder="'+searchLabel+'">' : '')+
        '<select data-admin-sort aria-label="'+words[3]+'"><option value="new">'+words[3]+'</option><option value="old">'+words[4]+'</option>'+(columns.length ? '<option value="name">'+words[5]+'</option>' : '')+'</select></div><div data-admin-list></div><div class="sb-admin-pagination"><button type="button" class="button button-outline" data-admin-prev disabled>'+words[6]+'</button><span data-admin-page aria-live="polite"></span><button type="button" class="button button-outline" data-admin-next disabled>'+words[7]+'</button></div></div>';
      state.list = root.querySelector("[data-admin-list]");
      state.count = root.querySelector("[data-admin-count]");
      state.pageLabel = root.querySelector("[data-admin-page]");
      state.prev = root.querySelector("[data-admin-prev]");
      state.next = root.querySelector("[data-admin-next]");
      const search = root.querySelector("[data-admin-search]");
      const sort = root.querySelector("[data-admin-sort]");
      sort.value = state.sort;
      let timer;
      if (search) search.addEventListener("input", () => {
        clearTimeout(timer);
        state.term = search.value.trim();
        state.page = 0;
        state.request++;
        state.prev.disabled = state.next.disabled = true;
        state.list.textContent = words[14];
        timer = setTimeout(reload, 300);
      });
      sort.addEventListener("change", () => { clearTimeout(timer); state.sort = sort.value; state.page = 0; reload(); });
      state.prev.onclick = () => { if (state.page > 0) { state.page--; reload(); } };
      state.next.onclick = () => { state.page++; reload(); };
      const toggle = root.querySelector("[data-admin-toggle]");
      const body = root.querySelector("[data-admin-body]");
      toggle.onclick = () => {
        body.hidden = !body.hidden;
        toggle.setAttribute("aria-expanded", String(!body.hidden));
        toggle.textContent = body.hidden ? words[12] : words[11];
      };
      root._sbAdminPager = state;
      if (!document.getElementById("sb-admin-pager-css")) {
        const style = document.createElement("style");
        style.id = "sb-admin-pager-css";
        style.textContent = ".sb-admin-overview,.sb-admin-pagination{display:flex;align-items:center;justify-content:space-between;gap:.5rem;flex-wrap:wrap;margin:.55rem 0}.sb-admin-controls{display:grid;grid-template-columns:minmax(0,1fr);gap:.5rem;margin:.65rem 0}.sb-admin-controls input,.sb-admin-controls select{width:100%;min-width:0;box-sizing:border-box;padding:.55rem .7rem;border:1px solid #a9905f;border-radius:8px;background:#102131;color:#f5e7cc;font:inherit;font-size:14px}.sb-admin-overview button,.sb-admin-pagination button,#adminPanel .sb-admin-star-row button{min-height:36px!important;padding:.4rem .7rem!important;font-size:13px!important;line-height:1.25!important;width:auto!important;max-width:100%}.sb-admin-pagination span,.sb-admin-overview span{font-size:.85rem;color:#e6c78d}.sb-admin-pagination button:disabled{opacity:.4}.sb-admin-star-row{padding:.65rem .7rem!important;margin:.4rem 0!important;display:grid!important;grid-template-columns:minmax(0,1fr) auto;gap:.25rem .5rem;align-items:center}.sb-admin-star-row>strong{grid-column:1/-1;font-size:1rem!important;overflow-wrap:anywhere}.sb-admin-star-row p{margin:0!important;font-size:.85rem!important;line-height:1.35!important;overflow-wrap:anywhere}.sb-admin-star-row details{grid-column:1/-1}.sb-admin-star-row summary{cursor:pointer;font-size:.85rem;color:#e6c78d}.sb-admin-star-row .review-actions{margin:.4rem 0 0!important}.sb-admin-star-row .sb-admin-meta{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:.25rem .65rem}[data-admin-body][hidden]{display:none!important}@media(min-width:700px){.sb-admin-controls{grid-template-columns:minmax(0,1fr) minmax(125px,auto)}}";
        document.head.appendChild(style);
      }
    }
    return root._sbAdminPager;
  }

  async function adminPageQuery(pager, makeQuery, columns, dateColumn, tieColumns, reload) {
    const request = ++pager.request;
    pager.prev.disabled = pager.next.disabled = true;
    pager.list.textContent = ["Name oder Land suchen","Name suchen","Autor oder Stern suchen","Neueste zuerst","Älteste zuerst","Alphabetisch","Zurück","Weiter","Seite","von","Einträge","Ausblenden","Anzeigen","Aktionen","Wird geladen …","Administratorzugang ist erforderlich."][14];
    const term = pager.term;
    let query = makeQuery();
    if (term && columns.length) {
      // Quote PostgREST filter values so punctuation cannot change the filter expression.
      const pattern = JSON.stringify("%" + term.replace(/[%_*]/g, " ") + "%");
      query = query.or(columns.map(column => column + ".ilike." + pattern).join(","));
    }
    if (pager.sort === "name" && columns.length) query = query.order(columns[0], { ascending: true, nullsFirst: false });
    query = query.order(dateColumn, { ascending: pager.sort === "old" });
    for (const column of tieColumns) query = query.order(column, { ascending: true });
    const from = pager.page * pager.size;
    let result = await query.range(from, from + pager.size - 1);
    if (request !== pager.request || !currentProfile?.is_admin || !pager.list.isConnected) return null;
    if (result.error) return result;
    const total = result.count ?? 0;
    const pages = Math.max(1, Math.ceil(total / pager.size));
    if (pager.page >= pages) { pager.page = pages - 1; reload(); return null; }
    const words = ["Name oder Land suchen","Name suchen","Autor oder Stern suchen","Neueste zuerst","Älteste zuerst","Alphabetisch","Zurück","Weiter","Seite","von","Einträge","Ausblenden","Anzeigen","Aktionen","Wird geladen …","Administratorzugang ist erforderlich."];
    pager.count.textContent = total.toLocaleString(document.documentElement.lang) + " " + words[10];
    pager.pageLabel.textContent = words[8] + " " + (pager.page + 1) + " " + words[9] + " " + pages;
    pager.prev.disabled = pager.page === 0;
    pager.next.disabled = pager.page + 1 >= pages;
    return result;
  }

  async function loadPublishedMemorials() {
    ensurePublishedMemorialAdminSection();

    const root = document.querySelector("#publishedMemorials");
    if (!root) return;

    if (!currentProfile?.is_admin) {
      root.innerHTML = `<p class="notice error">Administratorzugang ist erforderlich.</p>`;
      return;
    }

    const pager = adminPager(root, loadPublishedMemorials, ["child_name","country"], "new");
    const target = pager.list;
    let result = await adminPageQuery(pager, () => db
      .from("memorials")
      .select("id,child_name,country,photo_path,created_at", { count: "exact" })
      .eq("approved", true)
      .eq("public_requested", true), ["child_name","country"], "created_at", ["id"], loadPublishedMemorials);
    if (!result) return;
    if (result.error && /country/i.test(result.error.message || "")) {
      result = await adminPageQuery(pager, () => db
      .from("memorials")
      .select("id,child_name,photo_path,created_at", { count: "exact" })
      .eq("approved", true)
      .eq("public_requested", true), ["child_name"], "created_at", ["id"], loadPublishedMemorials);
      if (!result) return;
    }
    if (result.error) {
      target.innerHTML = `<p class="notice error">${escapeHtml(result.error.message)}</p>`;
      return;
    }

    const memorials = result.data || [];

    if (!memorials.length) {
      target.innerHTML = `<p class="muted">Keine veröffentlichten Gedenksterne. Sky bleibt dauerhaft sichtbar.</p>`;
      return;
    }

    target.innerHTML = memorials.map(item => `
      <div class="review-item sb-admin-star-row">
        <strong>${escapeHtml(item.child_name)}</strong>
        ${item.country ? `<p>${escapeHtml(item.country)}</p>` : ""}
        <p>${escapeHtml(formatDate(item.created_at))}</p>
        <details><summary>Aktionen</summary><div class="review-actions">
          <button
            class="button button-danger delete-published-memorial"
            type="button"
            data-id="${escapeHtml(item.id)}"
            data-name="${escapeHtml(item.child_name)}">
            Stern löschen
          </button>
        </div></details>
      </div>
    `).join("");

    target.querySelectorAll(".delete-published-memorial").forEach(button => {
      button.onclick = async () => {
        const memorialId = button.dataset.id;
        const photoPath = memorials.find(item => item.id === memorialId)?.photo_path;
        const childName = button.dataset.name || "dieses Kind";

        if (!memorialId) return;

        const confirmed = window.confirm(
          `Den Stern für ${childName} dauerhaft löschen? Dies kann nicht rückgängig gemacht werden.`
        );

        if (!confirmed) return;

        const originalLabel = button.textContent;
        button.disabled = true;
        button.textContent = "Wird gelöscht …";

        let deleted = false;
        let deleteError = null;

        const rpcResult = await db.rpc("admin_delete_published_memorial", {
          p_memorial_id: memorialId
        });

        if (!rpcResult.error) {
          deleted = rpcResult.data === true;
        } else if (/function|schema cache|admin_delete_published_memorial/i.test(rpcResult.error.message || "")) {
          // Kompatibilitäts-Fallback, falls die V36-SQL noch nicht ausgeführt wurde.
          const fallbackResult = await db
            .from("memorials")
            .delete()
            .eq("id", memorialId)
            .eq("approved", true)
            .eq("public_requested", true)
            .select("id");

          deleteError = fallbackResult.error;
          deleted = Boolean(fallbackResult.data?.length);
        } else {
          deleteError = rpcResult.error;
        }

        if (deleteError) {
          button.disabled = false;
          button.textContent = originalLabel;
          window.alert(`Der Stern konnte nicht gelöscht werden: ${deleteError.message}`);
          return;
        }

        if (!deleted) {
          button.disabled = false;
          button.textContent = originalLabel;
          window.alert(
            "Es wurde nichts gelöscht. Führe RUN_ONCE_IN_SUPABASE.sql aus und bestätige, dass dein Profil is_admin = true besitzt."
          );
          return;
        }

        if (photoPath) await db.storage.from("memorial-photos").remove([photoPath]);

        await Promise.all([
          loadPublishedMemorials(),
          loadApprovedMemorials()
        ]);
      };
    });
  }

  async function loadAnonymousMemorials() {
    const root = document.querySelector("#anonymousMemorials");
    if (!root) return;

    if (!currentProfile?.is_admin) {
      root.innerHTML = `<p class="notice error">Administratorzugang ist erforderlich.</p>`;
      return;
    }

    const pager = adminPager(root, loadAnonymousMemorials, ["child_name"], "new");
    const target = pager.list;
    let result = await adminPageQuery(pager, () => db
      .from("memorials")
      .select("id,child_name,created_at,photo_path", { count: "exact" })
      .eq("public_requested", false)
      .eq("archived", false)
      .is("rejection_reason", null), ["child_name"], "created_at", ["id"], loadAnonymousMemorials);
    if (!result) return;
    if (result.error) {
      target.innerHTML = `<p class="notice error">Private Sterne konnten nicht geladen werden: ${escapeHtml(result.error.message)}</p>`;
      return;
    }

    const memorials = result.data || [];
    if (!memorials.length) {
      target.innerHTML = `<p class="muted">Keine privaten Sterne.</p>`;
      return;
    }

    target.innerHTML = memorials.map(item => `
      <div class="review-item sb-admin-star-row">
        <strong>${escapeHtml(item.child_name || "Für immer geliebt")}</strong>
        <p>${escapeHtml(formatDate(item.created_at))}</p>
        <details><summary>Aktionen</summary><div class="review-actions">
          <button class="button button-danger delete-anonymous-memorial" type="button" data-id="${escapeHtml(item.id)}">Stern löschen</button>
        </div></details>
      </div>
    `).join("");

    target.querySelectorAll(".delete-anonymous-memorial").forEach(button => {
      button.onclick = async () => {
        const memorialId = button.dataset.id;
        if (!memorialId || !window.confirm("Diesen privaten Stern dauerhaft löschen? Dies kann nicht rückgängig gemacht werden.")) return;

        button.disabled = true;
        const originalLabel = button.textContent;
        button.textContent = "Wird gelöscht …";
        const result = await db.rpc("admin_delete_private_memorial", {
          p_memorial_id: memorialId
        });

        if (result.error || result.data !== true) {
          button.disabled = false;
          button.textContent = originalLabel;
          window.alert(result.error
            ? `Der Stern konnte nicht gelöscht werden: ${result.error.message}`
            : "Es wurde nichts gelöscht. Prüfe, ob dein Profil is_admin = true besitzt.");
          return;
        }

        const photoPath = memorials.find(item => item.id === memorialId)?.photo_path;
        if (photoPath) await db.storage.from("memorial-photos").remove([photoPath]);
        await Promise.all([loadAnonymousMemorials(), loadApprovedMemorials()]);
      };
    });
  }

  async function loadAdminDashboard() {
    ensurePublishedMemorialAdminSection();

    await Promise.all([
      loadPendingMembers(),
      loadPendingMemorials(),
      loadPendingMemories(),
      loadPublishedMemorials(),
      loadAnonymousMemorials()
    ]);
  }

  async function loadPendingMembers() {
    const root = document.querySelector("#pendingMembers");
    if (!root) return;

    if (!currentProfile?.is_admin) { root.textContent = "Administratorzugang ist erforderlich."; return; }
    const pager = adminPager(root, loadPendingMembers, [], "old");
    const target = pager.list;
    let result = await adminPageQuery(pager, () => db
      .from("group_members")
      .select("group_id,user_id,status,joined_at", { count: "exact" })
      .eq("status", "pending"), [], "joined_at", ["group_id","user_id"], loadPendingMembers);
    if (!result) return;
    const { data: requests, error } = result;

    if (error) {
      target.innerHTML = `<p class="notice error">${escapeHtml(error.message)}</p>`;
      return;
    }

    if (!requests?.length) {
      target.innerHTML = `<p class="muted">Keine offenen Zugangsanfragen.</p>`;
      return;
    }

    const groupIds = [...new Set(requests.map(item => item.group_id).filter(Boolean))];
    const userIds = [...new Set(requests.map(item => item.user_id).filter(Boolean))];

    const [groupsResult, profilesResult] = await Promise.all([
      groupIds.length
        ? db.from("support_groups").select("id,name").in("id", groupIds)
        : Promise.resolve({ data: [], error: null }),
      userIds.length
        ? db.from("profiles").select("id,display_name").in("id", userIds)
        : Promise.resolve({ data: [], error: null })
    ]);

    if (groupsResult.error || profilesResult.error) {
      const message = groupsResult.error?.message || profilesResult.error?.message;
      target.innerHTML = `<p class="notice error">${escapeHtml(message)}</p>`;
      return;
    }

    const groupMap = Object.fromEntries(
      (groupsResult.data || []).map(group => [group.id, group.name])
    );
    const profileMap = Object.fromEntries(
      (profilesResult.data || []).map(profile => [profile.id, profile.display_name])
    );

    target.innerHTML = requests.map(item => `
      <div class="review-item">
        <strong>${escapeHtml(profileMap[item.user_id] || item.user_id)}</strong>
        <p>${escapeHtml(translateRoomText(groupMap[item.group_id] || "Raum"))}</p>
        <div class="review-actions">
          <button class="button button-gold approve-member"
            data-group-id="${item.group_id}"
            data-user-id="${item.user_id}">Freigeben</button>
          <button class="button button-danger decline-member"
            data-group-id="${item.group_id}"
            data-user-id="${item.user_id}">Sperren</button>
        </div>
      </div>
    `).join("");

    target.querySelectorAll(".approve-member").forEach(button => {
      button.onclick = () => reviewMembership(button, "approved");
    });

    target.querySelectorAll(".decline-member").forEach(button => {
      button.onclick = () => reviewMembership(button, "blocked");
    });
  }

  async function reviewMembership(button, nextStatus) {
    button.disabled = true;

    const { error } = await db
      .from("group_members")
      .update({ status: nextStatus })
      .eq("group_id", button.dataset.groupId)
      .eq("user_id", button.dataset.userId);

    if (error) {
      button.textContent = error.message;
      return;
    }

    await loadPendingMembers();
    await loadRooms();
  }

  async function loadPendingMemorials() {
    clearReviewPhotoUrls();
    const root = document.querySelector("#pendingMemorials");
    if (!root) return;

    if (!currentProfile?.is_admin) { root.textContent = "Administratorzugang ist erforderlich."; return; }
    const pager = adminPager(root, loadPendingMemorials, ["child_name","country"], "old");
    const target = pager.list;
    let result = await adminPageQuery(pager, () => db
      .from("memorials")
      .select("id,child_name,remembrance,country,public_requested,photo_path,created_at", { count: "exact" })
      .eq("approved", false)
      .is("rejection_reason", null), ["child_name","country"], "created_at", ["id"], loadPendingMemorials);
    if (!result) return;
    const { data, error } = result;

    if (error) {
      target.innerHTML = `<p class="notice error">${escapeHtml(error.message)}</p>`;
      return;
    }

    if (!data?.length) {
      target.innerHTML = `<p class="muted">Keine Gedenksterne zur Prüfung.</p>`;
      return;
    }

    target.innerHTML = data.map(item => `
      <div class="review-item">
        <strong>${escapeHtml(item.child_name)}</strong>
        <p>${escapeHtml(item.remembrance)}</p>
        ${item.photo_path ? `<p class="muted">Foto zur Prüfung eingereicht</p><img class="memorial-review-photo" data-photo-path="${escapeHtml(item.photo_path)}" alt="">` : ""}
        <p>${item.public_requested ? "Öffentlichen Sternenhimmel beantragt" : "Private Erinnerung"}</p>
        <div class="review-actions">
          <button class="button button-gold review-memorial" data-id="${item.id}" data-decision="approve">Freigeben</button>
          <button class="button button-danger review-memorial" data-id="${item.id}" data-decision="decline">Ablehnen</button>
        </div>
      </div>
    `).join("");

    target.querySelectorAll(".memorial-review-photo").forEach(async img => {
      const url = await memorialPhotoUrl(img.dataset.photoPath);
      if (url && img.isConnected && currentUser) {
        img.src = url;
        reviewPhotoUrls.add(url);
      } else if (url) URL.revokeObjectURL(url);
    });

    target.querySelectorAll(".review-memorial").forEach(button => {
      button.onclick = async () => {
        button.disabled = true;

        const approved = button.dataset.decision === "approve";
        const { error: updateError } = await db
          .from("memorials")
          .update({
            approved,
            rejection_reason: approved ? null : "Derzeit nicht freigegeben."
          })
          .eq("id", button.dataset.id);

        if (updateError) {
          button.textContent = updateError.message;
          return;
        }

        await loadPendingMemorials();
        await loadApprovedMemorials();
      };
    });
  }

  async function loadPendingMemories() {
    const root = document.querySelector("#pendingMemories");
    if (!root) return;

    if (!currentProfile?.is_admin) { root.textContent = "Administratorzugang ist erforderlich."; return; }
    const pager = adminPager(root, loadPendingMemories, ["author_name","star_slug"], "old");
    const target = pager.list;
    let result = await adminPageQuery(pager, () => db
      .from("memories")
      .select("id,star_slug,memorial_id,author_name,message,created_at", { count: "exact" })
      .eq("approved", false)
      .is("rejection_reason", null), ["author_name","star_slug"], "created_at", ["id"], loadPendingMemories);
    if (!result) return;
    const { data, error } = result;

    if (error) {
      target.innerHTML = `<p class="notice error">${escapeHtml(error.message)}</p>`;
      return;
    }

    if (!data?.length) {
      target.innerHTML = `<p class="muted">Keine Erinnerungen zur Prüfung.</p>`;
      return;
    }

    target.innerHTML = data.map(item => `
      <div class="review-item">
        <strong>${escapeHtml(item.author_name)} · ${escapeHtml(item.star_slug || memorialNames.get(item.memorial_id) || "Gedenkstern")}</strong>
        <p>${escapeHtml(item.message)}</p>
        <div class="review-actions">
          <button class="button button-gold review-memory" data-id="${item.id}" data-decision="approve">Freigeben</button>
          <button class="button button-danger review-memory" data-id="${item.id}" data-decision="decline">Ablehnen</button>
        </div>
      </div>
    `).join("");

    target.querySelectorAll(".review-memory").forEach(button => {
      button.onclick = async () => {
        button.disabled = true;

        const approved = button.dataset.decision === "approve";
        const { error: updateError } = await db
          .from("memories")
          .update({
            approved,
            rejection_reason: approved ? null : "Derzeit nicht freigegeben."
          })
          .eq("id", button.dataset.id);

        if (updateError) {
          button.textContent = updateError.message;
          return;
        }

        await loadPendingMemories();
      };
    });
  }

  document.querySelector("#refreshAdmin")?.addEventListener("click", loadAdminDashboard);

  document.querySelector("#memberNameForm")?.addEventListener("submit", async event => {
    event.preventDefault();
    const status = document.querySelector("#memberNameStatus");
    const input = event.currentTarget.querySelector('input[name="display_name"]');
    const displayName = String(input?.value || "").trim();
    if (!currentUser || !requireDatabase(status)) return;
    if (!displayName || displayName.length > 80) {
      setStatus(status, "Dein Name konnte nicht gespeichert werden. Bitte versuche es erneut.", "error");
      input?.focus();
      return;
    }

    const button = event.currentTarget.querySelector('button[type="submit"]');
    if (button) button.disabled = true;
    setStatus(status, "Dein Name wird gespeichert …");
    const { data: authData, error: authError } = await db.auth.updateUser({
      data: { display_name: displayName }
    });
    if (authError) {
      if (button) button.disabled = false;
      console.error("Profile name update failed:", authError);
      setStatus(status, "Dein Name konnte nicht gespeichert werden. Bitte versuche es erneut.", "error");
      return;
    }
    if (authData?.user) currentUser = authData.user;

    if (!currentProfile?.is_admin) {
      const { error: profileError } = await db.from("profiles")
        .update({ display_name: displayName })
        .eq("id", currentUser.id);
      if (profileError) {
        console.warn("Profile row name update failed:", profileError);
      }
    }
    if (button) button.disabled = false;

    currentProfile = { ...currentProfile, display_name: displayName };
    const greeting = document.querySelector("#memberGreeting");
    if (greeting) greeting.textContent = currentProfile?.private_greeting?.trim() || familyRelationshipGreeting || `Willkommen, ${displayName}`;
    setStatus(status, "Dein Name wurde gespeichert.", "success");
    setHidden(event.currentTarget, true);
    setHidden(document.querySelector("#changeMemberName"), false);
    setHidden(document.querySelector("#cancelMemberNameEdit"), true);
    setHidden(status, true);
  });

  document.querySelector("#changeMemberName")?.addEventListener("click", () => {
    const form = document.querySelector("#memberNameForm");
    const input = form?.querySelector('input[name="display_name"]');
    const status = document.querySelector("#memberNameStatus");
    setHidden(document.querySelector("#changeMemberName"), true);
    setHidden(form, false);
    setHidden(document.querySelector("#cancelMemberNameEdit"), false);
    setHidden(status, true);
    input?.focus();
  });

  document.querySelector("#cancelMemberNameEdit")?.addEventListener("click", () => {
    const form = document.querySelector("#memberNameForm");
    const input = form?.querySelector('input[name="display_name"]');
    const memberName = getProfileDisplayName(currentProfile, currentUser);
    if (input) input.value = memberName || "";
    setHidden(form, true);
    setHidden(document.querySelector("#changeMemberName"), Boolean(memberName));
    setHidden(document.querySelector("#cancelMemberNameEdit"), true);
    setHidden(document.querySelector("#memberNameStatus"), true);
  });

  document.querySelector("#signOut")?.addEventListener("click", async () => {
    if (!db) return;

    const { error } = await db.auth.signOut();

    if (error) {
      console.error("Abmeldefehler:", error);
      return;
    }

    await refreshSession();
    window.dispatchEvent(new Event("skysbridge:guest-signed-out"));
    document.querySelector("#community")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  });

  async function openRequestedEntryPoint() {
    const params = new URLSearchParams(window.location.search);
    const authMode = params.get("auth");
    const memorialRequested = params.get("memorial") === "1";
    if (!memorialRequested && !["login", "signup"].includes(authMode)) return;

    let user = currentUser;
    if (!user && db) {
      const result = await db.auth.getUser();
      user = result.data?.user || null;
      if (user) currentUser = user;
    }

    if (memorialRequested) {
      user && !user.is_anonymous ? showMemorial() : showAuth(true, authMode === "login" ? "login" : "signup");
    } else if (user) {
      openMemberArea();
    } else {
      showAuth(false, authMode);
    }
  }

  openRequestedEntryPoint();

  loadApprovedMemorials();
  if (offlineWallEnabled) window.addEventListener("online", loadApprovedMemorials);

  if (db) {
    db.auth.onAuthStateChange((event, session) => {
      // A token refresh does not change the member identity. Rebuilding account panels
      // here changes page height and can move the reader's scroll position.
      if (event === "TOKEN_REFRESHED") return;
      if (event === "PASSWORD_RECOVERY") {
        const forMemorial = new URLSearchParams(window.location.search).get("memorial") === "1";
        window.setTimeout(() => showPasswordRecovery(forMemorial), 0);
      }
      const nextUserId = session?.user?.id || null;
      const accountChanged = ["INITIAL_SESSION", "SIGNED_IN", "SIGNED_OUT"].includes(event) && wallUserId !== nextUserId;
      if (accountChanged) {
        const previousWallUserId = wallUserId;
        wallUserId = nextUserId;
        ++memorialLoadGeneration;
        // Clear private DOM data immediately before changing accounts.
        approvedMemorials = [];
        viewerMemorialIds = new Set();
        wallIsMember = false;
        if (previousWallUserId && previousWallUserId !== nextUserId && modal && !modal.hidden) closeModal();
        renderApprovedMemorials(true);
        setWallLoading(true);
      }
      window.setTimeout(async () => {
        await Promise.all([
          refreshSession(),
          accountChanged ? loadApprovedMemorials() : Promise.resolve()
        ]);
      }, 0);
    });

    refreshSession();
  } else {
    updateAuthButtons(false);
  }
})();
