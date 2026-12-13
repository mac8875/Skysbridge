(() => {
  const page = document.querySelector(".help-page");
  const picker = document.querySelector("#helpCountry");
  if (!page || !picker) return;

  const sections = [...page.querySelectorAll(".help-region[aria-labelledby]")];
  const originalSections = [...sections];
  const pageLanguage = (document.documentElement.lang || "en").split("-")[0].toLowerCase();
  const defaultCountriesByLanguage = {
    de: ["DE", "AT", "CH"],
    en: ["US", "GB", "AU", "NZ"],
    es: ["ES", "MX"],
    fr: ["FR", "BE", "CH", "CA"],
    pt: ["BR", "PT"],
  };
  const defaultCountries = defaultCountriesByLanguage[pageLanguage]
    || defaultCountriesByLanguage.en;
  const storageKey = `skysbridge-help-country-${pageLanguage}`;
  const legacyStorageKey = "skysbridge-help-country";
  const sectionByCountry = {
    AE: "help-uae",
    DE: "help-germany",
    AT: "help-austria",
    CH: "help-switzerland",
    US: "help-usa",
    ES: "help-spain",
    MX: "help-mexico",
    GB: "help-uk",
    AU: "help-australia",
    NZ: "help-new-zealand",
    FR: "help-france",
    BE: "help-belgium",
    CA: "help-canada-quebec",
    BR: "help-brazil",
    PT: "help-portugal",
  };
  // Help depends on where someone lives, not on the page language. Countries whose verified
  // listings exist only on another language's page are offered here with a direct link there.
  const crossLanguageHelp = {
    FR: { page: "professional-help-fr.html", lang: "fr" },
    BE: { page: "professional-help-fr.html", lang: "fr" },
    CA: { page: "professional-help-fr.html", lang: "fr" },
    BR: { page: "professional-help-pt.html", lang: "pt" },
    PT: { page: "professional-help-pt.html", lang: "pt" },
  };
  const pointerText = {
    de: (country, language) => `Geprüfte Hilfsangebote für ${country} findest du auf unserer Seite in einer anderen Sprache (${language}).`,
    en: (country, language) => `Verified support for ${country} is listed on our page in ${language}.`,
    es: (country, language) => `La ayuda verificada para ${country} figura en nuestra página en ${language}.`,
    fr: (country, language) => `L’aide vérifiée pour ce pays (${country}) figure sur notre page en ${language}.`,
    pt: (country, language) => `A ajuda verificada para este país (${country}) está na nossa página em ${language}.`,
  };
  const pointerLink = { de: "Hilfsangebote öffnen", en: "Open support listings", es: "Abrir la ayuda", fr: "Ouvrir la liste d’aide", pt: "Abrir a lista de ajuda" };
  const displayName = (code, type) => {
    try {
      return new Intl.DisplayNames([pageLanguage], { type }).of(code) || code;
    } catch {
      return code;
    }
  };
  const hasSection = (id) => sections.some((item) => item.getAttribute("aria-labelledby") === id);
  Object.keys(crossLanguageHelp).forEach((code) => {
    if (hasSection(sectionByCountry[code]) || picker.querySelector(`option[value="${code}"]`)) return;
    const option = document.createElement("option");
    option.value = code;
    option.textContent = displayName(code, "region");
    option.dataset.otherLanguage = crossLanguageHelp[code].lang;
    picker.appendChild(option);
  });
  let pointer = null;
  function showCrossLanguagePointer(code) {
    pointer?.remove();
    pointer = null;
    const target = crossLanguageHelp[code];
    if (!target || hasSection(sectionByCountry[code])) return;
    const words = pointerText[pageLanguage] || pointerText.en;
    pointer = document.createElement("p");
    pointer.className = "help-cross-language";
    pointer.setAttribute("role", "status");
    pointer.append(document.createTextNode(words(displayName(code, "region"), displayName(target.lang, "language")) + " "));
    const link = document.createElement("a");
    link.className = "text-link";
    link.href = `${target.page}#${sectionByCountry[code]}`;
    link.hreflang = target.lang;
    link.textContent = (pointerLink[pageLanguage] || pointerLink.en) + " →";
    pointer.appendChild(link);
    picker.closest(".help-country-picker")?.appendChild(pointer) || picker.after(pointer);
  }
  const spanishSpeakingCountries = new Set([
    "AR", "BO", "CL", "CO", "CR", "CU", "DO", "EC", "SV", "GQ",
    "GT", "HN", "NI", "PA", "PY", "PE", "PR", "UY", "VE",
  ]);

  function sectionForCountry(countryCode) {
    if (countryCode === "ES-LATAM") return "help-mexico";
    const id = sectionByCountry[countryCode];
    if (id && (hasSection(id) || crossLanguageHelp[countryCode])) return id;
    return spanishSpeakingCountries.has(countryCode) ? "help-mexico" : null;
  }

  function initialCountry() {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved && sectionForCountry(saved)) return saved;

      // Preserve a country selected before language-specific preferences were added.
      const legacySaved = localStorage.getItem(legacyStorageKey);
      if (legacySaved && sectionForCountry(legacySaved)) {
        localStorage.setItem(storageKey, legacySaved);
        localStorage.removeItem(legacyStorageKey);
        return legacySaved;
      }
    } catch {
      // Private browsing may block local storage; language defaults still work.
    }
    // Use the explicitly configured device/browser region, not an IP or GPS lookup.
    // A saved manual selection above always wins.
    for (const locale of [...(navigator.languages || []), navigator.language]) {
      let region = "";
      try {
        region = new Intl.Locale(String(locale || "").replace(/_/g, "-")).region || "";
      } catch {
        continue;
      }
      if (region && sectionForCountry(region) &&
          [...picker.options].some(option => option.value === region)) return region;
    }
    return defaultCountries[0] || "";
  }

  function prioritize(countryCode) {
    const preferredSections = [];
    const addCountry = (code) => {
      const sectionId = sectionForCountry(code);
      const section = sections.find(
        (item) => item.getAttribute("aria-labelledby") === sectionId,
      );
      if (section && !preferredSections.includes(section)) {
        preferredSections.push(section);
      }
    };

    if (countryCode) addCountry(countryCode);
    defaultCountries.forEach(addCountry);

    const orderedSections = [
      ...preferredSections,
      ...originalSections.filter((section) => !preferredSections.includes(section)),
    ];
    const disclaimer = page.querySelector(":scope > .help-disclaimer");
    orderedSections.forEach((section) => page.insertBefore(section, disclaimer));
  }

  picker.value = initialCountry();
  prioritize(picker.value);
  showCrossLanguagePointer(picker.value);

  picker.addEventListener("change", () => {
    try {
      if (picker.value) localStorage.setItem(storageKey, picker.value);
      else localStorage.removeItem(storageKey);
    } catch {
      // The selection still applies for this page view if storage is unavailable.
    }
    prioritize(picker.value);
    showCrossLanguagePointer(picker.value);
  });
})();