'use strict';
const accountKey='openwalley-sync-email';
const checkpointKey='openwalley-sync-base';
const message=document.querySelector('#message');
const session=document.querySelector('#session');
const conflicts=document.querySelector('#conflict');
const googleButton=document.getElementById('google-button');
const googleInfo=document.getElementById('google-info');
const params = new URLSearchParams(location.search);
const setupFlow = params.get('setup') === '1';
const nativeFlow = params.get('native') === '1';
const isNativeApp = Boolean(window.Capacitor?.isNativePlatform?.());
const verifier = params.get('neon_auth_session_verifier');
const initialHandoff = params.get('handoff');
const oauthError = params.get('error');
const seenLaunchKey = 'ow-seen-launch-handoff';
if (setupFlow) document.querySelector('main').prepend(document.getElementById('auth-heading'));
if (verifier || initialHandoff || oauthError) {
  const keep = new URLSearchParams();
  if (setupFlow) keep.set('setup', '1');
  if (nativeFlow) keep.set('native', '1');
  history.replaceState(history.state, '', location.pathname + (keep.size ? '?' + keep.toString() : ''));
}
let signedIn=false;
let busy=false;
let googleReady=false;
let redirectAfterAuth=setupFlow;
async function api(endpoint,body){
  try {return await hostedApi(endpoint,{...body,usage:usageChoice.checked});}
  catch(e){if(e.status===401)signedIn=false;throw e;}
}
function display(){
  document.getElementById('consent-row').hidden=signedIn;
  const localContinue=document.getElementById('local-continue');
  if(localContinue)localContinue.hidden=signedIn;
  if(!signedIn)ledgerSync.stop();
  session.hidden=!signedIn;document.getElementById('providers').hidden=signedIn;
  document.querySelector('#account').textContent=localStorage.getItem(accountKey)||'';
  if(googleButton)googleButton.disabled=busy||!googleReady;
}
function formatMoney(cents,unit){
  const amount=Number(cents||0)/100;
  const formatted=amount.toLocaleString('en-GB',{minimumFractionDigits:cents%100?2:0,maximumFractionDigits:2});
  return formatted+' '+unit;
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
    block.className='conflict-card';
    const heading=document.createElement('p');
    heading.className='conflict-title';
    heading.textContent='Conflicting edit';
    block.append(heading);
    for(const [label,value] of [['This device',conflict.local],['Other device',conflict.remote]]){
      const button=document.createElement('button');
      button.type='button';
      button.className='conflict-option';
      const side=document.createElement('span');
      side.textContent=label+(value?' · '+value.title:'');
      const detail=document.createElement('strong');
      detail.textContent=value?formatMoney(value.cents,unit):'Deleted';
      button.append(side,detail);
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
 finally{busy=false;display();flushPendingHandoff();}
}
async function completeGoogle(payload){
 if(busy)return;
 busy=true;message.textContent='Signing in with Google…';display();
 try{
  const result=await api('google',{...payload,native:nativeFlow,expectedEmail:nativeFlow?undefined:localStorage.getItem(accountKey)});
  if(nativeFlow && result.handoff){
   const deepLink='io.github.manuthmethnidu.openwalley.preview://auth?handoff='+encodeURIComponent(result.handoff);
   const btn=document.createElement('a');
   btn.href=deepLink;btn.className='primary-link';btn.textContent='Return to OpenWalley';
   btn.style.cssText='display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border-radius:5px;text-decoration:none';
   document.getElementById('google-signin').replaceChildren(btn);
   message.textContent='Signed in as '+result.email+'. Returning to OpenWalley…';
   busy=false;
   location.assign(deepLink);
   return;
  }
  if(!loadProfile()){localStorage.setItem(profileKey+'-pending','1');redirectAfterAuth=true;}
  localStorage.removeItem('ow-signed-out');localStorage.setItem(accountKey,result.email);signedIn=true;
 }catch(err){message.textContent=err.message;}
 finally{busy=false;display();}
 if(signedIn)await sync();
 else flushPendingHandoff();
}
let lastHandoff='';
let pendingHandoff='';
function flushPendingHandoff(){
 if(!busy && pendingHandoff){
  const next=pendingHandoff;
  pendingHandoff='';
  void completeNative(next);
 }
}
async function completeNative(handoff){
 if(!handoff||handoff===lastHandoff)return;
 if(busy){pendingHandoff=handoff;return;}
 lastHandoff=handoff;
 busy=true;message.textContent='Completing Google sign-in…';display();
 try{
  const result=await api('native-claim',{handoff,expectedEmail:localStorage.getItem(accountKey)});
  if(!loadProfile()){localStorage.setItem(profileKey+'-pending','1');redirectAfterAuth=true;}
  localStorage.removeItem('ow-signed-out');localStorage.setItem(accountKey,result.email);signedIn=true;
 }catch(err){message.textContent=err.message;lastHandoff='';}
 finally{busy=false;display();}
 if(signedIn)await sync();
 else flushPendingHandoff();
}
function handleDeepLink(rawUrl,fromLaunch){
 if(!rawUrl)return;
 try{
  const parsed=new URL(rawUrl);
  if(parsed.protocol==='io.github.manuthmethnidu.openwalley.preview:' && parsed.host==='auth'){
   const handoff=parsed.searchParams.get('handoff');
   if(!handoff||handoff.length>4096)return;
   if(fromLaunch){
    try{if(sessionStorage.getItem(seenLaunchKey)===handoff)return;}catch{}
   }
   try{sessionStorage.setItem(seenLaunchKey,handoff);}catch{}
   void completeNative(handoff);
  }
 }catch{}
}
document.querySelector('#delete-account').onclick=async()=>{
 if(busy||!confirm('Permanently delete your hosted ledger and sign out every device? Your local records stay on this device.'))return;
 busy=true;display();
 try{
  await api('delete-account',{email:localStorage.getItem(accountKey)});
  localStorage.removeItem(ledgerSync.prefBase);localStorage.removeItem(accountKey);localStorage.removeItem(checkpointKey);localStorage.removeItem('ow-signed-out');localStorage.removeItem(profileKey+'-pending');signedIn=false;
  conflicts.replaceChildren();ledgerSync.choices.clear();message.textContent='Hosted account deleted.';
 }catch(error){message.textContent=error.message;}finally{busy=false;display();flushPendingHandoff();}
};
document.querySelector('#sync').onclick=sync;
document.querySelector('#logout').onclick=async()=>{
 if(busy)return;
 try{await api('logout',{});localStorage.setItem('ow-signed-out','1');signedIn=false;ledgerSync.choices.clear();conflicts.replaceChildren();message.textContent='Signed out. Your ledger remains on this device.';}catch(err){if(err.status===401){localStorage.setItem('ow-signed-out','1');signedIn=false;ledgerSync.choices.clear();conflicts.replaceChildren();message.textContent='Signed out. Your ledger remains on this device.';}else message.textContent=err.message;}
 display();flushPendingHandoff();
};
async function startGoogleOAuth() {
 if(busy)return;
 busy=true;message.textContent='Opening Google sign-in…';display();
 if(isNativeApp){
  const qs=new URLSearchParams({native:'1'});
  if(setupFlow)qs.set('setup','1');
  const target='https://openwalley.mteck.tech/sync.html?'+qs.toString();
  try{
   const plugin=window.Capacitor?.Plugins?.NativeAuth;
   if(plugin?.open)await plugin.open({url:target});
   else window.open(target,'_blank','noopener');
   message.textContent='Finish signing in with Google in your browser, then return to OpenWalley.';
  }catch(err){message.textContent=err?.message||'Could not open your browser for sign-in.';}
  finally{busy=false;display();flushPendingHandoff();}
  return;
 }
 try{
  const {url}=await api('google-start',{setup:setupFlow,native:nativeFlow});
  location.assign(url);
 }catch(err){message.textContent=err.message;busy=false;display();flushPendingHandoff();}
}
async function setupGoogle() {
 if(isNativeApp){
  googleReady=true;display();
  googleButton.onclick=startGoogleOAuth;
  try{
   const appPlugin=window.Capacitor?.Plugins?.App;
   appPlugin?.addListener?.('appUrlOpen',({url})=>handleDeepLink(url,false));
   appPlugin?.getLaunchUrl?.().then(res=>handleDeepLink(res?.url,true));
  }catch{}
  return;
 }
 try {
   const {googleClientId,googleOAuth}=await hostedApi('auth-options');
   if (googleOAuth) {
     googleReady=true;display();
     googleButton.onclick=startGoogleOAuth;
     if(nativeFlow && !verifier && !oauthError)await startGoogleOAuth();
     return;
   }
   if (!googleClientId) { googleInfo.textContent='Google sign-in is awaiting configuration.'; return; }
   const script = document.createElement('script');
   script.src='https://accounts.google.com/gsi/client';
   script.onerror=()=>{ googleInfo.textContent='Google could not load. Try again shortly.'; };
   script.onload=()=>{
     google.accounts.id.initialize({client_id:googleClientId,callback:({credential})=>completeGoogle({credential})});
     document.getElementById('google-signin').replaceChildren();
     google.accounts.id.renderButton(document.getElementById('google-signin'),{theme:'outline',size:'large',text:'continue_with'});
   };
   document.head.append(script);
 } catch { googleInfo.textContent='Google sign-in is unavailable. Try again when connected.'; }
}
if (!window.openWalleyTrial || window.openWalleySyncAvailable===false) {
 googleInfo.textContent='Google sign-in requires a connected hosted server.';
 message.textContent='Continue locally to set up your ledger on this device.';
 display();
} else {
 display(); setupGoogle();
 const oauthMessages={
  access_denied:'Google sign-in was cancelled. Try again when ready.',
  account_not_linked:'Could not link Google to an existing account with that email. Try again or contact support.',
  unable_to_link_account:'Could not link Google sign-in right now. Try again shortly.',
  invalid_callback:'Sign-in session expired before returning from Google. Try again.'
 };
 if (oauthError) message.textContent=oauthMessages[oauthError]||('Google sign-in could not be completed ('+oauthError.replaceAll('_',' ')+'). Try again.');
 else if (verifier) completeGoogle({verifier});
 else if (initialHandoff) {
  try{sessionStorage.setItem(seenLaunchKey,initialHandoff);}catch{}
  completeNative(initialHandoff);
 }
 else if (!nativeFlow && localStorage.getItem(accountKey) && !localStorage.getItem('ow-signed-out')) sync();
}
