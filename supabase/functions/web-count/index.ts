import {createClient} from 'npm:@supabase/supabase-js@2'
Deno.serve(async(request:Request)=>{
 const origin=request.headers.get('origin')||''
 if(!['https://skysbridge.org','https://www.skysbridge.org'].includes(origin))return new Response(null,{status:403})
 const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization,x-page,x-source','Access-Control-Allow-Methods':'POST,OPTIONS','Vary':'Origin'}
 if(request.method==='OPTIONS')return new Response(null,{headers:cors})
 const done=(status:number)=>new Response(null,{status,headers:{...cors,'Cache-Control':'no-store'}})
 if(request.method!=='POST')return done(403)
 const p=request.headers.get('x-page'),s=request.headers.get('x-source')
 if(!p||!s||!['Home','Light','Candle','Info'].includes(p)||!['Google','Instagram','Other','Internal','Unknown'].includes(s))return done(400)
 const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}})
 const auth=request.headers.get('authorization')
 if(auth){
 const {data,error}=await db.auth.getUser(auth.replace(/^Bearer /,''))
 if(error||!data.user)return done(401)
 const profile=await db.from('profiles').select('is_admin').eq('id',data.user.id).single()
 if(profile.error||!profile.data)return done(403)
 if(profile.data.is_admin)return done(202)
 }
 const country=request.headers.get('cf-ipcountry')||''
 const {error}=await db.rpc('record_web_count',{c:/^[A-Z]{2}$/.test(country)?country:'ZZ',r:'',p,s})
 return done(error?503:204)
})