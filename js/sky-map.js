(() => {
  "use strict";

  function positionLeoConstellation(container) {
    const sky = container.querySelector('[data-star="sky"]');
    const constellation = container.querySelector("[data-leo-constellation]");
    if (!sky || !constellation) return;
    const wallRect = container.getBoundingClientRect();
    const skyRect = sky.getBoundingClientRect();
    if (!wallRect.width || !wallRect.height || !skyRect.width || !skyRect.height) return;
    {const matrix=constellation.ownerSVGElement.getScreenCTM();if(matrix){const q=new DOMPoint(skyRect.left+skyRect.width/2,skyRect.top+skyRect.height/2).matrixTransform(matrix.inverse());const scale=Math.max(.25,Math.min(1.05,q.x/13,(100-q.x)/40,q.y/27,(100-q.y)/14));constellation.setAttribute("transform","translate("+q.x+" "+q.y+") scale("+scale+") translate(-50 -50)");return}}const x = ((skyRect.left + skyRect.width / 2 - wallRect.left) / wallRect.width) * 100;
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


  // A two-dimensional, stable world; the viewport never grows with the star count.
  const states = new WeakMap();
  const GAP = 24;
  const JITTER = 12;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const language = () => (document.documentElement.lang || "en").slice(0, 2);
  const strings = {
    de: { zoomIn:"Vergrößern", zoomOut:"Verkleinern", home:"Zum eigenen Stern", all:"Alle Sterne", find:"Stern suchen", search:"Suchen", noMatch:"Kein Stern gefunden", names:"Zum Lesen der Namen hineinzoomen", explore:"Vollbild zum Wischen und Zoomen", help:"Sternenhimmel. Mit den Pfeiltasten bewegen, Plus und Minus zum Zoomen.", count:n => n === 1 ? "1 Stern" : n+" Sterne" },
    en: { zoomIn:"Zoom in", zoomOut:"Zoom out", home:"Return to your star", all:"All stars", find:"Find a star", search:"Search", noMatch:"No star found", names:"Zoom in to read names", explore:"Open fullscreen to swipe and pinch", help:"Sky map. Arrow keys to move, plus and minus to zoom.", count:n => n === 1 ? "1 star" : n+" stars" },
    es: { zoomIn:"Acercar", zoomOut:"Alejar", home:"Volver a tu estrella", all:"Todas las estrellas", find:"Buscar una estrella", search:"Buscar", noMatch:"No se encontró ninguna estrella", names:"Acerca para leer los nombres", explore:"Abre la pantalla completa para mover y ampliar", help:"Mapa de estrellas. Usa las flechas para mover y más o menos para acercar o alejar.", count:n => n === 1 ? "1 estrella" : n+" estrellas" },
    fr: { zoomIn:"Agrandir", zoomOut:"Réduire", home:"Revenir à votre étoile", all:"Toutes les étoiles", find:"Trouver une étoile", search:"Rechercher", noMatch:"Aucune étoile trouvée", names:"Agrandissez pour lire les noms", explore:"Ouvrez le plein écran pour faire glisser et zoomer", help:"Carte du ciel. Utilisez les flèches pour vous déplacer, plus et moins pour zoomer.", count:n => n === 0 || n === 1 ? n+" étoile" : n+" étoiles" },
    pt: { zoomIn:"Aproximar", zoomOut:"Afastar", home:"Voltar à sua estrela", all:"Todas as estrelas", find:"Procurar uma estrela", search:"Pesquisar", noMatch:"Nenhuma estrela encontrada", names:"Aproxime para ler os nomes", explore:"Abra a visualização ampliada para deslizar e aproximar", help:"Mapa do céu. Use as setas para mover e mais ou menos para aproximar ou afastar.", count:n => n === 1 ? "1 estrela" : n+" estrelas" }
  };
  const copy = () => strings[language()] || strings.en;

  // Ring order keeps earlier stars nearby, without a one-dimensional scroll list.
  function makeWorld(count, extentX, extentY) {
    const sx = 2 * extentX + GAP + 2 * JITTER;
    const sy = 2 * extentY + GAP + 2 * JITTER;
    const points = [{ x:0, y:0 }];
    for (let ring=1; points.length<count; ring++) {
      const cells = [];
      for (let x=-ring; x<=ring; x++) cells.push([x,-ring],[x,ring]);
      for (let y=-ring+1; y<ring; y++) cells.push([-ring,y],[ring,y]);
      cells.sort((a,b) => (a[0]*a[0]+a[1]*a[1])-(b[0]*b[0]+b[1]*b[1]) ||
        Math.atan2(a[1],a[0])-Math.atan2(b[1],b[0]));
      for (const [x,y] of cells) {
        if (points.length>=count) break;
        const i=points.length;
        points.push({x:x*sx + Math.sin(i*2.399963)*JITTER,
          y:y*sy + Math.cos(i*2.399963)*JITTER});
      }
    }
    return points.slice(0,count);
  }

  // For small skies, pack measured star/name rectangles in staggered positions.
  // The large-sky ring layout remains the fallback and never expands the page.
  function compactWorld(boxes,w,h,safeY) {
    const gap=24, edge=14;
    const preferred=[-2.20,.80,-.65,2.30,-1.55,1.65,.05,3.10];
    const angleDistance=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
    const collide=(a,b)=>a.x+a.right+gap>b.x+b.left &&
      a.x+a.left<b.x+b.right+gap && a.y+a.bottom+gap>b.y+b.top &&
      a.y+a.top<b.y+b.bottom+gap;
    for(const z of [1,.94,.88,.82,.76,.70,.66,.62,.56,.50,.44]){
      const halfW=(w/2-edge)/z,halfH=(h/2-safeY)/z;
      if(halfW<=0||halfH<=0)continue;
      const first={...boxes[0],x:0,y:0};
      const inside=p=>p.x+p.left>=-halfW && p.x+p.right<=halfW &&
        p.y+p.top>=-halfH && p.y+p.bottom<=halfH;
      if(!inside(first))continue;
      const placed=[first];
      let success=true;
      for(let i=1;i<boxes.length;i++){
        const b=boxes[i], angle=preferred[(i-1)%preferred.length];
        let best=null,bestScore=Infinity;
        const minX=-halfW-b.left,maxX=halfW-b.right,minY=-halfH-b.top,maxY=halfH-b.bottom;
        // Twelve-pixel lattice; irregular angles are intentionally preferred.
        for(let y=Math.ceil(minY/12)*12;y<=maxY;y+=12){
          for(let x=Math.ceil(minX/12)*12;x<=maxX;x+=12){
            const p={...b,x,y};
            if(placed.some(q=>collide(p,q)))continue;
            const distance=Math.hypot(x,y);
            const score=distance+angleDistance(Math.atan2(y,x),angle)*65+
              (x%36===0&&y%36===0?2:0);
            if(score<bestScore){best=p;bestScore=score;}
          }
        }
        if(!best){success=false;break;}
        placed.push(best);
      }
      if(success)return placed.map(({x,y})=>({x,y}));
    }
    return null;
  }

  function viewport(s) {
    return { w:s.wall.clientWidth, h:s.wall.clientHeight };
  }
  function fitZoom(s) {
    const {w,h} = viewport(s);
    const x = s.worldX, y = s.worldY;
    return Math.min(1, Math.max(1,w-28)/(2*x), Math.max(1,h-2*(s.safeY||75))/(2*y));
  }
  function constrain(s) {
    const {w,h}=viewport(s);
    const x=s.worldX, y=s.worldY;
    // Always allow the centre and outermost stars to be brought into view.
    s.x=clamp(s.x,-x*s.zoom-w*.25,x*s.zoom+w*.25);
    s.y=clamp(s.y,-y*s.zoom-h*.25,y*s.zoom+h*.25);
  }
  function paint(s) {
    const {w,h}=viewport(s);
    const z=s.zoom;
    s.wall.style.setProperty("--sky-zoom",String(z));
    const hideNames=z<(s.items.length<=5?.56:.62);
    s.wall.classList.toggle("sky-overview",hideNames);
    for (const i of s.items) {
      const x=w/2+s.x+i.x*z, y=h/2+s.y+i.y*z;
      const visible=x+i.right*z>=0 && x+i.left*z<=w &&
        y+i.bottom*z>=0 && y+i.top*z<=h;
      if(visible){
        i.card.style.setProperty("--star-x",x+"px");
        i.card.style.setProperty("--star-y",y+"px");
      }
      i.card.style.visibility=visible?"":"hidden";
    }
    const sky=s.items.find(i=>i.card.dataset.star==="sky");
    const leo=s.wall.querySelector("[data-leo-constellation]");
    if (leo) leo.style.visibility=sky && sky.card.style.visibility!=="hidden"?"":"hidden";
    if (sky && sky.card.style.visibility!=="hidden") positionLeoConstellation(s.wall);
    s.caption.textContent=copy().count(s.items.length)+(hideNames?" · "+copy().names:"")+(!s.wall.classList.contains("is-fullscreen")&&window.matchMedia?.("(pointer: coarse)").matches?" · "+copy().explore:"");
    s.minus.disabled=z<=s.minZoom+1e-6;
    s.plus.disabled=z>=2-1e-6;
  }
  function schedule(s) {
    if (s.frame) return;
    s.frame=requestAnimationFrame(()=>{s.frame=0;paint(s);});
  }
  function zoomAt(s,z,x=0,y=0) {
    s.viewMode="custom";
    z=clamp(z,s.minZoom,2);
    const factor=z/s.zoom;
    s.x=x-(x-s.x)*factor;
    s.y=y-(y-s.y)*factor;
    s.zoom=z;
    constrain(s);schedule(s);
  }
  function overview(s) {
    s.viewMode="overview";s.zoom=fitZoom(s);s.x=0;s.y=0;
    constrain(s);schedule(s);
  }
  function home(s) {
    s.viewMode="home";s.zoom=s.homeZoom;s.x=0;s.y=0;
    constrain(s);schedule(s);
  }
  function focusStar(s,item) {
    if (!item) return;
    s.viewMode="custom";s.zoom=1;
    s.x=-item.x;s.y=-item.y;
    constrain(s);schedule(s);
  }
  const normalName = value => String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase().trim();
  function findStar(s,value) {
    const query=normalName(value);
    if (!query) return false;
    const names=s.items.map(i=>({item:i,name:normalName(i.card.querySelector("strong")?.textContent)}));
    const match=names.find(n=>n.name===query)||names.find(n=>n.name.startsWith(query))||names.find(n=>n.name.includes(query));
    if (!match) {s.search.setCustomValidity(copy().noMatch);s.search.reportValidity();return false;}
    s.search.setCustomValidity("");
    focusStar(s,match.item);return true;
  }
  function makeControls(s) {
    const wall=s.wall,t=copy();
    const controls=document.createElement("div");controls.className="sky-map-controls";
    controls.setAttribute("role","group");controls.setAttribute("aria-label",t.help);
    const make=(glyph,label,fn)=>{
      const b=document.createElement("button");b.type="button";b.textContent=glyph;
      b.title=label;b.setAttribute("aria-label",label);b.addEventListener("click",fn);controls.append(b);return b;
    };
    s.plus=make("+",t.zoomIn,()=>zoomAt(s,s.zoom*1.35));
    s.minus=make("−",t.zoomOut,()=>zoomAt(s,s.zoom/1.35));
    make("⌖",t.home,()=>home(s));
    const galaxy=make("",t.all,()=>overview(s));
    galaxy.classList.add("sky-map-galaxy");
    const ns="http://www.w3.org/2000/svg";
    const svg=document.createElementNS(ns,"svg");
    svg.setAttribute("viewBox","0 0 32 32");
    svg.setAttribute("aria-hidden","true");
    svg.setAttribute("focusable","false");
    for(const [x,y,r] of [[16,16,6],[7,7,3],[24,6,2.8],[5,21,2.5],[25,25,3.5],[15,3,1.4],[13,28,1.5],[29,15,1.3]]){
      const star=document.createElementNS(ns,"path");
      star.setAttribute("d","M0 -5 L1.1 -1.1 L5 0 L1.1 1.1 L0 5 L-1.1 1.1 L-5 0 L-1.1 -1.1Z");
      star.setAttribute("transform","translate("+x+" "+y+") scale("+(r/5)+")");
      star.setAttribute("fill","currentColor");
      svg.append(star);
    }
    galaxy.append(svg);
    const footer=document.createElement("div");footer.className="sky-map-footer";
    const form=document.createElement("form");form.className="sky-map-find";
    const input=document.createElement("input");input.type="search";input.placeholder=t.find;
    input.setAttribute("aria-label",t.find);input.autocomplete="off";input.maxLength=120;
    const submit=document.createElement("button");submit.type="submit";submit.textContent="⌕";submit.title=t.search;submit.setAttribute("aria-label",t.search);
    input.addEventListener("input",()=>input.setCustomValidity(""));
    form.addEventListener("submit",e=>{e.preventDefault();if(findStar(s,input.value))input.blur();});
    form.append(input,submit);footer.append(form);
    s.caption=document.createElement("p");s.caption.className="sky-map-caption";s.caption.setAttribute("aria-live","off");footer.append(s.caption);
    s.search=input;s.controls=controls;s.footer=footer;
    wall.append(controls,footer);
    wall.tabIndex=0;wall.setAttribute("aria-label",t.help);
    wall.classList.add("sky-interactive");
  }

  function installGestures(s) {
    const wall=s.wall;
    const control=e=>e.target.closest?.(".sky-map-controls,.sky-map-footer,[data-wall-fullscreen-toggle]");
    const pointers=new Map();
    let moved=false, previous=null;
    const sample=()=>{
      const p=[...pointers.values()];
      if(p.length===1)return {x:p[0].x,y:p[0].y,d:0};
      if(p.length>=2)return {x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2,d:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)};
      return null;
    };
    wall.addEventListener("pointerdown",e=>{
      if(control(e)||e.button!==0)return;
      // Keep vertical page scrolling natural on mobile; full-screen is the touch exploration mode.
      if(e.pointerType==="touch"&&!wall.classList.contains("is-fullscreen"))return;
      if(!pointers.size){moved=false;previous=null;}
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});previous=sample();
      if(pointers.size>1){moved=true;s.suppressUntil=Date.now()+500;for(const id of pointers.keys())try{wall.setPointerCapture(id);}catch(_){}}
    });
    wall.addEventListener("pointermove",e=>{
      if(!pointers.has(e.pointerId))return;
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      const next=sample();if(!previous||!next)return;
      const dx=next.x-previous.x,dy=next.y-previous.y;
      if(!moved&&Math.hypot(dx,dy)<7)return;
      if(!moved){moved=true;try{wall.setPointerCapture(e.pointerId);}catch(_){}}
      s.suppressUntil=Date.now()+500;
      if(next.d&&previous.d){
        const r=wall.getBoundingClientRect();
        zoomAt(s,s.zoom*next.d/previous.d,previous.x-r.left-r.width/2,previous.y-r.top-r.height/2);
      }
      s.viewMode="custom";s.x+=dx;s.y+=dy;constrain(s);schedule(s);previous=next;
      if(e.cancelable)e.preventDefault();
    });
    const end=e=>{
      if(!pointers.has(e.pointerId))return;
      pointers.delete(e.pointerId);previous=sample();
      if(moved)s.suppressUntil=Date.now()+500;
      if(!pointers.size)moved=false;
    };
    wall.addEventListener("pointerup",end);wall.addEventListener("pointercancel",end);wall.addEventListener("lostpointercapture",end);
    wall.addEventListener("pointerleave",e=>{if(!moved)end(e);});
    wall.addEventListener("click",e=>{
      if(!control(e)&&e.detail!==0&&Date.now()<s.suppressUntil){e.preventDefault();e.stopImmediatePropagation();}
    },true);
    wall.addEventListener("wheel",e=>{
      if(control(e)||e.ctrlKey||!wall.classList.contains("is-fullscreen"))return;
      e.preventDefault();const r=wall.getBoundingClientRect();
      zoomAt(s,s.zoom*Math.exp(-clamp(e.deltaY,-150,150)*.004),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2);
    },{passive:false});
    wall.addEventListener("keydown",e=>{
      if(e.target!==wall)return;
      const directions={ArrowLeft:[70,0],ArrowRight:[-70,0],ArrowUp:[0,70],ArrowDown:[0,-70]};
      if(directions[e.key]){s.viewMode="custom";s.x+=directions[e.key][0];s.y+=directions[e.key][1];constrain(s);schedule(s);}
      else if(e.key==="+"||e.key==="=")zoomAt(s,s.zoom*1.35);
      else if(e.key==="-")zoomAt(s,s.zoom/1.35);
      else if(e.key==="Home")home(s);else return;
      e.preventDefault();
    });
  }
  function layout(cards,preferredCenter,plane) {
    const wall=plane||preferredCenter?.closest(".celestial-wall")||document.querySelector(".celestial-wall");
    if(!wall)return;
    const stars=[...new Set([preferredCenter,...(cards||[])])].filter(c=>c&&wall.contains(c));
    const center=stars[0];if(!center||!wall.clientWidth||!wall.clientHeight)return;
    let s=states.get(wall);
    const oldCenter=s?.items[0]?.card;
    const sameStars=s&&oldCenter===center&&s.items.length===stars.length&&stars.every((c,i)=>s.items[i].card===c);
    if(!s){s={wall,items:[],x:0,y:0,zoom:1,minZoom:.01,frame:0,suppressUntil:0};states.set(wall,s);makeControls(s);installGestures(s);}
    if(s.frame){cancelAnimationFrame(s.frame);s.frame=0;}
    wall.style.setProperty("--wall-extra-height","0px");
    wall.style.removeProperty("overflow-y");
    wall.style.setProperty("--sky-zoom","1");wall.classList.remove("sky-overview");
    // Measure actual glyphs instead of reserving the same wide rectangle for every name.
    // Keep the complete clickable card in the footprint, with room for star animation.
    const boxes=stars.map(card=>{
      card.style.visibility="";
      const r=card.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
      const parts=[r,...Array.from(card.querySelectorAll(".memorial-symbol,.memorial-star-volume,.memorial-star-shape,.sky-symbol,.memorial-candle-image")).map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height)];
      const label=card.querySelector("strong");
      if(label){
        const range=document.createRange?.();
        if(range){range.selectNodeContents(label);parts.push(...Array.from(range.getClientRects()).filter(r=>r.width&&r.height));}
        else parts.push(label.getBoundingClientRect());
      }
      const padding=8;
      return {left:Math.min(...parts.map(p=>p.left-cx))-padding,
        right:Math.max(...parts.map(p=>p.right-cx))+padding,
        top:Math.min(...parts.map(p=>p.top-cy))-padding,
        bottom:Math.max(...parts.map(p=>p.bottom-cy))+padding};
    });
    s.extentX=Math.max(55,...boxes.map(b=>Math.max(-b.left,b.right)));
    s.extentY=Math.max(65,...boxes.map(b=>Math.max(-b.top,b.bottom)));
    const {w,h}=viewport(s),wr=wall.getBoundingClientRect();
    const tr=s.controls.getBoundingClientRect(),fr=s.footer.getBoundingClientRect();
    s.safeY=Math.max(55,tr.bottom-wr.top+12,wr.bottom-fr.top+12);
    const compact=stars.length<=12?compactWorld(boxes,w,h,s.safeY):null;
    const points=compact||makeWorld(stars.length,s.extentX,s.extentY);
    s.items=stars.map((card,i)=>({card,...boxes[i],...points[i]}));
    s.worldX=s.items.reduce((max,p)=>Math.max(max,Math.abs(p.x+p.left),Math.abs(p.x+p.right)),1);
    s.worldY=s.items.reduce((max,p)=>Math.max(max,Math.abs(p.y+p.top),Math.abs(p.y+p.bottom)),1);
    const fit=fitZoom(s);s.minZoom=fit;
    s.homeZoom=stars.length<=12?fit:Math.max(.8,fit);
    if(!sameStars){s.viewMode="home";s.zoom=s.homeZoom;s.x=0;s.y=0;s.search.value="";s.search.setCustomValidity("");}
    else if(s.viewMode==="home"){s.zoom=s.homeZoom;s.x=0;s.y=0;}
    else if(s.viewMode==="overview"){s.zoom=fit;s.x=0;s.y=0;}
    else{s.zoom=clamp(s.zoom,s.minZoom,2);constrain(s);}
    // The existing page search also locates a sole matching memorial.
    const q=normalName(document.querySelector("#memorialSearch")?.value);
    if(q&&!sameStars){const matches=s.items.filter(i=>normalName(i.card.querySelector("strong")?.textContent).includes(q));if(matches.length===1)focusStar(s,matches[0]);}
    paint(s);positionAquariusConstellation(wall);
  }
  window.SkysbridgeSkyMap={layout,isGesturing:wall=>Date.now()<(states.get(wall)?.suppressUntil||0)};
  document.fonts?.ready.then(()=>{
    const wall=document.querySelector(".celestial-wall");if(!wall)return;
    const stars=[...wall.querySelectorAll(".memorial-card")];
    const center=stars.find(c=>c.classList.contains("is-viewer-center"))||stars.find(c=>c.dataset.star==="sky")||stars[0];
    if(center)layout(stars,center,wall);
  }).catch(()=>{});
})();
