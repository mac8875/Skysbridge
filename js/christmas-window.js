/* Christmas window: local candle only, authenticated names read via existing RLS. */
(()=>{"use strict";
const $=id=>document.getElementById(id),root=$("cw-window"),nameEl=$("cw-name"),button=$("light"),choice=$("cw-choice"),select=$("cw-children"),cv=$("cw-wax");if(!root||!cv||!button)return;
const ctx=cv.getContext("2d"),wax=new Image(),rimLayer=document.createElement("canvas");rimLayer.width=cv.width;rimLayer.height=240;const rimCtx=rimLayer.getContext("2d");const waxFilter="saturate(.80) brightness(1.04) contrast(.91)";wax.src="assets/christmas-window/wax.webp";
const waxGrain=document.createElement("canvas");waxGrain.width=waxGrain.height=128;const grainCtx=waxGrain.getContext("2d");const grain=grainCtx.createImageData(128,128);let seed=173;for(let i=0;i<grain.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const v=75+(seed>>>24)*.42;grain.data[i]=grain.data[i+1]=grain.data[i+2]=v;grain.data[i+3]=255;}grainCtx.putImageData(grain,0,0);
const WORDS={
de:["Weihnachtskerze anzünden","Deine Kerze leuchtet","Für 24 Stunden leuchtet dein Licht.","Deine Kerze ist erloschen. Für immer geliebt.","Kind auswählen"],
en:["Light a Christmas candle","Your candle is shining","Your light shines for 24 hours.","Your candle has gone out. Loved forever.","Choose a child"],
es:["Encender una vela de Navidad","Tu vela está encendida","Tu luz brilla durante 24 horas.","Tu vela se ha apagado. Amor para siempre.","Elegir un niño"],
fr:["Allumer une bougie de Noël","Votre bougie brille","Votre lumière brille pendant 24 heures.","Votre bougie s’est éteinte. Aimé pour toujours.","Choisir un enfant"],
pt:["Acender uma vela de Natal","A sua vela está acesa","A sua luz brilha durante 24 horas.","A sua vela apagou-se. Amor para sempre.","Escolher uma criança"]};
const lang=()=>WORDS[document.documentElement.lang]||WORDS.en, DAY=86400000;let started=0,storageKey="",generation=0,children=[],account="",selected=null,ready=false;
const read=k=>{try{return localStorage.getItem(k)||0}catch{return 0}},save=(k,v)=>{try{localStorage.setItem(k,String(v))}catch{}};
function fit(){let size=root.clientWidth*.17;nameEl.style.fontSize=size+"px";while(size>3&&(nameEl.scrollHeight>nameEl.clientHeight+1||nameEl.scrollWidth>nameEl.clientWidth+1)){size-=.5;nameEl.style.fontSize=size+"px"}}
function setChild(child){selected=child;nameEl.textContent=child?.name||"Sky";storageKey="sb-christmas-window-v2:"+account+":"+(child?.id||"sky");started=Number(read(storageKey))||0;if(child){select.value=child.id;save("cw-selected:"+account,child.id)};fit();render()}
function choices(list){children=list;choice.hidden=list.length<2;select.replaceChildren();for(const c of list){const option=document.createElement("option");option.value=c.id;option.textContent=c.name;select.append(option)}const last=read("cw-selected:"+account);setChild(list.find(c=>c.id===last)||list[0]||null)}
select.addEventListener("change",()=>setChild(children.find(c=>c.id===select.value)||null));
function draw(p,lit){
if(!ctx)return;
const W=cv.width,H=cv.height,top=H*.50*p,base=H-15,bodyTop=top+80;
ctx.clearRect(0,0,W,H);ctx.save();
const body=new Path2D();
body.moveTo(12,bodyTop);body.bezierCurveTo(10,bodyTop+60,13,base-80,12,base-32);
body.bezierCurveTo(20,base+8,W-20,base+8,W-12,base-32);
body.lineTo(W-12,bodyTop);body.quadraticCurveTo(W/2,bodyTop+38,12,bodyTop);body.closePath();
ctx.save();ctx.clip(body);
const waxColor=ctx.createLinearGradient(0,0,W,0);
for(const [at,color] of [[0,"#a98c64"],[.09,"#c8aa79"],[.28,"#e2c28b"],[.53,"#efd5a1"],[.77,"#d9b982"],[1,"#b08c5e"]])waxColor.addColorStop(at,color);
ctx.fillStyle=waxColor;ctx.fillRect(0,bodyTop,W,base-bodyTop+20);
// A reflection-free, matte wax grain; stable as the candle burns.
ctx.save();ctx.globalAlpha=.24;ctx.globalCompositeOperation="soft-light";ctx.fillStyle=ctx.createPattern(waxGrain,"repeat");ctx.fillRect(0,bodyTop,W,base-bodyTop+20);ctx.restore();
const glow=ctx.createRadialGradient(W*.48,bodyTop,4,W*.48,bodyTop,Math.max(220,base-bodyTop));
glow.addColorStop(0,lit?"#ffcf8b70":"#f5ead815");glow.addColorStop(.5,lit?"#ffda9c25":"#ffffff00");glow.addColorStop(1,"#ffffff00");ctx.fillStyle=glow;ctx.fillRect(0,bodyTop,W,base-bodyTop+20);
const lower=ctx.createLinearGradient(0,bodyTop,0,base);lower.addColorStop(0,"#fff9ed0a");lower.addColorStop(.83,"#67543a00");lower.addColorStop(1,"#67543a35");ctx.fillStyle=lower;ctx.fillRect(0,bodyTop,W,base-bodyTop+20);
// A few subdued wax trails follow the receding rim.
ctx.lineCap="round";
for(const [x,len,width] of [[42,100,14],[113,220,17],[496,155,20],[582,78,11]]){
const end=bodyTop+len;const trail=new Path2D();trail.moveTo(x,bodyTop-10);trail.bezierCurveTo(x-7,bodyTop+35,x+9,end-45,x+2,end);
ctx.save();ctx.translate(2,2);ctx.lineWidth=width+3;ctx.strokeStyle="#8d602b38";ctx.stroke(trail);ctx.restore();
ctx.lineWidth=width;ctx.strokeStyle="#f5d49b75";ctx.stroke(trail);
ctx.save();ctx.translate(-width*.24,0);ctx.lineWidth=2.8;ctx.strokeStyle="#fff4d795";ctx.stroke(trail);ctx.restore();
ctx.beginPath();ctx.ellipse(x+2,end,width*.55,width*.8,0,0,Math.PI*2);const drop=ctx.createRadialGradient(x-1,end-4,1,x+2,end,width);drop.addColorStop(0,"#fff0c7bb");drop.addColorStop(.65,"#d9ae7088");drop.addColorStop(1,"#966e3a33");ctx.fillStyle=drop;ctx.fill();
}
ctx.restore();
// Use the photographed wax rim, melted pool and wick instead of a flat drawn ellipse.
if(wax.complete&&wax.naturalWidth){
// Blend the photographed rim into the matching gold wax body over a broad overlap.
if(rimCtx){
rimCtx.clearRect(0,0,W,240);rimCtx.save();rimCtx.filter=waxFilter;
rimCtx.drawImage(wax,0,0,325,120,0,0,W,240);
rimCtx.filter="none";rimCtx.globalCompositeOperation="destination-in";
const fade=rimCtx.createLinearGradient(0,0,0,240);fade.addColorStop(0,"#fff");fade.addColorStop(.48,"#fff");fade.addColorStop(1,"#ffffff00");
rimCtx.fillStyle=fade;rimCtx.fillRect(0,0,W,240);rimCtx.restore();
ctx.drawImage(rimLayer,0,top);
}else{ctx.save();ctx.filter=waxFilter;ctx.drawImage(wax,0,0,325,71,0,top,W,142);ctx.restore();}
}else{
// A softly irregular rim and recessed pool of melted ivory wax.
ctx.beginPath();ctx.moveTo(12,bodyTop);ctx.bezierCurveTo(3,top+56,95,top+43,198,top+41);ctx.bezierCurveTo(300,top+35,385,top+43,467,top+40);ctx.bezierCurveTo(565,top+45,643,top+59,638,bodyTop);ctx.bezierCurveTo(615,top+144,43,top+142,12,bodyTop);ctx.closePath();
const rim=ctx.createLinearGradient(0,top+35,0,top+144);rim.addColorStop(0,"#e4d8c2");rim.addColorStop(.46,lit?"#fff1d5":"#f2e9d8");rim.addColorStop(1,"#c8b99f");ctx.fillStyle=rim;ctx.fill();
ctx.save();ctx.translate(W/2,top+89);ctx.scale(1,.20);const pool=ctx.createRadialGradient(0,0,4,0,0,255);pool.addColorStop(0,lit?"#fff3d6":"#e0d4bd");pool.addColorStop(.48,lit?"#f1d7a8":"#d8cbb4");pool.addColorStop(.83,"#b5a385");pool.addColorStop(1,"#ebdfcb");ctx.fillStyle=pool;ctx.beginPath();ctx.ellipse(0,0,255,180,0,0,Math.PI*2);ctx.fill();ctx.restore();
ctx.beginPath();ctx.moveTo(W/2,top+90);ctx.quadraticCurveTo(W/2+3,top+60,W/2-2,top+35);ctx.lineWidth=8;ctx.lineCap="round";ctx.strokeStyle="#46372d";ctx.stroke();if(lit){ctx.beginPath();ctx.moveTo(W/2-2,top+38);ctx.lineTo(W/2-2,top+48);ctx.lineWidth=5;ctx.strokeStyle="#dd7135";ctx.stroke();}

}
if(!lit){ctx.globalCompositeOperation="source-atop";ctx.fillStyle="#17283c20";ctx.fillRect(0,top,W,H-top);}
ctx.restore();
}
function render(){if(!ready)return;const elapsed=started?Math.max(0,Date.now()-started):0,p=started?Math.min(1,elapsed/DAY):0,lit=Boolean(started&&p<1);root.classList.toggle("is-lit",lit);root.style.setProperty("--cw-flame-bottom",(18.5+32*(1-.50*p)-.85)+"%");draw(p,lit);button.disabled=lit;button.textContent=lang()[lit?1:0];$("feedback").textContent=started&&p>=1?lang()[3]:lang()[2];$("cw-choose-text").textContent=lang()[4]}
wax.onload=render;button.disabled=true;button.addEventListener("click",()=>{if(!ready||!storageKey)return;started=Date.now();save(storageKey,started);render()});
function reset(){ready=false;button.disabled=true;nameEl.textContent="Sky";choice.hidden=true;select.replaceChildren();children=[];started=0;storageKey="";root.classList.remove("is-lit");
// Keep the wax blank until the correct account/child and its saved burn time are known.
ctx?.clearRect(0,0,cv.width,cv.height);fit()}
let retry;
async function resolve(db){
clearTimeout(retry);
const token=++generation;
if(!ready)reset();let nextAccount="guest",list=[];
try{const {data,error}=await db.auth.getUser();if(error&&error.name!=="AuthSessionMissingError")throw error;if(token!==generation)return;const user=data?.user;if(user&&!user.is_anonymous){nextAccount=user.id;if(account!==nextAccount)reset();
const own=[user.id];const m=await db.from("memorial_family_members").select("invite_id,owner_user_id").eq("member_user_id",user.id).not("accepted_at","is",null);if(m.error)throw m.error;
const memberships=new Map((m.data||[]).map(x=>[x.invite_id,x.owner_user_id]));let owners=own;if(memberships.size){const inv=await db.from("memorial_family_invites").select("id,owner_user_id").in("id",[...memberships.keys()]);if(inv.error)throw inv.error;owners=[...new Set([...own,...(inv.data||[]).filter(x=>memberships.get(x.id)===x.owner_user_id).map(x=>x.owner_user_id)])]}
const [mem,legacy]=await Promise.all([db.from("memorials").select("id,user_id,child_name").in("user_id",owners).eq("archived",false).is("rejection_reason",null),db.from("stars").select("slug,created_by,child_name,name").in("created_by",owners)]);if(mem.error||legacy.error)throw Error("Memorial access could not be verified");
list=[...(mem.data||[]).map(x=>({id:"mem:"+x.id,owner:x.user_id,name:x.child_name})),...(legacy.data||[]).map(x=>({id:"star:"+x.slug,owner:x.created_by,name:x.child_name||x.name}))].filter(x=>x.name&&owners.includes(x.owner));
const owned=list.filter(x=>x.owner===user.id);if(owned.length)list=owned;
list.sort((a,b)=>a.id.localeCompare(b.id));const verify=await db.auth.getUser();if(verify.error||verify.data?.user?.id!==user.id)throw Error("Session changed");
}}catch{
if(token!==generation)return;
// A temporary network failure is not a sign-out.
if(!ready)$("feedback").textContent=({de:"Verbindung wird wiederhergestellt …",es:"Reconectando…",fr:"Reconnexion…",pt:"A reconectar…"})[document.documentElement.lang]||"Reconnecting…";
retry=setTimeout(()=>resolve(db),5000);
return;
}
if(token!==generation)return;account=nextAccount;ready=true;choices(list);render()}
const snow=root.querySelector(".cw-snow");for(let i=0;i<27;i++){const f=document.createElement("i");f.style.left=((i*37.3)%100)+"%";f.style.top=((-i*13)%100)+"%";f.style.width=f.style.height=(1+i%3)+"px";f.style.setProperty("--duration",(13+i%11)+"s");f.style.setProperty("--delay",(-i*.73)+"s");snow.append(f)}
if(window.ResizeObserver)new ResizeObserver(fit).observe(root);else window.addEventListener("resize",fit);
document.fonts?.ready.then(fit);const cfg=window.SKYSBRIDGE_CONFIG;if(window.supabase?.createClient&&cfg?.SUPABASE_URL&&cfg?.SUPABASE_ANON_KEY){const db=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY,{auth:{detectSessionInUrl:false}});db.auth.onAuthStateChange((event,session)=>{if(event==="SIGNED_OUT"||account!==(session?.user?.id||"guest"))reset();generation++;setTimeout(()=>resolve(db),0)});resolve(db);document.addEventListener("visibilitychange",()=>{if(!document.hidden){render();resolve(db)}})}else{account="guest";ready=true;choices([])}
setInterval(render,1000);window.SkysbridgeChristmasWindow={refreshLanguage:render};
})();