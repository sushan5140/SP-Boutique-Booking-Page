const spAuth=window.supabase?.createClient("https://mskzbaqupvodcbgjgayv.supabase.co","sb_publishable_7MBfJ9vzCl5-fip9wfRpvg_mxRyM6mk",{auth:{flowType:"pkce",persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}})||null;
let authEpoch=0,authUser=null,authReady=false;
// Guest rollout requires the database abuse-limit migration and reviewed Auth rate limits.
const guestEnabled=()=>true;
let guestFlight=null;
function isGuest(user=authUser){return user?.is_anonymous===true}
let authHooks=null,authStarted=false;
function startPortalAuth(hooks){if(authStarted)return;authStarted=true;authHooks=hooks;if(spAuth)spAuth.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){authEpoch++;authReady=true;authUser=null;authHooks.clear?.();authHooks.signedOut()}else if(['SIGNED_IN','INITIAL_SESSION','TOKEN_REFRESHED'].includes(event))setTimeout(checkAuth,0)});checkAuth()}
async function checkAuth(){const epoch=++authEpoch;if(!spAuth){authReady=false;authHooks.status('Authentication unavailable. Refresh to retry.');return}try{const session=await spAuth.auth.getSession();if(epoch!==authEpoch)return;if(session.error)throw session.error;if(!session.data.session){authReady=true;authUser=null;authHooks.signedOut();return}const {data,error}=await spAuth.auth.getUser();if(epoch!==authEpoch)return;if(error||!data.user)throw error||Error('Session verification failed');if(authUser&&authUser.id!==data.user.id){authUser=null;authHooks.clear?.();authHooks.signedOut()}authUser=data.user;authReady=true;await authHooks.signedIn(data.user,epoch);}catch{if(epoch===authEpoch){authReady=false;authHooks.status('Could not verify your account. Refresh to retry.')}}}
async function ensureGuestSession(){
 if(guestFlight)return guestFlight;
 const run=async()=>{if(!spAuth)throw Error('Authentication unavailable. Refresh to retry.');
 const session=await spAuth.auth.getSession();if(session.error)throw session.error;
 if(session.data.session){const r=await spAuth.auth.getUser();if(r.error||!r.data.user)throw Error('Could not verify your account. Refresh to retry.');if((authUser&&authUser.id!==r.data.user.id)||(!authUser&&!isGuest(r.data.user)))throw Error('Account changed. Refresh and review your booking.');authUser=r.data.user;authReady=true;return authUser}
 if(authUser)throw Error('Your session has changed. Refresh before booking.');
 if(!guestEnabled())throw Error('Guest booking is not available.');
 // Refuse to create an identity when persistent browser storage is unavailable.
 const probe='sp-guest-storage-probe';try{localStorage.setItem(probe,'1');if(localStorage.getItem(probe)!=='1')throw Error();localStorage.removeItem(probe)}catch{throw Error('Enable browser storage to keep access to your bookings.')}
 const r=await spAuth.auth.signInAnonymously();if(r.error)throw r.error;
 if(!r.data?.user||!r.data?.session||r.data.user.is_anonymous!==true)throw Error('Guest session could not be confirmed. Refresh before retrying.');
 if(authUser&&authUser.id!==r.data.user.id)throw Error('Account changed. Refresh and review your booking.');
 authUser=r.data.user;authReady=true;return authUser};
 guestFlight=(navigator.locks?.request?navigator.locks.request('sp-boutique-guest-signup',run):run()).finally(()=>{guestFlight=null});
 return guestFlight
}
function receiptStorageKey(uid,action){return 'sp-receipt-v1:'+uid+':'+action}
const receiptMemory=new Map();
function pendingReceipt(uid,action){const k=receiptStorageKey(uid,action);for(const storage of [()=>localStorage,()=>sessionStorage])try{const v=JSON.parse(storage().getItem(k)||'null');if(v&&typeof v.key==='string'&&typeof v.fingerprint==='string')return v}catch{}return receiptMemory.get(k)||null}
function storeReceipt(uid,action,v){const k=receiptStorageKey(uid,action);localStorage.setItem(k,JSON.stringify(v));receiptMemory.set(k,v)}
function forgetReceipt(uid,action){const k=receiptStorageKey(uid,action);receiptMemory.delete(k);try{localStorage.removeItem(k)}catch{}try{sessionStorage.removeItem(k)}catch{}}
function canonicalPayload(v){if(Array.isArray(v))return v.map(canonicalPayload);if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonicalPayload(v[k])]));return v}
async function payloadFingerprint(p){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonicalPayload(p))));return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('')}
async function recoverBookingReceipt(uid,action){if(authUser?.id!==uid)throw Error('Sign in first.');const prev=pendingReceipt(uid,action);if(!prev)return null;const r=await spAuth.rpc('sp_booking_receipt',{p_key:prev.key});if(r.error)throw r.error;if(authUser?.id!==uid)throw Error('Sign in first.');if(r.data?.id){forgetReceipt(uid,action);return r.data}return null}
async function createBookingOnce(uid,action,p){if(!authUser||authUser.id!==uid)throw Error('Sign in first.');const fingerprint=await payloadFingerprint(p);if(authUser?.id!==uid)throw Error('Sign in first.');let prev=pendingReceipt(uid,action);if(prev&&prev.fingerprint!==fingerprint){const done=await recoverBookingReceipt(uid,action);if(done)throw Error('Previous booking was confirmed. Refresh orders before submitting a new booking.');throw Error('Previous submission is unconfirmed. Retry the original details, or contact the boutique before creating another booking.')}if(!prev){prev={key:crypto.randomUUID(),fingerprint};try{storeReceipt(uid,action,prev)}catch{throw Error('Enable browser storage to keep access to your bookings.')}}if(authUser?.id!==uid)throw Error('Sign in first.');const r=action==='request'&&Array.isArray(p.items)?await spAuth.rpc('sp_create_booking_batch',{p,p_key:prev.key}):await spAuth.rpc('sp_create_booking_once',{p_action:action,p,p_key:prev.key});if(r.error){if(/^(P0001|22...|23...|42501|PGRST202)$/.test(r.error.code||'')&&!String(r.error.message||'').includes('Request key already used'))forgetReceipt(uid,action);if(r.error.code==='PGRST202')throw Error('Booking upgrade is not yet enabled. Contact the boutique.');throw r.error}if(!r.data?.id)throw Error('Booking submission could not be confirmed. Retry the same details.');forgetReceipt(uid,action);return r.data}
