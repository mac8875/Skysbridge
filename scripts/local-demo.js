(()=>{
if(window.__sbDemo)return;
window.__sbDemo=true;
const lang=(document.documentElement.lang||'en').slice(0,2);
const [notice,done,reply,newRoom,father]=({
de:['TEST · Nur fiktive Daten · Kein Versand','Nur lokal simuliert','Antwort simuliert · Keine E-Mail versandt','Neu Trauernde','Väterraum'],
fr:['TEST · Données fictives · Aucun envoi','Simulation locale','Réponse simulée · Aucun e-mail envoyé','Deuil récent','Espace des pères'],
es:['TEST · Datos ficticios · Sin envío','Simulación local','Respuesta simulada · Sin correo','Duelo reciente','Espacio de padres'],
pt:['TESTE · Dados fictícios · Sem envio','Simulação local','Resposta simulada · Sem e-mail','Luto recente','Espaço dos pais']
})[lang]||['TEST · Fictional data only · Nothing sent','Local simulation only','Reply simulated · No email sent','Newly bereaved','Father Space'];
const uuid=i=>'afffffff-0000-4000-8000-'+String(i).padStart(12,'0');
const user={id:uuid(1),email:'demo@example.invalid',user_metadata:{display_name:'Demo'}};
const profile={...user,display_name:'Demo',is_admin:false,email_language:lang};
const session={user};
const ok=data=>({data,error:null});
const deny=()=>({error:{message:notice},data:null});
const rooms=['remembering-together','newly-bereaved','fathers-space'].map((slug,i)=>({slug,id:uuid(i+50),name:['Grieving Together',newRoom,father][i],description:notice,is_active:true}));
const tables={profiles:[profile],support_groups:rooms,group_members:rooms.map(r=>({user_id:user.id,group_id:r.id,status:'approved',role:'member'})),group_posts:[],star_family_candles:[],memorials:Array.from({length:13},(_,i)=>({id:uuid(20+i),user_id:uuid(1+i),child_name:'Demo '+(i+1),approved:true,archived:false,public_requested:true,public_name_confirmed:true,hidden_from_wall:false,status:'approved',star_style:'radiant',rejection_reason:null,created_at:new Date(1760000000000-i*86400000).toISOString()}))};
function from(name){
let rows=tables[name]||[],single=false,failed=false;
const q=new Proxy({}, {get(_,key){
if(key==='then')return (resolve,reject)=>Promise.resolve(failed?deny():ok(single?rows[0]||null:rows)).then(resolve,reject);
return (a,b,c)=>{
switch(key){
case 'select':case 'order':case 'abortSignal':break;
case 'maybeSingle':case 'single':single=true;break;
case 'eq':case 'is':rows=rows.filter(r=>r[a]===b);break;
case 'neq':rows=rows.filter(r=>r[a]!==b);break;
case 'not':rows=rows.filter(r=>r[a]!==c);break;
case 'in':rows=rows.filter(r=>b.includes(r[a]));break;
case 'limit':rows=rows.slice(0,a);break;
case 'range':rows=rows.slice(a,b+1);break;
case 'insert':case 'upsert':
if(name==='star_family_candles'){rows=([a].flat());tables[name]=rows;}else failed=true;break;
default:failed=true;
}
return q;
};
}});
return q;
}
const auth=new Proxy({getUser:async()=>ok({user}),getSession:async()=>ok({session}),onAuthStateChange(cb){queueMicrotask(()=>cb('INITIAL_SESSION',session));return {data:{subscription:{unsubscribe(){}}}};}},{get:(o,k)=>o[k]||deny});
let mine=null;
const db={auth,from,rpc:async(name,args)=>{
if(name==='public_star_candle_lights_v2')return ok({lights:0});
if(['family_star_candles_v2','light_family_star_candle_v2','set_family_star_candle_public_v2','extinguish_family_star_candle_v2'].includes(name)){
 if(args.p_memorial_id!==uuid(20))return ok({api:2,access:false});
 if(name==='light_family_star_candle_v2')mine={shared:true,public:!!args.p_share_publicly,title:args.p_title,title_key:args.p_title_key,at:Date.now()};
 if(mine&&Date.now()-mine.at>=86400000)mine=null;
 if(name==='set_family_star_candle_public_v2'&&mine)mine.public=!!args.p_share_publicly;
 if(name==='extinguish_family_star_candle_v2')mine=null;
 return ok({api:2,access:true,is_owner:true,mine,candles:mine?[{mine:true,label:mine.title,label_key:mine.title_key,burn:Math.floor((Date.now()-mine.at)/10800000)}]:[]});
}
if(name==='sb_auto_rooms')return ok(rooms.map(r=>r.id));
if(name==='sb_room_support'&&args?.action_name==='email_state_v1')return ok({available:true,inbox:false});
if(name==='sb_room_support'&&args?.action_name==='mine')return ok([]);
return deny();
},channel:()=>({on(){return this},subscribe(){return this},unsubscribe(){}}),removeChannel(){},storage:{from:()=>({upload:deny,download:deny})}};
window.supabase={createClient:()=>db};
window.addEventListener('submit',e=>{
e.preventDefault();e.stopImmediatePropagation();
if(e.target.id!=='postForm'){alert(notice);return;}
const box=document.querySelector('#sb-request'),status=document.querySelector('#postStatus');
status.hidden=false;status.textContent=box.checked?reply:done;
document.querySelector('#postBody').value='';box.checked=false;
},true);
window.addEventListener('click',e=>{
const link=e.target.closest('a[href]');
if((link&&new URL(link.href,location.href).origin!==location.origin)||e.target.closest('input[type=file]')){
e.preventDefault();e.stopImmediatePropagation();alert(notice);}
},true);
window.open=()=>null;
document.addEventListener('DOMContentLoaded',()=>{
const b=document.createElement('div');b.textContent=notice;
b.style.cssText='position:fixed;top:env(safe-area-inset-top,0);left:50%;transform:translateX(-50%);font:11px sans-serif;color:#ffe7ac;background:#102638;padding:3px 8px;white-space:nowrap;border-radius:9px;z-index:2147483647;pointer-events:none';
document.body.append(b);
for(const el of document.querySelectorAll('#sb-reply-info,.sb-room-audience'))el.textContent=notice;
for(const el of document.querySelectorAll('input[type=file],input[type=email],input[type=password]'))el.disabled=true;
});
})();