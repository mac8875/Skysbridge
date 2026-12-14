/* Christmas window: local candle only, authenticated names read via existing RLS. */
(()=>{"use strict";
const $=id=>document.getElementById(id),root=$("cw-window"),nameEl=$("cw-name"),button=$("light"),choice=$("cw-choice"),select=$("cw-children"),cv=$("cw-wax");if(!root||!cv||!button)return;
const ctx=cv.getContext("2d"),wax=new Image();wax.src="assets/christmas-window/wax.webp";
const WORDS={
de:["Weihnachtskerze anzünden","Deine Kerze leuchtet","Für 24 Stunden leuchtet dein Licht.","Deine Kerze ist erloschen. Für immer geliebt.","Kind auswählen"],
en:["Light a Christmas candle","Your candle is shining","Your light shines for 24 hours.","Your candle has gone out. Loved forever.","Choose a child"],
es:["Encender una vela de Navidad","Tu vela está encendida","Tu luz brilla durante 24 horas.","Tu vela se ha apagado. Amor para siempre.","Elegir un niño"],
fr:["Allumer une bougie de Noël","Votre bougie brille","Votre lumière brille pendant 24 heures.","Votre bougie s’est éteinte. Aimé pour toujours.","Choisir un enfant"],
pt:["Acender uma vela de Natal","A sua vela está acesa","A sua luz brilha durante 24 horas.","A sua vela apagou-se. Amor para sempre.","Escolher uma criança"]};
const lang=()=>WORDS[document.documentElement.lang]||WORDS.en, DAY=86400000;let started=0,storageKey="",generation=0,children=[],account="",selected=null,ready=false;
const read=k=>{try{return Number(localStorage.getItem(k))||0}catch{return 0}},save=(k,v)=>{try{localStorage.setItem(k,String(v))}catch{}};
function fit(){let size=root.clientWidth*.17;nameEl.style.fontSize=size+"px";while(size>3&&(nameEl.scrollHeight>nameEl.clientHeight+1||nameEl.scrollWidth>nameEl.clientWidth+1)){size-=.5;nameEl.style.fontSize=size+"px"}}
function setChild(child){selected=child;nameEl.textContent=child?.name||"Sky";storageKey="sb-christmas-window-v2:"+account+":"+(child?.id||"sky");started=read(storageKey);fit();render()}
function choices(list){children=list;choice.hidden=list.length<2;select.replaceChildren();for(const c of list){const option=document.createElement("option");option.value=c.id;option.textContent=c.name;select.append(option)}setChild(list[0]||null)}
select.addEventListener("change",()=>setChild(children.find(c=>c.id===select.value)||null));
function draw(p,lit){if(!ctx||!wax.complete||!wax.naturalWidth)return;const W=cv.width,H=cv.height,top=H*.65*p,base=H-15,bodyTop=top+60;
ctx.clearRect(0,0,W,H);ctx.save();ctx.globalAlpha=1;ctx.filter=lit?"none":"brightness(.78) saturate(.78)";
// Only plain wax texture is resized. The cylinder bottom and engraved heart remain stationary.
ctx.save();ctx.beginPath();ctx.moveTo(7,bodyTop);ctx.lineTo(W-7,bodyTop);ctx.lineTo(W-7,base-22);ctx.quadraticCurveTo(W-7,base,W/2,base);ctx.quadraticCurveTo(7,base,7,base-22);ctx.closePath();ctx.clip();
ctx.drawImage(wax,4,270,317,100,0,bodyTop,W,base-bodyTop);
const shade=ctx.createLinearGradient(0,bodyTop,0,base);shade.addColorStop(0,"#ffe4a333");shade.addColorStop(1,"#7c430c33");ctx.fillStyle=shade;ctx.fillRect(0,bodyTop,W,base-bodyTop);
const heart=new Path2D("M325 805 C280 770 246 745 258 710 C271 676 309 684 325 707 C341 684 379 676 392 710 C404 745 370 770 325 805 Z");
ctx.lineWidth=5;ctx.strokeStyle="#92591c";ctx.stroke(heart);ctx.translate(0,2);ctx.lineWidth=2;ctx.strokeStyle="#ffe6a0";ctx.stroke(heart);ctx.translate(0,-2);
// Small molten wax trails grow down from the moving rim, never scaling the heart.
ctx.lineCap="round";for(const [x,len] of [[90,74],[494,108],[550,47]]){ctx.beginPath();ctx.moveTo(x,bodyTop-6);ctx.bezierCurveTo(x+4,bodyTop+12,x-7,bodyTop+len*(.4+.6*p),x+2,bodyTop+len*(.4+.6*p));ctx.lineWidth=15;ctx.strokeStyle="#f4c675";ctx.stroke();ctx.lineWidth=3;ctx.strokeStyle="#ffe7ae";ctx.stroke()}ctx.restore();
// Original photographic top surface and wick, translated vertically without compression.
ctx.drawImage(wax,0,0,325,70,0,top,W,140);ctx.restore();
}
function render(){if(!ready)return;const elapsed=started?Math.max(0,Date.now()-started):0,p=started?Math.min(1,elapsed/DAY):0,lit=Boolean(started&&p<1);root.classList.toggle("is-lit",lit);root.style.setProperty("--cw-flame-bottom",(18.5+32*(1-.65*p)-1)+"%");draw(p,lit);button.disabled=lit;button.textContent=lang()[lit?1:0];$("feedback").textContent=started&&p>=1?lang()[3]:lang()[2];$("cw-choose-text").textContent=lang()[4]}
wax.onload=render;button.disabled=true;button.addEventListener("click",()=>{if(!ready||!storageKey)return;started=Date.now();save(storageKey,started);render()});
function reset(){ready=false;button.disabled=true;nameEl.textContent="Sky";choice.hidden=true;select.replaceChildren();children=[];started=0;storageKey="";root.classList.remove("is-lit");draw(0,false);fit()}
async function resolve(db){const token=++generation;reset();let nextAccount="guest",list=[];
try{const {data,error}=await db.auth.getUser();if(error&&error.name!=="AuthSessionMissingError")throw error;const user=data?.user;if(user&&!user.is_anonymous){nextAccount=user.id;
const own=[user.id];const m=await db.from("memorial_family_members").select("invite_id,owner_user_id").eq("member_user_id",user.id).not("accepted_at","is",null);if(m.error)throw m.error;
const memberships=new Map((m.data||[]).map(x=>[x.invite_id,x.owner_user_id]));let owners=own;if(memberships.size){const inv=await db.from("memorial_family_invites").select("id,owner_user_id").in("id",[...memberships.keys()]);if(inv.error)throw inv.error;owners=[...new Set([...own,...(inv.data||[]).filter(x=>memberships.get(x.id)===x.owner_user_id).map(x=>x.owner_user_id)])]}
const [mem,legacy]=await Promise.all([db.from("memorials").select("id,user_id,child_name").in("user_id",owners).eq("archived",false).is("rejection_reason",null),db.from("stars").select("slug,created_by,child_name,name").in("created_by",owners)]);if(mem.error||legacy.error)throw Error("Memorial access could not be verified");
list=[...(mem.data||[]).map(x=>({id:"mem:"+x.id,owner:x.user_id,name:x.child_name})),...(legacy.data||[]).map(x=>({id:"star:"+x.slug,owner:x.created_by,name:x.child_name||x.name}))].filter(x=>x.name&&owners.includes(x.owner));
const owned=list.filter(x=>x.owner===user.id);if(owned.length)list=owned;
list.sort((a,b)=>a.id.localeCompare(b.id));const verify=await db.auth.getUser();if(verify.error||verify.data?.user?.id!==user.id)throw Error("Session changed");
}}catch{if(token!==generation)return;nextAccount="guest";list=[]}
if(token!==generation)return;account=nextAccount;ready=true;choices(list);render()}
const snow=root.querySelector(".cw-snow");for(let i=0;i<27;i++){const f=document.createElement("i");f.style.left=((i*37.3)%100)+"%";f.style.top=((-i*13)%100)+"%";f.style.width=f.style.height=(1+i%3)+"px";f.style.setProperty("--duration",(13+i%11)+"s");f.style.setProperty("--delay",(-i*.73)+"s");snow.append(f)}
if(window.ResizeObserver)new ResizeObserver(fit).observe(root);else window.addEventListener("resize",fit);
document.fonts?.ready.then(fit);const cfg=window.SKYSBRIDGE_CONFIG;if(window.supabase?.createClient&&cfg?.SUPABASE_URL&&cfg?.SUPABASE_ANON_KEY){const db=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY,{auth:{detectSessionInUrl:false}});db.auth.onAuthStateChange(()=>{reset();generation++;setTimeout(()=>resolve(db),0)});resolve(db);document.addEventListener("visibilitychange",()=>{if(!document.hidden)resolve(db)})}else{account="guest";ready=true;choices([])}
setInterval(render,1000);window.SkysbridgeChristmasWindow={refreshLanguage:render};
})();