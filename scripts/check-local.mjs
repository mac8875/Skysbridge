import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
for(const suffix of ['','-de','-es','-fr','-pt']){
const t=await browser.newPage({viewport:{width:390,height:850}});
t.on('pageerror',e=>console.log(suffix,e.message.slice(0,150)));
const host='http://localhost:8123/';
await t.route('**/*',r=>r.request().url().startsWith(host)?r.continue():r.abort());
await t.goto(host+'index'+suffix+'.html',{waitUntil:'domcontentloaded'});
await t.waitForFunction(()=>document.querySelectorAll('.open-room').length===3,null,{timeout:8000});
await t.evaluate(()=>document.querySelector('.open-room').click());
await t.waitForFunction(()=>!document.querySelector('#roomView').hidden && !document.querySelector('#sb-request').disabled,null,{timeout:5000});
const messages=await t.evaluate(()=>[false,true].map(v=>{
 const body=document.querySelector('#postBody'),opt=document.querySelector('#sb-request');
 body.value='Fictional demo';opt.checked=v;
 document.querySelector('#postForm').requestSubmit();
 if(body.value||opt.checked)throw Error('form was not reset');
 return document.querySelector('#postStatus').textContent;
}));
console.log(suffix,messages);
assert(messages[0]&&messages[1]&&messages[0]!==messages[1]);
assert(await t.evaluate(async()=>{
 const db=window.supabase.createClient();
 const {data:stars}=await db.from('memorials').select();
 const args={p_memorial_id:stars[0].id,p_title_key:'father'};
 const lit=await db.rpc('light_family_star_candle_v2',args);
 const off=await db.rpc('extinguish_family_star_candle_v2',args);
 return stars.length===13&&lit.data.candles.length===1&&off.data.candles.length===0;
}));
await t.close();
}
}finally{await browser.close()}
