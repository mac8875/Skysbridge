/* Sky's Bridge: shared web and Capacitor memorial candle. Natural Earth public-domain land geometry. */
(() => {
'use strict';
// Capacitor uses a local secure origin and bundles the same globe assets as the website.
if (location.protocol === 'file:') return;
const words={
de:{auto:'Automatisch',classic:'Klassisch',christmas:'Weihnachten',edition:'Weltgedenktag',select:'Edition',title:'Eine Welt. Ein Licht.',sub:'Für immer geliebt.',event:'Weltgedenktag für verstorbene Kinder',local:'19 Uhr Ortszeit',labels:['Tage','Stunden','Minuten','Sekunden'],quote:'Für all die Kinder, die wir nicht mehr in unseren Armen halten können, aber für immer in unseren Herzen tragen.',light:'Eine Gedenkkerze anzünden',lit:'Dein Licht leuchtet',wait:'Dein Licht wird entzündet …',ok:'Dein Licht verbindet sich mit den Lichtern dieser Welt.',note:'Entzündete Gedenklichter weltweit',privacy:'Kostenlos · Ohne Anmeldung · Symbolische Lichtpunkte, kein Standorttracking.',err:'Die Verbindung ist momentan nicht verfügbar. Bitte versuche es erneut.',pause:'Rotation anhalten',resume:'Rotation fortsetzen',close:'Schließen',hour:'Die Stunde des gemeinsamen Lichts',done:'In liebevoller Erinnerung',back:'Zur Startseite',source:'Offizielle Informationen zum Worldwide Candle Lighting'},
en:{auto:'Automatic',classic:'Classic',christmas:'Christmas',edition:'Worldwide Candle Lighting',select:'Edition',title:'One World. One Light.',sub:'Forever Loved.',event:'Worldwide Candle Lighting',local:'7 PM local time',labels:['Days','Hours','Minutes','Seconds'],quote:'For all the children we can no longer hold in our arms, but will forever carry in our hearts.',light:'Light a memorial candle',lit:'Your light is shining',wait:'Lighting your candle …',ok:'Your light joins the lights of the world.',note:'Memorial lights lit worldwide',privacy:'Free · No registration · Symbolic lights, no location tracking.',err:'The connection is temporarily unavailable. Please try again.',pause:'Pause rotation',resume:'Resume rotation',close:'Close',hour:'Our hour of remembrance',done:'In loving memory',back:'Return to home',source:'Official Worldwide Candle Lighting information'},
es:{auto:'Automática',classic:'Clásica',christmas:'Navidad',edition:'Encendido mundial de velas',select:'Edición',title:'Un mundo. Una luz.',sub:'Amados por siempre.',event:'Día mundial de recuerdo de los niños fallecidos',local:'19 h, hora local',labels:['Días','Horas','Minutos','Segundos'],quote:'Por todos los niños que ya no podemos abrazar, pero que llevaremos por siempre en nuestros corazones.',light:'Encender una vela conmemorativa',lit:'Tu luz está brillando',wait:'Encendiendo tu vela …',ok:'Tu luz se une a las luces del mundo.',note:'Luces de recuerdo encendidas en el mundo',privacy:'Gratis · Sin registro · Luces simbólicas, sin rastreo de ubicación.',err:'La conexión no está disponible. Inténtalo de nuevo.',pause:'Pausar rotación',resume:'Reanudar rotación',close:'Cerrar',hour:'Nuestra hora de recuerdo',done:'En su amoroso recuerdo',back:'Volver al inicio',source:'Información oficial sobre el encendido mundial de velas'},
fr:{auto:'Automatique',classic:'Classique',christmas:'Noël',edition:'Allumage mondial des bougies',select:'Édition',title:'Un monde. Une lumière.',sub:'Aimés pour toujours.',event:'Allumage mondial des bougies',local:'19 h, heure locale',labels:['Jours','Heures','Minutes','Secondes'],quote:'Pour tous les enfants que nous ne pouvons plus serrer dans nos bras, mais que nous porterons à jamais dans nos cœurs.',light:'Allumer une bougie du souvenir',lit:'Votre lumière brille',wait:'Votre bougie s’allume …',ok:'Votre lumière rejoint les lumières du monde.',note:'Lumières du souvenir allumées dans le monde',privacy:'Gratuit · Sans inscription · Lumières symboliques, sans suivi de localisation.',err:'La connexion est momentanément indisponible. Veuillez réessayer.',pause:'Mettre la rotation en pause',resume:'Reprendre la rotation',close:'Fermer',hour:'Notre heure du souvenir',done:'En souvenir, avec amour',back:'Retour à l’accueil',source:'Informations officielles sur le Worldwide Candle Lighting'},
pt:{auto:'Automática',classic:'Clássica',christmas:'Natal',edition:'Acendimento Mundial de Velas',select:'Edição',title:'Um mundo. Uma luz.',sub:'Amados para sempre.',event:'Acendimento Mundial de Velas',local:'19h, hora local',labels:['Dias','Horas','Minutos','Segundos'],quote:'Por todas as crianças que já não podemos abraçar, mas que levaremos para sempre nos nossos corações.',light:'Acender uma vela de memória',lit:'A sua luz brilha',wait:'Acendendo a sua vela …',ok:'A sua luz une-se às luzes do mundo.',note:'Luzes de memória acesas no mundo',privacy:'Gratuito · Sem criar conta · Luzes simbólicas, sem rastreamento de localização.',err:'A conexão está temporariamente indisponível. Tente novamente.',pause:'Pausar a rotação',resume:'Retomar a rotação',close:'Fechar',hour:'A nossa hora de lembrança',done:'Com amor, em memória',back:'Voltar ao início',source:'Informações oficiais sobre o Worldwide Candle Lighting'}
};
const adminText={"de":{"reset":"Meine Kerze zurücksetzen","confirm":"Nur die in diesem Browser entzündete Kerze zurücksetzen? Das zugehörige Gedenklicht wird entfernt und der Zähler aktualisiert.","done":"Deine Kerze wurde zurückgesetzt. Du kannst sie erneut anzünden.","error":"Die Kerze konnte nicht zurückgesetzt werden. Bitte prüfe deine Administrator-Anmeldung.","back":"Zurück zur Hauptseite"},"en":{"reset":"Reset my candle","confirm":"Reset only the candle lit in this browser? Its memorial light will be removed and the count updated.","done":"Your candle has been reset. You can light it again.","error":"Could not reset your candle. Please check your administrator sign-in.","back":"Back to home"},"es":{"reset":"Restablecer mi vela","confirm":"¿Restablecer solo la vela encendida en este navegador? Se eliminará su luz y se actualizará el contador.","done":"Tu vela se ha restablecido. Puedes encenderla de nuevo.","error":"No se pudo restablecer tu vela. Comprueba tu sesión de administrador.","back":"Volver al inicio"},"fr":{"reset":"Réinitialiser ma bougie","confirm":"Réinitialiser uniquement la bougie allumée dans ce navigateur ? Sa lumière du souvenir sera retirée et le compteur mis à jour.","done":"Votre bougie a été réinitialisée. Vous pouvez la rallumer.","error":"Impossible de réinitialiser votre bougie. Veuillez vérifier votre connexion administrateur.","back":"Retour à l’accueil"},"pt":{"reset":"Redefinir a minha vela","confirm":"Redefinir apenas a vela acesa neste navegador? A sua luz de memória será removida e o contador atualizado.","done":"A sua vela foi redefinida. Pode acendê-la de novo.","error":"Não foi possível redefinir a sua vela. Verifique o seu acesso de administrador.","back":"Voltar ao início"}};
const countryText={"de":{"opt":"Mein Land auf der Weltkugel zeigen (freiwillig)","hint":"Beim Anzünden fragt dein Browser einmalig nach Standortfreigabe. Nur mit deiner Zustimmung wird dein Land gespeichert und veröffentlicht. Ohne Freigabe erscheint dein Licht symbolisch.","privacy":"Kostenlos · Ohne Anmeldung · Standortfreigabe freiwillig.","none":"Keine Standortfreigabe oder Land nicht erkannt. Dein Licht wird symbolisch platziert.","locating":"Land wird ermittelt …","country":"Dein Licht leuchtet in","unknown":"Lichter ohne Länderangabe","policy":"Datenschutz"},"en":{"opt":"Show my country on the globe (optional)","hint":"When lighting a candle, your browser requests location permission once. Only with your consent is your country stored and published. Without permission, your light is symbolic.","privacy":"Free · No registration · Location sharing optional.","none":"Location unavailable or country not recognized. Your light will be placed symbolically.","locating":"Determining country …","country":"Your light shines in","unknown":"Lights without a country","policy":"Privacy"},"es":{"opt":"Mostrar mi país en el globo (opcional)","hint":"Al encender una vela, el navegador solicita permiso de ubicación una vez. Solo con tu consentimiento se guarda y publica el país. Sin permiso, tu luz será simbólica.","privacy":"Gratis · Sin registro · Ubicación opcional.","none":"Ubicación no disponible o país no reconocido. Tu luz se colocará simbólicamente.","locating":"Identificando el país …","country":"Tu luz brilla en","unknown":"Luces sin país indicado","policy":"Privacidad"},"fr":{"opt":"Montrer mon pays sur le globe (facultatif)","hint":"Lorsque vous allumez une bougie, votre navigateur demande une seule fois l’autorisation d’accéder à votre position. Votre pays n’est enregistré et publié qu’avec votre accord. Sans autorisation, votre lumière reste symbolique.","privacy":"Gratuit · Sans inscription · Partage de la position facultatif.","none":"Position indisponible ou pays non reconnu. Votre lumière sera placée de façon symbolique.","locating":"Recherche du pays …","country":"Votre lumière brille dans ce pays :","unknown":"Lumières sans pays indiqué","policy":"Confidentialité"},"pt":{"opt":"Mostrar o meu país no globo (opcional)","hint":"Ao acender uma vela, o navegador pede uma única vez permissão de localização. O seu país só é guardado e publicado com o seu consentimento. Sem permissão, a sua luz fica simbólica.","privacy":"Gratuito · Sem criar conta · Localização opcional.","none":"Localização indisponível ou país não reconhecido. A sua luz será colocada de forma simbólica.","locating":"Identificando o país …","country":"A sua luz brilha neste país:","unknown":"Luzes sem país indicado","policy":"Privacidade"}};
const pages={de:'index-de.html',en:'index.html',es:'index-es.html',fr:'index-fr.html',pt:'index-pt.html'}, specialPages={de:'worldwide-candle-lighting-de.html',en:'worldwide-candle-lighting.html',es:'worldwide-candle-lighting-es.html',fr:'worldwide-candle-lighting-fr.html',pt:'worldwide-candle-lighting-pt.html'};
const lang=()=>words[(document.documentElement.lang||'en').slice(0,2)]?(document.documentElement.lang||'en').slice(0,2):'en';
const eventDate=y=>{const d=new Date(y,11,1,19);d.setDate(1+(7-d.getDay())%7+7);return d;};
const year=new Date().getFullYear(),target=eventDate(year),start=new Date(year,11,target.getDate()-10),day=new Date(year,11,target.getDate()),endDay=new Date(year,11,target.getDate()+1),endHour=new Date(year,11,target.getDate(),20);
// Edition selection is automatic on the public website.
const get=(k,session=false)=>{try{return(session?sessionStorage:localStorage).getItem(k)}catch{return null}};
const put=(k,v,session=false)=>{try{(session?sessionStorage:localStorage).setItem(k,v)}catch{}};
try{sessionStorage.removeItem('sb-web-edition')}catch{}
const isStandalone=document.body.classList.contains('sb-wcl-page');
const promotion=()=>new Date()>=start&&new Date()<endDay;
// Auto mode keeps the original seasonal schedule; Christmas module handles the memorial date.
// The shared candle stylesheet is loaded in the head of every host page before this deferred script runs.
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const bannerWords={
 de:{cta:'Teil der weltweiten Lichterwelle werden',count:'Gedenklichter weltweit',loading:'Zähler wird geladen',unavailable:'Zähler momentan nicht verfügbar',date:'de-DE'},
 en:{cta:'Join the worldwide wave of light',count:'Memorial lights worldwide',loading:'Loading candle count',unavailable:'Candle count temporarily unavailable',date:'en-US'},
 es:{cta:'Únete a la ola mundial de luz',count:'Luces conmemorativas en el mundo',loading:'Cargando el contador',unavailable:'Contador temporalmente no disponible',date:'es-ES'},
 fr:{cta:'Rejoindre la vague de lumière mondiale',count:'Lumières du souvenir dans le monde',loading:'Chargement du compteur',unavailable:'Compteur momentanément indisponible',date:'fr'},
 pt:{cta:'Fazer parte da onda de luz mundial',count:'Luzes de memória no mundo',loading:'Carregando o contador',unavailable:'Contador temporariamente indisponível',date:'pt'}
};
let bannerRoot=null,globalCount=null,countRequest=null;
function renderBannerCount(failed=false){
 if(!bannerRoot?.isConnected)return;
 const b=bannerWords[lang()],n=bannerRoot.querySelector('.wcl-banner-number'),label=bannerRoot.querySelector('.wcl-banner-count-label');
 n.textContent=globalCount===null?'—':new Intl.NumberFormat(b.date).format(globalCount);
 label.textContent=globalCount===null?(failed?b.unavailable:b.loading):b.count;
}
async function readCounts(){
 if(countRequest)return countRequest;
 countRequest=(async()=>{
  const cfg=window.SKYSBRIDGE_CONFIG;
  if(!cfg?.SUPABASE_URL||!cfg?.SUPABASE_ANON_KEY)throw Error('Configuration unavailable');
  const api=cfg.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/wcl_country_counts';
  const response=await fetch(api+'?event_year=eq.'+year+'&select=country_code,candle_count&order=country_code.asc.nullsfirst',{cache:'no-store',headers:{apikey:cfg.SUPABASE_ANON_KEY,Authorization:'Bearer '+cfg.SUPABASE_ANON_KEY}});
  if(!response.ok)throw Error('Counter unavailable');
  const rows=await response.json();
  if(!Array.isArray(rows))throw Error('Invalid count');
  const n=rows.reduce((sum,row)=>sum+Number(row.candle_count),0);
  if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid count');
  globalCount=n;renderBannerCount();return rows;
 })();
 try{return await countRequest}catch(e){renderBannerCount(true);throw e}finally{countRequest=null}
}
function updateBanner(){
 if(!bannerRoot?.isConnected)return;
 bannerRoot.hidden=!promotion();
 bannerRoot.classList.toggle('wcl-banner-special',new Date()>=day&&new Date()<endDay);
}
function mountBanner(){
 const hero=document.querySelector('main > .hero');
 if(!hero||bannerRoot)return;
 const l=lang(),w=words[l],b=bannerWords[l];
 const date=new Intl.DateTimeFormat(b.date,{day:'numeric',month:'long',year:'numeric'}).format(target);
 bannerRoot=document.createElement('aside');bannerRoot.className='wcl-home-banner';bannerRoot.setAttribute('aria-label',w.event);
 bannerRoot.innerHTML='<div class="wcl-banner-art" aria-hidden="true"><svg viewBox="0 0 64 76" width="56" height="66"><defs><radialGradient id="wcl-banner-halo"><stop stop-color="#ffd889" stop-opacity=".6"/><stop offset="1" stop-color="#ffd889" stop-opacity="0"/></radialGradient><linearGradient id="wcl-banner-wax"><stop stop-color="#a98c57"/><stop offset=".5" stop-color="#f7e7bf"/><stop offset="1" stop-color="#bda06b"/></linearGradient></defs><circle class="wcl-banner-glow" cx="32" cy="25" r="27" fill="url(#wcl-banner-halo)"/><rect x="23" y="38" width="18" height="29" rx="3" fill="url(#wcl-banner-wax)"/><ellipse cx="32" cy="38" rx="9" ry="2.5" fill="#f6e8c7"/><path d="M32 39v-7" stroke="#543b22" stroke-width="1.6"/><g class="wcl-banner-flame"><path d="M32 34C21 29 25 20 34 9C33 20 43 29 32 34Z" fill="#ffc568"/><path d="M32 32Q26 28 33 21Q38 29 32 32" fill="#fff7d2"/></g></svg></div><div class="wcl-banner-copy"><p class="wcl-banner-over">'+esc(w.event)+' · '+esc(date)+'</p><h2>'+esc(w.title)+'</h2><p class="wcl-banner-sub">'+esc(w.sub)+' · '+esc(w.local)+'</p></div><div class="wcl-banner-metrics"><div class="wcl-banner-number">—</div><div class="wcl-banner-count-label">'+esc(b.loading)+'</div></div><a class="wcl-banner-link" href="'+specialPages[l]+'">'+esc(b.cta)+' <span aria-hidden="true">→</span></a>';
 hero.insertAdjacentElement('beforebegin',bannerRoot);
 updateBanner();
 if(promotion())readCounts().catch(()=>{});
 setInterval(()=>{updateBanner();if(promotion()&&!document.hidden)readCounts().catch(()=>{})},15000);
 document.addEventListener('visibilitychange',()=>{updateBanner();if(promotion()&&!document.hidden)readCounts().catch(()=>{})});
}

let dialog=null;
function open(){
 if(dialog?.open)return;
 if(dialog&&dialog.dataset.lang===lang()){dialog.showModal();return}
 if(dialog){dialog.remove();dialog=null}
 if(!('HTMLDialogElement' in window)){location.href=specialPages[lang()];return}
 dialog=document.createElement('dialog');dialog.className='sb-wcl';dialog.dataset.lang=lang();dialog.setAttribute('aria-labelledby','wcl-headline');document.body.append(dialog);build(dialog,lang(),false);dialog.showModal();
}
if(isStandalone){const mount=document.querySelector('#wcl-mount');build(mount,lang(),true)}
else {
 mountBanner();
 const params=new URLSearchParams(location.search);
 const directAction=params.has('auth')||params.has('memorial')||params.has('code')||/(?:access_token|error_description|type=recovery)=/.test(location.hash)||Boolean(location.hash&&location.hash!=='#home');
 const seen='sb-wcl-seen-v2-'+year+(new Date()>=day?'-memorial-day':'-countdown');
 if(promotion()&&!directAction&&!get(seen,true)){
  const begin=Date.now();
  const check=()=>{
   if(!promotion()||get(seen,true))return;
   const blocked=document.hidden||(document.documentElement.classList.contains('web-first-visit-pending')||document.documentElement.classList.contains('skysbridge-intro-pending'))||document.querySelector('.web-first-visit,.app-intro,#modal:not([hidden]),dialog[open]');
   if(blocked){if(Date.now()-begin<60000)setTimeout(check,350);return}
   open();put(seen,'1',true);
  };
  setTimeout(check,700);
 }
}
function build(root,l,standalone){
 const w={...words[l],...countryText[l]};const adminWords=adminText[l];const heading=standalone?'h1':'h2';const locale={de:'de-DE',en:'en-US',es:'es-ES',fr:'fr',pt:'pt'}[l];
 const date=new Intl.DateTimeFormat(locale,{day:'numeric',month:'long',year:'numeric'}).format(target);
 root.innerHTML='<div class="sb-wcl-stars" aria-hidden="true"></div><div class="wcl-top">'+Object.keys(words).map(k=>'<a href="'+specialPages[k]+'"'+(k===l?' aria-current="true"':'')+' hreflang="'+k+'">'+k.toUpperCase()+'</a>').join('')+(standalone?'<a class="wcl-close" href="'+pages[l]+'" aria-label="'+esc(adminWords.back)+'" title="'+esc(adminWords.back)+'"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M6 6L18 18M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></a>':'<button type="button" class="wcl-close" aria-label="'+esc(w.close)+'" title="'+esc(w.close)+'"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M6 6L18 18M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>')+'</div><a class="wcl-brand-home" href="'+pages[l]+'" aria-label="'+esc(adminWords.back)+'"><img class="sb-wcl-logo" src="'+(l==='es'?'skys-bridge-wordmark-es.svg':'skys-bridge-wordmark.svg')+'" alt="Sky’s Bridge"></a><p class="wcl-over">WORLDWIDE CANDLE LIGHTING · '+year+'</p><'+heading+' id="wcl-headline"><span class="wcl-title-switch">'+esc(w.title)+'</span><em>'+esc(w.sub)+'</em></'+heading+'><p class="wcl-event">'+esc(w.event)+'</p><div class="wcl-date">'+esc(date+' · '+w.local)+'</div><div class="wcl-scene"><canvas width="340" height="320" role="img" aria-label="'+esc(w.event)+'"></canvas><svg class="wcl-candle" viewBox="0 0 150 165" aria-hidden="true"><defs><radialGradient id="wclcg"><stop stop-color="#fff1bf" stop-opacity=".8"/><stop offset=".18" stop-color="#fbc46b" stop-opacity=".40"/><stop offset=".48" stop-color="#f3a83d" stop-opacity=".14"/><stop offset="1" stop-color="#e8b556" stop-opacity="0"/></radialGradient><linearGradient id="wclwax" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#76441a"/><stop offset=".08" stop-color="#c58d3f"/><stop offset=".27" stop-color="#f6d48e"/><stop offset=".50" stop-color="#f4c36c"/><stop offset=".78" stop-color="#dca44e"/><stop offset="1" stop-color="#946021"/></linearGradient><linearGradient id="wcldepth" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff1bd" stop-opacity=".25"/><stop offset=".65" stop-color="#ba6d23" stop-opacity="0"/><stop offset="1" stop-color="#64350b" stop-opacity=".42"/></linearGradient><radialGradient id="wcltop"><stop stop-color="#d19b50"/><stop offset=".65" stop-color="#f4d18b"/><stop offset=".9" stop-color="#fff1bd"/><stop offset="1" stop-color="#f6ca74"/></radialGradient><radialGradient id="wclground"><stop stop-color="#ffd78b" stop-opacity=".34"/><stop offset=".42" stop-color="#c99140" stop-opacity=".14"/><stop offset="1" stop-color="#c99140" stop-opacity="0"/></radialGradient><linearGradient id="wclfire" x1="0" y1="1" x2="0" y2="0"><stop stop-color="#d98026"/><stop offset=".14" stop-color="#fffbe4"/><stop offset=".55" stop-color="#fff1b0"/><stop offset=".9" stop-color="#f6b344"/><stop offset="1" stop-color="#ffce75" stop-opacity=".3"/></linearGradient><radialGradient id="wclinner"><stop stop-color="#fffef5"/><stop offset=".6" stop-color="#fffbd7"/><stop offset="1" stop-color="#ffedaa" stop-opacity=".1"/></radialGradient><filter id="wclsoft"><feGaussianBlur stdDeviation="1.5"/></filter></defs><ellipse class="wcl-glow" cx="75" cy="81" rx="73" ry="82" fill="url(#wclcg)"/><ellipse cx="75" cy="155" rx="68" ry="10" fill="url(#wclground)"/><path d="M42 101C42 91 108 91 108 101L108 148C108 160 42 160 42 148Z" fill="url(#wclwax)"/><path d="M42 101C42 91 108 91 108 101L108 148C108 160 42 160 42 148Z" fill="url(#wcldepth)"/><ellipse cx="75" cy="101" rx="33" ry="8" fill="url(#wcltop)"/><path d="M43 101C46 109 103 109 107 101" fill="none" stroke="#fff0bf" stroke-width=".85" opacity=".75"/><ellipse cx="75" cy="101" rx="15" ry="3.2" fill="#c28a45" opacity=".55"/><path d="M75 102Q73.5 96 76 91" fill="none" stroke="#39251b" stroke-width="1.8" stroke-linecap="round"/><g class="wcl-flame"><path d="M75 92C55 88 64 69 76 39C74 62 92 83 75 92Z" fill="#ffba54" opacity=".45" filter="url(#wclsoft)"/><path d="M75 92C59 88 63 73 76 38C76 59 90 81 75 92Z" fill="url(#wclfire)"/><path d="M75 90C65 87 69 75 76 61C79 74 84 86 75 90Z" fill="url(#wclinner)"/><path d="M75 91Q70 88 75 82Q80 89 75 91" fill="#fffdf4"/></g></svg></div><div class="wcl-count">'+w.labels.map(s=>'<div class="wcl-tile"><b>–</b><span>'+esc(s)+'</span></div>').join('')+'</div><div class="wcl-status" hidden></div><div class="wcl-total">–</div><div class="wcl-note">'+esc(w.note)+'</div><div class="wcl-unlocated wcl-note" hidden></div><p class="wcl-quote">'+esc(w.quote)+'</p><p class="wcl-location-note">'+esc(w.hint)+' <a href="'+(l==='en'?'privacy.html':'privacy-'+l+'.html')+'">'+esc(w.policy)+'</a></p><button class="wcl-light" type="button" disabled>'+esc(w.light)+'</button><div class="wcl-feedback" role="status"></div><button class="wcl-admin-reset" type="button" hidden>'+esc(adminWords.reset)+'</button><div class="wcl-privacy">'+esc(w.privacy)+'</div><div class="wcl-rule"></div><div class="wcl-motto">One World. One Light. Forever Loved.</div><button class="wcl-pause" type="button">'+esc(w.pause)+'</button><div class="wcl-source"><a href="https://www.compassionatefriends.org/wcl/" target="_blank" rel="noopener noreferrer">'+esc(w.source)+'</a></div>';
 const $=s=>root.querySelector(s);
 // Independent random positions and subtle clusters, without a repeated texture or grid.
 const starLayer=$('.sb-wcl-stars'),starFragment=document.createDocumentFragment();
 const clusters=Array.from({length:3},()=>({x:12+Math.random()*76,y:12+Math.random()*76}));
 for(let i=0;i<260;i++){
  const a=document.createElement('i'),r=Math.random(),bright=r>.975,size=bright?1.8+Math.random()*.7:r>.80?1.05+Math.random()*.55:.45+Math.random()*.65;
  let x=Math.random()*100,y=Math.random()*100;
  if(Math.random()<.23){const c=clusters[Math.floor(Math.random()*clusters.length)];const angle=Math.random()*Math.PI*2,d=Math.sqrt(Math.random())*15;x=Math.max(0,Math.min(100,c.x+Math.cos(angle)*d));y=Math.max(0,Math.min(100,c.y+Math.sin(angle)*d*.75))}
  const opacity=bright?.58+Math.random()*.22:.10+Math.random()*.40;
  const color=Math.random()<.16?'#f4dfb9':Math.random()<.30?'#c5d9f2':'#e6edf8';
  a.style.cssText='left:'+x.toFixed(3)+'%;top:'+y.toFixed(3)+'%;width:'+size.toFixed(2)+'px;height:'+size.toFixed(2)+'px;opacity:'+opacity.toFixed(2)+';--wcl-star-color:'+color+';--wcl-low:'+(opacity*.55).toFixed(2)+';--wcl-high:'+Math.min(.9,opacity*1.4).toFixed(2)+';--wcl-duration:'+(6+Math.random()*8).toFixed(1)+'s;--wcl-delay:-'+(Math.random()*12).toFixed(1)+'s';
  if(bright)a.classList.add('wcl-bright');if(bright&&Math.random()<.5)a.classList.add('wcl-twinkle');starFragment.append(a);
 }
 starLayer.append(starFragment);
 if(!standalone)$('.wcl-close')?.addEventListener('click',()=>root.close());
 if(!standalone){for(const link of root.querySelectorAll('.wcl-brand-home'))link.addEventListener('click',e=>{if(!/christmas\.html$/.test(location.pathname)){e.preventDefault();root.close()}})}
 let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;$('.wcl-pause').textContent=paused?w.resume:w.pause;
 $('.wcl-pause').addEventListener('click',()=>{paused=!paused;$('.wcl-pause').textContent=paused?w.resume:w.pause;});
 function visible(){return standalone||root.open}
 function tick(){const n=new Date(),seconds=Math.max(0,Math.floor((target-n)/1000));root.classList.toggle('wcl-special',n>=day&&n<endDay);$('.wcl-count').hidden=n>=target;$('.wcl-status').hidden=n<target;$('.wcl-status').textContent=n<endHour?w.hour:w.done;[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60].forEach((v,i)=>root.querySelectorAll('.wcl-tile b')[i].textContent=String(v).padStart(2,'0'))}
 tick();setInterval(tick,1000);
 let admin=false,adminDb=null,checkingAdmin=false;let total=null,lit=get('sb-wcl-lit-'+year)==='1',busy=false,points=[],mask=null,angle=20,focusLatest=false,focusAngle=null,countryData=[],counts=[],ownCountry=null,unlocated=0;
 const canvas=$('canvas'),ctx=canvas.getContext('2d'),rad=Math.PI/180,R=130,scale=2,S=264*scale,centerLat=23*rad,sp=Math.sin(centerLat),cp=Math.cos(centerLat); canvas.width=680;canvas.height=640;ctx.scale(2,2);
 const sphere=document.createElement('canvas');sphere.width=S;sphere.height=S;const sc=sphere.getContext('2d'),im=sc.createImageData(S,S),pix=im.data,pixels=[];
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){const a=(x-S/2)/(R*scale),b=(S/2-y)/(R*scale),r=a*a+b*b;if(r>1)continue;const z=Math.sqrt(1-r),lat=Math.asin(b*cp+z*sp),lon=Math.atan2(a,z*cp-b*sp)/rad,ty=Math.max(0,Math.min(719,Math.round((90-lat/rad)*4))),k=.5+.5*Math.max(0,.8*z-.27*a+.36*b);pixels.push([4*(y*S+x),lon,ty,k,Math.pow(1-z,3)])}
 const geo=document.createElement('canvas');geo.width=1440;geo.height=720;const gc=geo.getContext('2d');
 // Local photographic Earth texture; geographic projection and candle coordinates are unchanged.
 let earthTexture=null;
 const earthImage=new Image();
 earthImage.onload=()=>{try{const surface=document.createElement('canvas');surface.width=1440;surface.height=720;const ec=surface.getContext('2d');ec.drawImage(earthImage,0,0,1440,720);earthTexture=ec.getImageData(0,0,1440,720).data;}catch(e){/* retain the existing map fallback */}};
 earthImage.src='assets/wcl-earth-photo.jpg';

 function paintGeo(data){gc.fillStyle='#000';gc.fillRect(0,0,1440,720);gc.fillStyle='#fff';for(const f of data.features){const g=f.geometry,polys=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];for(const p of polys){gc.beginPath();for(const ring of p){ring.forEach(([x,y],i)=>{const xx=(x+180)*4,yy=(90-y)*4;i?gc.lineTo(xx,yy):gc.moveTo(xx,yy)});gc.closePath()}gc.fill('evenodd')}}mask=gc.getImageData(0,0,1440,720).data;rebuild()}
 const land=(lon,lat)=>mask&&mask[(Math.max(0,Math.min(719,Math.floor((90-lat)*4)))*1440+((Math.floor((lon+180)*4)%1440+1440)%1440))*4]>170;

 function inRing(x,y,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [a,b]=ring[i],[c,d]=ring[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside}return inside}
 function inCountry(c,x,y){return c.polygons.some(p=>inRing(x,y,p[0])&&!p.slice(1).some(r=>inRing(x,y,r)))}
 function countryAt(lon,lat){return countryData.find(c=>inCountry(c,lon,lat))?.code||null}
 const countriesReady=fetch('assets/wcl-natural-earth-countries.json',{cache:'force-cache'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{countryData=d;rebuild();return true}).catch(()=>false);
 async function getCountry(){if(!navigator.geolocation)return null;return new Promise(resolve=>{let settled=false;const finish=v=>{if(settled)return;settled=true;clearTimeout(timer);resolve(v)};const timer=setTimeout(()=>finish(null),15000);try{navigator.geolocation.getCurrentPosition(async p=>{if(settled)return;try{const ready=await countriesReady;if(!settled)finish(ready?countryAt(p.coords.longitude,p.coords.latitude):null)}catch{finish(null)}},()=>finish(null),{enableHighAccuracy:false,timeout:9000,maximumAge:0})}catch{finish(null)}})}
 function countryPoint(c,rand){const [x,y]=c.label;for(let k=0;k<180;k++){const dx=(rand()-.5)*7,dy=(rand()-.5)*5,lon=x+dx,lat=y+dy;if(inCountry(c,lon,lat)&&land(lon,lat))return {lon,lat}}if(inCountry(c,x,y))return {lon:x,lat:y};for(const p of c.polygons){const ring=p[0];if(ring.length>3){const a=ring[0],b=ring[1],d=ring[2],lon=(a[0]+b[0]+d[0])/3,lat=(a[1]+b[1]+d[1])/3;if(inCountry(c,lon,lat))return {lon,lat}}}return {lon:x,lat:y}}
 function rebuild(){if(!mask||total===null)return;points=[];let seed=(year*2654435761)>>>0;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};let unknown=0;for(const row of counts){const n=Number(row.candle_count)||0,c=countryData.find(x=>x.code===row.country_code);if(!c){unknown+=n;continue}const limit=Math.min(n,Math.max(0,6000-points.length));for(let i=0;i<limit;i++)points.push(countryPoint(c,rand));}unlocated=unknown;$('.wcl-unlocated').hidden=!unknown;$('.wcl-unlocated').textContent=unknown?new Intl.NumberFormat(locale).format(unknown)+' · '+w.unknown:'';for(let i=0;i<Math.min(unknown,Math.max(0,6000-points.length));i++){for(let j=0;j<200;j++){const lon=rand()*360-180,lat=Math.asin(rand()*1.94-.94)/rad;if(land(lon,lat)){points.push({lon,lat,symbolic:true});break}}}if(focusLatest){const c=countryData.find(x=>x.code===ownCountry);if(c)focusAngle=c.label[0];else if(points.length)focusAngle=points[points.length-1].lon;focusLatest=false}}
  fetch('assets/wcl-natural-earth-land.json',{cache:'force-cache'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(paintGeo).catch(()=>{$('.wcl-feedback').textContent=w.err});
 function draw(){ctx.clearRect(0,0,340,320);const h=ctx.createRadialGradient(170,146,118,170,146,164);h.addColorStop(0,'#8cbddd33');h.addColorStop(.35,'#83b4d830');h.addColorStop(1,'#83b4d800');ctx.fillStyle=h;ctx.fillRect(0,0,340,320);for(const [i,lon,ty,k,edge] of pixels){const xx=((Math.round((lon+angle+180)*4)%1440)+1440)%1440,m=mask?mask[(ty*1440+xx)*4]/255:0;const left=mask?mask[(ty*1440+(xx+1439)%1440)*4]/255:0,right=mask?mask[(ty*1440+(xx+1)%1440)*4]/255:0,above=mask?mask[(Math.max(0,ty-1)*1440+xx)*4]/255:0,below=mask?mask[(Math.min(719,ty+1)*1440+xx)*4]/255:0,coast=m*Math.max(0,m-Math.min(left,right,above,below)),shade=.84*k+.16,relief=m*(.94+.06*Math.sin(ty*.21+xx*.12)*Math.cos(xx*.07-ty*.15));if(earthTexture){const p=(ty*1440+xx)*4,red=earthTexture[p],green=earthTexture[p+1],blue=earthTexture[p+2],night=.38+.48*k;pix[i]=(red*.86+green*.12)*night+14*m+83*coast*shade+25*edge;pix[i+1]=(green*.84+blue*.12)*night+12*m+53*coast*shade+55*edge;pix[i+2]=(blue*.90+green*.14)*night+17+18*coast*shade+93*edge;}else{pix[i]=(10+73*relief)*shade+106*coast*shade+32*edge;pix[i+1]=(35+64*relief)*shade+75*coast*shade+88*edge;pix[i+2]=(73+42*relief)*shade+24*coast*shade+115*edge;}pix[i+3]=255}sc.putImageData(im,0,0);ctx.drawImage(sphere,38,14,264,264);ctx.save();const rim=ctx.createLinearGradient(40,20,300,270);rim.addColorStop(0,'#b7e7ff');rim.addColorStop(.38,'#4daee9');rim.addColorStop(.73,'#1c639c');rim.addColorStop(1,'#b9e6ff');ctx.strokeStyle=rim;ctx.shadowColor='#4daee9';ctx.shadowBlur=10;ctx.lineWidth=1.15;ctx.beginPath();ctx.arc(170,146,130,0,Math.PI*2);ctx.stroke();ctx.restore();for(const p of points){const lat=p.lat*rad,dl=(p.lon-angle)*rad,cl=Math.cos(lat),sl=Math.sin(lat),z=sp*sl+cp*cl*Math.cos(dl);if(z<=0)continue;const x=170+R*cl*Math.sin(dl),y=146-R*(cp*sl-sp*cl*Math.cos(dl));ctx.fillStyle=p.symbolic?'#e8b55628':'#e8b55648';ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();ctx.fillStyle=p.symbolic?'#c8b17ba8':'#ffe0a5e0';ctx.beginPath();ctx.arc(x,y,2.1,0,Math.PI*2);ctx.fill();ctx.fillStyle=p.symbolic?'#ead29e':'#fff9e1';ctx.beginPath();ctx.arc(x,y,.9,0,Math.PI*2);ctx.fill()}ctx.fillStyle='#f4d792';ctx.shadowColor='#e8b556';ctx.shadowBlur=12;ctx.beginPath();ctx.moveTo(170,1);ctx.lineTo(172,9);ctx.lineTo(180,11);ctx.lineTo(172,13);ctx.lineTo(170,21);ctx.lineTo(168,13);ctx.lineTo(160,11);ctx.lineTo(168,9);ctx.closePath();ctx.fill();ctx.shadowBlur=0}
 let last=0;function frame(t){if(!root.isConnected)return;if(visible()&&!document.hidden&&t-last>=50){if(focusAngle!==null){const delta=((focusAngle-angle+540)%360)-180;if(Math.abs(delta)<.5){angle=focusAngle;focusAngle=null}else angle+=delta*.055}else if(!paused)angle=(angle+Math.min(100,t-last)*.003)%360;draw();last=t}requestAnimationFrame(frame)}requestAnimationFrame(frame);
 const cfg=window.SKYSBRIDGE_CONFIG;
 const api=cfg?.SUPABASE_URL?.replace(/\/$/,'')+'/rest/v1/wcl_memorial_lights';
 
 const headers=()=>({apikey:cfg.SUPABASE_ANON_KEY,Authorization:'Bearer '+cfg.SUPABASE_ANON_KEY});
 function display(){root.classList.toggle('wcl-lit',lit);$('.wcl-admin-reset').hidden=!(admin&&lit&&get('sb-wcl-id-'+year));$('.wcl-admin-reset').disabled=busy;$('.wcl-light').disabled=busy||lit||total===null;$('.wcl-light').textContent=busy?w.wait:lit?w.lit:w.light;$('.wcl-total').textContent=total===null?'–':new Intl.NumberFormat(locale).format(total)}
 async function refresh(){try{if(!cfg?.SUPABASE_ANON_KEY)throw Error();const rows=await readCounts();const n=rows.reduce((sum,row)=>sum+Number(row.candle_count),0);if(!Number.isFinite(n))throw Error();if(n!==total||JSON.stringify(rows)!==JSON.stringify(counts)){total=n;counts=rows;rebuild()}if(!busy)display()}catch{if(total===null){$('.wcl-feedback').textContent=w.err;display()}}}
 $('.wcl-light').addEventListener('click',async()=>{if(busy||lit)return;busy=true;display();$('.wcl-feedback').textContent='';const idKey='sb-wcl-id-'+year;let id=get(idKey);try{if(!id){id=crypto.randomUUID();put(idKey,id)}$('.wcl-feedback').textContent=w.locating;ownCountry=await getCountry();const r=await fetch(api,{method:'POST',headers:{...headers(),'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({event_year:year,light_id:id,country_code:ownCountry})});if(!r.ok&&r.status!==409)throw Error();lit=true;focusLatest=true;put('sb-wcl-lit-'+year,'1');$('.wcl-feedback').textContent=ownCountry&&r.ok?w.country+' '+new Intl.DisplayNames([locale],{type:'region'}).of(ownCountry)+'.':!ownCountry?w.none:w.ok;await refresh();if(focusLatest)rebuild()}catch{$('.wcl-feedback').textContent=w.err}finally{busy=false;display()}});
 
 async function checkAdmin(){
   if(checkingAdmin||!root.isConnected)return;
   checkingAdmin=true;
   try{
     if(!window.supabase?.createClient||!cfg?.SUPABASE_URL||!cfg?.SUPABASE_ANON_KEY){admin=false;return}
     // Avoid creating an auth client for anonymous visitors.
     const sessionKey='sb-'+new URL(cfg.SUPABASE_URL).hostname.split('.')[0]+'-auth-token';
     if(!adminDb&&!get(sessionKey)){admin=false;return}
     if(!adminDb){
       adminDb=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY,{auth:{autoRefreshToken:false,detectSessionInUrl:false}});
       adminDb.auth.onAuthStateChange(()=>{setTimeout(checkAdmin,0)});
     }
     const {data:{user},error:userError}=await adminDb.auth.getUser();
     if(userError||!user){admin=false;return}
     const {data,error}=await adminDb.rpc('current_user_is_admin');
     admin=!error&&data===true;
   }catch{admin=false}finally{checkingAdmin=false;display()}
 }
 $('.wcl-admin-reset').addEventListener('click',async()=>{
   const id=get('sb-wcl-id-'+year);
   if(!admin||busy||!lit||!id||!window.confirm(adminWords.confirm))return;
   busy=true;display();
   try{
     const {data:allowed,error:authError}=await adminDb.rpc('current_user_is_admin');
     if(authError||allowed!==true)throw Error();
     const {data:removed,error}=await adminDb.from('wcl_memorial_lights').delete().eq('event_year',year).eq('light_id',id).select('light_id');
     if(error)throw error;
     if(!removed?.length){
       const {data:remaining,error:readError}=await adminDb.from('wcl_memorial_lights').select('light_id').eq('event_year',year).eq('light_id',id).maybeSingle();
       if(readError||remaining)throw Error();
     }
     try{localStorage.removeItem('sb-wcl-id-'+year);localStorage.removeItem('sb-wcl-lit-'+year)}catch{}
     lit=false;ownCountry=null;focusLatest=false;focusAngle=null;
     $('.wcl-feedback').textContent=adminWords.done;
     await refresh();
   }catch{$('.wcl-feedback').textContent=adminWords.error}finally{busy=false;display()}
 });
 checkAdmin();window.addEventListener('focus',checkAdmin);document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkAdmin()});
  display();if(lit)$('.wcl-feedback').textContent=w.ok;refresh();setInterval(()=>{if(visible()&&!document.hidden)refresh()},15000);
}
})();