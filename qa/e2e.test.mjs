import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const env=process.env;
const LIVE_REF='mskzbaqupvodcbgjgayv';
function required(k){const v=env[k];assert(v,'Missing environment variable: '+k);return v}
const staging=required('SP_E2E_STAGING_URL').replace(/\/$/,'');
assert(/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(staging),'Use a separate Supabase staging project URL.');
assert(!staging.includes(LIVE_REF),'Refusing to test production.');
assert.equal(env.SP_E2E_ALLOW_MUTATIONS,'YES_DISPOSABLE','Explicitly authorize mutations on a disposable staging database.');
const key=required('SP_E2E_PUBLISHABLE_KEY');
assert(key.startsWith('sb_publishable_'),'Use only a staging publishable key.');
const credentials={
 owner:{email:required('SP_E2E_OWNER_EMAIL'),password:required('SP_E2E_OWNER_PASSWORD')},
 customer:{email:required('SP_E2E_CUSTOMER_EMAIL'),password:required('SP_E2E_CUSTOMER_PASSWORD')},
 second:{email:required('SP_E2E_SECOND_EMAIL'),password:required('SP_E2E_SECOND_PASSWORD')}
};
assert.equal(new Set(Object.values(credentials).map(x=>x.email.toLowerCase())).size,3,'Use three distinct staging users.');
const rootDirs={customer:resolve(required('SP_E2E_CUSTOMER_DIR')),owner:resolve(required('SP_E2E_OWNER_DIR'))};
const assetPattern=/^\/(?:index\.html|assets\/(?:auth-client|locale|portal|live)\.js|assets\/portal\.css)$/;
async function serve(kind){
 const root=rootDirs[kind];
 const server=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,'http://localhost').pathname;
   const file=path==='/'?'/index.html':path;
   if(!assetPattern.test(file)){res.writeHead(404);res.end();return}
   let body=await readFile(resolve(root,'.'+file),'utf8');
   if(file==='/assets/auth-client.js'){
    body=body.replace(/https:\/\/mskzbaqupvodcbgjgayv\.supabase\.co/g,staging)
      .replace(/sb_publishable_[A-Za-z0-9_-]+/g,key);
    assert(!body.includes(LIVE_REF),'Production project reference remains.');
    assert(body.includes(staging),'Staging replacement failed.');
   }
   res.writeHead(200,{'Content-Type':file.endsWith('.js')?'text/javascript; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'});res.end(body);
  }catch{res.writeHead(500);res.end('Test server could not serve requested asset.')}
 });
 await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok)});
 return {server,url:'http://127.0.0.1:'+server.address().port};
}
async function closeServer(x){if(x)await new Promise(ok=>x.server.close(ok))}
function dayKey(offset){const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const v=k=>+p.find(x=>x.type===k).value;const d=new Date(Date.UTC(v('year'),v('month')-1,v('day')+offset));return d.toISOString().slice(0,10)}
async function open(browser,server,kind){
 const ctx=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:false});
 // Deny all third-party traffic except the existing pinned SDK and explicitly configured staging.
 await ctx.route('**/*',async route=>{const u=new URL(route.request().url());if(u.origin===server.url||u.origin===staging||u.href==='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.89.0')return route.continue();return route.abort()});
 const p=await ctx.newPage();
 const errors=[];p.on('pageerror',e=>errors.push(e.name)); // no raw customer/credential data
 p.on('dialog',d=>d.accept());
 await p.goto(server.url);await p.waitForFunction(()=>typeof spAuth!=='undefined'&&!!spAuth);
 return {ctx,p,errors,kind};
}
async function signIn(p,who){await p.evaluate(async c=>{const {error}=await spAuth.auth.signInWithPassword(c);if(error)throw Error('Staging sign-in failed');await checkAuth()},credentials[who])}
async function visible(p,selector){await p.locator(selector).first().waitFor({state:'visible',timeout:20000})}
async function waitText(p,selector,text){await p.locator(selector).filter({hasText:text}).first().waitFor({state:'visible',timeout:20000})}
async function rpc(p,name,args){return p.evaluate(async ({name,args})=>{const r=await spAuth.rpc(name,args);return {data:r.data,error:r.error?{code:r.error.code,message:r.error.message}:null}},{name,args})}
async function readBooking(p,id){return p.evaluate(async id=>{const r=await spAuth.from('bookings').select('id,status,booking_number').eq('id',id).maybeSingle();if(r.error)throw Error('Booking read failed');return r.data},id)}
async function ownerNav(p,route){await p.locator('[data-nav="'+route+'"]:visible').first().click()}
async function customerNav(p,route){await p.locator('nav [data-go="'+route+'"]:visible').first().click()}
async function newRequest(p,name,offset=1){
 await customerNav(p,'book');
 await p.locator('#garmentCategory').selectOption('0');
 await p.locator('#garment').selectOption({label:'Blouse'});
 await p.locator('#qty').selectOption('1');
 await p.locator('#stepNext').click();
 await visible(p,'#bookingStep2');
 await p.locator('[data-day="'+offset+'"]').click();
 await p.locator('#stepNext').click();await visible(p,'#bookingStep3');
 for(const el of await p.locator('#designInputs select').all()){
  const val=await el.locator('option:not([value=""])').first().evaluate(o=>o.value);
  await el.selectOption(val);
 }
 await p.locator('#measureMode').selectOption('enter');
 await p.locator('#measureInputs [data-label="Chest"]').fill('32.5');
 await p.locator('#stepNext').click();await visible(p,'#bookingStep4');
 await p.locator('#name').fill(name);await p.locator('#phone').fill('9876543210');
 await p.locator('#stepNext').click();await visible(p,'#bookingStep5');
 assert((await p.locator('#reviewDetails').textContent()).includes(name));
 await p.locator('#booking button[type=submit]').click();
 await visible(p,'#detailBody [data-copy-booking]');
 return p.locator('#detailBody [data-copy-booking]').getAttribute('data-copy-booking');
}
async function openOwnerOrder(p,id){await ownerNav(p,'requests');await p.locator('button[data-act="detail"][data-id="'+id+'"]').first().click();await visible(p,'#approve')}

test('disposable staging: authenticated customer/owner booking lifecycle, RLS and duplicate protection',{timeout:180000},async()=>{
 let cServer,oServer,browser;const sessions=[];
 try{
  cServer=await serve('customer');oServer=await serve('owner');browser=await chromium.launch();
  const owner=await open(browser,oServer,'owner'),customer=await open(browser,cServer,'customer'),second=await open(browser,cServer,'customer'),denied=await open(browser,oServer,'owner');sessions.push(owner,customer,second,denied);
  await signIn(owner.p,'owner');await visible(owner.p,'#app');
  await signIn(denied.p,'customer');await waitText(denied.p,'#authStatus','Owner access has not been granted');assert.equal(await denied.p.locator('#app').isVisible(),false);
  await signIn(customer.p,'customer');await visible(customer.p,'#googleLogout');
  await signIn(second.p,'second');await visible(second.p,'#googleLogout');

  // Owner configures tomorrow, not an arbitrary production date.
  await ownerNav(owner.p,'slots');
  await owner.p.locator('[data-act="slot-date"][data-id="'+dayKey(1)+'"]').click();
  const row=owner.p.locator('form[data-week-date="'+dayKey(1)+'"]');
  // U01–U10: actual touch-size buttons, unsaved previews and batch save.
  await row.locator('[name=capacity]').fill('7');
  await row.locator('[name=openDay]').check();
  await row.locator('[data-step="1"]').click();
  assert.equal(await row.locator('[name=capacity]').inputValue(),'8');
  await row.locator('[data-step="-1"]').click();
  assert.equal(await row.locator('[name=capacity]').inputValue(),'7');
  await row.locator('[data-act="discard-day"]').click();
  assert(await row.locator('button[type=submit]').isDisabled());
  await row.locator('[name=capacity]').fill('10');
  await row.locator('[name=openDay]').check();
  await owner.p.locator('[data-act="slot-date"][data-id="'+dayKey(2)+'"]').click();
  const another=owner.p.locator('form[data-week-date="'+dayKey(2)+'"]');
  await another.locator('[name=capacity]').fill('6');
  await another.locator('[name=openDay]').check();
  assert(await owner.p.locator('[data-act="save-all"]').isEnabled());
  await owner.p.locator('[data-act="save-all"]').click();
  await owner.p.waitForFunction(()=>!working);
  assert(await another.locator('button[type=submit]').isDisabled());
  const savedCapacity=await rpc(owner.p,'sp_availability',{});
  assert(!savedCapacity.error);
  assert.equal(savedCapacity.data.slots.find(x=>x.date===dayKey(1)).capacity,10);
  assert.equal(savedCapacity.data.slots.find(x=>x.date===dayKey(2)).capacity,6);
  await owner.p.locator('#weekJump').fill(dayKey(29));
  await visible(owner.p,'form[data-week-date="'+dayKey(29)+'"]');
  await owner.p.locator('[data-act="week-today"]').click();
  await visible(owner.p,'form[data-week-date="'+dayKey(0)+'"]');
  if(!(await owner.p.locator('#open').isChecked())){await owner.p.locator('#open').check();await owner.p.waitForFunction(()=>!working)}
  const avail=await rpc(owner.p,'sp_availability',{});assert(!avail.error&&avail.data.open===true);
  await customer.p.locator('#retryAvailability').count();await customer.p.evaluate(()=>loadAvailability(true));

  const tag='QA '+Date.now();
  // U11–U19: real owner walk-in controls, no mandatory design selections.
  await ownerNav(owner.p,'overview');
  await owner.p.locator('[data-act="new"]').first().click();
  await visible(owner.p,'#manual');
  await owner.p.locator('#newPhone').fill('123');
  await waitText(owner.p,'#phoneError','Enter a valid');
  await owner.p.locator('#newPhone').fill('');
  await owner.p.locator('#newName').fill(tag+' Walk-in');
  await owner.p.locator('#category').selectOption({label:'Blouses'});
  await owner.p.locator('#garment').selectOption({label:'Blouse'});
  await owner.p.locator('#designNote').fill('Keep this design note');
  await owner.p.locator('#method').selectOption('Enter now');
  await owner.p.locator('#measureList [data-label="Chest"]').fill('32.5');
  // Confirm measurement reset using the shared dialog.
  await owner.p.locator('#garment').selectOption({label:'Pattern blouse'});
  await owner.p.locator('#confirmYes').click();
  assert.equal(await owner.p.locator('#designNote').inputValue(),'Keep this design note');
  assert.equal(await owner.p.locator('#method').inputValue(),'At drop-off');
  await owner.p.locator('#garment').selectOption({label:'Blouse'});
  const manualDate=owner.p.locator('[data-act="manual-date"][data-id="'+dayKey(2)+'"]');
  assert(await manualDate.isEnabled());
  await manualDate.click();
  assert.equal(await owner.p.locator('#drop').inputValue(),dayKey(2));
  await owner.p.locator('#manualSubmit').click();
  await visible(owner.p,'#manualReview');
  assert((await owner.p.locator('#manualReviewDetails').textContent()).includes('Keep this design note'));
  await owner.p.locator('#newNote').fill('Review must update');
  assert(!(await owner.p.locator('#manualReview').isVisible()));
  await owner.p.locator('#manualSubmit').click();
  await visible(owner.p,'#manualReview');
  await owner.p.locator('#manualSubmit').click();
  await visible(owner.p,'#approve');
  const id=await newRequest(customer.p,tag);
  assert(id);
  assert.equal((await readBooking(customer.p,id)).status,'requested');
  assert.equal(await readBooking(second.p,id),null,'Other customer must not see this booking.');
  const deniedCancel=await rpc(second.p,'sp_booking_action',{p_action:'customer_cancel',p:{id}});assert(deniedCancel.error,'Cross-customer cancellation must fail.');
  const deniedSettings=await rpc(second.p,'sp_booking_action',{p_action:'settings',p:{open:false}});assert(deniedSettings.error,'Customer must not change owner settings.');

  await owner.p.locator('#refreshLiveData').evaluate(el=>el.click());await owner.p.waitForFunction(()=>document.querySelector('#refreshStatus')?.textContent!=='Refreshing workspace…');
  await openOwnerOrder(owner.p,id);
  await owner.p.locator('#due').fill(dayKey(3));await owner.p.locator('#approve button[type=submit]').click();await owner.p.locator('#confirm button[value=yes]').click();
  await visible(owner.p,'#progress');assert.equal((await readBooking(owner.p,id)).status,'confirmed');
  await owner.p.locator('#bookingMeasure input[name=Chest]').fill('0');
  await owner.p.locator('#bookingMeasure button[type=submit]').click();assert.equal(await owner.p.locator('#bookingMeasure input[name=Chest]').getAttribute('aria-invalid'),'true');
  await owner.p.locator('#bookingMeasure input[name=Chest]').fill('32.5');
  await owner.p.locator('#bookingMeasure button[type=submit]').click();await owner.p.waitForFunction(()=>!working);
  await waitText(owner.p,'#orderActivity','Booking confirmed');
  // U20: editing the pickup date cannot silently advance status.
  await owner.p.locator('#due').fill(dayKey(4));
  await owner.p.locator('[data-act=advance]').click();
  await waitText(owner.p,'#pickupWarning','Save the changed pickup date');
  assert.equal((await readBooking(owner.p,id)).status,'confirmed');
  await owner.p.locator('#progress button[type=submit]').click();
  await owner.p.waitForFunction(()=>!working);
  assert.equal(await owner.p.locator('#due').inputValue(),dayKey(4));
  await customer.p.evaluate(()=>loadOrders(authUser.id));assert.equal((await readBooking(customer.p,id)).status,'confirmed');
  for(const state of ['stitching','ready','delivered']){
   await owner.p.locator('[data-act=advance]').click();
   await visible(owner.p,'#confirm');assert.equal((await readBooking(owner.p,id)).status,({stitching:'confirmed',ready:'stitching',delivered:'ready'})[state]);
   await owner.p.locator('#confirm button[value=yes]').click();await owner.p.waitForFunction(()=>!working);assert.equal((await readBooking(owner.p,id)).status,state);
  }

  // U25: audited, one-step correction of a delivered order.
  await owner.p.locator('.correction-box summary').click();
  await owner.p.locator('#correctionReason').fill('QA accidental delivery status');
  await owner.p.locator('#statusCorrection button[type=submit]').click();
  await owner.p.locator('#confirm button[value=yes]').click();
  await owner.p.waitForFunction(()=>!working);
  assert.equal((await readBooking(owner.p,id)).status,'ready');
  await waitText(owner.p,'#orderActivity','QA accidental delivery status');
  const reasonDenied=await rpc(second.p,'sp_owner_correction_reasons',{p_id:id});assert(reasonDenied.error);
  await owner.p.locator('[data-act=advance]').click();await owner.p.locator('#confirm button[value=yes]').click();await owner.p.waitForFunction(()=>!working);
  assert.equal((await readBooking(owner.p,id)).status,'delivered');
  await customer.p.evaluate(()=>loadAvailability(true));const cancelId=await newRequest(customer.p,tag+' Cancel');
  await customer.p.locator('[data-cancel="'+cancelId+'"]').click();await customer.p.waitForFunction(()=>!busy);
  assert.equal((await readBooking(customer.p,cancelId)).status,'cancelled');

  // Real database idempotency check: one actor, one UUID, same payload twice.
  const requestKey=await customer.p.evaluate(()=>crypto.randomUUID());
  const service=await customer.p.evaluate(()=>services.find(s=>s.name==='Blouse').id);
  const payload={service_id:service,name:tag+' Retry',phone:'9876543210',quantity:1,date:dayKey(1),design:{version:1,selections:[],instructions:'QA',summary:'QA'},measurement_mode:'visit',measurements:{},notes:'QA staging only',language:'English'};
  const args={p_action:'request',p:payload,p_key:requestKey};
  const [first,again]=await Promise.all([rpc(customer.p,'sp_create_booking_once',args),rpc(customer.p,'sp_create_booking_once',args)]);
  assert(!first.error&&!again.error);assert.equal(first.data.id,again.data.id);
  const clash=await rpc(customer.p,'sp_create_booking_once',{...args,p:{...payload,quantity:2}});assert(clash.error);
  const foreignReceipt=await rpc(second.p,'sp_booking_receipt',{p_key:requestKey});assert(!foreignReceipt.data?.id);
  await customer.p.locator('#googleLogout').click();await visible(customer.p,'#googleLogin');assert.equal(await customer.p.locator('#detailBody').textContent(),'');
  for(const s of sessions)assert.equal(s.errors.length,0,'Uncaught browser error in '+s.kind);
 }finally{for(const s of sessions)await s.ctx.close();if(browser)await browser.close();await closeServer(cServer);await closeServer(oServer)}
});
