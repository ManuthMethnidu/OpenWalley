function openAccount(name){
  sessionStorage.setItem('ow-account',name);
  go(171);
}
function isOpening(r){
  return r.category==='Opening'&&!r.id?.startsWith('adjust-');
}
function accountDetail(){
  const accounts=ledgerPreferences().accounts;
  const selected=sessionStorage.getItem('ow-account');
  const name=accounts.includes(selected)?selected:accounts[0];
  if(!name){accountManager();return;}
  const snapshot=localStorage.getItem(draftStore);
  const rows=readLedger();
  const masked=displayPreferences.masked;
  const format=cents=>masked?maskAmount():currencyCode+' '+number(cents/100);
  const data=ledgerCharts.summarize(rows,'30 days',name);
  const balance=data.balances[name]||0;
  const metric=node('section','','metric');
  metric.append(node('span',name+' · Today'),node('strong',format(balance)));
  surface.append(metric,ledgerCharts.series('Last 30 days',data,masked));
  function adjust(reset){
    const form=node('form'),label=node('label','New balance · '+currencyCode),amount=node('input');
    amount.type='number';amount.step='0.01';amount.required=true;amount.inputMode='decimal';
    amount.value=reset?'0':masked?'':(balance/100).toFixed(2);
    amount.readOnly=reset;label.append(amount);
    const info=node('p'),submit=node('button',reset?'Confirm reset':'Save adjustment','primary');
    submit.type='submit';
    const delta=()=>Math.round(Number(amount.value)*100)-balance;
    amount.oninput=()=>{info.textContent=amount.value?'Adjustment · '+format(delta())+'. Records stay in your ledger. Income and spending stay unchanged.':'';};
    amount.oninput();form.append(label,info,submit);
    form.onsubmit=e=>{
      e.preventDefault();
      if(localStorage.getItem(draftStore)!==snapshot||!ledgerPreferences().accounts.includes(name)){
        info.textContent='The ledger changed. Reopen this account first.';return;
      }
      let change=delta();
      if(!Number.isSafeInteger(change)||Math.abs(change)>99999999999*100){info.textContent='Enter a smaller adjustment.';return;}
      const next=rows.slice(),dateTime=localDate()+'T'+new Date().toTimeString().slice(0,5);
      while(change){
        const cents=Math.sign(change)*Math.min(Math.abs(change),99999999999);
        next.unshift({id:'adjust-'+crypto.randomUUID(),category:'Opening',account:name,title:'Balance adjustment',dateTime,cents});
        change-=cents;
      }
      try{localStorage.setItem(draftStore,JSON.stringify(next));}
      catch{info.textContent='Storage full. Adjustment was not saved.';return;}
      window.dispatchEvent(new Event('ledgerchange'));sheet.close();go(171);
    };
    openSheet(reset?'Reset '+name+' to zero?':'Adjust '+name,form);
  }
  surface.append(button('Adjust balance',()=>adjust(false),'primary'),
    row('Edit opening balance',0,()=>accountEditor(name)),
    row('Reset to zero',0,()=>adjust(true)),node('h2','Recent records'));
  const recent=rows.filter(r=>r.account===name||r.destination===name)
    .sort((a,b)=>(b.dateTime||'').localeCompare(a.dateTime||'')).slice(0,5);
  for(const r of recent){
    const line=node('div','','datum');line.append(node('span',r.title),node('strong',format(r.destination===name?-r.cents:r.cents)));surface.append(line);
  }
  surface.append(row('View records',0,()=>{sessionStorage.setItem('ow-record-account',name);go('home.html#records');}),row('All accounts',3));
}
function accountManager(){
  const prefs=ledgerPreferences();
  for(const name of prefs.accounts)surface.append(row(name,0,()=>openAccount(name)));
  for(const item of state.collections.accounts||[]){if(!prefs.accounts.includes(item.title))surface.append(row(item.title,0,()=>accountEditor(item.title)));}
  surface.append(button('Add account',()=>accountEditor(null),'primary'));
}
function accountEditor(name){
  const rows=readLedger();
  const originals=rows.filter(r=>r.account===name&&isOpening(r));
  const oldTotal=originals.reduce((s,r)=>s+r.cents,0);
  const form=node('form'),nameLabel=node('label','Account name'),input=node('input');
  input.required=true;input.maxLength=48;input.value=name||'';
  const amountLabel=node('label','Opening balance · '+currencyCode),amount=node('input');
  amount.type='number';amount.step='0.01';amount.min='-999999999.99';amount.max='999999999.99';amount.inputMode='decimal';amount.required=true;amount.value=(oldTotal/100).toFixed(2);
  const error=node('p');error.setAttribute('role','status');
  nameLabel.append(input);amountLabel.append(amount);const save=node('button','Save','primary');save.type='submit';
  form.append(nameLabel,amountLabel,save,error);
  form.onsubmit=e=>{
    e.preventDefault();
    const prefs=ledgerPreferences(),n=input.value.trim(),cents=Math.round(Number(amount.value)*100);
    const renaming=!!name && n!==name;
    if(!n||n==='All accounts'||n in Object.prototype||((!name||renaming)&&prefs.accounts.includes(n))){error.textContent='Enter a unique account name.';return;}
    if(!prefs.accounts.includes(n)&&!renaming&&prefs.accounts.length>=100){error.textContent='This ledger supports 100 accounts.';return;}
    const fresh=readLedger(),before=fresh.filter(r=>r.account===(name||n)&&isOpening(r));
    if(name && before.reduce((s,r)=>s+r.cents,0)!==oldTotal){error.textContent='The opening balance changed. Reopen the account to edit it.';return;}
    const migrated=renaming?fresh.map(r=>({...r,account:r.account===name?n:r.account,destination:r.destination===name?n:r.destination})):fresh;
    const next=migrated.filter(r=>r.account!==n||!isOpening(r));
    if(cents)next.unshift({id:before[0]?.id||'opening-'+encodeURIComponent(n),category:'Opening',account:n,title:'Opening balance',dateTime:before[0]?.dateTime||localDate()+'T'+new Date().toTimeString().slice(0,5),cents});
    localStorage.setItem(draftStore,JSON.stringify(next));
    if(renaming){
      for(const col of ['budgets','debts','payments']){
        for(const item of state.collections[col]||[]){
          if(item.fields?.Account===name)item.fields.Account=n;
        }
      }
      state.collections.accounts=(state.collections.accounts||[]).map(item=>item.title===name?{...item,title:n,fields:{...item.fields,Name:n}}:item);
      persist();
      savePreferences({...prefs,accounts:prefs.accounts.map(a=>a===name?n:a)});
      sessionStorage.setItem('ow-account',n);
    }else{
      savePreferences({...prefs,accounts:[...new Set([...prefs.accounts,n])]});
    }
    sheet.close();go(3);
  };
  if(name)form.append(button('Delete account',()=>{
    if(!confirm('Delete '+name+' from active accounts? Existing records stay in your history.'))return;
    const prefs=ledgerPreferences();
    state.collections.accounts=(state.collections.accounts||[]).filter(item=>item.title!==name);persist();
    savePreferences({...prefs,accounts:prefs.accounts.filter(n=>n!==name)});
    sheet.close();go(3);
  },'secondary'));
  openSheet(name||'Add account',form);
}
async function showRates(){
  let host=surface.querySelector('[data-rates]');
  if(!host){host=node('section');host.dataset.rates='';surface.append(host);}
  const select=node('select'),label=node('label','Base currency'),refresh=button('Refresh rates',()=>load(true),'secondary'),result=node('div');
  const amountLabel=node('label','Convert amount'),amount=node('input'),target=node('select'),targetLabel=node('label','To currency'),converted=node('p','','datum');
  amount.type='number';amount.step='any';amount.min='0';amount.inputMode='decimal';amount.value='1';
  currencyOptions(select,currencyCode);
  currencyOptions(target,currencyCode==='USD'?'LKR':'USD');
  label.append(select);amountLabel.append(amount);targetLabel.append(target);
  host.replaceChildren(label,amountLabel,targetLabel,converted,refresh,result);
  let snapshot=null;
  function updateConverter(){
    converted.replaceChildren();
    const a=Number(amount.value),r1=snapshot?.rates?.[select.value],r2=snapshot?.rates?.[target.value];
    if(!(r1>0 && r2>0) || !Number.isFinite(a) || a<0){converted.hidden=true;return;}
    converted.hidden=false;
    const out=(a*r2/r1).toLocaleString('en',{maximumFractionDigits:2});
    converted.append(node('span',a.toLocaleString('en',{maximumFractionDigits:2})+' '+select.value),node('strong',out+' '+target.value));
  }
  function display(){
    result.replaceChildren();
    updateConverter();
    if(!snapshot?.rates?.[select.value]){result.textContent=snapshot?'No reference rate available for this currency.':'Rates unavailable offline. Try Refresh rates when connected.';return;}
    result.append(node('p',(snapshot.offline||snapshot.stale?'Last known rates · ':'Reference rates · ')+snapshot.date+' · 1 '+select.value));
    for(const [code,value] of Object.entries(snapshot.rates).sort()){
      if(code===select.value)continue;
      const line=node('div','','datum');line.append(node('span',code),node('strong',(value/snapshot.rates[select.value]).toLocaleString('en',{maximumSignificantDigits:6})));result.append(line);
    }
  }
  async function load(force=false){
    refresh.disabled=true;
    result.textContent='Loading exchange rates…';
    snapshot=await ledgerRates.load({force,allowPublic:force || !ledgerRates.readCache()?.rates});
    refresh.disabled=false;
    display();
  }
  select.onchange=amount.oninput=target.onchange=display;
  await load(false);
}
async function fillCurrencyRate(){
  const form=surface.querySelector('form'),status=byId('feedback');
  const model=drafts.get(57);
  if(!form || !model)return;
  const target=model.Currency||currencyCode;
  status.textContent='Loading exchange rate…';
  const snapshot=await ledgerRates.load({force:true,allowPublic:true,pair:[currencyCode,target]});
  if(!(snapshot?.rates?.[currencyCode]>0 && snapshot?.rates?.[target]>0)){status.textContent='Exchange rate unavailable for '+target+'.';return;}
  const rate=snapshot.rates[target]/snapshot.rates[currencyCode];
  const inverse=1/rate;
  const updates={Rate:String(Number(rate.toPrecision(6))),'Inverse rate':String(Number(inverse.toPrecision(6))),Code:model.Code||target,Symbol:model.Symbol||target};
  Object.assign(model,updates);
  for(const [k,v] of Object.entries(updates)){const el=form.elements[k];if(el)el.value=v;}
  status.textContent='Updated '+currencyCode+' / '+target+' ('+snapshot.date+').';
}
async function currencySwitcher(){
  const form=node('form'),label=node('label','Base currency'),select=node('select'),info=node('p'),submit=node('button','Convert and save','primary');
  submit.type='submit';submit.disabled=true;
  currencyOptions(select,currencyCode);label.append(select);
  info.setAttribute('role','status');
  form.append(label,info,submit);
  openSheet('Change base currency',form);
  let snapshot=await ledgerRates.load({allowPublic:true});
  function update(){
    const next=select.value;
    if(next===currencyCode){info.textContent=currencyCode+' is already the active base currency.';submit.disabled=true;return;}
    const r1=snapshot?.rates?.[currencyCode],r2=snapshot?.rates?.[next];
    if(!(r1>0 && r2>0)){info.textContent='Exchange rates are required to convert from '+currencyCode+' to '+next+'.';submit.disabled=true;return;}
    const factor=r2/r1;
    info.textContent='1 '+currencyCode+' = '+factor.toLocaleString('en',{maximumSignificantDigits:6})+' '+next+' ('+snapshot.date+'). Existing records and local plans will be converted.';
    submit.disabled=false;
  }
  select.onchange=async()=>{
    if(!snapshot?.rates?.[select.value])snapshot=await ledgerRates.load({force:true,allowPublic:true,pair:[currencyCode,select.value]});
    update();
  };
  update();
  form.onsubmit=e=>{
    e.preventDefault();
    const next=select.value;
    if(next===currencyCode || !(snapshot?.rates?.[currencyCode]>0 && snapshot?.rates?.[next]>0))return;
    const raw=localStorage.getItem(draftStore);
    const rows=readLedger();
    if(raw && JSON.parse(raw).length!==rows.length){info.textContent='Check unread records before converting.';return;}
    try{
      const convertedRows=rows.map(r=>({...r,cents:ledgerRates.convert(r.cents,currencyCode,next,snapshot.rates)}));
      const factor=snapshot.rates[next]/snapshot.rates[currencyCode];
      for(const col of ['budgets','debts','payments']){
        for(const item of state.collections[col]||[]){
          if((item.fields?.Currency||currencyCode)!==currencyCode)continue;
          const val=Number(item.fields.Amount);
          if(Number.isFinite(val)&&val>0)item.fields.Amount=(Math.round(val*100*factor)/100).toFixed(2);
          item.fields.Currency=next;
        }
      }
      if(Array.isArray(state.collections.currencies)){
        state.collections.currencies=state.collections.currencies
          .filter(item=>item.title!==next&&item.fields?.Currency!==next)
          .map(item=>{
            const code=item.fields?.Currency||item.title,rTarget=snapshot?.rates?.[code];
            if(!(rTarget>0))return item;
            const nextRate=rTarget/snapshot.rates[next];
            return {...item,fields:{...item.fields,Rate:String(Number(nextRate.toPrecision(6))),'Inverse rate':String(Number((1/nextRate).toPrecision(6)))}};
          });
      }
      const loanBackup=[];
      for(const k of Object.keys(localStorage).filter(x=>x.startsWith(investmentLoans.prefix))){
        const item=JSON.parse(localStorage.getItem(k));
        loanBackup.push([k,localStorage.getItem(k)]);
        if(item && typeof item.principal==='number')item.principal=ledgerRates.convert(item.principal,currencyCode,next,snapshot.rates);
        else if(item && typeof item.cents==='number')item.cents=ledgerRates.convert(item.cents,currencyCode,next,snapshot.rates);
        localStorage.setItem(k,JSON.stringify(item));
      }
      const prevStore=localStorage.getItem(storeKey);
      try{
        localStorage.setItem(draftStore,JSON.stringify(convertedRows));
        persist();
        savePreferences({...ledgerPreferences(),currency:next});
      }catch(err){
        if(raw===null)localStorage.removeItem(draftStore);else localStorage.setItem(draftStore,raw);
        if(prevStore===null)localStorage.removeItem(storeKey);else localStorage.setItem(storeKey,prevStore);
        for(const [k,v] of loanBackup)localStorage.setItem(k,v);
        throw err;
      }
      sheet.close();
      location.reload();
    }catch(err){info.textContent=err.message;}
  };
}
