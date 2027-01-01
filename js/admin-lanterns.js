(()=>{
const panel=document.getElementById('adminPanel')
if(!panel)return
const lang=document.documentElement.lang.slice(0,2)
const labels=({
de:'Aufgestiegene Laternen|Gesamt|Heute|Gestern|Dieser Monat|Gäste|Mitglieder|Startländer|Aktualisieren|Laden fehlgeschlagen',
en:'Lanterns launched|Total|Today|Yesterday|This month|Guests|Members|Launch countries|Refresh|Could not load',
es:'Farolillos lanzados|Total|Hoy|Ayer|Este mes|Invitados|Miembros|Países de lanzamiento|Actualizar|Error al cargar',
fr:'Lanternes envolées|Total|Aujourd’hui|Hier|Ce mois-ci|Visiteurs|Membres|Pays de départ|Actualiser|Échec du chargement',
pt:'Lanternas lançadas|Total|Hoje|Ontem|Este mês|Visitantes|Membros|Países de lançamento|Atualizar|Erro ao carregar'
}[lang]||'Lanterns|Total|Today|Yesterday|Month|Guests|Members|Countries|Refresh|Error').split('|')
const card=document.createElement('article')
card.className='admin-card'
card.style.marginTop='1rem'
card.innerHTML='<h3></h3><div aria-live="polite"></div><button id="refreshLanterns" class="button button-outline" type="button"></button>'
const [title,body,button]=card.children
title.textContent=labels[0]+' · Dubai (UTC+4)'
button.textContent=labels[8]
let db,version=0
function row(el,key,num){
 const line=document.createElement('div'),value=document.createElement('strong')
 line.style.cssText='display:flex;justify-content:space-between;gap:1rem;padding:.4rem 0;border-bottom:1px solid #ddbd7626'
 value.style.color='#e6c78d'
 value.textContent=num.toLocaleString(lang)
 line.append(key,value);el.append(line)
}
async function refresh(){
 const ticket=++version
 body.textContent=''
 if(panel.hidden){card.remove();return}
 if(!card.isConnected)panel.append(card)
 button.disabled=true
 body.textContent='…'
 try{
 const cfg=window.SKYSBRIDGE_CONFIG
 db ||= window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY,{auth:{autoRefreshToken:false,detectSessionInUrl:false}})
 const {data,error}=await db.rpc('admin_lantern_summary')
 if(ticket!==version||panel.hidden)return
 if(error)throw error
 body.textContent=''
 const sum=k=>data.reduce((s,r)=>s+r[k],0)
 ;[sum('n'),sum('today'),sum('yesterday'),sum('month_n'),sum('n')-sum('members'),sum('members')].forEach((v,i)=>row(body,labels[i+1],v))
 if(data.length){
 const details=document.createElement('details'),header=document.createElement('summary')
 header.textContent=labels[7]+' ('+data.length+')'
 details.append(header)
 const names=Intl.DisplayNames&&new Intl.DisplayNames([lang],{type:'region'})
 data.forEach(r=>row(details,names?.of(r.c)||r.c,r.n))
 body.append(details)
 }
 }catch{if(ticket===version)body.textContent=labels[9]}
 finally{if(ticket===version)button.disabled=false}
}
button.onclick=refresh
new MutationObserver(refresh).observe(panel,{attributes:true,attributeFilter:['hidden']})
refresh()
})()