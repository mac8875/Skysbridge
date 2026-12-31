import {createHash,timingSafeEqual} from 'node:crypto'
const end=1798715640000
export const config={path:["/","/test","/skys-light","/skys-light.html","/index","/index.html","/index-de","/index-de.html","/index-fr","/index-fr.html","/index-pt","/index-pt.html","/index-es","/index-es.html"]}
export default async req=>{
const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Robots-Tag':'noindex, noarchive','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'}
const send=(body,status=200)=>new Response(body,{status,headers})
const remaining=Math.floor((end-Date.now())/1000)
if(remaining<=0)return send('Test beendet.',410)
const post=req.method==='POST'
const key=post?new URLSearchParams(await req.text()).get('key'):req.headers.get('cookie')?.match(/(?:^|; *)__Host-qa=([\w-]+)/)?.[1]
if(!key||!timingSafeEqual(createHash('sha256').update(key).digest(),Buffer.from('dc0e90a7431161a02bf6fa2fd3bc678daf83455633ca9bee5748190cb6dd629e','hex')))return send(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{background:#09182e;color:#ffe4ab;text-align:center;margin:22vh auto;font:20px Georgia}input,button{padding:12px;border-radius:18px;font-size:16px;max-width:80%}</style><h1>Sky’s Light</h1><form method=post action=/test><label>Testcode<br><br><input type=password name=key required autocomplete=off></label><p><button>Test öffnen</button></form>`,401)
if(post){headers['Set-Cookie']='__Host-qa='+key+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age='+remaining;headers.Location='/index-de.html#memorialGrid';return send('',303)}
let name=new URL(req.url).pathname.slice(1).replace(/\.html$/,'')
if(!Object.hasOwn(pages,name))name='skys-light'
return send(pages[name].replace(/<meta/i,'<script>let qaDeadline=performance.now()+'+remaining+'000;function qaClose(){if(performance.now()>=qaDeadline||Date.now()>='+end+'){sessionStorage.clear();localStorage.clear();location.replace("/test")}}setInterval(qaClose,500);addEventListener("pageshow",qaClose)</script><meta'))
}
