(() => {
  "use strict";

  const wall = document.querySelector(".celestial-wall");
  if (!wall) return;

  const LAYER_SETTINGS_KEY = "skysbridge.sky-layers.v1";
  const layerToggles = [...document.querySelectorAll("[data-sky-layer-toggle]")];
  const layerSettings = { planets: false, comets: false };
  try {
    const savedSettings = JSON.parse(localStorage.getItem(LAYER_SETTINGS_KEY) || "{}");
    for (const key of Object.keys(layerSettings)) layerSettings[key] = savedSettings[key] === true;
  } catch {}




  const canvas = document.createElement("canvas");
  canvas.className = "sky-three-d-layer";
  canvas.setAttribute("aria-hidden", "true");
  wall.prepend(canvas);

  const context = canvas.getContext("2d", { alpha: true });
  if (!context) return;

  let width = 0;
  let height = 0;
  let animationFrame = 0;
  let previousTime = 0;
  let motionX = 0;
  let motionY = 0;
  
  let memorialBounds = [];
  let boundsCheckedAt = -Infinity;
  const planetOffsets = new Map();
  const capacitor = window.Capacitor;
  const isAndroidApk = Boolean(
    capacitor?.isNativePlatform?.() && capacitor?.getPlatform?.() === "android"
  );
  const isNativeApp = Boolean(capacitor?.isNativePlatform?.());
  const hasCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
  const usesMotionSensors = Boolean(
    "DeviceOrientationEvent" in window && (isNativeApp || hasCoarsePointer)
  );
  let orientationTrackingStarted = false;
  let orientationBaseline = null;
  let orientationScreenAngle = window.screen?.orientation?.angle ?? window.orientation ?? 0;
  let targetMotionX = 0;
  let targetMotionY = 0;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const angleDelta = (value, baseline) => ((value - baseline + 540) % 360) - 180;

  function resetOrientationBaseline() {
    orientationBaseline = null;
    targetMotionX = 0;
    targetMotionY = 0;
  }

  function handleDeviceOrientation(event) {
    if (!usesMotionSensors || !Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return;

    const screenAngle = window.screen?.orientation?.angle ?? window.orientation ?? 0;
    if (screenAngle !== orientationScreenAngle) {
      orientationScreenAngle = screenAngle;
      resetOrientationBaseline();
    }

    if (!orientationBaseline) {
      orientationBaseline = { beta: event.beta, gamma: event.gamma };
      return;
    }

    const gammaDelta = event.gamma - orientationBaseline.gamma;
    const betaDelta = angleDelta(event.beta, orientationBaseline.beta);
    const quiet = value => Math.abs(value) < .45 ? 0 : value - Math.sign(value) * .45;
    targetMotionX = clamp(quiet(gammaDelta) / 30, -1, 1);
    targetMotionY = clamp(quiet(betaDelta) / 30, -1, 1);

    if (reducedMotion) {
      motionX += (targetMotionX - motionX) * 0.2;
      motionY += (targetMotionY - motionY) * 0.2;
      draw(0);
    }
  }
  let nextCometAt = performance.now() + 1100;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let seed = 773;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  function applyLayerSettings() {
    wall.dataset.showPlanets = String(layerSettings.planets);
    wall.dataset.showComets = String(layerSettings.comets);
    layerToggles.forEach(toggle => {
      const key = toggle.dataset.skyLayerToggle;
      if (key in layerSettings) toggle.checked = layerSettings[key];
    });
    
    try{localStorage.setItem(LAYER_SETTINGS_KEY,JSON.stringify(layerSettings))}catch{}
    if (reducedMotion || flight?.playState==="running") draw(0);
  }

  layerToggles.forEach(toggle => {
    toggle.addEventListener("change", () => {
      const key = toggle.dataset.skyLayerToggle;
      if (!(key in layerSettings)) return;
      layerSettings[key] = toggle.checked;
      if (key === "comets" && !toggle.checked) flight?.cancel();
      if (key === "comets" && toggle.checked) nextCometAt = performance.now() + 6500;
      applyLayerSettings();
    });
  });


  const stars = Array.from({ length: 176 }, () => ({
    x: random() * 2 - 1,
    y: random() * 2 - 1,
    z: .2 + random() * 1.8,
    size: .45 + random() * 1.25,
    alpha: .2 + random() * .66,
    tint: random() > .78 ? "#f5e5bf" : random() > .48 ? "#c9e3fa" : "#ffffff"
  }));

  const objects = [
    { name: "Mercury", x: .64, y: -.57, z: .65, radius: 4.2, color: "#aaa49c", glow: "#716e6b", surface: "craters" },
    { name: "Venus", x: -.52, y: .48, z: .73, radius: 6, color: "#e7c98e", glow: "#c49552", surface: "clouds" },
    { name: "Mars", x: .72, y: .47, z: .62, radius: 5.5, color: "#c87559", glow: "#8e4335", surface: "mars" },
    { name: "Jupiter", x: .78, y: -.14, z: 1.05, radius: 11.5, color: "#d9b38e", glow: "#a56d4f", surface: "bands" },
    { name: "Saturn", x: -.78, y: .04, z: .78, radius: 9.5, color: "#dec99a", glow: "#a98b58", ringed: true },
    { name: "Uranus", x: .24, y: .72, z: .55, radius: 5.2, color: "#a8d5da", glow: "#63a9b4" },
    { name: "Neptune", x: .16, y: -.75, z: .52, radius: 5.2, color: "#648ed9", glow: "#365cac" }
  ];

const pics={}
for(const [name,url] of Object.entries({"Saturn":"assets/sky-v6/Saturn.png","Jupiter":"assets/sky-v6/Jupiter.png","Venus":"assets/sky-v6/Venus.png","Mercury":"assets/sky-v6/Mercury.png","Mars":"assets/sky-v6/Mars.png","Uranus":"assets/sky-v6/Uranus.png","Neptune":"assets/sky-v6/Neptune.png"})){
 const img=pics[name]=new Image();img.src=url
 img.onload=()=>{if(reducedMotion)draw(0)}
}
const cache=new Map()
function finePlanet({object:o,point:p,radius:r}){
const img=pics[o.name];if(!img.naturalWidth)return
let size=r*(o.ringed?4.1:2.08),pixels=Math.ceil(context.getTransform().a*size),key=o.name+pixels
if(!cache.has(key)){
 let src=img
 while(src.width>pixels*2){let t=document.createElement('canvas');t.width=t.height=Math.ceil(src.width/2);t.getContext('2d').drawImage(src,0,0,t.width,t.height);src=t}
 if(cache.size>60)cache.clear()
 cache.set(key,src)
}
context.save();context.globalAlpha=1;context.imageSmoothingQuality='high';context.drawImage(cache.get(key),p.x-size/2,p.y-size/2,size,size);context.restore()
}
function fineStar(point,radius,star){
 const x=point.x,y=point.y,r=Math.min(radius,1.65),a=context.globalAlpha
 context.fillStyle=star.tint
 if(radius>1.1){
 context.globalAlpha=a*.13;context.beginPath();context.arc(x,y,r*2.1,0,Math.PI*2);context.fill()
 context.globalAlpha=a*.58;context.beginPath();context.moveTo(x-r*3,y);context.lineTo(x,y-.38);context.lineTo(x+r*3,y);context.lineTo(x,y+.38);context.fill()
 context.beginPath();context.moveTo(x,y-r*3.6);context.lineTo(x-.38,y);context.lineTo(x,y+r*3.6);context.lineTo(x+.38,y);context.fill()
 }
 context.globalAlpha=Math.min(1,a*1.25);context.beginPath();context.arc(x,y,Math.max(.42,r*.72),0,Math.PI*2);context.fill()
}

function cometImage(ctx,L){
 const W=Math.ceil(L*3),H=240,buf=document.createElement('canvas');buf.width=W;buf.height=H
 const g=buf.getContext('2d'),im=g.createImageData(W,H)
 for(let i=0;i<W;i++){
 const u=i/W,fade=(1-u)**1.65,curve=21*u*u,sw=1+.13*Math.sin(17*u)+.07*Math.sin(38*u)
 for(let j=0;j<H;j++){
 const y=(j-120)/3,G=(z,w)=>Math.exp(-(z*z)/(w*w))
 const jet=.78*G(y+.9*u,.52+u*1.7)+.21*G(y+2.4*u,1.9+u*5)
 const dust=(.47*G(y-curve,1.8+u*11)+.23*G(y-curve*.72,.65+u*2.7)+.16*G(y-curve*1.55,.65+u*3.2))*sw
 const mist=.16*G(y-curve*.5,4+u*16),a=jet+dust+mist
 im.data.set([100+139*dust/(a+.001),179+44*dust/(a+.001),255-34*dust/(a+.001),255*Math.min(1,a*fade)*Math.min(1,i/7)*Math.min(1,(H-j)/12,j/12)],4*(j*W+i))
 }}
 g.putImageData(im,0,0);ctx.drawImage(buf,20,0,L,80)
 ctx.globalCompositeOperation='lighter'
 const halo=ctx.createRadialGradient(20,40,0,20,40,19)
 for(const [p,c] of [[0,'#ffffff'],[.07,'#fffffe'],[.14,'#bdefffbb'],[.3,'#70baff57'],[.6,'#477ed312'],[1,'#4085ff00']])halo.addColorStop(p,c)
 ctx.fillStyle=halo;ctx.fillRect(0,20,40,40)
}
const streak=document.createElement('canvas')
streak.className='comet-flight'
streak.setAttribute('aria-hidden','true')
streak.style.cssText='position:absolute;left:0;top:0;pointer-events:none;z-index:2;opacity:0;will-change:transform,opacity;transform-origin:20px 40px'
wall.append(streak)
let flight=null,skyTime=0
function paintStreak(){
 const len=Math.min(288,Math.max(136,width*.31)),ratio=Math.min(3,Math.max(2,devicePixelRatio))
 streak.width=Math.ceil((len+24)*ratio);streak.height=80*ratio
 streak.style.width=(len+24)+'px';streak.style.height='80px'
 const ctx=streak.getContext('2d')
 ctx.scale(ratio,ratio)
 cometImage(ctx,len)
}
function showComet(event){
 if(!layerSettings.comets){layerSettings.comets=true;applyLayerSettings()}
 flight?.cancel()
 const fromLeft=!event&&random()<.5,originX=fromLeft?-30:width+30,end=width-originX,y=height*(fromLeft?.86:.115),dy=height*(fromLeft?-.265:.265)
 const angle=Math.atan2(dy,end-originX)+Math.PI
 const frame=(f,opacity)=>({offset:f,opacity,transform:'translate3d('+(originX-20+(end-originX)*f)+'px,'+(y-40+dy*f)+'px,0) rotate('+angle+'rad)'})
 streak.style.visibility="visible";wall.classList.add("flying");
 const duration=Math.max(8700,Math.min(13000,width*10.3))
 const current=flight=streak.animate([frame(0,0),frame(.17,1),frame(.76,1),frame(1,0)],{duration,easing:'linear'})
 current.onfinish=current.oncancel=()=>{if(current===flight){wall.classList.remove('flying');start()}}
 stop();
 nextCometAt=performance.now()+34000
}

document.addEventListener('visibilitychange',()=>{if(document.hidden&&flight?.playState==='running')flight.pause();else if(!document.hidden&&flight?.playState==='paused')flight.play()})


function resize() {
    const bounds = wall.getBoundingClientRect();
    width = Math.max(1, bounds.width);
    height = Math.max(1, bounds.height);
    const ratio = Math.min(3,Math.max(2,devicePixelRatio),Math.sqrt(8400000/(width*height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    boundsCheckedAt = -Infinity;
    planetOffsets.clear();paintStreak();
    draw(0);
  }

  function project(x, y, z, time = 0) {
    const depth = z + .42;
    const scale = Math.min(width, height) * .72 / depth;
    const drift = 0;
    return {
      x: width / 2 + (x + motionX * .045) * scale + drift,
      y: height / 2 + (y + motionY * .04) * scale - drift * .35,
      scale
    };
  }

  // Memorial positions are authoritative; decorative planets move instead.
  // Measure symbols and labels in screen space, including the active hover size.
  function readMemorialBounds() {
    const now = performance.now();
    if (!reducedMotion && now - boundsCheckedAt < 120) return;
    boundsCheckedAt = now;
    const frame = wall.getBoundingClientRect();
    memorialBounds = [...wall.querySelectorAll(".memorial-card")].flatMap(card => {
      const elements = [card, card.querySelector(".memorial-symbol"), card.querySelector("strong")].filter(Boolean);
      return elements.map(el => {
        const r = el.getBoundingClientRect();
        return { left: r.left - frame.left, right: r.right - frame.left,
          top: r.top - frame.top, bottom: r.bottom - frame.top };
      }).filter(r => r.right > r.left && r.bottom > r.top);
    });
  }

  function planetGeometry(object, time) {
    const expandedWebsite = wall.classList.contains("is-fullscreen") && !isNativeApp;
    const spacing = expandedWebsite ? 1.14 : 1;
    const point = project(object.x * spacing, object.y * spacing, object.z, time);
    const radius = object.radius
      * Math.max(.78, Math.min(1.3, point.scale / (Math.min(width, height) * .72)))
      * (expandedWebsite ? 1.28 : 1);
    return { point, radius, clearance: radius * (object.ringed ? 2.05 : 1) };
  }

  function placePlanets(time) {
    readMemorialBounds();
    const placed = [];
    for (const object of objects) {
      const { point, radius, clearance } = planetGeometry(object, time);
      const margin = clearance + 12;
      if (width < margin * 2 || height < margin * 2) continue;
      const anchor = { x: clamp(point.x, margin, width - margin), y: clamp(point.y, margin, height - margin) };
      const fits = p => {
        if (p.x < margin || p.x > width - margin || p.y < margin || p.y > height - margin) return false;
        if (memorialBounds.some(r => {
          const dx = p.x - clamp(p.x, r.left, r.right);
          const dy = p.y - clamp(p.y, r.top, r.bottom);
          return Math.hypot(dx, dy) < clearance + 18;
        })) return false;
        return placed.every(other => Math.hypot(p.x - other.point.x, p.y - other.point.y) >= clearance + other.clearance + 15);
      };
      const previous = planetOffsets.get(object.name);
      let chosen = previous ? { x: anchor.x + previous.x, y: anchor.y + previous.y } : anchor;
      if (!fits(chosen)) {
        chosen = fits(anchor) ? anchor : null;
        for (let distance = 24; !chosen && distance <= Math.hypot(width, height); distance += 24) {
          for (let i = 0; i < 24; i++) {
            const angle = i * Math.PI / 12;
            const candidate = { x: clamp(anchor.x + Math.cos(angle) * distance, margin, width - margin),
              y: clamp(anchor.y + Math.sin(angle) * distance, margin, height - margin) };
            if (fits(candidate)) { chosen = candidate; break; }
          }
        }
      }
      // On extremely crowded maps, omit a decorative planet rather than cover a memorial.
      if (!chosen) continue;
      planetOffsets.set(object.name, { x: chosen.x - anchor.x, y: chosen.y - anchor.y });
      placed.push({ object, point: chosen, radius, clearance });
    }
    return placed;
  }

  function drawStar(star, time, planets) {
    const point = project(star.x, star.y, star.z, time);
    if (point.x < -3 || point.x > width + 3 || point.y < -3 || point.y > height + 3) return;
    const radius = Math.max(.35, star.size * (1.42 / (star.z + .42)));
    if (planets.some(planet => Math.hypot(point.x - planet.point.x, point.y - planet.point.y) < planet.clearance + radius + 5)) return;
    const shimmer = reducedMotion ? 1 : .72 + .28 * Math.sin(time * .001 + star.x * 16 + star.y * 9);
    context.globalAlpha = star.alpha * shimmer;
    fineStar(point,radius,star);
  }
  const drawObject=finePlanet;
  function draw(time) {
    if(time>0 && flight?.playState!=="running")skyTime+=Math.min(45,time-previousTime);context.clearRect(0, 0, width, height);
    const orderedStars = stars.slice().sort((a, b) => b.z - a.z);
    const planets = layerSettings.planets ? placePlanets(time) : [];
    planets.forEach(drawObject);
    orderedStars.forEach(star => drawStar(star, skyTime, planets));
    if (!reducedMotion && layerSettings.comets && time>=nextCometAt) showComet();
    context.globalAlpha = 1;
  }

  function animate(time) {
    if (document.hidden) {
      animationFrame = 0;
      return;
    }

    if(flight?.playState==="running"){animationFrame=0;return}
    const elapsed = previousTime ? Math.min(80, time - previousTime) : 32;
    const smoothing = 1 - Math.exp(-elapsed / 235);
    motionX += (targetMotionX - motionX) * smoothing;
    motionY += (targetMotionY - motionY) * smoothing;
    if (Math.abs(targetMotionX - motionX) < 0.002) motionX = targetMotionX;
    if (Math.abs(targetMotionY - motionY) < 0.002) motionY = targetMotionY;

    if (time - previousTime >= 30) {

      if(flight?.playState!=='running')draw(time);
      previousTime = time;
    }
    if(flight?.playState!=="running")animationFrame = window.requestAnimationFrame(animate);
  }

  function start() {
    if (reducedMotion || document.hidden || animationFrame) return;
    animationFrame = window.requestAnimationFrame(animate);
  }

  function stop() {
    if (!animationFrame) return;
    window.cancelAnimationFrame(animationFrame);
    animationFrame = 0;
  }

  function startOrientationTracking() {
    if (!usesMotionSensors || orientationTrackingStarted) return;
    orientationTrackingStarted = true;
    window.addEventListener("deviceorientation", handleDeviceOrientation, { passive: true });
    window.screen?.orientation?.addEventListener?.("change", resetOrientationBaseline);
  }

  function requestOrientationTracking() {
    const OrientationEvent = window.DeviceOrientationEvent;
    if (!usesMotionSensors || orientationTrackingStarted) return;
    if (typeof OrientationEvent?.requestPermission === "function") {
      OrientationEvent.requestPermission()
        .then(permission => {
          if (permission === "granted") startOrientationTracking();
        })
        .catch(() => {});
      return;
    }
    startOrientationTracking();
  }

  if (usesMotionSensors) {
    if (typeof window.DeviceOrientationEvent?.requestPermission === "function") {
      wall.addEventListener("pointerdown", requestOrientationTracking, { once: true, passive: true });
    } else {
      startOrientationTracking();
    }
  }

  wall.addEventListener("pointermove", event => {
    if (usesMotionSensors) return;
    const bounds = wall.getBoundingClientRect();
    targetMotionX = ((event.clientX - bounds.left) / bounds.width - .5) * 2;
    targetMotionY = ((event.clientY - bounds.top) / bounds.height - .5) * 2;
    if (reducedMotion) {
      motionX = targetMotionX;
      motionY = targetMotionY;
      draw(0);
    }
  }, { passive: true });
  wall.addEventListener("pointerleave", () => {
    if (usesMotionSensors) return;
    targetMotionX = targetMotionY = 0;
  }, { passive: true });
  document.addEventListener("visibilitychange", () => document.hidden ? stop() : start());
  window.addEventListener("resize", resize, { passive: true });
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(wall);
  // Dynamic memorial loading and relayout also need a redraw in reduced-motion mode.
  if ("MutationObserver" in window) {
    let pending = false;
    new MutationObserver(records => {
      if (!records.some(record => record.type === "childList" ||
          record.target.matches?.(".memorial-card"))) return;
      boundsCheckedAt = -Infinity;
      if (reducedMotion && !pending) {
        pending = true;
        requestAnimationFrame(() => { pending = false; draw(0); });
      }
    }).observe(wall, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class"] });
  }
  resize();
  applyLayerSettings();
  start();
})();