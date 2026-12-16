function accountManager(){
  const prefs=ledgerPreferences();
  for(const name of prefs.accounts)surface.append(row(name,0,()=>accountEditor(name)));
  for(const item of state.collections.accounts||[]){if(!prefs.accounts.includes(item.title))surface.append(row(item.title,0,()=>accountEditor(item.title)));}
  surface.append(button('Add account',()=>accountEditor(null),'primary'));
}
function accountEditor(name){
  const rows=readLedger();
  const originals=rows.filter(r=>r.account===name&&r.category==='Opening');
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
    const fresh=readLedger(),before=fresh.filter(r=>r.account===n&&r.category==='Opening');
    if(name && before.reduce((s,r)=>s+r.cents,0)!==oldTotal){error.textContent='The opening balance changed. Reopen the account to edit it.';return;}
    const next=fresh.filter(r=>r.account!==n||r.category!=='Opening');
    if(cents)next.push({id:before[0]?.id||'opening-'+encodeURIComponent(n),category:'Opening',account:n,title:'Opening balance',dateTime:before[0]?.dateTime||localDate()+'T'+new Date().toTimeString().slice(0,5),cents});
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
