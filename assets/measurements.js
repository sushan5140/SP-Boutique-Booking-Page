// Independent, account-scoped measurements; no booking needed.
let savedMeasures=[],measureUid=null,measureLoaded=false,measureBusy=false,measureSeq=0,measureSelection=new Set(),measureFieldsFor='';
const measureForm=$('measurementForm'),measureService=$('measurementService'),measureFields=$('measurementFields'),measureMsg=$('measurementStatus');
function measurementKeys(service){
 if(!service?.requires_measurements)return [];
 if(/alteration|restyling|repairs/i.test(service.name))return ['Relevant length','Relevant circumference'];
 if(service.category==='Blouses')return ['Chest','Waist','Shoulder','Blouse length','Front neck depth','Back neck depth','Sleeve length','Armhole'];
 if(['Dresses / Kurthi','Half Saree'].includes(service.category))return ['Chest','Waist','Hip','Shoulder','Garment length','Sleeve length','Bottom length'];
 return [];
}
function measureBounds(k){return /neck depth/i.test(k)?[.25,40]:/shoulder|armhole/i.test(k)?[.5,60]:/chest|waist|hip|circumference/i.test(k)?[1,120]:[.25,120]}
function serviceForMeasure(id){return services.find(s=>s.id===id)}
function rowForMeasure(id){return measureUid===authUser?.id?savedMeasures.find(x=>x.service_id===id):null}
function currentMeasurementValues(){return Object.fromEntries([...measureFields.querySelectorAll('input')].filter(x=>x.value!=='').map(x=>[x.dataset.measureKey,x.value]))}
function renderMeasureEditor(force=false,keep=false){
 const old=measureService.value,prior=keep?currentMeasurementValues():null;
 const choices=services.filter(s=>measurementKeys(s).length);
 measureService.replaceChildren(new Option(tr('Choose a garment'),''));
 for(const g of garmentGroups){const list=choices.filter(s=>s.category===g.label);if(!list.length)continue;const group=document.createElement('optgroup');group.label=tr(g.label);for(const s of list)group.append(new Option(tr(s.name),s.id));measureService.append(group)}
 measureService.value=old;
 if(force||measureFieldsFor!==measureService.value){
  const s=serviceForMeasure(measureService.value),stored=rowForMeasure(s?.id)?.measurements||{},values=prior||stored;
  measureFields.innerHTML=measurementKeys(s).map((k,i)=>{const [min,max]=measureBounds(k);return '<div class="field"><label for="measureInput'+i+'">'+esc(tr(k))+'</label><input id="measureInput'+i+'" type="number" inputmode="decimal" step="any" min="'+min+'" max="'+max+'" data-measure-key="'+esc(k)+'" value="'+esc(values[k]??'')+'" placeholder="'+esc(tr('Optional'))+'"></div>'}).join('');
  measureFieldsFor=measureService.value;
 }
 measureService.disabled=measureBusy||!choices.length;
 $('saveMeasurements').disabled=measureBusy||!measureService.value||!authReady||!!authUser&&!measureLoaded;
}
function renderSavedMeasures(){
 const rows=measureUid===authUser?.id?savedMeasures:[];
 $('savedMeasurementList').innerHTML=rows.length?rows.map(r=>'<article class="panel"><h3>'+esc(tr(serviceForMeasure(r.service_id)?.name||r.service_id))+'</h3><p class="muted">'+esc(tr(r.verified?'Verified':'Customer entered'))+'</p><dl class="info-list">'+Object.entries(r.measurements||{}).map(([k,v])=>'<div><dt>'+esc(tr(k))+'</dt><dd>'+esc(v)+'″</dd></div>').join('')+'</dl><button type="button" class="secondary" data-edit-measure="'+esc(r.service_id)+'">'+esc(tr('Edit'))+'</button></article>').join(''):'<div class="panel empty">'+esc(tr('No measurements saved yet.'))+'</div>';
}
function resetSavedMeasures(){measureSeq++;savedMeasures=[];measureUid=null;measureLoaded=false;measureSelection.clear();measureService.value='';measureFieldsFor='';measureFields.replaceChildren();measureMsg.textContent='';renderSavedMeasures();renderBookingMeasurements()}
async function loadSavedMeasures(uid,force=false){
 if(!uid)return;
 if(measureUid===uid&&measureLoaded&&!force)return;
 if(measureUid!==uid){savedMeasures=[];measureSelection.clear();measureUid=uid;measureLoaded=false;renderSavedMeasures()}
 const seq=++measureSeq;
 try{const rows=await checked(spAuth.from('measurement_profiles').select('service_id,measurements,verified,updated_at').eq('customer_id',uid));if(seq!==measureSeq||authUser?.id!==uid)return;savedMeasures=rows||[];measureLoaded=true;renderSavedMeasures();renderMeasureEditor(!measureBusy);renderBookingMeasurements()}catch{if(seq===measureSeq&&authUser?.id===uid){measureLoaded=false;measureMsg.textContent=tr('Could not load saved measurements. Try again.');renderMeasureEditor()}}
}
function openMeasurementPage(){renderMeasureEditor();renderSavedMeasures();if(authUser)loadSavedMeasures(authUser.id)}
measureService.addEventListener('change',()=>{measureMsg.textContent='';renderMeasureEditor(true)});
$('savedMeasurementList').addEventListener('click',e=>{const b=e.target.closest('[data-edit-measure]');if(!b)return;measureService.value=b.dataset.editMeasure;renderMeasureEditor(true);measureService.focus()});
measureForm.addEventListener('submit',async e=>{
 e.preventDefault();if(measureBusy||!authReady||!measureForm.reportValidity())return;
 const serviceId=measureService.value,s=serviceForMeasure(serviceId),values=currentMeasurementValues(),m={};
 if(!measurementKeys(s).length)return;
 for(const k of measurementKeys(s)){if(values[k]===undefined)continue;const value=Number(values[k]),[min,max]=measureBounds(k);if(!Number.isFinite(value)||value<min||value>max)return;m[k]=value}
 if(!Object.keys(m).length){measureMsg.textContent=tr('Enter at least one measurement.');return}
 const originalUid=authUser?.id;measureBusy=true;renderMeasureEditor();measureMsg.textContent='';
 try{
  if(!authUser)await ensureGuestSession();
  const uid=authUser?.id;if(!uid||originalUid&&uid!==originalUid)throw Error('Account changed');
  const existing=await checked(spAuth.from('measurement_profiles').select('id').eq('customer_id',uid).eq('service_id',serviceId).maybeSingle());
  if(authUser?.id!==uid)throw Error('Account changed');
  const v={measurements:m,verified:false,updated_at:new Date().toISOString()};
  const write=existing?spAuth.from('measurement_profiles').update(v).eq('customer_id',uid).eq('service_id',serviceId):spAuth.from('measurement_profiles').insert({customer_id:uid,service_id:serviceId,...v});
  await checked(write.select('service_id').single());
  if(authUser?.id!==uid)return;
  await loadSavedMeasures(uid,true);measureMsg.textContent=tr('Measurements saved.');toast('Measurements saved.');
 }catch{measureMsg.textContent=tr('Could not save measurements. Try again.')}finally{measureBusy=false;renderMeasureEditor()}
});
function renderBookingMeasurements(){
 const root=$('bookingMeasurements');if(!root)return;
 const active=cart.filter(x=>x.quantity===1&&rowForMeasure(x.serviceId)&&Object.keys(rowForMeasure(x.serviceId).measurements||{}).length);
 const eligible=new Set(active.map(x=>x.serviceId));for(const id of measureSelection)if(!eligible.has(id))measureSelection.delete(id);
 root.hidden=!active.length;if(!active.length){root.replaceChildren();return}
 root.innerHTML='<h3>'+esc(tr('Use saved measurements'))+'</h3><p class="step-intro">'+esc(tr('Optional — otherwise measurements will be taken at drop-off.'))+'</p>'+active.map(x=>'<label><input type="checkbox" data-apply-measure="'+esc(x.serviceId)+'" '+(measureSelection.has(x.serviceId)?'checked':'')+'><span>'+esc(tr(x.name))+'</span></label>').join('');
}
$('bookingMeasurements').addEventListener('change',e=>{const id=e.target.dataset.applyMeasure;if(!id)return;if(e.target.checked)measureSelection.add(id);else measureSelection.delete(id)});
function bookingMeasurementPayload(x){const row=x.quantity===1&&measureSelection.has(x.serviceId)?rowForMeasure(x.serviceId):null;return row?{measurement_mode:'enter',measurements:row.measurements}:{measurement_mode:'visit',measurements:{}}}
