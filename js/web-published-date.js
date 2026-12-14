/* Netlify stamps at build time. GitHub Pages serves the static files as-is. */
(() => {
  "use strict";
  const script = document.currentScript;
  const marker = document.querySelector(".site-version[data-web-published-date]");
  if (!script || !marker || marker.dataset.buildDate || marker.dataset.appVersion ||
      document.documentElement.matches(".native-app,.skysbridge-native") ||
      window.Capacitor?.isNativePlatform?.()) return;

  const siteIndex = new URL("../index.html", script.src);
  if (siteIndex.origin !== location.origin) return;
  const copy = {
    de: ["Stand", "de-DE"], en: ["Updated", "en-US"],
    es: ["Actualización", "es-ES"], fr: ["Mise à jour", "fr-FR"],
    pt: ["Atualização", "pt-BR"]
  };
  const lang = document.documentElement.lang.toLowerCase().split("-")[0];
  const [label, locale] = copy[lang] || copy.en;
  const options = { year: "numeric", month: lang === "en" ? "short" : "2-digit",
    day: lang === "en" ? "numeric" : "2-digit" };

  // The homepage is published with every site deployment. Use the timestamp
  // of the served release, not the current date, GitHub branch head, or an APK.
  fetch(siteIndex, { method: "HEAD", cache: "no-store", credentials: "omit" })
    .then(response => {
      if (!response.ok || !/^text\/html\b/i.test(response.headers.get("Content-Type") || "")) return;
      const header = response.headers.get("Last-Modified");
      if (!header) return;
      const date = new Date(header);
      if (!Number.isFinite(date.getTime())) return;
      const time = document.createElement("time");
      time.dateTime = date.toISOString();
      time.textContent = new Intl.DateTimeFormat(locale, options).format(date);
      marker.replaceChildren(label + (lang === "fr" ? "\u00a0: " : ": "), time);
      marker.hidden = false;
    })
    .catch(() => {}); // No known release date is better than a stale one.
})();
