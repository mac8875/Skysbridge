(()=>{
if(!['skysbridge.org','www.skysbridge.org'].includes(location.hostname)||window.Capacitor?.isNativePlatform?.())return
const panel=document.getElementById('adminPanel'),key='sb-admin-no-count',session='sb-urlnadzbsccvtvijgyrs-auth-token'
const token=()=>JSON.parse(localStorage.getItem(session)||'null')?.access_token
const exclude=()=>localStorage.setItem(key,'1')
const lang=document.documentElement.lang.slice(0,2)
const labels=({
de:'Webseitenaufrufe|Heute|7 Tage|30 Tage|Aktualisieren|Laden fehlgeschlagen|Startseite|Kerze|Info|Andere|Intern|Direkt oder unbekannt|Keine Aufrufe',
en:'Web page views|Today|7 days|30 days|Refresh|Loading failed|Home|Candle|Info|Other|Internal|Direct or unknown|No views',
fr:'Pages vues|Aujourd’hui|7 jours|30 jours|Actualiser|Erreur|Accueil|Bougie|Infos|Autre|Interne|Direct ou inconnu|Aucune vue',
pt:'Visualizações|Hoje|7 dias|30 dias|Atualizar|Erro|Início|Vela|Info|Outra|Interna|Direta ou desconhecida|Sem visitas',
es:'Páginas vistas|Hoy|7 días|30 días|Actualizar|Error|Inicio|Vela|Info|Otra|Interna|Directa o desconocida|Sin visitas'
}[lang]||'Views|Today|7 days|30 days|Refresh|Error|Home|Candle|Info|Other|Internal|Direct or unknown|No views').split('|')
if(panel){
 const card=document.createElement('article')
 card.className='admin-card'
 card.style.marginTop='1rem'
 card.innerHTML='<h3></h3><select class="button button-outline"></select> <button type="button" class="button button-outline"></button><div aria-live="polite" style="max-height:22rem;overflow:auto"></div>'
 const [title,period,button,body]=card.children
 title.textContent=labels[0]+' · Dubai (UTC+4)'
 ;[1,7,30].forEach((d,i)=>period.add(new Option(labels[i+1],d)))
 period.setAttribute('aria-label',labels[0])
 button.textContent=labels[4]
 let version=0
 async function refresh(){
 const id=++version
 body.replaceChildren()
 if(panel.hidden){card.remove();return}
 if(!card.isConnected)panel.append(card)
 body.textContent='…'
 try{
 const cfg=window.SKYSBRIDGE_CONFIG,t=token()
 if(!t)throw Error()
 const res=await fetch(cfg.SUPABASE_URL+'/rest/v1/rpc/admin_web_counts',{method:'POST',headers:{apikey:cfg.SUPABASE_ANON_KEY,Authorization:'Bearer '+t,'Content-Type':'application/json'},body:'{}'})
 if(!res.ok)throw Error()
 const data=await res.json()
 if(id!==version||panel.hidden)return
 exclude()
 const start=Math.floor((Date.now()+14400000)/86400000)*86400000-14400000-(+period.value-1)*86400000
 const rows=data.filter(x=>Date.parse(x.bucket)>=start)
 const names=new Intl.DisplayNames([lang],{type:'region'})
 const dict={Home:labels[6],Light:'Sky’s Light',Candle:labels[7],Info:labels[8],Other:labels[9],Internal:labels[10],Unknown:labels[11]}
 body.textContent=rows.length?'Σ '+rows.reduce((n,x)=>n+x.n,0):labels[12]
 for(const x of rows){
 const line=document.createElement('div')
 line.style.cssText='padding:.6rem 0;border-bottom:1px solid #ddbd7626;overflow-wrap:anywhere'
 line.textContent=[new Date(x.bucket).toLocaleString(lang,{timeZone:'Asia/Dubai',dateStyle:'short',timeStyle:'short'}),names.of(x.country),x.region,dict[x.page],dict[x.source]||x.source,'× '+x.n].filter(Boolean).join(' · ')
 body.append(line)
 }
 }catch{if(id===version)body.textContent=labels[5]}
 }
 button.onclick=period.onchange=refresh
 new MutationObserver(refresh).observe(panel,{attributes:true,attributeFilter:['hidden']})
 refresh()
}
const file=location.pathname.split('/').pop()
const page=!file||/^index/.test(file)?'Home':/lantern|laterne|farol/.test(file)?'Light':/candle|kerze|vela|bougie/.test(file)?'Candle':'Info'
let source='Unknown'
if(document.referrer){
 const h=new URL(document.referrer).hostname
 source=/^(www\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$/.test(h)?'Google':/(^|\.)instagram\.com$/.test(h)?'Instagram':/(^|\.)skysbridge\.org$/.test(h)?'Internal':'Other'
}
if(new URLSearchParams(location.search).get('utm_source')?.toLowerCase()==='instagram')source='Instagram'
async function count(){
 try{
 if(localStorage.getItem(key)||navigator.globalPrivacyControl||navigator.doNotTrack==='1'||/bot|crawler|spider|preview/i.test(navigator.userAgent))return
 const t=token()
 if(!t&&localStorage.getItem(session))return
 const headers={'X-Page':page,'X-Source':source}
 if(t)headers.Authorization='Bearer '+t
 const res=await fetch('https://urlnadzbsccvtvijgyrs.supabase.co/functions/v1/web-count',{method:'POST',headers,referrerPolicy:'no-referrer',credentials:'omit',keepalive:true})
 if(res.status===202)exclude()
 }catch{}
}
if(document.visibilityState==='visible')setTimeout(count,3500)
else document.addEventListener('visibilitychange',()=>setTimeout(count,3500),{once:true})
})()