// @ts-nocheck
const env=k=>Deno.env.get(k);
const sender='together@skysbridge.org';
async function deliver(job){
 const tenant=env('M365_TENANT_ID'),client=env('M365_CLIENT_ID'),secret=env('M365_CLIENT_SECRET');
 if(!tenant||!client||!secret)return 'config';
 const auth=await fetch('https://login.microsoftonline.com/'+encodeURIComponent(tenant)+'/oauth2/v2.0/token',{method:'POST',body:new URLSearchParams({client_id:client,client_secret:secret,scope:'https://graph.microsoft.com/.default',grant_type:'client_credentials'}),signal:AbortSignal.timeout(9000)});
 if(!auth.ok)return 'auth';
 const {access_token}=await auth.json();
 if(!access_token)return 'auth';
 if(job.probe){
 const raw=access_token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
 return JSON.parse(atob(raw)).roles?.includes('Mail.Send')?'ready':'auth';
 }
 const message={subject:'Sky’s Bridge | Private reply requested',body:{contentType:'Text',content:['A member has requested a personal reply from you.','Room: '+job.room,'Member email: '+job.email,'','Message:',job.body].join('\n')},toRecipients:[{emailAddress:{address:job.recipient}}],replyTo:[{emailAddress:{address:job.email}}]};
 const result=await fetch('https://graph.microsoft.com/v1.0/users/'+encodeURIComponent(sender)+'/sendMail',{method:'POST',headers:{Authorization:'Bearer '+access_token,'Content-Type':'application/json'},body:JSON.stringify({message,saveToSentItems:false}),signal:AbortSignal.timeout(12000)});
 return result.status===202?'accepted':'rejected';
}
Deno.serve(async req=>{
 if(req.method!=='POST')return new Response(null,{status:405});
 try{
 const {ticket}=await req.json();
 if(typeof ticket!=='string'||!/^[a-f0-9-]{36}$/.test(ticket))return new Response(null,{status:403});
 const key=env('SUPABASE_SERVICE_ROLE_KEY');
 const rpc=async outcome=>{
 const r=await fetch(env('SUPABASE_URL')+'/rest/v1/rpc/sb_delivery',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({ticket,outcome})});
 if(!r.ok)throw Error();
 return r.json();
 };
 const job=await rpc(null);
 if(!job)return new Response(null,{status:403});
 const outcome=await deliver(job).catch(()=>'unknown');
 await rpc(outcome);
 return new Response(null,{status:204});
 }catch{return new Response(null,{status:503})}
});