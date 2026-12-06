/* Navigate to the room directory, not the account settings above it.
   The existing app remains responsible for sessions, room approval and access. */
(() => {
  "use strict";
  const link = document.querySelector("[data-community-rooms-link]");
  const nav = document.querySelector(".site-header .main-nav");
  const menuButton = document.querySelector(".site-header .menu-button");
  const menuLinks = Array.from(nav?.querySelectorAll('a[href="#community"]') || []);
  const intro = document.getElementById("communityRoomsIntro");
  const memberPanel = document.getElementById("memberPanel");
  const roomArea = document.getElementById("roomArea");
  const roomList = document.getElementById("roomList");
  const roomView = document.getElementById("roomView");
  const auth = document.querySelector("[data-header-auth]");
  if (!link || !intro || !roomArea || !roomList) return;
  const guestLabel = link.textContent.trim();
  const isMember = () => auth?.dataset.signedIn === "true" && memberPanel && !memberPanel.hidden;
  function updateLabel() {
    const member = isMember();
    const label = !member ? guestLabel : roomList.querySelector(".open-room") ? link.dataset.approvedLabel : link.dataset.accessLabel;
    if (link.textContent !== label) link.textContent = label;
    link.setAttribute("href", member ? "#roomArea" : "#communityRoomsIntro");
  }
  function scrollToTarget(target) {
    const header = document.querySelector(".site-header");
    const position = header ? getComputedStyle(header).position : "";
    const offset = position === "fixed" || position === "sticky" ? Math.ceil(header.getBoundingClientRect().height) : 0;
    target.style.scrollMarginTop = (offset + 16) + "px";
    target.focus({preventScroll: true});
    target.scrollIntoView({block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
  }
  function openRooms(event) {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // Close the mobile menu before measuring the sticky header.
    nav?.classList.remove("open");
    menuButton?.setAttribute("aria-expanded", "false");
    if (isMember()) {
      if (roomView && !roomView.hidden) document.getElementById("closeRoom")?.click();
      scrollToTarget(roomArea.hidden ? intro : roomArea);
    } else {
      scrollToTarget(intro);
    }
  }
  [link, ...menuLinks].forEach(item => item.addEventListener("click", openRooms));
  const observer = new MutationObserver(updateLabel);
  if (memberPanel) observer.observe(memberPanel, {attributes: true, attributeFilter: ["hidden"]});
  if (auth) observer.observe(auth, {attributes: true, attributeFilter: ["data-signed-in"]});
  observer.observe(roomList, {childList: true, subtree: true});
  updateLabel();
})();
