(() => {
  "use strict";

  function positionLeoConstellation(container) {
    const sky = container.querySelector('[data-star="sky"]');
    const constellation = container.querySelector("[data-leo-constellation]");
    if (!sky || !constellation) return;
    const wallRect = container.getBoundingClientRect();
    const skyRect = sky.getBoundingClientRect();
    if (!wallRect.width || !wallRect.height || !skyRect.width || !skyRect.height) return;
    const x = ((skyRect.left + skyRect.width / 2 - wallRect.left) / wallRect.width) * 100;
    const y = ((skyRect.top + skyRect.height / 2 - wallRect.top) / wallRect.height) * 100;
    const scale = Math.max(.25, Math.min(1.05, x / 13, (100 - x) / 40, y / 27, (100 - y) / 14));
    constellation.setAttribute("transform", `translate(${x} ${y}) scale(${scale}) translate(-50 -50)`);
  }

  function positionAquariusConstellation(container) {
    const constellation = container.querySelector("[data-aquarius-constellation]");
    if (!constellation) return;
    const wallRect = container.getBoundingClientRect();
    if (!wallRect.width || !wallRect.height) return;

    const stars = [...container.querySelectorAll(".memorial-card")].map(star => {
      const rect = star.getBoundingClientRect();
      return {
        x: ((rect.left + rect.width / 2 - wallRect.left) / wallRect.width) * 100,
        y: ((rect.top + rect.height / 2 - wallRect.top) / wallRect.height) * 100
      };
    });
    const candidates = [
      { x: 14, y: 14 }, { x: 86, y: 14 }, { x: 14, y: 86 }, { x: 86, y: 86 },
      { x: 50, y: 14 }, { x: 50, y: 86 }, { x: 14, y: 50 }, { x: 86, y: 50 }
    ];
    const position = candidates
      .map(candidate => ({
        ...candidate,
        clearance: stars.length
          ? Math.min(...stars.map(star => Math.hypot(
              (candidate.x - star.x) * wallRect.width,
              (candidate.y - star.y) * wallRect.height
            )))
          : Infinity
      }))
      .sort((a, b) => b.clearance - a.clearance)[0];

    const { x, y } = position;
    const scale = Math.max(.24, Math.min(.52, x / 27, (100 - x) / 34, y / 24, (100 - y) / 28));
    constellation.setAttribute("transform", `translate(${x} ${y}) scale(${scale}) translate(-50 -50)`);
  }


  function overlaps(a, b, gap = 0) {
    return a.left < b.right + gap &&
      a.right + gap > b.left &&
      a.top < b.bottom + gap &&
      a.bottom + gap > b.top;
  }

  function layoutWithoutLabelOverlaps(stars, center, container, fullscreen) {
    const wall = container.getBoundingClientRect();
    if (!wall.width || !wall.height) return 0;
    const width = container.clientWidth || wall.width;
    const height = container.clientHeight || wall.height;
    const edge = 16;
    const gap = 24;
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    const originX = wall.left + (container.clientLeft || 0);
    const originY = wall.top + (container.clientTop || 0);
    const items = stars.map((card, index) => {
      const rect = card.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      // Reserve the whole card, its wrapped label and the visible symbol.
      const parts = [rect, ...Array.from(card.querySelectorAll(
        "strong, .memorial-symbol, .memorial-star-volume, .memorial-star-shape, .sky-symbol, .memorial-candle-image"
      )).map(el => el.getBoundingClientRect()).filter(r => r.width && r.height)];
      const padding = 10; // room for the animated glow and hover growth
      return {
        card, index, x: cx - originX, y: cy - originY,
        left: Math.min(...parts.map(r => r.left)) - cx - padding,
        right: Math.max(...parts.map(r => r.right)) - cx + padding,
        top: Math.min(...parts.map(r => r.top)) - cy - padding,
        bottom: Math.max(...parts.map(r => r.bottom)) - cy + padding
      };
    });
    const centerItem = items.find(item => item.card === center);
    if (!centerItem) return 0;
    const occupied = [];
    const bounds = (item, x, y) => ({
      left: x + item.left, right: x + item.right,
      top: y + item.top, bottom: y + item.bottom
    });
    const fits = (item, x, y) => !occupied.some(other =>
      overlaps(bounds(item, x, y), bounds(other, other.x, other.y), gap)
    );
    const xRange = item => {
      const min = edge - item.left, max = width - edge - item.right;
      return min <= max ? [min, max] : [width / 2, width / 2];
    };
    const place = (item, x, y) => {
      item.x = x;
      item.y = y;
      item.card.style.setProperty("--star-x", `${x}px`);
      item.card.style.setProperty("--star-y", `${y}px`);
      occupied.push(item);
    };
    // Pixel coordinates prevent the centre moving when the wall grows.
    const [centerMin, centerMax] = xRange(centerItem);
    place(centerItem, clamp(centerItem.x, centerMin, centerMax),
      Math.max(edge - centerItem.top, centerItem.y));

    const satellites = items.filter(item => item !== centerItem).sort((a, b) =>
      (b.right - b.left) * (b.bottom - b.top) -
      (a.right - a.left) * (a.bottom - a.top) || a.index - b.index
    );
    const step = 48;
    satellites.forEach((item, order) => {
      const [minX, maxX] = xRange(item);
      const minY = edge - item.top;
      const maxY = Math.max(minY, height - edge - item.bottom);
      const anchorX = clamp(item.x, minX, maxX);
      const anchorY = clamp(item.y, minY, maxY);
      let chosen = fits(item, anchorX, anchorY) ? { x: anchorX, y: anchorY } : null;
      // Try nearby points first so the map still feels like a natural sky.
      for (let ring = 1; !chosen && ring <= Math.ceil(Math.hypot(width, height) / step); ring++) {
        for (let point = 0; point < 20 && !chosen; point++) {
          const angle = point / 20 * Math.PI * 2 + order * 2.399963229728653;
          const x = clamp(anchorX + Math.cos(angle) * ring * step, minX, maxX);
          const y = clamp(anchorY + Math.sin(angle) * ring * step, minY, maxY);
          if (fits(item, x, y)) chosen = { x, y };
        }
      }
      // A finite viewport can fill up. Never fall back to a colliding anchor.
      // A new row below all existing content guarantees vertical separation.
      if (!chosen) {
        const bottom = Math.max(...occupied.map(other => other.y + other.bottom));
        chosen = { x: anchorX, y: Math.max(minY, bottom + gap - item.top) };
      }
      place(item, chosen.x, chosen.y);
    });
    const lowest = Math.max(...occupied.map(item => item.y + item.bottom), 0);
    if (fullscreen && lowest + edge > height) {
      container.style.setProperty("overflow-y", "auto", "important");
    }
    return lowest + edge;
  }

  function layout(cards, preferredCenter, plane) {
    const container = plane || preferredCenter?.closest(".celestial-wall") || document.querySelector(".celestial-wall");
    if (!container) return;

    const stars = [...new Set([...(cards || []), preferredCenter])].filter(card => card && container.contains(card));
    const center = preferredCenter && stars.includes(preferredCenter)
      ? preferredCenter
      : preferredCenter && container.contains(preferredCenter)
        ? preferredCenter
        : stars[0];
    if (!center) return;

    container.style.removeProperty("overflow-y");
    if (container.classList.contains("is-fullscreen")) container.scrollTop = 0;
    const centerX = 50;
    const centerY = 50;
    center.style.setProperty("--star-x", `${centerX}%`);
    center.style.setProperty("--star-y", `${centerY}%`);
    positionLeoConstellation(container);
    positionAquariusConstellation(container);
    container.style.setProperty("--wall-extra-height", "0px");

    const satellites = stars.filter(card => card !== center);
    if (!satellites.length) {
      positionLeoConstellation(container);
      positionAquariusConstellation(container);
      return;
    }

    const positions = [
      [72, 34], [76, 62], [25, 66], [19, 35], [87, 43], [61, 76],
      [35, 79], [31, 24], [90, 72], [12, 56], [66, 19], [44, 88]
    ];
    const viewportWidth = window.innerWidth || container.clientWidth;
    const planeWidth = container.clientWidth || viewportWidth;
    const fullscreen = container.classList.contains("is-fullscreen");
    const availableHeight = container.clientHeight || window.innerHeight;
    const fullscreenViewport = fullscreen;
    const baseHeight = fullscreen
      ? Math.max(630, availableHeight)
      : viewportWidth <= 760
        ? 630
        : Math.max(620, Math.min(770, viewportWidth * .66));
    const labelWidth = Math.min(230, viewportWidth * .5 - 18);
    const edgePadding = 12;
    const minX = Math.min(50, (labelWidth / 2 + edgePadding) / planeWidth * 100);
    const maxX = 100 - minX;
    const centerIsSky = center.dataset.star === "sky";

    satellites.forEach((card, index) => {
      const positionIndex = centerIsSky
        ? index
        : card.dataset.star === "sky"
          ? 0
          : index + 1;
      const label = card.querySelector("strong");

      if (fullscreenViewport) {
        // Spread memorial stars evenly through the viewport instead of stacking
        // additional rows below the visible portion of the expanded map.
        const radius = Math.sqrt((index + 0.5) / satellites.length) * 0.9;
        const angle = index * 2.399963229728653 + Math.PI / 4;
        const x = 50 + Math.cos(angle) * 44 * radius;
        const y = 50 + Math.sin(angle) * 43 * radius;
        const placedX = label ? Math.max(minX, Math.min(maxX, x)) : x;
        card.style.setProperty("--star-x", `${placedX}%`);
        card.style.setProperty("--star-y", `${y}%`);
        return;
      }

      const cycle = Math.floor(positionIndex / positions.length);
      const [x, baseY] = positions[positionIndex % positions.length];
      const y = (23 + (baseY - 19) * .78) / 100 * baseHeight + cycle * 400;
      const placedX = label ? Math.max(minX, Math.min(maxX, x)) : x;
      card.style.setProperty("--star-x", `${placedX}%`);
      card.style.setProperty("--star-y", `${y}px`);
    });

    const initialExtra = fullscreenViewport
      ? 0
      : Math.max(0, Math.ceil(satellites.length / positions.length) - 1) * 560;
    container.style.setProperty("--wall-extra-height", `${initialExtra}px`);
    const initialHeight = container.clientHeight || baseHeight + initialExtra;
    const lowestContent = layoutWithoutLabelOverlaps(stars, center, container, fullscreenViewport);
    const collisionExtra = fullscreenViewport
      ? 0
      : Math.max(0, Math.ceil((lowestContent - initialHeight) / 120)) * 120;
    container.style.setProperty("--wall-extra-height", `${initialExtra + collisionExtra}px`);
    positionLeoConstellation(container);
    positionAquariusConstellation(container);
  }

  window.SkysbridgeSkyMap = { layout };
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => {
      const wall = document.querySelector(".celestial-wall");
      if (!wall) return;
      const stars = [...wall.querySelectorAll(".memorial-card")];
      const center = stars.find(star => star.classList.contains("is-viewer-center"))
        || stars.find(star => star.dataset.star === "sky") || stars[0];
      if (center) layout(stars, center, wall);
    }).catch(() => {});
  }
})();
