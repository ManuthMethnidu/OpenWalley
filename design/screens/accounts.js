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
  input.required=true;input.maxLength=48;input.value=name||'';input.readOnly=!!name;
  const amountLabel=node('label','Opening balance · '+currencyCode),amount=node('input');
  amount.type='number';amount.step='0.01';amount.min='-999999999.99';amount.max='999999999.99';amount.inputMode='decimal';amount.required=true;amount.value=(oldTotal/100).toFixed(2);
  const error=node('p');error.setAttribute('role','status');
  nameLabel.append(input);amountLabel.append(amount);const save=node('button','Save','primary');save.type='submit';
  form.append(nameLabel,amountLabel,save,error);
  form.onsubmit=e=>{
    e.preventDefault();
    const prefs=ledgerPreferences(),n=input.value.trim(),cents=Math.round(Number(amount.value)*100);
    if(!n||n==='All accounts'||n in Object.prototype||(!name&&prefs.accounts.includes(n))){error.textContent='Enter a unique account name.';return;}
    if(!prefs.accounts.includes(n)&&prefs.accounts.length>=100){error.textContent='This ledger supports 100 accounts.';return;}
    const fresh=readLedger(),before=fresh.filter(r=>r.account===n&&isOpening(r));
    if(name && before.reduce((s,r)=>s+r.cents,0)!==oldTotal){error.textContent='The opening balance changed. Reopen the account to edit it.';return;}
    const next=fresh.filter(r=>r.account!==n||!isOpening(r));
    if(cents)next.unshift({id:before[0]?.id||'opening-'+encodeURIComponent(n),category:'Opening',account:n,title:'Opening balance',dateTime:before[0]?.dateTime||localDate()+'T'+new Date().toTimeString().slice(0,5),cents});
    localStorage.setItem(draftStore,JSON.stringify(next));
    savePreferences({...prefs,accounts:[...new Set([...prefs.accounts,n])]});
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
  const select=node('select'),label=node('label','Base currency'),result=node('div');
  currencyOptions(select,currencyCode);label.append(select);surface.append(label,result);
  result.textContent='Loading exchange rates…';
  const key='ow-exchange-rates';
  let snapshot,offline=false;
  try{snapshot=JSON.parse(localStorage.getItem(key));}catch{}
  const age=Date.now()-snapshot?.savedAt;
  if(!snapshot?.rates || !(age>=0 && age<(snapshot.stale?60000:600000))){
    try{
      if(window.openWalleySyncAvailable===false)throw Error('Offline ledger');
      const fresh=await hostedApi('rates');
      if(!fresh?.rates?.USD || !fresh.date)throw Error('Missing rates');
      snapshot={...fresh,savedAt:Date.now()};
      try{localStorage.setItem(key,JSON.stringify(snapshot));}catch{}
    }catch{offline=true;}
  }
  function display(){
    result.replaceChildren();
    if(!snapshot?.rates?.[select.value]){result.textContent=snapshot?'No reference rate available for this currency.':'No cached rates. Connect to a hosted ledger to refresh rates.';return;}
    result.append(node('p',(offline||snapshot.stale?'Last known rates · ':'Reference rates · ')+snapshot.date+' · 1 '+select.value));
    for(const [code,value] of Object.entries(snapshot.rates).sort()){
      if(code===select.value)continue;
      const line=node('div','','datum');line.append(node('span',code),node('strong',(value/snapshot.rates[select.value]).toLocaleString('en',{maximumSignificantDigits:6})));result.append(line);
    }
  }
  select.onchange=display;display();
}
