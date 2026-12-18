/* Preview-only, no network or persistence. Never load from the production index. */
let authUser={id:'synthetic-motion-demo'},working=false,services=[];
function normalizePhone(value){return String(value||'').replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'')}
function googleSignOut(){location.href='./'}
function saveCapacityRows(){tell('Demo only — no live capacity changed.')}
function action(name,p,after){if(name==='approve'){const o=ord(p.id);if(o){o.s=1;go('orders',o.id);tell('Sample booking approved.')}}else if(name==='settings'){open=!!p.open;render();tell('Sample availability updated.')}else tell('Demo only — no live changes.')}
function loadCloud(){return Promise.resolve(false)}
// Block bulk mutations and submit actions before any business code can run.
document.addEventListener('click',ev=>{const b=ev.target.closest('button');if(b&&['bulk-open','bulk-close','save-all','export'].includes(b.dataset.act)){ev.stopImmediatePropagation();ev.preventDefault();tell('Demo only — no live changes.')}},true);
document.addEventListener('submit',ev=>{if(ev.target.closest('dialog'))return;ev.preventDefault();ev.stopImmediatePropagation();if(ev.target.id==='approve'){const o=ord(active);if(o)confirmAction('Approve sample request?',()=>action('approve',{id:o.id}),'This changes only the sample data in this browser.')}else if(ev.target.matches('form[data-week-date]')){const p=weeklyPayload(ev.target);if(!p){tell('Check the sample capacity.');return}const d=slot(selected),v=slotDraft(d);d.cap=p.capacity;d.closed=p.closed;weeklyDrafts.delete(selected);render();tell('Sample capacity saved.')}else tell('Demo only — no live changes.');},true);
services=[{id:'s1',category:'Blouses',name:'Pattern blouse',requires_measurements:true},{id:'s2',category:'Dresses / Kurthi',name:'Kurthi',requires_measurements:true}];applyCatalogue(services);
open=true;logged=true;
slots.forEach((x,i)=>{x.cap=i===0?12:5+(i%3);x.reserved=i===0?8:i%4;x.closed=i===4});
customers.push({id:'c1',name:'Sample customer A',phone:'',kind:'walk-in',m:{},note:''},{id:'c2',name:'Sample customer B',phone:'',kind:'walk-in',m:{},note:''});
const fixture={c:'c1',g:'Pattern blouse',q:2,drop:day(0),due:'',phone:'',m:{},note:'',design:'',serviceId:'s1',created:day(0)};
orders.push({...fixture,id:'demo1',number:101,s:0},{...fixture,id:'demo2',number:102,s:2,c:'c2',g:'Kurthi'},{...fixture,id:'demo3',number:103,s:3,c:'c2'});
$('login').hidden=true;$('app').hidden=false;$('syncBar').hidden=false;$('syncLabel').textContent='Interactive demo · sample data only';$('syncTime').hidden=true;
$('app').querySelector('.top button[data-act=logout]').textContent='Exit demo';history.replaceState({sp:true,r:'overview',id:null},'','#overview');render();
