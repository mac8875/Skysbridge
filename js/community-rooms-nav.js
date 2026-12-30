/* The account, family settings and rooms share #community. Resolve links to
   the visible directory without changing session or membership permissions. */
(() => {
  "use strict";
  const header = document.querySelector(".site-header");
  const nav = header?.querySelector(".main-nav");
  const menuButton = header?.querySelector(".menu-button");
  const link = document.querySelector("[data-community-rooms-link]");
  const guest = document.getElementById("guestCommunity");
  const roomArea = document.getElementById("roomArea");
  const roomList = document.getElementById("roomList");
  const roomView = document.getElementById("roomView");
  if (!guest || !roomArea || !roomList) return;

  const hashes = new Set(["#community", "#communityRoomsIntro", "#guestCommunity", "#roomArea"]);
  const menuLinks = Array.from(nav?.querySelectorAll("a") || []).filter(a => hashes.has(a.hash));
  const links = link ? [...menuLinks, link] : menuLinks;
  const guestLabel = link?.textContent.trim();
  const directory = () => guest.hidden ? roomArea : guest;

  function updateLinks() {
    const href = "#" + directory().id;
    for (const item of links) item.setAttribute("href", href);
    if (!link) return;
    const label = !guest.hidden ? guestLabel : roomList.querySelector(".open-room")
      ? link.dataset.approvedLabel : link.dataset.accessLabel;
    if (link.textContent !== label) link.textContent = label;
  }

  // Account panels and the star map above the rooms finish loading asynchronously.
  // Follow those shifts only until the visitor starts navigating independently.
  let pending = false;
  const stop = () => { pending = false; };
  for (const type of ["pointerdown", "wheel", "touchstart", "keydown"]) {
    window.addEventListener(type, stop, {capture:true, passive:true});
  }

  function align() {
    if (!pending || !hashes.has(location.hash)) return;
    const target = directory();
    if (target.hidden) return;
    const position = header && getComputedStyle(header).position;
    const top = position === "fixed" || position === "sticky" ? header.getBoundingClientRect().height : 0;
    // Use a single offset instead of adding scroll-margin to the global scroll-padding.
    const delta = target.getBoundingClientRect().top - top - 16;
    if (Math.abs(delta) > 1) window.scrollBy({top:delta, behavior:"instant"});
  }

  function openDirectory(push = false) {
    nav?.classList.remove("open");
    menuButton?.setAttribute("aria-expanded", "false");
    if (roomView && !roomView.hidden) document.getElementById("closeRoom")?.click();
    const target = directory();
    const hash = "#" + target.id;
    if (push && location.hash !== hash) history.pushState(history.state, "", hash);
    pending = true;
    if (!target.hidden) target.focus({preventScroll:true});
    align();
  }

  function followFragment() {
    const params = new URLSearchParams(location.search);
    // #community is also the fallback for account sign-in and memorial links.
    if (!hashes.has(location.hash) || (location.hash === "#community" &&
        (params.has("auth") || params.has("memorial") || params.has("code")))) {
      stop();
      return;
    }
    openDirectory();
  }

  for (const item of links) item.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openDirectory(true);
  });
  window.addEventListener("hashchange", followFragment);
  window.addEventListener("load", align);
  window.addEventListener("skysbridge:open-rooms", () => openDirectory(true));
  const observer = new MutationObserver(() => {
    updateLinks();
    if (pending && !directory().hidden) {
      if (document.activeElement === guest && guest.hidden) roomArea.focus({preventScroll:true});
      align();
    }
  });
  observer.observe(guest, {attributes:true, attributeFilter:["hidden"]});
  observer.observe(roomArea, {attributes:true, attributeFilter:["hidden"]});
  observer.observe(roomList, {childList:true, subtree:true});
  if (window.ResizeObserver) {
    const resize = new ResizeObserver(align);
    for (const el of document.querySelectorAll("main > section, #memberPanel, #myMemorialSection, #familySharingSection")) {
      resize.observe(el);
    }
  }
  updateLinks();
  followFragment();
})();

/* New Year invitation on the map. Keep the existing localized link as fallback. */
(() => {
  const source = document.querySelector('#stars [data-new-year-link] a');
  const nav = document.querySelector('.site-header .main-nav');
  if (!source || !nav || nav.querySelector('[data-ny]')) return;
  const lang = new URL(source.href).searchParams.get('lang');
  const [first, second, invite, action, close] = {
    de: ['Ein neues Jahr beginnt.', 'Unsere Liebe bleibt für immer.', 'Schicke deinem Kind eine Sternschnuppe in den Himmel.', 'Eine Sternschnuppe senden', 'Schließen'],
    en: ['A new year begins.', 'Our love lasts forever.', 'Send a shooting star into the sky for your child.', 'Send a shooting star', 'Close'],
    es: ['Comienza un nuevo año.', 'Nuestro amor durará para siempre.', 'Envía una estrella fugaz al cielo para tu hijo o hija.', 'Enviar una estrella fugaz', 'Cerrar'],
    fr: ['Une nouvelle année commence.', 'Notre amour est éternel.', 'Envoie une étoile filante dans le ciel pour ton enfant.', 'Envoyer une étoile filante', 'Fermer'],
    pt: ['Começa um novo ano.', 'O nosso amor é eterno.', 'Envia uma estrela cadente para o céu pelo teu filho ou pela tua filha.', 'Enviar uma estrela cadente', 'Fechar']
  }[lang];
  const star = '<svg aria-hidden="true" width="32" height="24" viewBox="0 0 32 24" style="vertical-align:middle;color:#f3d596;filter:drop-shadow(0 0 5px #f8cb7077)"><path fill="currentColor" d="M23 1l1.7 6.3L31 9l-6.3 1.7L23 17l-1.7-6.3L15 9l6.3-1.7zM18 11Q9 14 1 23Q10 16 20 13zM14 10Q7 12 2 17Q8 13 16 11Z"/></svg>';
  const link = document.createElement('a');
  link.href = source.href;
  link.dataset.ny = '';
  link.style.color = '#eed39e';
  link.innerHTML = star;
  link.append(' ' + source.textContent);
  nav.insertBefore(link, nav.querySelector(':scope > .android-app-link'));

  if (!window.IntersectionObserver || !window.HTMLDialogElement) return;
  const key = 'sb-new-year-map-day';
  const day = () => new Date().toDateString();
  function seen() {
    try { return localStorage.getItem(key) === day(); }
    catch { return false; }
  }
  function remember() {
    try { localStorage.setItem(key, day()); } catch {}
  }
  for (const a of [link, source]) a.addEventListener('click', remember);
  if (seen()) return;

  let timer;
  function show() {
    if (seen()) return observer.disconnect();
    if (document.hidden || document.documentElement.classList.contains('web-first-visit-pending') ||
        document.querySelector('.menu-button[aria-expanded="true"],input:focus,textarea:focus,select:focus') ||
        [...document.querySelectorAll('dialog[open], [role="dialog"], .modal, [aria-modal="true"]')]
          .some(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden')) {
      timer = setTimeout(show, 900);
      return;
    }
    const box = document.createElement('dialog');
    box.setAttribute('aria-labelledby','sb-ny-title');
    box.id = 'sb-ny';
    box.innerHTML = `<style>
      #sb-ny{position:fixed;inset:0;margin:auto;width:min(29rem,92vw);max-height:88dvh;box-sizing:border-box;padding:2rem 1.35rem 2.3rem;border:1px solid #e8cc9180;border-radius:24px;text-align:center;background:radial-gradient(ellipse at 50% 0,#233951,#08182d 70%);color:#fff5e1;box-shadow:0 20px 80px #0009}
      #sb-ny::backdrop{background:#020918b8;backdrop-filter:blur(4px)}
      #sb-ny h2,#sb-ny p{font-family:"Cormorant Garamond",Garamond,serif;line-height:1.18;margin:.9rem auto}
      #sb-ny h2{font-size:clamp(1.85rem,6vw,2.35rem);color:#f3d596}
      #sb-ny p{font-size:1.42rem}
      #sb-ny .button{white-space:normal;max-width:100%;margin-top:.55rem}
      #sb-ny .modal-close{position:absolute;right:10px;top:10px}
    </style><button type="button" class="modal-close" aria-label="${close}">×</button>
    ${star}<h2 id="sb-ny-title"></h2><p>${first}<br>${second}</p>
    <p>${invite}</p><a class="button button-outline">${action}</a>`;
    box.querySelector('h2').textContent = source.textContent;
    box.querySelector('a').href = source.href;
    box.querySelector('button').onclick = () => box.close();
    box.addEventListener('close', () => box.remove(), {once:true});
    document.body.append(box);
    box.showModal();
    remember();
    observer.disconnect();
  }
  const observer = new IntersectionObserver(([entry]) => {
    clearTimeout(timer);
    if (entry.isIntersecting) timer = setTimeout(show, 750);
  }, {rootMargin:'-12% 0px -18% 0px'});
  observer.observe(document.getElementById('stars'));
})();
