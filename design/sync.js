'use strict';
const accountKey='openwalley-sync-email';
const checkpointKey='openwalley-sync-base';
const message=document.querySelector('#message');
const auth=document.querySelector('#auth');
const session=document.querySelector('#session');
const conflicts=document.querySelector('#conflict');
const params = new URLSearchParams(location.search);
const setupFlow = params.get('setup') === '1';
const mode = params.get('mode') === 'signup' ? 'signup' : 'login';
const switchLink = document.getElementById('change-mode');
const signup = mode === 'signup';
if (setupFlow) document.querySelector('main').prepend(document.getElementById('auth-heading'));
document.getElementById('auth-heading').textContent = signup ? 'Create an account' : 'Sign in & sync';
document.getElementById('email-submit').textContent = signup ? 'Sign up with email' : 'Sign in with email';
auth.elements.password.autocomplete = signup ? 'new-password' : 'current-password';
switchLink.textContent = signup ? 'Already registered? Sign in' : 'Create an account';
switchLink.href = 'sync.html?mode='+(signup?'login':'signup')+(setupFlow?'&setup=1':'');
let signedIn=false;
let busy=false;
let observedRevision=0;
let realtimeEnabled=false;
let watchController;
function stopWatching(){
  watchController?.abort();
  watchController=undefined;
}
async function startWatching(email){
  if (!realtimeEnabled || watchController || !signedIn) return;
  const controller=new AbortController();
  watchController=controller;
  const failed=()=>{
    if(controller.signal.aborted)return;
    stopWatching();
    message.textContent='Live updates paused. Use Sync now to reconnect.';
  };
  try {
    const {watchRevision}=await import('./screens/vendor/neon-watch.js');
    await watchRevision(()=>api('watch',{email}),revision=>{
      if(revision>observedRevision&&!busy)message.textContent='Another device updated your ledger. Select Sync now.';
    },failed,controller.signal);
  }catch{failed();}
}
window.addEventListener('pagehide',stopWatching);
const choices=new Map();
async function api(endpoint,body){
  const response=await fetch('/api/'+endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,usage:usageChoice.checked}),cache:'no-store'});
  const result=await response.json();
  if(!response.ok){if(response.status===401)signedIn=false;throw Error(result.error||'Sync unavailable.');}
  return result;
}
function display(){
  document.getElementById('consent-row').hidden=!signup||signedIn;
  if(!signedIn)stopWatching();
  auth.hidden=signedIn;session.hidden=!signedIn;switchLink.hidden=signedIn;document.getElementById('providers').hidden=signedIn;
  document.querySelector('#account').textContent=localStorage.getItem(accountKey)||'';
}
function cloudRows(rows){
  return rows.map(({id,title,category,account,cents,dateTime,day,label,destination})=>({id,title,category,account,cents,dateTime,day,label,destination}));
}
function equal(a,b){
  if(!a||!b)return a===b;
  return Object.keys({...a,...b}).every(k=>a[k]===b[k]);
}
function resolveConflict(id,local,remote){
  const block=document.createElement('section');
  const title=document.createElement('h3');title.textContent='Choose which edit to keep';block.append(title);
  for(const [name,row] of [['This device',local],['Other device',remote]]){
    const btn=document.createElement('button');
    btn.textContent=name+' · '+row.title+' · '+(row.cents/100)+' LKR · '+row.account+' · '+row.category+' · '+(row.dateTime||'');
    btn.onclick=()=>{choices.set(id,{local,remote,row});sync();};block.append(btn);
  }
  conflicts.append(block);
}
async function sync(){
 if(busy)return;
 busy=true;message.textContent='Syncing…';conflicts.replaceChildren();
 try{
  const email=localStorage.getItem(accountKey);
  const cloud=await api('pull',{email});signedIn=true;
  const snapshot=localStorage.getItem(draftStore);
  const localRows=readLedger();
  const base=new Map(JSON.parse(localStorage.getItem(checkpointKey)||'[]').map(r=>[r.id,r]));
  const local=new Map(cloudRows(localRows).map(r=>[r.id,r]));
  const remote=new Map(cloud.records.map(r=>[r.id,r]));
  const merged=[];
  for(const id of new Set([...local.keys(),...remote.keys()])){
   const l=local.get(id),r=remote.get(id),b=base.get(id);
   if(!l||equal(l,b))merged.push(r||l);
   else if(!r||equal(r,b)||equal(l,r))merged.push(l);
   else {
    const pick=choices.get(id);
    if(pick&&equal(pick.local,l)&&equal(pick.remote,r))merged.push(pick.row);
    else resolveConflict(id,l,r);
   }
  }
  if(conflicts.childElementCount){message.textContent='Both devices edited the same record.';return;}
  observedRevision=cloud.revision;
  if(merged.some(row=>!equal(row,remote.get(row.id)))) observedRevision=(await api('push',{email,revision:cloud.revision,records:merged})).revision;
  if(snapshot!==localStorage.getItem(draftStore))throw Error('Local records changed during sync. Sync again.');
  const originals=new Map(localRows.map(r=>[r.id,r]));
  localStorage.setItem(draftStore,JSON.stringify(merged.map(r=>({...r,metadata:originals.get(r.id)?.metadata||{}}))));
  localStorage.setItem(checkpointKey,JSON.stringify(merged));
  if (setupFlow || localStorage.getItem(profileKey+'-pending')) {
    if (loadProfile()) localStorage.removeItem(profileKey+'-pending');
    location.replace(loadProfile() ? 'home.html' : 'index.html?setup=profile'); return;
  }
  startWatching(email);
  choices.clear();message.textContent='Synced '+merged.length+' records. Open Home to view your ledger.';
 }catch(err){message.textContent=err.message;}
 finally{busy=false;display();}
}
auth.onsubmit=async e=>{
 e.preventDefault();if(busy)return;
 const email=auth.elements.email.value.trim().toLowerCase();
 if(localStorage.getItem(accountKey)&&localStorage.getItem(accountKey)!==email){message.textContent=signup?'This browser ledger is linked to a different account.':'Invalid email or password.';return;}
 busy=true;
 try{
  await api(mode,{email,password:auth.elements.password.value});
  if (!loadProfile()) localStorage.setItem(profileKey+'-pending','1');
  localStorage.setItem(accountKey,email);signedIn=true;auth.reset();
 }catch(err){message.textContent=err.message;if(err.message==='Invalid email or password.'){markInvalid(auth.elements.email);markInvalid(auth.elements.password);}}
 finally{busy=false;display();}
 if(signedIn)await sync();
};
document.querySelector('#delete-account').onclick=async()=>{
 if(busy||!confirm('Permanently delete your hosted ledger and sign out every device? Your local records stay on this device.'))return;
 busy=true;
 try{
  await api('delete-account',{email:localStorage.getItem(accountKey)});
  localStorage.removeItem(accountKey);localStorage.removeItem(checkpointKey);signedIn=false;
  conflicts.replaceChildren();choices.clear();message.textContent='Hosted account deleted.';
 }catch(error){message.textContent=error.message;}finally{busy=false;display();}
};
document.querySelector('#sync').onclick=sync;
document.querySelector('#logout').onclick=async()=>{
 if(busy)return;
 try{await api('logout',{});signedIn=false;choices.clear();conflicts.replaceChildren();message.textContent='Signed out. Your ledger remains on this device.';}catch(err){message.textContent=err.message;}
 display();
};
async function setupGoogle() {
 const info = document.getElementById('google-info');
 try {
   const res = await fetch('/api/auth-options',{cache:'no-store'});
   if (!res.ok) throw Error();
   const {googleClientId,realtime} = await res.json();
   realtimeEnabled=Boolean(realtime);
   if(signedIn)startWatching(localStorage.getItem(accountKey));
   if (!googleClientId) { info.textContent='Google sign-in is awaiting configuration. Email is available.'; return; }
   const script = document.createElement('script');
   script.src='https://accounts.google.com/gsi/client';
   script.onerror=()=>{ info.textContent='Google could not load. You can use email.'; };
   script.onload=()=>{
     google.accounts.id.initialize({client_id:googleClientId,callback:async ({credential})=>{
       if (busy) return;
       busy=true;
       try {
         const result=await api('google',{credential,mode,expectedEmail:localStorage.getItem(accountKey)});
         if (!loadProfile()) localStorage.setItem(profileKey+'-pending','1');
         localStorage.setItem(accountKey,result.email); signedIn=true;
       } catch(err) { message.textContent=err.message; }
       finally { busy=false;display(); }
       if (signedIn) await sync();
     }});
     document.getElementById('google-signin').replaceChildren();
     google.accounts.id.renderButton(document.getElementById('google-signin'),{theme:'outline',size:'large',text:signup?'signup_with':'signin_with'});
   };
   document.head.append(script);
 } catch { info.textContent='Google is unavailable. You can use email when connected.'; }
}
if (!window.openWalleyTrial || window.openWalleySyncAvailable===false) {
 document.getElementById('email-fields').disabled=true;
 document.getElementById('google-info').textContent='Google and email signup require a connected trial server.';
 message.textContent='Continue locally to set up your ledger on this device.';
} else {
 display(); setupGoogle();
 if(localStorage.getItem(accountKey))sync();
}
