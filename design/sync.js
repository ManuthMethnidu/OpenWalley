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
let redirectAfterAuth=setupFlow;
const emailSubmit=document.getElementById('email-submit');
async function api(endpoint,body){
  try {return await hostedApi(endpoint,{...body,usage:usageChoice.checked});}
  catch(e){if(e.status===401)signedIn=false;throw e;}
}
function display(){
  document.getElementById('consent-row').hidden=!signup||signedIn;
  if(!signedIn)ledgerSync.stop();
  auth.hidden=signedIn;session.hidden=!signedIn;switchLink.hidden=signedIn;document.getElementById('providers').hidden=signedIn;
  const linked=localStorage.getItem(accountKey)||'';
  document.querySelector('#account').textContent=linked;
  if(!signedIn && linked && !auth.elements.email.value)auth.elements.email.value=linked;
  emailSubmit.disabled=busy;
}
async function sync(){
 if(busy)return;
 if(localStorage.getItem('ow-signed-out') || !localStorage.getItem(accountKey)){signedIn=false;display();return;}
 busy=true;message.textContent='Syncing…';conflicts.replaceChildren();display();
 try{
  const result=await ledgerSync.sync();
  if(!result){message.textContent='';return;}
  signedIn=true;
  const unit=result.currency||currencyCode;
  for(const conflict of result.conflicts){
    const block=document.createElement('section');
    for(const [label,value] of [['This device',conflict.local],['Other device',conflict.remote]]){
      const button=document.createElement('button');
      button.textContent=label+' · '+(value?value.title+' · '+(value.cents/100)+' '+unit:'Deleted');
      button.onclick=()=>{ledgerSync.choices.set(conflict.id,{...conflict,value});sync();};
      block.append(button);
    }
    conflicts.append(block);
  }
  if(result.conflicts.length){message.textContent='Choose which edit to keep.';return;}
  if(redirectAfterAuth){
    if(loadProfile())localStorage.removeItem(profileKey+'-pending');
    location.replace(loadProfile()?'home.html':'index.html?setup=profile');return;
  }
  ledgerSync.start();
  const converted=result.convertedFrom?' (converted '+result.convertedFrom+' to '+unit+')':'';
  message.textContent='Synced '+result.count+' records'+converted+'. Live updates are on.';
 }catch(e){if(e.status===401)signedIn=false;message.textContent=e.message;}
 finally{busy=false;display();}
}
auth.onsubmit=async e=>{
 e.preventDefault();if(busy)return;
 const email=auth.elements.email.value.trim().toLowerCase();
 if(localStorage.getItem(accountKey)&&localStorage.getItem(accountKey)!==email){message.textContent='This browser ledger is linked to a different account.';markInvalid(auth.elements.email);return;}
 busy=true;message.textContent=signup?'Creating account…':'Signing in…';display();
 try{
  const res=await api(mode,{email,password:auth.elements.password.value});
  if (!loadProfile()){localStorage.setItem(profileKey+'-pending','1');redirectAfterAuth=true;}
  localStorage.removeItem("ow-signed-out");localStorage.setItem(accountKey,res?.email||email);signedIn=true;auth.reset();
 }catch(err){message.textContent=err.message;if(err.message==='Invalid email or password.'){markInvalid(auth.elements.email);markInvalid(auth.elements.password);}}
 finally{busy=false;display();}
 if(signedIn)await sync();
};
document.querySelector('#delete-account').onclick=async()=>{
 if(busy||!confirm('Permanently delete your hosted ledger and sign out every device? Your local records stay on this device.'))return;
 busy=true;display();
 try{
  await api('delete-account',{email:localStorage.getItem(accountKey)});
  localStorage.removeItem(ledgerSync.prefBase);localStorage.removeItem(accountKey);localStorage.removeItem(checkpointKey);localStorage.removeItem('ow-signed-out');localStorage.removeItem(profileKey+'-pending');signedIn=false;auth.reset();
  conflicts.replaceChildren();ledgerSync.choices.clear();message.textContent='Hosted account deleted.';
 }catch(error){message.textContent=error.message;}finally{busy=false;display();}
};
document.querySelector('#sync').onclick=sync;
document.querySelector('#logout').onclick=async()=>{
 if(busy)return;
 try{await api('logout',{});localStorage.setItem('ow-signed-out','1');signedIn=false;ledgerSync.choices.clear();conflicts.replaceChildren();message.textContent='Signed out. Your ledger remains on this device.';}catch(err){if(err.status===401){localStorage.setItem('ow-signed-out','1');signedIn=false;ledgerSync.choices.clear();conflicts.replaceChildren();message.textContent='Signed out. Your ledger remains on this device.';}else message.textContent=err.message;}
 display();
};
async function setupGoogle() {
 const info = document.getElementById('google-info');
 try {
   const {googleClientId}=await hostedApi('auth-options');
   if (!googleClientId) { info.textContent='Google sign-in is awaiting configuration. Email is available.'; return; }
   const script = document.createElement('script');
   script.src='https://accounts.google.com/gsi/client';
   script.onerror=()=>{ info.textContent='Google could not load. You can use email.'; };
   script.onload=()=>{
     google.accounts.id.initialize({client_id:googleClientId,callback:async ({credential})=>{
       if (busy) return;
       busy=true;display();
       try {
         const result=await api('google',{credential,mode,expectedEmail:localStorage.getItem(accountKey)});
         if (!loadProfile()){localStorage.setItem(profileKey+'-pending','1');redirectAfterAuth=true;}
         localStorage.removeItem("ow-signed-out");localStorage.setItem(accountKey,result.email); signedIn=true;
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
 if(localStorage.getItem(accountKey) && !localStorage.getItem('ow-signed-out'))sync();
}
