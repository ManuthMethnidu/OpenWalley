// Local screen privacy only. No account credentials or ledger encryption keys live here.
const privacyLock = (() => {
  const key = 'ow-screen-lock-v1', handoff = key+'-navigation';
  const read = () => JSON.parse(localStorage.getItem(key));
  const random = () => crypto.getRandomValues(new Uint8Array(32));
  const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
  const decode = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
  const utf8 = value => new TextEncoder().encode(value);
  const hash = value => crypto.subtle.digest('SHA-256', value);
  async function verifier(pin,salt) {
    const material = await crypto.subtle.importKey('raw',utf8(pin),'PBKDF2',false,['deriveBits']);
    return encode(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:decode(salt),iterations:600000},material,256));
  }

  async function register() {
    const credential = await navigator.credentials.create({publicKey:{
      rp:{name:'OpenWalley'}, user:{id:random(),name:'Local ledger',displayName:'Local ledger'},
      challenge:random(),pubKeyCredParams:[{type:'public-key',alg:-7}],
      authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required'},
      timeout:60000
    }});
    const publicKey = credential.response.getPublicKey();
    if (!publicKey) throw Error();
    return {id:encode(credential.rawId),publicKey:encode(publicKey)};
  }

  // WebAuthn returns DER ECDSA integers. Web Crypto expects fixed-width r || s.
  function signature(buffer) {
    const bytes = new Uint8Array(buffer), raw = new Uint8Array(64);
    if(bytes[0]!==48 || bytes[1]!==bytes.length-2)throw Error();
    let i=2;
    for(const end of [32,64]){
      if(bytes[i++]!==2)throw Error();
      const length=bytes[i++];
      if(!length || length>33 || (length===33 && bytes[i]!==0))throw Error();
      const part=bytes.slice(i+Math.max(0,length-32),i+length);
      raw.set(part,end-part.length);
      i+=length;
    }
    if(i!==bytes.length)throw Error();
    return raw;
  }
  async function verifyDevice(device) {
    const challenge=random(),rpId=location.hostname;
    const credential=await navigator.credentials.get({publicKey:{
      challenge,rpId,allowCredentials:[{type:'public-key',id:decode(device.id)}],
      userVerification:'required',timeout:60000
    }});
    const response=credential.response;
    const client=JSON.parse(new TextDecoder().decode(response.clientDataJSON));
    const auth=new Uint8Array(response.authenticatorData);
    const expected=encode(challenge).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
    if(encode(credential.rawId)!==device.id || client.type!=='webauthn.get' ||
       client.origin!==location.origin || client.crossOrigin || client.challenge!==expected ||
       auth.length<37 || (auth[32]&5)!==5 || encode(auth.slice(0,32))!==encode(await hash(utf8(rpId))))return false;
    const publicKey=await crypto.subtle.importKey('spki',decode(device.publicKey),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
    const signed=new Uint8Array([...auth,...new Uint8Array(await hash(response.clientDataJSON))]);
    return crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},publicKey,signature(response.signature),signed);
  }

  function pinField(name) {
    const label=document.createElement('label'),input=document.createElement('input');
    label.textContent=name;
    Object.assign(input,{type:'password',inputMode:'numeric',required:true,pattern:'[0-9]{6,12}',maxLength:12,autocomplete:'off'});
    label.append(input);
    return input;
  }
  function formFor(title,submit,confirm,action,deviceAction) {
    const form=document.createElement('form'),heading=document.createElement('h2');
    heading.textContent=title;
    const pin=pinField('PIN (6–12 digits)'),again=pinField('Confirm PIN');
    const save=document.createElement('button'),status=document.createElement('p');
    save.textContent=submit;save.className='primary';status.setAttribute('role','status');
    form.append(heading,pin.parentElement);
    if(confirm)form.append(again.parentElement);
    form.append(save,status);
    async function run(callback) {
      if(save.disabled)return;
      save.disabled=true;
      try{status.textContent=await callback()||'';}
      catch{status.textContent='Could not complete verification. Try again or use your PIN.';}
      finally{save.disabled=false;}
    }
    form.onsubmit=e=>{
      e.preventDefault();
      if(confirm && pin.value!==again.value){status.textContent='PINs do not match.';return;}
      const value=pin.value;form.reset();
      run(()=>action(value));
    };
    if(deviceAction){
      const device=document.createElement('button');
      device.textContent='Use device unlock';device.type='button';device.className='secondary';
      device.onclick=()=>run(deviceAction);form.insertBefore(device,status);
    }
    return form;
  }

  let locked=false,hiddenAt=0,dialog,failed=0,retryAfter=0;
  const root=document.documentElement;
  const style=document.createElement('style');
  style.textContent=`
    html[data-locked] body > :not(#privacy-gate){display:none!important}
    #privacy-gate{width:min(90vw,360px);padding:24px;border:0;border-radius:18px;background:var(--page,#fff);color:var(--ink,#171717);font:16px system-ui}
    #privacy-gate::backdrop{background:var(--page,#fff)}
    #privacy-gate form,#privacy-gate label,.privacy-settings{display:grid;gap:12px}
    #privacy-gate :is(input,button){box-sizing:border-box;width:100%;min-height:48px;border:1px solid currentColor;border-radius:10px;padding:10px;font:inherit}
    #privacy-gate .primary{color:var(--page,#fff);background:var(--ink,#171717)}
    #privacy-gate h2,#privacy-gate p{margin:0}
  `;
  document.head.append(style);
  function unlock(){
    locked=false;hiddenAt=0;failed=0;retryAfter=0;
    dialog?.close();dialog?.remove();
    root.removeAttribute('data-locked');
    window.dispatchEvent(new Event('privacyunlock'));
  }
  function lock(){
    const config=read();
    if(!config){unlock();return;}
    locked=true;root.setAttribute('data-locked','');
    if(document.readyState==='loading')return;
    dialog?.close();dialog?.remove();
    dialog=document.createElement('dialog');dialog.id='privacy-gate';
    dialog.setAttribute('aria-label','Unlock OpenWalley');
    dialog.oncancel=e=>e.preventDefault();
    const gate=dialog;
    const finish=ok=>{
      if(gate!==dialog || JSON.stringify(read())!==JSON.stringify(config))return;
      if(!ok)return 'Verification failed. Try again.';
      unlock();
    };
    dialog.append(formFor('OpenWalley is locked','Unlock',false,
      async pin=>{
        if(Date.now()<retryAfter)return 'Too many attempts. Wait a moment and try again.';
        const valid=await verifier(pin,config.salt)===config.check;
        if(!valid && ++failed>=5)retryAfter=Date.now()+30000;
        return finish(valid);
      },
      config.device?async()=>finish(await verifyDevice(config.device)):null));
    document.body.append(dialog);dialog.showModal();
  }

  // Only hand an unlocked session across a same-tab page transition.
  const resume=(restored=false)=>{
    const until=Number(sessionStorage.getItem(handoff));
    sessionStorage.removeItem(handoff);
    const reload=performance.getEntriesByType('navigation')[0]?.type==='reload';
    if(!read() || (until>Date.now() && (restored || !reload)))unlock();
    else lock();
  };
  let embedded=false;
  try{embedded=window!==top && window.parent.document.querySelector('iframe.live-screen')===window.frameElement;}catch{}
  if(!embedded){
    resume();
    document.addEventListener('DOMContentLoaded',()=>{if(locked)lock();});
    window.addEventListener('pagehide',()=>{
      if(!locked && read()){
        sessionStorage.setItem(handoff,String(Date.now()+5000));
        root.setAttribute('data-locked','');
      }
    });
    window.addEventListener('pageshow',event=>{if(event.persisted)resume(true);});
    document.addEventListener('visibilitychange',()=>{
      if(locked || !read())return;
      if(document.hidden){
        hiddenAt=Date.now();
        root.setAttribute('data-locked','');
      }else if(hiddenAt && Date.now()-hiddenAt>=60000)lock();
      else root.removeAttribute('data-locked');
    });
    window.addEventListener('storage',event=>{if(event.key===key || event.key===null)lock();});
  }

  function settings(container) {
    const config=read(),section=document.createElement('section');
    section.className='privacy-settings';container.append(section);
    section.append(node('p','Screen lock hides this browser’s ledger on opening and after a minute in the background. It does not encrypt stored data. Keep your PIN safe. There is no PIN recovery.'));
    if(!crypto.subtle){section.append(node('p','Open the app over HTTPS or localhost to use screen lock.'));return;}
    function save(value){
      if(value)localStorage.setItem(key,JSON.stringify(value));
      else localStorage.removeItem(key);
      renderRoute();
    }
    if(!config){
      section.append(formFor('Set a screen PIN','Enable screen lock',true,async pin=>{
        const salt=encode(random()),check=await verifier(pin,salt);
        if(!read())save({salt,check});
      }));
      return;
    }
    section.append(button('Lock now',lock,'primary'));
    const device=button(config.device?'Remove device unlock':'Enable device unlock',async()=>{
      device.disabled=true;
      try{
        const value=config.device?null:await register();
        if(!locked && section.isConnected)save({...config,device:value});
      }catch{hint.textContent='Device setup did not finish. PIN unlock is still available.';}
      finally{device.disabled=false;}
    },'secondary');
    const hint=node('p','Your device may use a fingerprint, face scan or system PIN. Your app PIN still works.');
    hint.setAttribute('role','status');
    section.append(device,hint);
    if(!config.device){
      device.disabled=true;
      async function detect(){
        try{if(await window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable())device.disabled=false;}catch{}
        if(device.disabled)hint.textContent='Device unlock is unavailable in this browser. Use your PIN.';
      }
      detect();
    }
    section.append(formFor('Turn off screen lock','Turn off lock',false,async pin=>{
      if(await verifier(pin,config.salt)!==config.check)return 'Incorrect PIN.';
      if(!locked && section.isConnected)save(null);
    }));
  }
  return {settings};
})();
