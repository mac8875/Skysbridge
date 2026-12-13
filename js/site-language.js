/* Browser language is a default, never an override of an explicit selection. */
(() => {
  'use strict';
  const key = 'skysbridge-language';
  const supported = new Set(['en', 'de', 'es', 'fr', 'pt']);
  const normalize = value => String(value || '').trim().toLowerCase().split(/[-_]/)[0];
  const valid = value => supported.has(normalize(value)) ? normalize(value) : null;
  function preferred() {
    try {
      const saved = valid(window.localStorage.getItem(key));
      if (saved) return saved;
    } catch (_) {}
    try {
      const saved = valid(window.sessionStorage.getItem(key));
      if (saved) return saved;
    } catch (_) {}
    for (const value of [...(navigator.languages || []), navigator.language]) {
      const lang = valid(value);
      if (lang) return lang;
    }
    return 'en';
  }
  function remember(value) {
    const lang = valid(value);
    if (!lang) return;
    try { window.localStorage.setItem(key, lang); } catch (_) {}
    try { window.sessionStorage.setItem(key, lang); } catch (_) {}
  }
  window.SkysbridgeLanguage = { preferred, remember };
  document.addEventListener('click', event => {
    const link = event.target.closest?.('[data-language-link]');
    if (link) remember(link.dataset.languageLink);
  }, true);

  const path = window.location.pathname;
  if (!['/', '/index.html'].includes(path)) return;
  // Do not interfere with sign-in, password resets, invitations or deep links.
  if (window.location.hash || window.location.search) return;
  const lang = preferred();
  if (lang === 'en') return;
  window.location.replace('index-' + lang + '.html');
})();
