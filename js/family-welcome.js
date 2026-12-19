/* Local welcome timing. Invited members store their personal choice per star in their own account. */
(() => {
  "use strict";
  const RETURN_INTERVAL=60*60*1000;
  const words={
    de:{roles:{"mother":"Mama","father":"Papa","grandmother":"Oma","grandfather":"Opa","greatgrandmother":"Uroma","greatgrandfather":"Uropa","sister":"Schwester","brother":"Bruder","aunt":"Tante","uncle":"Onkel","greataunt":"Großtante","greatuncle":"Großonkel","female_cousin":"Cousine","male_cousin":"Cousin","godmother":"Patentante","godfather":"Patenonkel","stepmother":"Stiefmama","stepfather":"Stiefpapa","halfsister":"Halbschwester","halfbrother":"Halbbruder","stepsister":"Stiefschwester","stepbrother":"Stiefbruder","fostermother":"Pflegemama","fosterfather":"Pflegepapa","female_friend":"Freundin","male_friend":"Freund","mommy":"Mami","daddy":"Papi","granny":"Omi","granddad":"Opi","little_sister":"Schwesterchen","little_brother":"Brüderchen","big_sister":"Große Schwester","big_brother":"Großer Bruder","twin_sister":"Zwillingsschwester","twin_brother":"Zwillingsbruder","best_female_friend":"Beste Freundin","best_male_friend":"Bester Freund","other":"Andere nahestehende Person"},hello:"Hallo",first:"Schön, dass du da bist.",again:"Willkommen zurück.",next:"Weiter",hide:"Nicht mehr automatisch anzeigen",settings:"Persönliche Begrüßung",enabled:"Willkommensfenster anzeigen",role:"Meine Anrede (freiwillig)",none:"Ohne persönliche Anrede",title:"Ein Licht für dich"},
    en:{roles:{"mother":"Mom","father":"Dad","grandmother":"Grandma","grandfather":"Grandpa","greatgrandmother":"Great-Grandma","greatgrandfather":"Great-Grandpa","sister":"Sister","brother":"Brother","aunt":"Aunt","uncle":"Uncle","greataunt":"Great-Aunt","greatuncle":"Great-Uncle","female_cousin":"Cousin","male_cousin":"Cousin","godmother":"Godmother","godfather":"Godfather","stepmother":"Stepmom","stepfather":"Stepdad","halfsister":"Half-Sister","halfbrother":"Half-Brother","stepsister":"Stepsister","stepbrother":"Stepbrother","fostermother":"Foster Mom","fosterfather":"Foster Dad","female_friend":"Friend","male_friend":"Friend","mommy":"Mommy","daddy":"Daddy","granny":"Granny","granddad":"Granddad","little_sister":"Little sister","little_brother":"Little brother","big_sister":"Big sister","big_brother":"Big brother","twin_sister":"Twin sister","twin_brother":"Twin brother","best_female_friend":"Best friend","best_male_friend":"Best friend","other":"Other loved one"},hello:"Hello",first:"It's lovely to have you here.",again:"Welcome back.",next:"Continue",hide:"Don't show automatically again",settings:"Personal welcome",enabled:"Show welcome message",role:"My greeting (optional)",none:"No personal greeting",title:"A light for you"},
    es:{roles:{"mother":"Mamá","father":"Papá","grandmother":"Abuela","grandfather":"Abuelo","greatgrandmother":"Bisabuela","greatgrandfather":"Bisabuelo","sister":"Hermana","brother":"Hermano","aunt":"Tía","uncle":"Tío","greataunt":"Tía abuela","greatuncle":"Tío abuelo","female_cousin":"Prima","male_cousin":"Primo","godmother":"Madrina","godfather":"Padrino","stepmother":"Madrastra","stepfather":"Padrastro","halfsister":"Media hermana","halfbrother":"Medio hermano","stepsister":"Hermanastra","stepbrother":"Hermanastro","fostermother":"Mamá de acogida","fosterfather":"Papá de acogida","female_friend":"Amiga","male_friend":"Amigo","mommy":"Mamita","daddy":"Papito","granny":"Abuelita","granddad":"Abuelito","little_sister":"Hermanita","little_brother":"Hermanito","big_sister":"Hermana mayor","big_brother":"Hermano mayor","twin_sister":"Hermana gemela","twin_brother":"Hermano gemelo","best_female_friend":"Mejor amiga","best_male_friend":"Mejor amigo","other":"Otra persona cercana"},hello:"Hola",first:"Qué alegría que estés aquí.",again:"Te damos la bienvenida de nuevo.",next:"Continuar",hide:"No volver a mostrar automáticamente",settings:"Bienvenida personal",enabled:"Mostrar el mensaje de bienvenida",role:"Mi saludo (opcional)",none:"Sin saludo personal",title:"Una luz para ti"},
    fr:{roles:{"mother":"Maman","father":"Papa","grandmother":"Mamie","grandfather":"Papi","greatgrandmother":"Arrière-grand-mère","greatgrandfather":"Arrière-grand-père","sister":"Sœur","brother":"Frère","aunt":"Tante","uncle":"Oncle","greataunt":"Grand-tante","greatuncle":"Grand-oncle","female_cousin":"Cousine","male_cousin":"Cousin","godmother":"Marraine","godfather":"Parrain","stepmother":"Belle-maman","stepfather":"Beau-papa","halfsister":"Demi-sœur","halfbrother":"Demi-frère","stepsister":"Quasi-sœur","stepbrother":"Quasi-frère","fostermother":"Maman d’accueil","fosterfather":"Papa d’accueil","female_friend":"Amie","male_friend":"Ami","mommy":"Mamounette","daddy":"Papounet","granny":"Mémé","granddad":"Pépé","little_sister":"Petite sœur","little_brother":"Petit frère","big_sister":"Grande sœur","big_brother":"Grand frère","twin_sister":"Sœur jumelle","twin_brother":"Frère jumeau","best_female_friend":"Meilleure amie","best_male_friend":"Meilleur ami","other":"Autre personne proche"},hello:"Coucou",first:"Quel bonheur de te voir ici.",again:"Bon retour parmi nous.",next:"Continuer",hide:"Ne plus afficher automatiquement",settings:"Accueil personnel",enabled:"Afficher le message d’accueil",role:"Ma salutation (facultatif)",none:"Sans salutation personnelle",title:"Une lumière pour toi"},
    pt:{roles:{"mother":"Mãe","father":"Pai","grandmother":"Avó","grandfather":"Avô","greatgrandmother":"Bisavó","greatgrandfather":"Bisavô","sister":"Irmã","brother":"Irmão","aunt":"Tia","uncle":"Tio","greataunt":"Tia-avó","greatuncle":"Tio-avô","female_cousin":"Prima","male_cousin":"Primo","godmother":"Madrinha","godfather":"Padrinho","stepmother":"Madrasta","stepfather":"Padrasto","halfsister":"Meia-irmã","halfbrother":"Meio-irmão","stepsister":"Irmã de coração","stepbrother":"Irmão de coração","fostermother":"Mãe de acolhimento","fosterfather":"Pai de acolhimento","female_friend":"Amiga","male_friend":"Amigo","mommy":"Mãezinha","daddy":"Paizinho","granny":"Avozinha","granddad":"Avozinho","little_sister":"Irmãzinha","little_brother":"Irmãozinho","big_sister":"Irmã mais velha","big_brother":"Irmão mais velho","twin_sister":"Irmã gêmea","twin_brother":"Irmão gêmeo","best_female_friend":"Melhor amiga","best_male_friend":"Melhor amigo","other":"Outra pessoa querida"},hello:"Olá",first:"Que bom ter você aqui.",again:"Que bom ter você de volta.",next:"Continuar",hide:"Não mostrar mais automaticamente",settings:"Boas-vindas personalizadas",enabled:"Mostrar a mensagem de boas-vindas",role:"A minha saudação (opcional)",none:"Sem saudação personalizada",title:"Uma luz para você"}
  };
  // Shared with the family candle module so candle titles use the same localized relationship names.
  window.SkysbridgeRelationshipLabels=Object.freeze({de:words.de.roles,en:words.en.roles,es:words.es.roles,fr:words.fr.roles,pt:words.pt.roles});
  const language=()=>Object.prototype.hasOwnProperty.call(words,document.documentElement.lang?.slice(0,2))?document.documentElement.lang.slice(0,2):"en";
  const lang=()=>words[language()];
  // Language-independent phrase IDs: shuffle without repetition, including across language switches.
  const welcomePhrases=Object.freeze({"de":["Wie schön, dass du bei mir bist.","Ich hab dich lieb.","Ich schicke dir ein kleines Herz.","Ich freu mich, dass du mich wieder besuchst.","Ich drück dich ganz fest.","Heute leuchte ich für dich.","Ich schicke dir ein bisschen von meinem Licht.","Hier bei mir darfst du einfach du sein.","Wenn du an mich denkst, sind wir uns ganz nah.","Ich mag es, wenn du ein bisschen bei mir bleibst.","Du musst gar nichts sagen. Ich bin gern bei dir.","Ich hab dich lieb. Für immer."],"en":["I'm so glad you're here with me.","I love you.","I'm sending you a little heart.","I'm so happy you came back to see me.","I'm sending you a big hug.","I'm shining for you today.","I'm sending you a little of my light.","Here with me, you can just be yourself.","When you think of me, we're close.","I love it when you stay with me for a while.","You don't have to say a word. I just like being with you.","I love you. Always."],"es":["Qué alegría tenerte aquí conmigo.","Te quiero.","Te mando un corazoncito.","Qué alegría que hayas vuelto a verme.","Te abrazo muy fuerte.","Hoy brillo para ti.","Te mando un poquito de mi luz.","Aquí conmigo puedes ser tú.","Cuando piensas en mí, estamos muy cerquita.","Me encanta que te quedes un ratito conmigo.","No hace falta que digas nada. Me gusta estar contigo.","Te quiero. Para siempre."],"fr":["Ça me fait tellement plaisir que tu sois là.","Je t’aime.","Je t’envoie un petit cœur.","Ça me fait plaisir que tu reviennes me voir.","Je te serre très fort dans mes bras.","Aujourd’hui, je brille pour toi.","Je t’envoie un peu de ma lumière.","Ici, avec moi, tu peux être toi-même.","Quand tu penses à moi, je suis tout près de toi.","J’aime quand tu restes un peu avec moi.","Pas besoin de parler. J’aime être avec toi.","Je t’aime. Pour toujours."],"pt":["Que bom ter você aqui comigo.","Eu te amo.","Te mando um coraçãozinho.","Que bom que você voltou para me ver.","Te mando um abraço bem apertado.","Hoje eu brilho para você.","Te mando um pouquinho da minha luz.","Aqui comigo, você pode ser quem é.","Quando você pensa em mim, a gente fica bem pertinho.","Adoro quando você fica mais um pouquinho comigo.","Você não precisa dizer nada. Gosto de estar com você.","Eu te amo. Para sempre."]});
  const sharedWelcomePhrases=Object.freeze({"de":["Wie schön, dass du bei uns bist.","Wir haben dich lieb.","Ein kleines Herz für dich von uns.","Wir freuen uns, dass du uns wieder besuchst.","Wir drücken dich ganz fest.","Heute leuchten wir für dich.","Wir schicken dir ein bisschen von unserem Licht.","Hier bei uns darfst du einfach du sein.","Wenn du an uns denkst, sind wir uns ganz nah.","Wir mögen es, wenn du ein bisschen bei uns bleibst.","Du musst gar nichts sagen. Wir sind gern bei dir.","Wir haben dich lieb. Für immer."],"en":["We're so glad you're here with us.","We love you.","Here's a little heart from us to you.","We're so happy you came back to see us.","We're sending you a big hug.","We're shining for you today.","We're sending you a little of our light.","Here with us, you can just be yourself.","When you think of us, we're close.","We love it when you stay with us for a while.","You don't have to say a word. We just like being with you.","We love you. Always."],"es":["Qué alegría tenerte aquí con nosotros.","Te queremos.","Te mandamos un corazoncito.","Qué alegría que hayas vuelto a vernos.","Te abrazamos muy fuerte.","Hoy brillamos para ti.","Te mandamos un poquito de nuestra luz.","Aquí con nosotros puedes ser tú.","Cuando piensas en nosotros, estamos muy cerquita.","Nos encanta que te quedes un ratito con nosotros.","No hace falta que digas nada. Nos gusta estar contigo.","Te queremos. Para siempre."],"fr":["Quel bonheur de t’avoir ici avec nous.","On t’aime.","On t’envoie un petit cœur.","Ça nous fait plaisir que tu reviennes nous voir.","On te serre très fort dans nos bras.","Aujourd’hui, on brille pour toi.","On t’envoie un peu de notre lumière.","Ici, avec nous, tu peux être toi-même.","Quand tu penses à nous, on est tout près de toi.","On aime quand tu restes un peu avec nous.","Pas besoin de parler. On aime être avec toi.","On t’aime. Pour toujours."],"pt":["Que bom ter você aqui com a gente.","Nós te amamos.","Um coraçãozinho nosso para você.","Que bom que você voltou para nos ver.","Te mandamos um abraço bem apertado.","Hoje brilhamos para você.","Te mandamos um pouquinho da nossa luz.","Aqui com a gente, você pode ser quem é.","Quando você pensa em nós, a gente fica bem pertinho.","Adoramos quando você fica mais um pouquinho com a gente.","Você não precisa dizer nada. Gostamos de estar com você.","Nós te amamos. Para sempre."]});
  const phraseIds=Object.freeze(welcomePhrases.en.map((_,i)=>i));
  function pickWelcomePhrase(state,random=Math.random){
    const last=Number.isInteger(state.lastPhrase)&&phraseIds.includes(state.lastPhrase)?state.lastPhrase:null;
    let remaining=Array.isArray(state.remainingPhrases)?[...new Set(state.remainingPhrases.filter(i=>phraseIds.includes(i)&&i!==last))]:phraseIds.filter(i=>i!==last);
    if(!remaining.length)remaining=[...phraseIds];
    const eligible=remaining.filter(i=>i!==last);
    const firstChoices=eligible.filter(i=>i<3);
    const choices=!state.seen&&firstChoices.length?firstChoices:eligible;
    const id=choices[Math.floor(random()*choices.length)];
    return {id,remaining:remaining.filter(i=>i!==id)};
  }
  const valid=(key)=>Object.prototype.hasOwnProperty.call(lang().roles,key);
  const key=(id)=>"sb-family-welcome-v1:"+id;
  let context=null, running=false, timer=null, lastTouch=0, nextCheck=0, explicitPending=false, returnPending=false;
  // Android WebView can stay alive when Home or screen lock is used.
  // Keep the first departure timestamp across duplicate pause/visibility events.
  const native=Boolean(window.Capacitor?.isNativePlatform?.()||["android","ios"].includes(window.Capacitor?.getPlatform?.())||document.documentElement.classList.contains("skysbridge-native"));
  let departed=false,nativePaused=false;
  const volatile=new Map();
  function read(id){
    try {const raw=localStorage.getItem(key(id));if(raw)return JSON.parse(raw)||{};}catch{}
    return volatile.get(id)||{};
  }
  function write(id,state){
    volatile.set(id,state);
    try{localStorage.setItem(key(id),JSON.stringify(state));}catch{}
  }
  async function syncFather(db,id,initial=true){
    const state=read(id);
    if(!Object.prototype.hasOwnProperty.call(state,"ownRole"))return;
    try {
      const {error}=await db.rpc("sb_set_owner_father",{chosen:state.ownRole==="father",initial_only:initial});
      if(!error&&!initial&&context?.id===id)window.dispatchEvent(new CustomEvent("sb-role-changed",{detail:id}));
    } catch { /* Recheck access when the room list reloads. */ }
  }
  function update(id,patch){
    write(id,{...read(id),...patch});
    if(context?.id===id&&"ownRole" in patch)void syncFather(context.db,id,false);
  }
  const due=(state,now)=>!state.seen||!(state.awaySince||state.lastActive)||now-(state.awaySince||state.lastActive)>=RETURN_INTERVAL;
  // Android's Activity is the authoritative lifecycle source when available.
  // Its timestamps survive process death and are not written by background JS.
  function nativeLifecycle(){
    try {
      const raw=window.SkysbridgeNative?.getWelcomeLifecycle?.();
      if(typeof raw!=="string")return null;
      const [active,pause,resume]=raw.split("|");
      const pausedAt=Number(pause),resumedAt=Number(resume);
      if(!["0","1"].includes(active)||!Number.isFinite(pausedAt)||!Number.isFinite(resumedAt))return null;
      return {active:active==="1",pausedAt,resumedAt};
    }catch{return null;}
  }
  const escape=(s)=>String(s??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  function options(selected){const w=lang();return '<option value="">'+escape(w.none)+'</option>'+Object.entries(w.roles).map(([k,v])=>'<option value="'+k+'"'+(k===selected?' selected':'')+'>'+escape(v)+'</option>').join("");}
  const cleanCustom=value=>Array.from(String(value??"").replace(/[\u0000-\u001f\u007f]/g,"").trim()).slice(0,40).join("");
  function customField(value){return '<label class="sb-welcome-custom-label">'+escape({"de":"Eigene Anrede (freiwillig)","en":"Custom greeting name (optional)","es":"Nombre afectivo personalizado (opcional)","fr":"Nom affectueux personnalisé (facultatif)","pt":"Nome carinhoso personalizado (opcional)"}[language()])+'<input type="text" maxlength="40" autocomplete="off" data-welcome-custom value="'+escape(cleanCustom(value))+'"></label>';}
  function blocked(c){return nativeLifecycle()?.active===false||nativePaused||departed||document.visibilityState==="hidden"||c.isBlocked()||document.querySelector("dialog[open]")||document.documentElement.matches(".web-first-visit-pending,.skysbridge-intro-pending")||document.querySelector(".app-intro:not(.is-leaving),.web-first-visit:not(.is-leaving)");}
  function retry(){clearTimeout(timer);timer=setTimeout(()=>consider(),1500);}
  function clear(){context=null;explicitPending=false;returnPending=false;clearTimeout(timer);timer=null;document.getElementById("sbWelcomeSettings")?.remove();}
  function touch(){
    const c=context;
    if(!c)return;
    const life=nativeLifecycle();
    if(life&&!life.active){recordDeparture(life.pausedAt);return;}
    const s=read(c.id);
    if(life&&life.resumedAt&&life.resumedAt!==s.nativeResumeAt){onReturn();return;}
    if(nativePaused||departed||document.visibilityState==="hidden"||s.enabled===false)return;
    if(explicitPending||returnPending){consider();return;}
    const now=Date.now();
    if(s.seen&&now-lastTouch>=30000){update(c.id,{lastActive:now});lastTouch=now;}
  }
  function onReturn(initial=false){
    const life=nativeLifecycle();
    if(life&&!life.active)return;
    if(life?.active)nativePaused=false;
    if(nativePaused||document.visibilityState==="hidden")return;
    const wasDeparted=departed;departed=false;
    const c=context;if(!c)return;
    const now=Date.now();
    let s=read(c.id);
    const newNativeResume=Boolean(life?.resumedAt&&life.resumedAt!==s.nativeResumeAt);
    if(newNativeResume){
      const patch={nativeResumeAt:life.resumedAt};
      // Preserve an already-due return until the welcome actually opens.
      if(!returnPending&&!(s.awaySince&&due(s,now))&&life.pausedAt>0&&life.resumedAt>=life.pausedAt){
        if(life.resumedAt-life.pausedAt>=RETURN_INTERVAL)patch.awaySince=life.pausedAt;
        else {patch.awaySince=null;patch.lastActive=now;}
      }
      update(c.id,patch);s=read(c.id);
    }
    if(s.enabled===false)return;
    if(explicitPending||returnPending){nextCheck=0;consider();return;}
    if(!initial&&!wasDeparted&&!newNativeResume&&!s.awaySince)return;
    if(due(s,now)){returnPending=true;nextCheck=0;consider();}
    else if(s.seen){update(c.id,{awaySince:null,lastActive:now});lastTouch=now;}
  }
  function recordDeparture(at=Date.now()){
    const life=nativeLifecycle();
    // Blur can mean a keyboard/system dialog, not an Android Activity departure.
    if(life?.active)return;
    if(departed)return;
    departed=true;
    const c=context;if(!c||explicitPending||returnPending)return;
    const s=read(c.id);
    const when=life?.pausedAt||((typeof at==="number"&&at>0)?at:Date.now());
    if(s.enabled!==false&&s.seen&&!s.awaySince)update(c.id,{awaySince:when});
  }
  const inviteCopy={
    de:['Vorauswahl der Familie','Eigene Anrede','Speichern','Gespeichert','Speichern fehlgeschlagen. Bitte erneut versuchen.','Nur für deine Begrüßung. Deine Familienrolle bleibt gleich.'],
    en:['Family default','Custom greeting name','Save','Saved','Could not save. Please try again.','Only your greeting changes. Your family role stays the same.'],
    es:['Opción de la familia','Nombre personalizado','Guardar','Guardado','No se pudo guardar. Inténtalo de nuevo.','Solo cambia tu saludo. Tu vínculo familiar sigue igual.'],
    fr:['Choix de la famille','Nom personnalisé','Enregistrer','Enregistré','Échec de l’enregistrement. Réessaie.','Seul ton accueil change. Ton lien familial reste le même.'],
    pt:['Escolha da família','Nome personalizado','Guardar','Guardado','Não foi possível guardar. Tenta novamente.','Só muda a tua saudação. A tua relação familiar mantém-se.']
  };
  const prefKey=star=>'sb_greeting_'+String(star.id);
  function choice(user,star){
    const v=user.user_metadata?.[prefKey(star)];
    if(!v && user.id && user.id===context?.id && !star.own){
      const previous=cleanCustom(read(user.id).customGreeting);
      if(previous)return {mode:'custom',name:previous};
    }
    if(v?.mode==='custom' && cleanCustom(v.name))return {mode:'custom',name:cleanCustom(v.name)};
    if(v?.mode==='role'&&valid(v.role))return {mode:'role',role:v.role};
    if(v?.mode==='none')return {mode:'none'};
    return {mode:'family'};
  }
  function guestName(user,star){
    const v=choice(user,star);
    if(v.mode==='none')return '';
    if(v.mode==='custom')return v.name;
    if(v.mode==='role')return lang().roles[v.role];
    return star.custom||(valid(star.role)&&star.role!=='other'?lang().roles[star.role]:'');
  }
  function editors(host,c,stars,user,modal=false){
    const guests=stars.filter(star=>!star.own);
    if(!guests.length)return;
    const w=lang(),t=inviteCopy[language()]||inviteCopy.en;
    const box=document.createElement('div');
    box.dataset.guestChoices='';
    box.innerHTML='<small style="display:block;line-height:1.5;margin:10px auto">'+escape(t[5])+'</small>';
    for(const star of guests){
      const row=document.createElement('div');
      const current=choice(user,star);
      const preset=guestName({},star);
      row.style.cssText='display:grid;gap:8px;justify-items:center;margin:12px auto;max-width:100%';
      row.innerHTML='<label>'+escape(w.role)+(stars.length>1?' · '+escape(star.name):'')+
        '<select><option value="family">'+escape(t[0]+(preset?' — '+preset:''))+'</option>'+
        Object.entries(w.roles).filter(([k])=>k!=='other').map(([k,v])=>'<option value="'+escape(k)+'">'+escape(v)+'</option>').join('')+
        '<option value="custom">'+escape(t[1])+'</option><option value="none">'+escape(w.none)+'</option></select></label>'+
        '<input maxlength="40" autocomplete="off" type="text" aria-label="'+escape(t[1])+'" placeholder="'+escape(t[1])+'">'+
        '<button type="button" class="button button-outline">'+escape(t[2])+'</button><small role="status"></small>';
      const [select,input,save,status]=row.querySelectorAll('select,input,button,small');
      select.value=current.role||current.mode;
      input.value=current.name||'';
      const sync=()=>{
        input.hidden=select.value!=='custom';
        input.style.display=input.hidden?'none':'block';
        save.disabled=!input.hidden&&!cleanCustom(input.value);
        status.textContent='';
      };
      select.onchange=input.oninput=sync;sync();
      save.onclick=async()=>{
        if(context?.id!==c.id||save.disabled)return;
        const key=prefKey(star);
        const value=select.value==='custom'?{mode:'custom',name:cleanCustom(input.value)}:
          valid(select.value)?{mode:'role',role:select.value}:{mode:select.value};
        save.disabled=select.disabled=input.disabled=true;
        status.textContent='…';
        try{
          const session=await c.db.auth.getSession();
          if(!row.isConnected||context?.id!==c.id||session.data.session?.user.id!==c.id)throw Error();
          const {data,error}=await c.db.auth.updateUser({data:{[key]:value}});
          if(error||data.user?.id!==c.id||context?.id!==c.id||JSON.stringify(choice(data.user,star))!==JSON.stringify(value))throw Error();
          context.user=data.user;
          status.textContent=t[3]+' ✓';
          const panel=document.getElementById('sbWelcomeSettings');
          if(modal&&panel?.dataset.account===c.id)editors(panel,c,stars,data.user);
          if(modal)refreshGreeting(host,c,stars,data.user);
        }catch{status.textContent=t[4]}
        finally{save.disabled=select.disabled=input.disabled=false}
      };
      box.appendChild(row);
    }
    host.querySelector('[data-guest-choices]')?.remove();
    const anchor=host.querySelector(modal?'[data-welcome-hide]':'button');
    if(anchor)anchor.before(box);else host.appendChild(box);
    if(!stars.some(star=>star.own)){
      for(const field of host.querySelectorAll('[data-welcome-role],[data-welcome-custom]'))field.closest('label')?.remove();
    }
  }
  function refreshGreeting(host,c,stars,user){
    const root=host.closest('.sb-welcome-content');
    if(!root)return;
    const title=root.querySelector('[data-welcome-salutation]');
    if(stars.length===1){
      title.textContent=greeting({...c,user},stars,read(c.id));title.hidden=!title.textContent;
    }else root.querySelectorAll('.sb-welcome-child').forEach((card,i)=>{
      if(stars[i].own)return;
      const name=guestName(user,stars[i]);
      let line=card.querySelector('small');
      if(!line){line=document.createElement('small');card.appendChild(line);}
      line.textContent=salutationFor(name);
    });
  }
  function settings(c){
    const panel=document.getElementById("memberPanel");
    if(!panel)return;
    const edit=panel.querySelector('#changeMemberName'),out=panel.querySelector('#signOut');
    if(edit && out && !panel.querySelector('.sb-profile-actions')){
      const actions=document.createElement('div');
      actions.className='sb-profile-actions';
      edit.after(actions);
      actions.append(edit,out);
    }
    let el=document.getElementById("sbWelcomeSettings");
    if(el?.dataset.account===c.id)return;
    el?.remove();
    el=document.createElement("details");el.id="sbWelcomeSettings";el.className="sb-welcome-settings";el.dataset.account=c.id;
    const w=lang(),s=read(c.id);
    el.innerHTML='<summary>'+escape(w.settings)+'</summary><label><input type="checkbox" data-welcome-enabled'+(s.enabled===false?'':' checked')+'> '+escape(w.enabled)+'</label><label>'+escape(w.role)+'<select data-welcome-role>'+options(s.ownRole)+'</select></label>'+customField(s.customGreeting);
    const hint=document.createElement('small');
    hint.textContent=({
      de:'Wähle deine Anrede. Bei jeder Anmeldung oder wenn du nach mindestens einer Stunde zurückkommst, begrüßt dich dein Stern mit neuen Worten.',
      en:'Choose how your star addresses you. Your star greets you with new words each time you sign in or return after at least an hour away.',
      es:'Elige cómo quieres que te llame tu estrella. Te saludará con palabras diferentes cada vez que inicies sesión o vuelvas tras una hora o más de ausencia.',
      fr:'Choisis comment ton étoile s’adresse à toi. Elle te réserve de nouveaux mots à chaque connexion ou à ton retour après au moins une heure d’absence.',
      pt:'Escolhe como a tua estrela te trata. Ela recebe-te com novas palavras sempre que inicias sessão ou voltas após uma hora ou mais de ausência.'
    })[document.documentElement.lang.slice(0,2)] || 'Choose how you are greeted at sign-in or when you return after at least an hour away.';
    el.querySelector('summary').appendChild(hint);
    const preview=document.createElement("button");preview.type="button";preview.className="button button-outline";preview.textContent=({de:"Begrüßung anzeigen",en:"Show welcome",es:"Mostrar bienvenida",fr:"Afficher l’accueil",pt:"Mostrar as boas-vindas"})[document.documentElement.lang?.slice(0,2)]||"Show welcome";
    preview.addEventListener("click",()=>{if(context?.id!==c.id)return;update(c.id,{enabled:true});el.querySelector("[data-welcome-enabled]").checked=true;explicitPending=true;nextCheck=0;consider();});el.appendChild(preview);
    el.querySelector("[data-welcome-enabled]").addEventListener("change",e=>{if(context?.id!==c.id)return;update(c.id,{enabled:e.target.checked});if(e.target.checked){nextCheck=0;onReturn(true);}else{returnPending=false;explicitPending=false;}});
    el.querySelector("[data-welcome-role]").addEventListener("change",e=>{if(context?.id!==c.id)return;update(c.id,{ownRole:valid(e.target.value)?e.target.value:""});});
    el.querySelector("[data-welcome-custom]").addEventListener("input",e=>{if(context?.id!==c.id)return;update(c.id,{customGreeting:cleanCustom(e.target.value)});});
    panel.appendChild(el);
    children(c).then(stars=>{
      if(el.isConnected&&context?.id===c.id)editors(el,c,stars,context.user);
    }).catch(()=>{if(el.isConnected)el.dataset.retryChoices='1';});
    el.addEventListener('toggle',async()=>{
      if(!el.open||!el.dataset.retryChoices)return;
      try{
        const stars=await children(c);
        if(el.isConnected&&context?.id===c.id){editors(el,c,stars,context.user);delete el.dataset.retryChoices;}
      }catch{}
    });
  }
  async function children(c){
    const {data:members,error:memberError}=await c.db.from("memorial_family_members").select("invite_id,owner_user_id").eq("member_user_id",c.id).not("accepted_at","is",null);
    if(memberError)throw memberError;
    const byInvite=new Map((members||[]).map(m=>[m.invite_id,m.owner_user_id]));
    let invites=[];
    if(byInvite.size){
      const result=await c.db.from("memorial_family_invites").select("id,owner_user_id,family_relationship,family_custom_greeting").in("id",[...byInvite.keys()]);
      if(result.error)throw result.error;
      invites=(result.data||[]).filter(i=>byInvite.get(i.id)===i.owner_user_id);
    }
    const ownerIds=[...new Set([c.id,...invites.map(i=>i.owner_user_id)])];
    const roleByOwner=new Map(invites.map(i=>[i.owner_user_id,i.family_relationship]));
    const customByOwner=new Map(invites.map(i=>[i.owner_user_id,cleanCustom(i.family_custom_greeting)]));
    const [mem,legacy]=await Promise.all([
      c.db.from("memorials").select("id,user_id,child_name,star_style").in("user_id",ownerIds).eq("archived",false).is("rejection_reason",null),
      c.db.from("stars").select("slug,created_by,child_name,name").in("created_by",ownerIds)
    ]);
    if(mem.error)throw mem.error;if(legacy.error)throw legacy.error;
    return [...(mem.data||[]).map(m=>({id:m.id,owner:m.user_id,name:m.child_name,style:m.star_style,sky:false})),...(legacy.data||[]).map(m=>({id:m.slug,owner:m.created_by,name:m.child_name||m.name,style:"radiant",sky:m.slug==="sky"}))]
      .filter(m=>m.name&&ownerIds.includes(m.owner)).map(m=>({...m,role:roleByOwner.get(m.owner)||null,custom:customByOwner.get(m.owner)||"",own:m.owner===c.id}));
  }
  function salutationFor(name){
    if(!name)return "";
    const locale=language();
    const separator=["en","es","pt"].includes(locale)?", ":" ";
    return lang().hello+separator+name+(/[.!?…]$/.test(name)?"":".");
  }
  function greeting(c,stars,state){
    const w=lang();let role="";
    if(stars.length===1){
      const star=stars[0];
      if(!star.own){
        const name=guestName(c.user,star);
        return salutationFor(name);
      }
      const custom=cleanCustom(state.customGreeting)||star.custom;
      if(custom)return salutationFor(custom);
      if(star.own&&Object.prototype.hasOwnProperty.call(state,"ownRole"))role=valid(state.ownRole)?state.ownRole:"";
      else if(star.sky&&star.own&&c.profile?.is_admin)role="father";
      else if(valid(star.role))role=star.role;
      else if(star.sky&&c.profile?.private_greeting==="Hallo Mama")role="mother";
    }
    return role&&role!=="other"?salutationFor(w.roles[role]):"";
  }
  async function consider(){
    const c=context;if(!c||running)return;
    const s=read(c.id),now=Date.now();
    if(s.enabled===false)return;
    if(!explicitPending&&!returnPending)return;
    if(!explicitPending&&!due(s,now)){returnPending=false;touch();return;}
    if(now<nextCheck)return;
    if(blocked(c)){if(document.visibilityState!=="hidden")retry();return;}
    running=true;nextCheck=now+30000;
    try{
      const auth=await c.db.auth.getUser();
      if(auth.error||auth.data?.user?.id!==c.id||auth.data.user.is_anonymous||context?.id!==c.id)return;
      const stars=await children(c);
      if(!stars.length||context?.id!==c.id)return;
      const verify=await c.db.auth.getUser();
      if(verify.error||verify.data?.user?.id!==c.id||context?.id!==c.id)return;
      if(blocked(c)){nextCheck=0;if(document.visibilityState!=="hidden")retry();return;}
      const current=read(c.id);
      if(current.enabled===false||(!explicitPending&&!returnPending))return;
      if(!explicitPending&&!due(current,Date.now())){returnPending=false;touch();return;}
      const w=lang(),hello=greeting({...c,user:verify.data.user},stars,current);
      const phrase=pickWelcomePhrase(current);
      const sentence=(stars.length===1?welcomePhrases:sharedWelcomePhrases)[language()][phrase.id];
      const salutationMarkup='<span class="sb-welcome-salutation" data-welcome-salutation'+(hello?'':' hidden')+'>'+escape(hello)+'</span>';
      const cards=stars.slice(0,8).map(star=>'<div class="sb-welcome-child"><span class="sb-welcome-star" aria-hidden="true">'+(star.sky?'<img src="assets/memorial-star.svg" alt="">':c.symbol("standard",false,star.style))+('<span class="sb-welcome-heart" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M12 20.5 3.8 12.4C-2 6.5 6.5 0 12 7.2 17.5 0 26 6.5 20.2 12.4Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg></span><span class="sb-welcome-dust" aria-hidden="true"><i></i><i></i><i></i><i></i></span>')+'</span><strong>'+escape(star.name)+'</strong></div>').join("");
      const own=stars.length===1&&stars[0].own;
      const preferencesLabel=({de:"Einstellungen ändern",en:"Change settings",es:"Cambiar ajustes",fr:"Modifier les réglages",pt:"Alterar as configurações"})[language()];
      const effectiveRole=Object.prototype.hasOwnProperty.call(current,"ownRole")?current.ownRole:(own&&stars[0].sky&&c.profile?.is_admin?"father":"");
      const roleField=own?'<label class="sb-welcome-role">'+escape(w.role)+'<select data-welcome-role>'+options(effectiveRole)+'</select></label>':'';
      const preferences='<details class="sb-welcome-preferences"><summary>'+escape(preferencesLabel)+'</summary><div class="sb-welcome-preferences-body">'+roleField+ (own?customField(current.customGreeting):'')+'<button class="sb-welcome-quiet-action" type="button" data-welcome-hide>'+escape(w.hide)+'</button></div></details>';
      c.open('<article class="sb-welcome-content"><p class="sb-welcome-kicker">'+escape(w.title)+'</p><div class="sb-welcome-children">'+cards+'</div><h2 id="modalTitle" data-welcome-text>'+salutationMarkup+'<span class="sb-welcome-sentence">'+escape(sentence)+'</span></h2><button class="button button-gold sb-welcome-continue" type="button" data-welcome-next>'+escape(w.next)+'</button>'+preferences+'</article>',"sb-family-welcome-card");
      const root=document.querySelector(".sb-welcome-content");if(!root)return;
      const prefs=root.querySelector('.sb-welcome-preferences-body');
      if(prefs){
        editors(prefs,c,stars,verify.data.user,true);
        if(stars.length>1)refreshGreeting(prefs,c,stars,verify.data.user);
      }
      update(c.id,{seen:true,awaySince:null,lastActive:Date.now(),lastPhrase:phrase.id,remainingPhrases:phrase.remaining});explicitPending=false;returnPending=false;lastTouch=Date.now();
      root.querySelector("[data-welcome-next]")?.addEventListener("click",c.close);
      root.querySelector("[data-welcome-hide]")?.addEventListener("click",()=>{update(c.id,{enabled:false});const box=document.querySelector("#sbWelcomeSettings [data-welcome-enabled]");if(box)box.checked=false;c.close();});
      root.querySelector("[data-welcome-custom]")?.addEventListener("input",e=>{
        const customGreeting=cleanCustom(e.target.value);update(c.id,{customGreeting});const input=document.querySelector("#sbWelcomeSettings [data-welcome-custom]");if(input)input.value=e.target.value;
        const newHello=greeting(c,stars,read(c.id));const salutation=root.querySelector("[data-welcome-salutation]");if(salutation){salutation.textContent=newHello;salutation.hidden=!newHello;}
      });
      root.querySelector("[data-welcome-role]")?.addEventListener("change",e=>{
        const ownRole=valid(e.target.value)?e.target.value:"";update(c.id,{ownRole});const select=document.querySelector("#sbWelcomeSettings [data-welcome-role]");if(select)select.value=ownRole;
        const newHello=greeting(c,stars,read(c.id));const salutation=root.querySelector("[data-welcome-salutation]");if(salutation){salutation.textContent=newHello;salutation.hidden=!newHello;}
      });
    }catch(e){console.warn("Personal welcome unavailable:",e);}finally{running=false;}
  }
  function start(c){
    if(!c?.user||c.user.is_anonymous){clear();return;}
    const accountChanged=context?.id!==c.user.id;
    if(accountChanged){clear();lastTouch=0;nextCheck=0;}
    context={...c,id:c.user.id};
    if(c.explicitLogin){
      if(document.querySelector('.sb-welcome-content')){explicitPending=false;returnPending=false;}
      else {explicitPending=true;nextCheck=0;}
    }
    settings(context);
    if(accountChanged||c.explicitLogin)onReturn(true);
    else if(explicitPending||returnPending)consider();
  }
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")onReturn();else recordDeparture();});
  window.addEventListener("pointerdown",touch,{passive:true});
  window.addEventListener("keydown",touch);
  window.addEventListener("pagehide",()=>{
    if(nativeLifecycle()?.active&&context&&!returnPending&&!explicitPending){const s=read(context.id);if(s.seen&&s.enabled!==false&&!s.awaySince)update(context.id,{awaySince:Date.now()});}
    else recordDeparture();
  });
  window.addEventListener("pageshow",event=>{if(event.persisted)onReturn();});
  if(native){
    const pause=()=>{nativePaused=true;recordDeparture();};
    const resume=()=>{nativePaused=false;onReturn();};
    window.addEventListener("skysbridge:native-return",resume);
    // Capacitor Android dispatches Cordova-compatible document lifecycle events
    // even when the WebView document has not changed its visibility state.
    document.addEventListener("pause",pause);
    document.addEventListener("resume",resume);
    // Optional App plugin, if present in a future native build.
    const app=window.Capacitor?.Plugins?.App;
    if(app&&window.Capacitor?.isPluginAvailable?.("App")){
      Promise.resolve(app.addListener("pause",pause)).catch(()=>{});
      Promise.resolve(app.addListener("resume",resume)).catch(()=>{});
    }
    // Focus and a foreground heartbeat are fallback signals for a WebView
    // that misses lifecycle callbacks or is suspended without a pause event.
    window.addEventListener("blur",()=>recordDeparture());
    window.addEventListener("focus",()=>{if(!nativePaused)onReturn();});
    let heartbeat=Date.now();
    setInterval(()=>{
      const now=Date.now(),gap=now-heartbeat;heartbeat=now;
      const life=nativeLifecycle();
      if(life){if(life.active)touch();else recordDeparture(life.pausedAt);return;}
      if(nativePaused||departed||document.visibilityState==="hidden")return;
      if(gap>=RETURN_INTERVAL){if(context&&!returnPending&&!explicitPending){const s=read(context.id);if(s.seen&&!s.awaySince)update(context.id,{awaySince:now-gap});}onReturn(true);}
      else if(document.hasFocus?.())touch();
    },30000);
  }
  // Reuse the signed-in owner's greeting preference for their own candle.
  function candleTitle(userId, isSky){
    if(!userId||context?.id!==userId)return null;
    const s=read(userId), custom=cleanCustom(s.customGreeting);
    if(custom)return {key:null,title:custom};
    if(valid(s.ownRole)&&s.ownRole!=="other")return {key:s.ownRole,title:null};
    if(!Object.prototype.hasOwnProperty.call(s,"ownRole")&&isSky&&context.profile?.is_admin)return {key:"father",title:null};
    return null;
  }
  function rememberCandleTitle(userId, picked){
    if(!userId||context?.id!==userId)return;
    if(picked.title)update(userId,{customGreeting:cleanCustom(picked.title)});
    else if(valid(picked.key)&&picked.key!=="other")update(userId,{ownRole:picked.key});
    const panel=document.getElementById("sbWelcomeSettings");
    if(panel?.dataset.account===userId){
      const role=panel.querySelector("[data-welcome-role]"), custom=panel.querySelector("[data-welcome-custom]");
      const s=read(userId);
      if(role)role.value=s.ownRole||"";
      if(custom)custom.value=cleanCustom(s.customGreeting);
    }
  }
  window.SkysbridgeFamilyWelcome={syncFather,start,clear,candleTitle,rememberCandleTitle};
})();