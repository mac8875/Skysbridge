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
