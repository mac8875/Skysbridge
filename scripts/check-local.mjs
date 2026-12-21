import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
for(const suffix of ['','-de','-es','-fr','-pt']){
  const t=await browser.newPage({viewport:{width:390,height:850}});
  t.on('pageerror',e=>console.log(suffix,e.message.slice(0,150)));
  const host='http://localhost:8123/';
  const blocked=[];
  await t.route('**/*',r=>r.request().url().startsWith(host)?r.continue():(blocked.push(r.request().url()),r.abort()));
  await t.goto(host+'index'+suffix+'.html',{waitUntil:'domcontentloaded'});
  await t.waitForFunction(()=>document.querySelectorAll('.open-room').length===3,null,{timeout:8000});
  assert.equal(await t.locator('#sb-launch,.sb-psych-wrap,#sb-inbox,#sb-request,.sb-reply-preview').count(),0);
  assert.equal(await t.locator('a[href*="psychological-support"],a[href*="sousan"]').count(),0);
  await t.evaluate(()=>document.querySelector('.open-room').click());
  await t.waitForFunction(()=>!document.querySelector('#roomView').hidden,null,{timeout:5000});
  const marker='Fictional peer-room test '+(suffix||'en');
  await t.evaluate(value=>{
    document.querySelector('#postBody').value=value;
    document.querySelector('#postForm').requestSubmit();
  },marker);
  await t.waitForFunction(value=>[...document.querySelectorAll('#postList .post-card')].some(p=>p.textContent.includes(value)),marker,{timeout:5000});
  assert.equal(await t.locator('#postBody').inputValue(),'');
  assert(await t.evaluate(async()=>{
    const db=window.supabase.createClient();
    const {data:stars}=await db.from('memorials').select();
    const args={p_memorial_id:stars[0].id,p_title_key:'father'};
    const lit=await db.rpc('light_family_star_candle_v2',args);
    const off=await db.rpc('extinguish_family_star_candle_v2',args);
    const disabled=await db.rpc('sb_room_support',{action_name:'publish_email_v1'});
    return stars.length===13&&lit.data.candles.length===1&&off.data.candles.length===0&&!!disabled.error;
  }));
  await t.evaluate(()=>document.querySelector('#closeRoom').click());
  await t.evaluate(()=>document.querySelectorAll('.open-room')[1].click());
  await t.waitForFunction(()=>!document.querySelector('#roomView').hidden&&!document.querySelector('#postList .post-card'),null,{timeout:5000});
  assert(!((await t.locator('#postList').innerText()).includes(marker)));
  console.log(suffix||'en','peer post, room isolation, candle and disabled professional RPC passed; external requests blocked:',blocked.length);
  await t.close();
}
}finally{await browser.close()}
