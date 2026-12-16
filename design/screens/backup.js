// OWBK1 = version, 16-byte salt, 12-byte IV and authenticated ciphertext.
// Only ledger-owned data is included. Never restore session or device credentials.
const backupScreen=(()=>{
 const utf8=new TextEncoder(),magic=utf8.encode('OWBK1'),maxBytes=64*1024*1024;
 const random=n=>crypto.getRandomValues(new Uint8Array(n));
 async function derive(password,salt){
   const material=await crypto.subtle.importKey('raw',utf8.encode(password),'PBKDF2',false,['deriveKey']);
   return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},material,
    {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 }
 async function seal(data,password){
   const salt=random(16),iv=random(12);
   const bytes=utf8.encode(JSON.stringify(data));
   if(bytes.length+49>maxBytes)throw Error('Backup exceeds the 64 MB file limit.');
   const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:magic},await derive(password,salt),bytes);
   return new Blob([magic,salt,iv,encrypted],{type:'application/octet-stream'});
 }
 async function open(file,password){
   if(file.size>maxBytes)throw Error('Choose a backup up to 64 MB.');
   const bytes=new Uint8Array(await file.arrayBuffer());
   if(bytes.length<49||!magic.every((v,i)=>v===bytes[i]))throw Error('Choose an OpenWalley .owbak file.');
   const key=await derive(password,bytes.slice(5,21));
   let clear;
   try{clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(21,33),additionalData:magic},key,bytes.slice(33));}
   catch{throw Error('Incorrect password or damaged backup. Nothing was changed.');}
   const data=JSON.parse(new TextDecoder().decode(clear),(key,v)=>{
     if(['__proto__','prototype','constructor'].includes(key))throw Error('Invalid backup field.');
     return v;
   });
   validate(data);
   return data;
 }
 function validate(data){
   const {records,preferences,screen,loans,photos}=data;
   const valid=n=>typeof n==='string'&&n.trim()===n&&n.length>0&&n.length<=48&&!(n in Object.prototype);
   const invalid=()=>{throw Error('Invalid ledger in backup. Nothing was changed.');};
   if(!Array.isArray(records)||!Array.isArray(preferences?.accounts)||preferences.accounts.length>100||
      !preferences.accounts.every(valid)||!(/^[A-Z]{3}$/).test(preferences.currency)||
      !screen?.collections||!screen.forms||!Array.isArray(loans)||!Array.isArray(photos))invalid();
   const ids=new Set();
   for(const r of records){
     if(!valid(r.account)||typeof r.title!=='string'||!Number.isSafeInteger(r.cents)||
       !['Opening','Food','Travel','Other','Income','Transfer'].includes(r.category)||
       (r.category==='Transfer'&&(!valid(r.destination)||r.destination===r.account))||
       (r.category!=='Opening'&&(r.category==='Income')!==(r.cents>0))||
       (r.dateTime && (typeof r.dateTime!=='string'||!Number.isFinite(Date.parse(r.dateTime))))||
       (r.id && ids.has(r.id)))invalid();
     if(r.id)ids.add(r.id);
   }
   for(const items of Object.values(screen.collections)){
     if(!Array.isArray(items)||items.some(i=>typeof i.title!=='string'))invalid();
   }
   for(const item of [...screen.collections.budgets||[],...screen.collections.payments||[]]){
     if(!item.fields||typeof (item.fields.Categories||'')!=='string')invalid();
   }
   for(const [id] of loans)if(typeof id!=='string'||!id)invalid();
   for(const image of photos)if(!/^data:image\/[\w.+-]+;base64,/.test(image.url))invalid();
 }
 function loanKeys(){return Object.keys(localStorage).filter(k=>k.startsWith(investmentLoans.prefix)).sort();}
 function snapshot(){
   const keys=[draftStore,preferenceKey,profileKey,storeKey,...loanKeys()];
   return JSON.stringify(keys.map(k=>[k,localStorage.getItem(k)]));
 }
 function references(data){
   return [...data.records.map(r=>r.metadata),...Object.values(data.screen.forms)].filter(v=>v?.receiptKey);
 }
 async function collect(){
   const before=snapshot();
   const stored=localStorage.getItem(draftStore);
   const records=readLedger();
   if(stored && JSON.parse(stored).length!==records.length)throw Error('Some records could not be read. Check the ledger before exporting.');
   const screen=JSON.parse(localStorage.getItem(storeKey)||'{}');
   screen.collections||={};screen.forms||={};
   delete screen.editingItem;
   delete screen.forms[59];
   const data={created:new Date().toISOString(),records,preferences:ledgerPreferences(),profile:loadProfile(),
    screen,loans:loanKeys().map(k=>[k.slice(investmentLoans.prefix.length),JSON.parse(localStorage.getItem(k))]),photos:[]};
   let size=0;
   for(const key of new Set(references(data).map(r=>r.receiptKey))){
     const blob=await receiptStore('readonly',s=>s.get(key));
     if(!blob)throw Error('A linked receipt is missing. Check your local attachments.');
     size+=blob.size;
     if(size>maxBytes*.75)throw Error('Receipt photos exceed the backup size limit.');
     const url=await new Promise((resolve,reject)=>{
       const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);
     });
     data.photos.push({key,url});
   }
   if(before!==snapshot())throw Error('Ledger changed during backup. Please try again.');
   validate(data);
   return data;
 }
 function syncing(){return localStorage.getItem('openwalley-sync-email')&&!localStorage.getItem('ow-signed-out');}
 async function restore(data,before){
   const staged=[];
   try{
     const refs=references(data);
     for(const photo of data.photos){
       const id='receipt-'+crypto.randomUUID();
       const [header,encoded]=photo.url.split(',');
       const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
       const blob=new Blob([bytes],{type:header.slice(5,-7)});
       await receiptStore('readwrite',store=>store.add(blob,id));
       staged.push(id);
       for(const ref of refs)if(ref.receiptKey===photo.key)ref.receiptKey=id;
     }
     if(syncing()||before!==snapshot())throw Error('Ledger or sync changed. Reopen your backup.');
     const changes=new Map(loanKeys().map(k=>[k,null]));
     for(const [id,loan] of data.loans)changes.set(investmentLoans.prefix+id,JSON.stringify(loan));
     changes.set(profileKey,data.profile?JSON.stringify(data.profile):null);
     changes.set(profileKey+'-pending',null);
     changes.set(preferenceKey,JSON.stringify(data.preferences));
     changes.set(storeKey,JSON.stringify(data.screen));
     changes.set('openwalley-setup-complete','1');
     changes.set('openwalley-sync-base',null);
     changes.set('openwalley-sync-base-preferences',null);
     changes.set(draftStore,JSON.stringify(data.records));
     // Preserve unrelated settings and prevent a partial restore on quota errors.
     const previous=[...changes.keys()].map(k=>[k,localStorage.getItem(k)]);
     function replace(entries){
       for(const [k] of entries)localStorage.removeItem(k);
       for(const [k,v] of entries)if(v!==null)localStorage.setItem(k,v);
     }
     try{replace([...changes]);}
     catch{replace(previous);throw Error('Insufficient storage. Your previous ledger was kept.');}
   }catch(error){
     for(const id of staged)await receiptStore('readwrite',s=>s.delete(id)).catch(()=>{});
     throw error;
   }
 }
 return function show(container){
   if(!crypto.subtle){container.append(node('p','Use HTTPS or localhost for encrypted backups.'));return;}
   container.append(node('p','Back up your records, accounts, profile, plans, linked receipts and investments. Device locks and sign-in details stay on this device.'));
   for(const create of [true,false]){
     const form=node('form'),status=node('p'),preview=node('div');
     status.setAttribute('role','status');
     const file=node('input');file.type='file';file.accept='.owbak';file.required=true;
     function input(title,control){
       const label=node('label',title);label.append(control);form.append(label);
     }
     form.append(node('h2',create?'Create encrypted backup':'Recover from a file'));
     if(create)form.append(node('p','Use at least 12 characters. Save your password separately. Lost passwords cannot be reset.'));
     else input('Backup file',file);
     const password=node('input');password.type='password';password.autocomplete=create?'new-password':'current-password';password.required=true;
     if(create)password.minLength=12;
     input(create?'New backup password':'Backup password',password);
     const confirm=password.cloneNode();
     if(create)input('Confirm backup password',confirm);
     const submit=node('button',create?'Download encrypted backup':'Preview recovery','primary');
     submit.type='submit';form.append(submit,status,preview);
     form.oninput=e=>{if(!preview.contains(e.target)){preview.replaceChildren();status.textContent='';}};
     form.onsubmit=async e=>{
       e.preventDefault();preview.replaceChildren();
       if(create && password.value!==confirm.value){status.textContent='Passwords do not match.';return;}
       submit.disabled=password.disabled=confirm.disabled=file.disabled=true;
       status.textContent=create?'Encrypting…':'Checking file…';
       try{
         if(create){
           const blob=await seal(await collect(),password.value);
           if(!form.isConnected || document.documentElement.hasAttribute('data-locked'))return;
           const a=node('a');a.href=URL.createObjectURL(blob);a.download='OpenWalley-'+localDate()+'.owbak';a.click();
           setTimeout(()=>URL.revokeObjectURL(a.href),30000);
           status.textContent='Download requested. Keep the file somewhere safe and verify it with Preview recovery.';
           form.reset();
         }else{
           const data=await open(file.files[0],password.value);
           password.value='';
           const before=snapshot();
           status.textContent=data.records.length+' records · '+data.preferences.currency+' · '+data.photos.length+' receipts · '+new Date(data.created).toLocaleString();
           if(syncing()){preview.append(node('p','Sign out of sync before replacing this local ledger.'));return;}
           const choice=node('label'),check=node('input');check.type='checkbox';
           choice.append(check,' Replace this device’s ledger and plans. I have saved any data I need.');
           const apply=button('Replace local ledger',async()=>{
             if(!check.checked)return;
             apply.disabled=check.disabled=submit.disabled=file.disabled=password.disabled=true;
             try{await restore(data,before);location.replace('home.html');}
             catch(err){status.textContent=err.message;preview.replaceChildren();submit.disabled=file.disabled=password.disabled=false;}
           },'primary');
           apply.disabled=true;check.onchange=()=>apply.disabled=!check.checked;
           preview.append(choice,apply);
         }
       }catch(error){status.textContent=error.message;}
       finally{submit.disabled=password.disabled=confirm.disabled=file.disabled=false;}
     };
     container.append(form);
   }
 };
})();
