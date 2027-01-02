import {createClient} from '@supabase/supabase-js'
export default async function(request,context){
 const done=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}})
 if(request.method!=='POST'||request.headers.get('origin')!==new URL(request.url).origin)return done(403)
 const p=request.headers.get('x-page'),s=request.headers.get('x-source')
 if(!['Home','Light','Candle','Info'].includes(p)||!['Google','Instagram','Other','Internal','Unknown'].includes(s))return done(400)
 const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}})
 const auth=request.headers.get('authorization')
 if(auth){
 const {data,error}=await db.auth.getUser(auth.replace(/^Bearer /,''))
 if(error||!data.user)return done(401)
 const profile=await db.from('profiles').select('is_admin').eq('id',data.user.id).single()
 if(profile.error||!profile.data)return done(403)
 if(profile.data.is_admin)return done(202)
 }
 const geo=context.geo||{}
 const {error}=await db.rpc('record_web_count',{c:geo.country?.code||'ZZ',r:geo.subdivision?.name||'',p,s})
 return done(error?503:204)
}