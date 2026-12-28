'use strict';
const byId = id => document.getElementById(id);
const surface = byId('surface');
const sheet = byId('sheet');
const body = byId('sheet-body');
const storeKey = 'openwalley-screen-prototype-v1';
let state;
try { state = JSON.parse(localStorage.getItem(storeKey)) || {}; } catch { state = {}; }
state.forms ||= {}; state.collections ||= {}; state.items ||= {};
let current, pendingMessage = '', stopScanner = null, lastList = state.lastList || 'Weekly shop';
const drafts = new Map();
const number = n => Number(n).toLocaleString('en-GB',{maximumFractionDigits:2});
const displayAmount = value => displayPreferences.masked ? maskAmount() : number(value);
const localDate = () => {
  const now = new Date(); return new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
};
function persist() {
  try { localStorage.setItem(storeKey,JSON.stringify(state)); return true; }
  catch { pendingMessage = 'Browser storage is full or unavailable. Changes last for this session.'; return false; }
}
function node(tag,text='',cls='') {
  const el=document.createElement(tag); if(text!==undefined) el.textContent=text; if(cls) el.className=cls; return el;
}
function button(text,fn,cls='') {
  const el=node('button',text,cls); el.type='button'; el.onclick=fn; return el;
}
function route(target) { return typeof target==='number' ? '#'+target : target; }
function go(target) {
  if(typeof target==='number' && location.hash===route(target)) renderRoute();
  else location.href=route(target);
}
function anchor(text,to,cls='') {
  if(typeof to==='string' && to.startsWith('#') && !['#menu','#index'].includes(to)) return button(text,()=>special(to,text),cls);
  const el=node('a',text,cls); el.href=route(to);return el;
}
function row(text,to,action) {
  const el=action?button('',action,'navrow'):anchor('',to,'navrow');
  el.append(node('span',text),node('span','›'));return el;
}
function openSheet(title,...contents) {
  body.replaceChildren(node('h2',title),...contents); if(!sheet.open)sheet.showModal();
}
byId('dismiss').onclick=()=>sheet.close();
const symbols={
 wallet:'M3 6h16v14H3z M4 6l12-4v4 M14 12h7v5h-7z',
 chart:'M3 3v18h18 M6 16l5-6 4 2 6-7',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 6v6l4 3',
 goal:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0 M12 12l8-8',
 bank:'M2 9l10-6 10 6H2z M5 11v7 M10 11v7 M15 11v7 M19 11v7 M2 21h20',
 rules:'M3 6h18 M3 12h18 M3 18h18 M7 4v4 M15 10v4 M9 16v4',
 card:'M2 5h20v14H2z M2 9h20 M5 15h5',
 warranty:'M12 2l8 4v6c0 5-4 8-8 10-4-2-8-5-8-10V6z M8 12l3 3 5-6',
 budget:'M4 3h16v18H4z M7 7h10 M7 12h3 M13 12h4 M7 16h3 M13 16h4',
 group:'M10 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M2 20v-3a5 5 0 0 1 10 0v3 M15 4a3 3 0 0 1 0 6 M16 13a5 5 0 0 1 5 5v2',
 import:'M12 2v13 M7 10l5 5 5-5 M3 16v5h18v-5',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 11v5 M12 7.5h.01'
};
function icon(name) {
 const el=categoryIcon(name==='basket'?'Groceries':'Other');
 if(symbols[name])el.firstChild.setAttribute('d',symbols[name]);return el;
}
function panel(title,copy) {
 const el=node('div','','hero');if(current.icon)el.append(icon(current.icon));el.append(node('h2',title));if(copy)el.append(node('p',copy));return el;
}
function ledger(mode,masked,query='') {
 masked=masked||displayPreferences.masked;
 const el=node('section');const records=readLedger();
 if(mode==='records'){
   const selected=ledgerUI.search(records,query);
   selected.forEach(r=>el.append(row(r.title+' · '+(masked?maskAmount():currencyCode+' '+number(r.cents/100)),'home.html#records')));
   if(!selected.length)el.append(node('p','No matching records.'));return el;
 }
 const totals={...opening};
 for(const r of records){totals[r.account]=(totals[r.account]||0)+r.cents;if(r.destination)totals[r.destination]=(totals[r.destination]||0)-r.cents;}
 const metric=node('div','','metric');metric.append(node('small',mode==='cash'?'Cash balance':'Total balance'),node('strong',masked?maskAmount()+' '+currencyCode:number((mode==='cash'?totals.Cash:ledgerPreferences().accounts.reduce((s,n)=>s+(totals[n]||0),0))/100)+' '+currencyCode));el.append(metric);
 if(mode!=='cash')for(const name of ledgerPreferences().accounts)el.append(row(name+' · '+(masked?maskAmount():number((totals[name]||0)/100)),name==='Cash'?171:3));
 return el;
}
function special(to,label) {
 if(to==='#copy') {
   const input=node('input');input.value=current.id===82?lastList:'OpenWalley';input.readOnly=true;openSheet('Share',input);input.select();return;
 }
 if(['#csv','#xls','#print'].includes(to)){
   const filters=drafts.get(67)||state.forms[67]||{};
   const data=readLedger().filter(r=>{
    const stamp=r.dateTime?.slice(0,10)||'2026-12-'+String(r.day||1).padStart(2,'0');
    return (!filters.Account||filters.Account==='All'||[r.account,r.destination].includes(filters.Account))
      &&(!filters.Type||filters.Type==='All'||filters.Type===(r.destination?'Transfer':r.cents>0?'Income':'Expense'))
      &&(!filters.From||stamp>=filters.From)&&(!filters.To||stamp<=filters.To)
      &&(!filters['Payment type']||filters['Payment type']==='All'||filters['Payment type']===(r.metadata?.['Payment type']||r.account))
      &&(filters['Include transfers']!==false||!r.destination);
   });
   const rows=[['Name','Account','Category','Amount ('+currencyCode+')','Date','Destination'],...data.map(r=>[r.title,r.account,r.category,r.cents/100,r.dateTime||('2026-12-'+String(r.day||1).padStart(2,'0')),r.destination||''])];
   if(to==='#print'){
     const print=document.createElement('section');print.id='print-ledger';print.append(node('h1','Records'));
     const table=node('table');table.dataset.responsive='';for(const record of rows){const tr=node('tr');record.forEach((cell,i)=>{const td=node('td',cell);td.dataset.label=rows[0][i];tr.append(td);});table.append(tr);}print.append(table);
     document.body.append(print);window.print();print.remove();return;
   }
   const csvCell=v=>typeof v==='number'?String(v):'"'+String(v).replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"';
   const xmlCell=v=>'<Cell><Data ss:Type="'+(typeof v==='number'?'Number':'String')+'">'+String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')+'</Data></Cell>';
   const xml='<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Records"><Table>'+rows.map(r=>'<Row>'+r.map(xmlCell).join('')+'</Row>').join('')+'</Table></Worksheet></Workbook>';
   const spreadsheet=to==='#xls',content=spreadsheet?xml:rows.map(r=>r.map(csvCell).join(',')).join('\n');
   const fileName = spreadsheet ? 'openwalley-records.xml' : 'openwalley-records.csv';
   const mimeType = spreadsheet ? 'application/xml' : 'text/csv';
   const exporter = window.Capacitor?.Plugins?.LedgerExport;
   if (exporter) {
     exporter.save({content, fileName, mimeType}).catch(() => {
       openSheet('Export', node('p','Could not save the file. Choose another location and try again.'));
     });
     return;
   }
   const url=URL.createObjectURL(new Blob([content],{type:mimeType}));
   const a=node('a');a.href=url;a.download=fileName;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;
 }
 if(to==='#signup'){
   if(window.openWalleyTrial && window.openWalleySyncAvailable!==false){location.href='sync.html';return;}
   const email=node('input');email.type='email';email.placeholder='you@example.com';email.autocomplete='off';const lab=node('label','Email');lab.append(email);
   openSheet('Hosted account',node('p','Hosted registration is unavailable. No information is sent.'),lab,anchor('Continue offline','home.html','primary-link'));return;
 }
 if(to==='#rates'){if(current?.id===57)fillCurrencyRate();else go(70);return;}
 if(to==='#base'){currencySwitcher();return;}
 if(to==='#delete-ledger'){confirmDeleteLedger();return;}
 if(to==='#delete-shopping'){
   if(!confirm('Delete shopping list "'+lastList+'" and all its items?'))return;
   delete state.items[lastList];
   state.collections.shopping=(state.collections.shopping||[]).filter(i=>i.title!==lastList);
   if(state.lastList===lastList)delete state.lastList;
   persist();go(78);return;
 }
 if(to==='#group'||to==='#subcategory'){
   if(to==='#subcategory'){openSheet(label,node('p','Category nature: '+(current.fields?.find(f=>f.name==='Category nature')?.value||'Want')),anchor('Add subcategory',current.title==='Miscellaneous'?26:10));return;}
   const input=node('input');input.placeholder='Group name';openSheet('Create local group',input,button('Create',()=>{if(!input.value.trim())return;(state.collections.groups||=[]).push({title:input.value.trim()});persist();sheet.close();renderRoute();},'primary'));return;
 }
 const info={'#terms':['Terms of service','You can use your ledger locally or sign in for hosted sync.'],'#privacy':['Privacy','Your ledger is stored on this device. When you enable sync, records, currency and account names also sync to your hosted account.'], '#social':[label,'No project profile has been configured for this service.']};
 const [title,copy]=info[to]||[label,''];openSheet(title,node('p',copy));
}
const menuGroups=[
 ['Ledger',[['Home','home.html','wallet'],['Records','home.html#records','budget'],['Accounts',3,'bank'],['Statistics',127,'chart']]],
 ['Planning',[['Budgets',114,'budget'],['Planned payments',118,'clock'],['Goals',85,'goal'],['Debts',96,'bank'],['Investments',30,'chart']]],
 ['Tools',[['Shopping lists',78,'basket'],['Warranties',76,'warranty'],['Loyalty cards',72,'card'],['Currency rates',70,'chart'],['Imports',68,'import'],['Exports',67,'import']]],
 ['Preferences',[['Settings',1,'rules'],['Notifications',167,'clock'],['Replay onboarding','index.html?tour=1','wallet'],['About OpenWalley',194,'info']]]
];
function menu() {
 surface.append(node('h1','Menu'));
 const [ledgerTitle,ledgerItems]=menuGroups[0];
 surface.append(node('h2',ledgerTitle));
 const primaryGrid=node('div','','menu-grid menu-grid-primary');
 for(const [name,id,symbol] of ledgerItems){
  const item=anchor('',id);item.append(icon(symbol),node('span',name));primaryGrid.append(item);
 }
 surface.append(primaryGrid);

 const [planTitle,planItems]=menuGroups[1];
 surface.append(node('h2',planTitle));
 const planList=node('div','','menu-list');
 for(const [name,id,symbol] of planItems){
  const item=anchor('',id,'menu-row');
  const left=node('span','','menu-row-lead');left.append(icon(symbol),node('span',name));
  item.append(left,node('span','›'));planList.append(item);
 }
 surface.append(planList);

 const settingsRow=anchor('',1,'menu-row menu-row-solo');
 const sLeft=node('span','','menu-row-lead');sLeft.append(icon('rules'),node('span','Settings'));
 settingsRow.append(sLeft,node('span','›'));
 surface.append(settingsRow);

 const toolsItems=menuGroups[2][1];
 const prefItems=menuGroups[3][1].filter(([,id])=>id!==1);
 for(const [title,items] of [['Tools',toolsItems],['More preferences',prefItems]]){
  const det=node('details','','menu-disclosure');
  const sum=node('summary');const meta=node('span','','menu-disclosure-meta');meta.append(node('span',String(items.length),'menu-count'));sum.append(node('span',title),meta);
  const list=node('div','','menu-list');
  for(const [name,id,symbol] of items){
   const item=anchor('',id,'menu-row');
   const left=node('span','','menu-row-lead');left.append(icon(symbol),node('span',name));
   item.append(left,node('span','›'));list.append(item);
  }
  det.append(sum,list);surface.append(det);
 }
}
const parentRoute = id => {
 if(id===192)return 30;
 if(id===193||id===194||id===167)return 1;
 if(id===171)return 3;
 if([2,3,5,27,40,45,47,56,58,59,60,61].includes(id))return 1;
 if(id>=6&&id<=26)return id===10?7:id===26?25:5;
 if(id>=28&&id<=39)return id===28||id===39?27:3;
 if(id>=41&&id<=44)return 40;if(id>=48&&id<=55)return 47;
 if(id>=79&&id<=84)return 78;if(id>=86&&id<=95)return 85;
 if(id>=97&&id<=113)return 96;if(id>=115&&id<=117)return 114;
 if(id>=119&&id<=125)return 118;if(id>=127&&id<=152)return 126;
 if(id>=157&&id<=165)return 153;if(id>=167&&id<=180)return 166;
 return 0;
};
function navigation(c) {
 const line=node('div','','eyeline');const parent=parentRoute(c.id);line.append(anchor(parent?'‹ '+screens.get(parent).title:'‹ Menu',parent||'#menu'));surface.append(line,node('h1',c.title));
 if(c.tabs){const tabs=node('nav','','pills');tabs.setAttribute('aria-label',c.title+' sections');
 for(const t of c.tabs){const a=anchor(t.text,t.to,'pill');if(c.id===t.to||c.variant?.startsWith(t.text+' ·'))a.setAttribute('aria-current','page');tabs.append(a);}surface.append(scrollRow(tabs));}
}
function renderField(spec,model,update) {
 const val=model[spec.name]??spec.value??(spec.kind==='date' && !['From','To'].includes(spec.name)?localDate():'');
 model[spec.name]=val;
 if(spec.options?.length>5)return ledgerUI.optionMenu(spec.name,spec.options,val,update);
 if(spec.options){const group=node('fieldset');group.append(node('legend',spec.name));const opts=node('div','','options');group.append(scrollRow(opts));
 for(const opt of spec.options){const lab=node('label');const input=node('input');input.type='radio';input.name=spec.name;input.value=opt;input.checked=val===opt;input.onchange=()=>update(spec.name,opt);lab.append(input,node('span',opt));opts.append(lab);}return group;}
 const lab=node('label',spec.name,spec.kind==='toggle'?'toggle':'');const input=node('input');input.name=spec.name;
 if(current?.id===2 && ['Name','First name','Last name'].includes(spec.name))input.maxLength=32;
 input.type=spec.kind==='toggle'?'checkbox':spec.kind==='date'?'date':spec.kind==='number'?'number':'text';
 if(input.type==='number'){input.step='any';input.inputMode='decimal';}
 if(input.type==='checkbox')input.checked=Boolean(val);else input.value=val;
 input.oninput=()=>update(spec.name,input.type==='checkbox'?input.checked:input.value);
 lab.append(input);return lab;
}
function saveModel(c,model){
 if(c.id===122 || (c.collection==='payments' && model.Frequency==='Recurrent')){
   if(!Number.isInteger(+model.Every)||+model.Every<1||+model.Every>999){
     byId('feedback').textContent='Choose a repeat interval from 1 to 999.';return;
   }
 }
 if(c.collection==='payments'&&!model['Start date']){byId('feedback').textContent='Choose a start date.';return;}
 if(c.collection==='budgets' && model.Currency!==currencyCode){
   byId('feedback').textContent='Use '+currencyCode+' to compare spending in this ledger.';return;
 }
 if(['payments','debts','budgets','goals'].includes(c.collection)){
   const key=c.collection==='goals'?'Target amount':'Amount';
   const value=Number(model[key]);
   if(!Number.isFinite(value)||value<=0||value>=1e9||Math.abs(value-Math.round(value*100)/100)>1e-8){
     const input=surface.querySelector('input[name="'+key+'"]');
     if(input){markInvalid(input);input.focus();}
     byId('feedback').textContent='Enter a positive amount below one billion with up to two decimal places.';
     return;
   }
 }
 if(c.id===2 && deviceProfile){
   const name=String(model.Name||'').trim(), age=String(model.Age||'');
   if(name.length>32){byId('feedback').textContent='Use up to 32 characters for your name.';return;}
   if(!name || (age && (!/^\d+$/.test(age) || Number(age)<1 || Number(age)>120))){
     byId('feedback').textContent='Enter a name and a valid age, or leave age empty.';return;
   }
   try { localStorage.setItem(profileKey,JSON.stringify({...loadProfile(),name,age:age||null})); }
   catch { byId('feedback').textContent='Could not save the profile on this device.';return; }
 }
 state.forms[c.id]={...model};
 if(c.collection){
   let collectionName=c.collection;
   if(c.collection==='subcategory'){
     const parent=state.categoryOrigin||c.saveTo;
     collectionName='sub-'+screens.get(parent).title;c={...c,saveTo:parent};
   }
   const bank=state.collections[collectionName] ||= [];
   const title=String(model.Name||model['Card name']||model.Code||model.Currency||model.Card||'').trim();
   if(!title){const input=surface.querySelector('input[name=Name],input[name="Card name"]');if(input){markInvalid(input);input.focus();}byId('feedback').textContent='Enter a name before saving.';return;}
   const original=state.editingItem?.collection===collectionName?state.editingItem.title:title;
   const old=bank.find(o=>o.title===original);delete state.editingItem;
   if(old)Object.assign(old,{title,fields:{...model},screen:c.id});
   else bank.push({title,fields:{...model},screen:c.id});
   if(c.collection==='shopping'){lastList=title;state.lastList=title;}
 }
 if([35,111,121,129,177].includes(c.id)){
   const target=c.saveTo;const changed=c.id===35?{'Account type':model['Asset type']}:model;
   drafts.set(target,{...drafts.get(target),...changed});
 }
 if(c.id===71)state.ratePair=model.Pair;
 if(c.id===173||c.id===177)state.dashboardPeriod=model.Period;
 if(c.id===112 && (Number(model['First part'])+Number(model['Second part'])!==Number(model['Original amount']))){byId('feedback').textContent='The parts must add up to the original amount.';return;}
 if([164,165].includes(c.id)){try{sessionStorage.setItem('openwalley-next-record',JSON.stringify(model));}catch{}}
 if(c.id===90&&Number(model['Saved amount'])<=0){byId('feedback').textContent='Enter a positive saved amount.';return;}
 if(c.id===90){state.goalSaved=(Number(state.goalSaved)||0)+Number(model['Saved amount']||0);}
 if(c.id===117){const target=state.budgetOrigin||115;const d=drafts.get(target)||{};d.Categories=Object.keys(model).filter(k=>model[k]).join(', ')||'None';drafts.set(target,d);c={...c,saveTo:target};}
 if(c.id===122)drafts.set(120,{...drafts.get(120),...model,Frequency:'Recurrent'});
 if(c.id===91||c.id===92) drafts.set(93,{Name:model.Name});
 if(c.id===105||c.id===106)state.debtAction=c.title;
 if(c.id===115||c.id===116)state.forms[c.id===115?116:115]={...model};
 if([119,120].includes(c.id))state.forms[c.id===119?120:119]={...model};
 if([164,165].includes(c.id))state.forms[c.id===164?165:164]={...model};
 if(c.id===54)drafts.set(51,{...drafts.get(51),Type:model.Type});
 pendingMessage='Saved on this device.';
 if(persist())void deviceFeedback.confirm();
 drafts.delete(c.id);go(c.saveTo);
}
function showForm(c) {
 const model={...state.forms[c.id],...drafts.get(c.id)};drafts.set(c.id,model);
 const form=node('form');
 function cadence(){
   if(c.collection!=='payments')return;
   for(const field of ['Repeat','Every']){
     const input=form.querySelector('[name="'+field+'"]');
     input.closest(field==='Repeat'?'fieldset':'label').hidden=model.Frequency!=='Recurrent';
   }
 }
 function update(key,value){model[key]=value;
  if(key==='Frequency')cadence();
  if([115,116,119,120,164,165].includes(c.id)){
   const sibling=({115:116,116:115,119:120,120:119,164:165,165:164})[c.id];
   drafts.set(sibling,{...model});
  }
  if(c.ledger==='records' && key==='Search records'){const old=surface.querySelector('[data-ledger]');if(old){const fresh=ledger('records',false,value);fresh.dataset.ledger='';old.replaceWith(fresh);}}
  if(c.id===74||c.id===75)barcode(c,model['Card number']);
 }
 const coreFields=new Set(['Name','Card name','Code','Currency','Amount','Target amount','Saved amount','Initial balance','Account','Account type','Asset type','Period','Frequency','Repeat','Every','Start date','Categories','First name','Last name','Email','Pair','First part','Second part','Original amount','Type','Search records','Card number','Note','Date']);
 const splitOptions=c.fields.length>5 && !c.fields.every(f=>f.kind==='toggle') && c.fields.filter(f=>!coreFields.has(f.name)).length>=2;
 const optionalFields=[];
 for(const f of c.fields){
  const control=renderField(f,model,update);
  if(splitOptions && !coreFields.has(f.name))optionalFields.push(control);
  else form.append(control);
 }
 if(optionalFields.length){
  const more=node('details','','more-options');
  more.append(node('summary','More options ('+optionalFields.length+')'));
  for(const el of optionalFields)more.append(el);
  form.append(more);
 }
 cadence();
 if(c.collection==='payments')form.append(node('small','Notify me shows reminders on Home up to seven days ahead. Save to export a calendar reminder.'));
 if(c.collection==='budgets')form.append(node('small','Alerts appear on Home. Trending over projects your daily average through the end of the period. Weeks start on Monday.'));
 if(c.id===90){const pad=node('div','','keypad-grid');for(const n of ['7','8','9','4','5','6','1','2','3','0','.','⌫'])pad.append(button(n,()=>{const field=form.elements['Saved amount'];let v=String(field.value);v=n==='⌫'?v.slice(0,-1):v+n;field.value=v;update('Saved amount',v);}));form.append(pad);}
 if(c.saveTo){const save=node('button',c.saveLabel||'Save','primary');save.type='submit';form.append(save);}
 if(c.collection && state.editingItem?.collection===c.collection && state.editingItem?.title){
   const delTitle=state.editingItem.title;
   const delWrap=node('div','','form-danger');
   delWrap.append(button('Delete',()=>{
     if(!confirm('Delete "'+delTitle+'"?'))return;
     state.collections[c.collection]=(state.collections[c.collection]||[]).filter(item=>item.title!==delTitle);
     delete state.editingItem;drafts.delete(c.id);persist();go(c.saveTo);
   },'danger-link'));
   form.append(delWrap);
 }
 form.onsubmit=e=>{e.preventDefault();if(c.saveTo)saveModel(c,model);};surface.append(form);
}
function drawCollections(c) {
 const key=c.collectionView||(!c.fields&&c.collection);if(!key)return;
 const entries=state.collections[key]||[];
 for(const item of entries){
  let summary=item.title;
  const amountVal=key==='goals'?item.fields?.['Target amount']:key==='debts'?item.fields?.Amount:'';
  if(amountVal)summary+=' · '+displayAmount(amountVal)+' '+(item.fields?.Currency||currencyCode);
  surface.append(row(summary,0,()=>{
  if(key==='shopping'){lastList=item.title;go(81);return;}
  const rows=Object.entries(item.fields||{}).filter(([,v])=>v!=='' && v!==false).map(([k,v])=>{const line=node('div','','datum');line.append(node('span',k),node('strong',displayPreferences.masked && /amount|price|balance|saved already/i.test(k) ? maskAmount() : String(v)));return line;});
  if(key==='loyalty'&&item.fields?.['Card number']){
    const preview=node('div','','loyalty-sheet-code');
    drawCode(preview,item.screen===75||!/^\d+$/.test(String(item.fields['Card number'])),item.fields['Card number']);
    rows.unshift(preview);
  }
  if(item.screen){
    rows.push(button('Edit',()=>{
     state.editingItem={collection:key,title:item.title};drafts.set(item.screen,{...item.fields});sheet.close();go(item.screen);
    },'primary'));
  }
  const delWrap=node('div','','form-danger');
  delWrap.append(button('Delete',()=>{
    if(!confirm('Delete "'+item.title+'"?'))return;
    state.collections[key]=(state.collections[key]||[]).filter(x=>x.title!==item.title);
    persist();sheet.close();renderRoute();
  },'danger-link'));
  rows.push(delWrap);
  openSheet(item.title,...rows);
 }),ledgerUI.shareButton(item.title,item.title));}
}
function shopping(c) {
 const list=state.items[lastList] ||= (c.id===80?[]:[{name:'Milk',price:6,done:c.id===83}]);
 surface.append(node('h2',lastList));const lines=node('div');surface.append(lines);
 function editItem(item){
  const f=node('form'),nameIn=node('input'),priceIn=node('input');
  nameIn.required=true;nameIn.value=item.name;
  priceIn.type='number';priceIn.min='0';priceIn.step='0.01';priceIn.value=String(item.price||0);
  const l1=node('label','Item name'),l2=node('label','Price in '+currencyCode);
  l1.append(nameIn);l2.append(priceIn);
  const saveBtn=node('button','Save changes','primary');saveBtn.type='submit';
  const delBtn=button('Delete item',()=>{
   if(!confirm('Delete "'+item.name+'"?'))return;
   const idx=list.indexOf(item);if(idx>=0)list.splice(idx,1);
   persist();sheet.close();refresh();
  },'secondary danger-button');
  f.append(l1,l2,saveBtn,delBtn);
  f.onsubmit=e=>{
   e.preventDefault();if(!nameIn.value.trim())return;
   item.name=nameIn.value.trim();item.price=Number(priceIn.value)||0;
   persist();sheet.close();refresh();
  };
  openSheet('Edit item',f);
 }
 function refresh(){lines.replaceChildren();if(!list.length)lines.append(node('p','No items in this list.','subtle'));for(const item of list){
  const wrap=node('div','','shopping-item');
  const lab=node('label',item.name+' · '+currencyCode+' '+displayAmount(item.price||0),'toggle'),check=node('input');check.type='checkbox';check.checked=!!item.done;check.onchange=()=>{item.done=check.checked;persist();};lab.append(check);
  const acts=node('div','','plan-actions');
  acts.append(button('Edit',()=>editItem(item),'secondary'),ledgerUI.shareButton(item.name,lab.textContent),button('Delete',()=>{
   if(!confirm('Delete "'+item.name+'"?'))return;
   const idx=list.indexOf(item);if(idx>=0)list.splice(idx,1);
   persist();refresh();
  },'secondary danger-button'));
  wrap.append(lab,acts);lines.append(wrap);
 }}
 refresh();const f=node('form'),name=node('input'),price=node('input');name.required=true;price.type='number';price.min='0';price.step='0.01';const l=node('label','Item name'),p=node('label','Price in '+currencyCode);l.append(name);p.append(price);const add=node('button','Add item','primary');f.append(l,p,add);
 f.onsubmit=e=>{e.preventDefault();if(!name.value.trim())return;list.push({name:name.value.trim(),price:Number(price.value),done:false});persist();f.reset();refresh();};surface.append(f);
}
function drawCode(view,asQr,value) {
 view.replaceChildren();
 if(asQr||/^[a-z]+:\/\//i.test(value||'')){
  if(!value){view.append(node('p','Enter a card URL or ID.'));return;}
  try {
   const qr=qrcode(0,'M');qr.addData(String(value));qr.make();
   const img=node('img');img.src=qr.createDataURL(5,20);img.alt='QR code for '+value;view.append(img);
  }catch{view.append(node('p','This value is too long to encode.'));}
  return;
 }
 const digits=String(value||'').replace(/\D/g,'');if(!digits){view.append(node('p','Enter a numeric card number.'));return;}
 // Interleaved 2 of 5 encodes alternating bar and space widths for each digit pair.
 const patterns=['00110','10001','01001','11000','00101','10100','01100','00011','10010','01010'];
 const data=digits.length%2?'0'+digits:digits;const widths=[1,1,1,1];
 for(let i=0;i<data.length;i+=2)for(let j=0;j<5;j++){widths.push(patterns[data[i]][j]==='1'?3:1,patterns[data[i+1]][j]==='1'?3:1);}
 widths.push(3,1,1);
 const wrapper=node('div');wrapper.style.cssText='display:flex;height:68px;max-width:420px;margin-inline:auto;background:#fff;padding:8px 28px;border-radius:4px';
 widths.forEach((w,i)=>{const bar=node('i');bar.style.flex=w;bar.style.background=i%2?'#fff':'#111';wrapper.append(bar);});
 view.append(wrapper,node('small',data));
}
function barcode(c,value) {
 const view=document.querySelector('[data-code]');if(!view)return;
 drawCode(view,c.id===75,value);
}
async function decodeCode(source,options) {
 if(window.barcodeScanner?.decode){
  const hit=window.barcodeScanner.decode(source,options);
  if(hit)return hit;
 }
 if('BarcodeDetector' in window){
  try{
   const codes=await new BarcodeDetector().detect(source);
   if(codes[0]?.rawValue)return {text:codes[0].rawValue,format:codes[0].format||''};
  }catch{}
 }
 return null;
}
function loadImageSource(file) {
 if(typeof createImageBitmap==='function'){
  return createImageBitmap(file).then(bitmap=>({source:bitmap,cleanup:()=>bitmap.close()}));
 }
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(file);const img=new Image();
  img.onload=()=>resolve({source:img,cleanup:()=>URL.revokeObjectURL(url)});
  img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Invalid image'));};
  img.src=url;
 });
}
function handleDecoded(result) {
 const value=String(result?.text||'').trim();if(!value)return false;
 const isMatrix=['QR_CODE','qr_code','DATA_MATRIX','data_matrix','AZTEC','aztec'].includes(result.format);
 const next=(isMatrix||!/^\d+$/.test(value))?75:74;
 stopScanner?.();stopScanner=null;
 drafts.set(next,{'Card name':'','Card number':value,'Note':''});
 pendingMessage='Code detected.';
 go(next);
 return true;
}
function mountScanner(el) {
 el.classList.add('scan');
 const stage=node('div','','scan-stage');
 const video=node('video');video.playsInline=true;video.muted=true;video.hidden=true;
 const reticle=node('span','','scan-reticle');reticle.hidden=true;reticle.setAttribute('aria-hidden','true');
 const hint=node('p',navigator.mediaDevices?.getUserMedia?'Start the camera to scan live, or choose a barcode or QR image from this device.':'Choose a barcode or QR image from this device to scan.','scan-hint');
 stage.append(video,reticle,hint);

 const controls=node('div','','scan-actions');
 let stream=null,timer=0,active=false,decodingFrame=false;
 const camBtn=button('Start camera',null,'primary');
 function stopCamera(){
  active=false;
  if(timer){clearTimeout(timer);timer=0;}
  if(stream){for(const t of stream.getTracks())t.stop();stream=null;}
  video.srcObject=null;video.hidden=true;reticle.hidden=true;hint.hidden=false;
  stage.classList.remove('live');camBtn.textContent='Start camera';
 }
 stopScanner=stopCamera;

 if(!navigator.mediaDevices?.getUserMedia){camBtn.hidden=true;}
 camBtn.onclick=async()=>{
  if(active){stopCamera();byId('feedback').textContent='Camera stopped.';return;}
  if(!navigator.mediaDevices?.getUserMedia){
   byId('feedback').textContent='Live camera access requires HTTPS or a supported browser. Choose Scan a photo.';return;
  }
  byId('feedback').textContent='Requesting camera access…';
  try{
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
   if(!stage.isConnected){stopCamera();return;}
   active=true;video.srcObject=stream;video.hidden=false;reticle.hidden=false;hint.hidden=true;
   stage.classList.add('live');camBtn.textContent='Stop camera';
   await video.play();
   byId('feedback').textContent='Camera ready. Center the barcode or QR code in the frame.';
   const tick=async()=>{
    if(!active||!video.isConnected)return;
    if(!decodingFrame&&video.readyState>=2&&video.videoWidth>0){
     decodingFrame=true;
     try{
      const hit=await decodeCode(video,{tryHarder:false,pad:0,maxDim:720});
      if(active&&hit&&handleDecoded(hit))return;
     }finally{decodingFrame=false;}
    }
    if(active)timer=setTimeout(tick,180);
   };
   timer=setTimeout(tick,180);
  }catch(err){
   stopCamera();
   const denied=err?.name==='NotAllowedError'||err?.name==='SecurityError';
   byId('feedback').textContent=denied
    ?'Camera permission was denied. Allow access in your browser or choose Scan a photo.'
    :'No usable camera was found. Choose Scan a photo to decode an image.';
  }
 };

 const image=node('input');image.type='file';image.accept='image/*';image.setAttribute('capture','environment');
 const pick=node('label','Scan a photo','scan-pick');pick.append(image);
 image.onchange=async()=>{
  const file=image.files[0];image.value='';if(!file)return;
  byId('feedback').textContent='Scanning photo…';
  try{
   const loaded=await loadImageSource(file);
   try{
    const hit=await decodeCode(loaded.source,{tryHarder:true,pad:16,maxDim:1400});
    if(!hit||!handleDecoded(hit)){
     byId('feedback').textContent='No barcode or QR code found in this photo. Try a clearer image or enter the number manually.';
    }
   }finally{loaded.cleanup();}
  }catch{
   byId('feedback').textContent='Could not read this image. Try another photo or enter the number manually.';
  }
 };

 controls.append(camBtn,pick);
 el.append(stage,controls);
}
function confirmDeleteLedger() {
 const form=node('form'),note=node('p','This permanently removes all local records, accounts, budgets, plans, loans, loyalty cards, receipt photos, and device settings from this browser. Hosted cloud data is not deleted; manage it in Account & sync.');
 const lab=node('label','Type DELETE to confirm'),input=node('input');
 input.autocomplete='off';input.placeholder='DELETE';lab.append(input);
 const confirmBtn=node('button','Delete local ledger','secondary danger-button');confirmBtn.type='submit';confirmBtn.disabled=true;
 const status=node('p');status.setAttribute('role','status');
 input.oninput=()=>{confirmBtn.disabled=input.value.trim().toUpperCase()!=='DELETE';};
 form.append(note,lab,confirmBtn,status);
 form.onsubmit=async e=>{
  e.preventDefault();
  if(input.value.trim().toUpperCase()!=='DELETE')return;
  confirmBtn.disabled=true;status.textContent='Deleting local ledger…';
  try{
   if(typeof ledgerSync!=='undefined')ledgerSync.stop();
   const toRemove=[draftStore,preferenceKey,profileKey,profileKey+'-pending',storeKey,'openwalley-setup-complete','openwalley-sync-email','openwalley-sync-base','openwalley-sync-base-preferences','ow-signed-out','ow-screen-lock-v1','openwalley-hide-amounts','ow-exchange-rates','ow-usage-consent','openwalley-trial-quick-links-v1','openwalley-preview-quick-links-v1'];
   for(const k of Object.keys(localStorage)){
    if(k.startsWith(investmentLoans.prefix))toRemove.push(k);
   }
   for(const k of new Set(toRemove))localStorage.removeItem(k);
   if(typeof receiptStore==='function')await receiptStore('readwrite',s=>s.clear()).catch(()=>{});
   sheet.close();
   location.replace('index.html');
  }catch{
   status.textContent='Could not clear browser storage. Clear site data in your browser settings.';
   confirmBtn.disabled=false;
  }
 };
 openSheet('Delete local ledger',form);
}
function compareVersions(a,b) {
 const pa=String(a).replace(/^v/i,'').split('.').map(n=>parseInt(n,10)||0);
 const pb=String(b).replace(/^v/i,'').split('.').map(n=>parseInt(n,10)||0);
 for(let i=0;i<Math.max(pa.length,pb.length);i++){
  if((pa[i]||0)!==(pb[i]||0))return (pa[i]||0)-(pb[i]||0);
 }
 return 0;
}
function aboutScreen(surface) {
 const repo='https://github.com/ManuthMethnidu/OpenWalley';
 const appVersion=document.querySelector('meta[name="ow-version"]')?.content||'1.4';
 const buildHash=document.querySelector('meta[name="ow-release"]')?.content||'';
 const versionLabel=buildHash?appVersion+' ('+buildHash.slice(0,7)+')':appVersion;
 const hero=node('section','','about-hero');
 hero.append(node('strong','OpenWalley','identity about-brand'),
  node('p','A local-first personal finance ledger built to keep your accounts, budgets, and records fast and readable offline, with optional encrypted sync when you want it.','about-lead'));

 const starCard=node('section','','about-star');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');
 svg.setAttribute('stroke-width','2');svg.setAttribute('stroke-linejoin','round');
 const starPath=document.createElementNS('http://www.w3.org/2000/svg','path');
 starPath.setAttribute('d','M12 2.5 14.95 8.5 21.5 9.45 16.75 14.1 17.85 20.65 12 17.55 6.15 20.65 7.25 14.1 2.5 9.45 9.05 8.5Z');
 svg.append(starPath);

 const starCta=node('a','','primary-link about-cta');
 starCta.href=repo;starCta.target='_blank';starCta.rel='noopener noreferrer';
 starCta.append(svg,node('span','Star on GitHub'));

 const issueCta=node('a','Report an issue','about-secondary');
 issueCta.href=repo+'/issues';issueCta.target='_blank';issueCta.rel='noopener noreferrer';

 const actions=node('div','','about-actions');
 actions.append(starCta,issueCta);
 starCard.append(node('h2','Star OpenWalley on GitHub'),
  node('p','OpenWalley is open-source software released under AGPL-3.0. If it helps you stay on top of your money, leaving a star on GitHub helps others find the project.'),
  actions);

 const specs=node('section','','about-specs');
 const repoLink=node('a','ManuthMethnidu/OpenWalley');repoLink.href=repo;repoLink.target='_blank';repoLink.rel='noopener noreferrer';
 const specRows=[['Version',versionLabel],['Repository',repoLink],['License','AGPL-3.0-only'],['Storage','On this device (optional hosted sync)']];
 for(const [k,v] of specRows){
  const line=node('div','','datum');
  line.append(node('span',k),typeof v==='string'?node('strong',v):v);
  specs.append(line);
 }

 const updateCard=node('section','','about-star');
 const updateStatus=node('p','Check if a newer OpenWalley release or offline web build is available.');
 updateStatus.setAttribute('role','status');
 const updateActions=node('div','','about-actions');
 const checkBtn=button('Check for updates',async()=>{
  checkBtn.disabled=true;updateStatus.textContent='Checking for updates…';
  updateActions.querySelector('[data-update-link]')?.remove();
  let message='';
  try{
   if(!window.Capacitor?.isNativePlatform?.() && 'serviceWorker' in navigator){
    const reg=await navigator.serviceWorker.getRegistration();
    if(reg){
     await reg.update().catch(()=>{});
     if(reg.waiting){
      message='A newer web version is ready.';
      const reload=button('Reload to update',()=>location.reload(),'primary-link about-cta');
      reload.dataset.updateLink='1';updateActions.append(reload);
     }
    }
   }
   if(!message){
    const res=await fetch('https://api.github.com/repos/ManuthMethnidu/OpenWalley/releases/latest',{
     headers:{Accept:'application/vnd.github+json'},
     signal:typeof AbortSignal?.timeout==='function'?AbortSignal.timeout(8000):undefined
    });
    if(!res.ok)throw Error('HTTP '+res.status);
    const data=await res.json();
    const latest=String(data?.tag_name||'');
    if(latest && compareVersions(latest,appVersion)>0){
     message='Version '+latest+' is available (you have v'+appVersion+').';
     const link=node('a','Download '+latest,'primary-link about-cta');
     link.href=data.html_url||repo+'/releases/latest';
     link.target='_blank';link.rel='noopener noreferrer';link.dataset.updateLink='1';
     updateActions.append(link);
    }else if(latest){
     message='You are up to date (v'+appVersion+').';
    }else{
     message='Could not determine the latest release version.';
    }
   }
  }catch{
   message='Could not check for updates right now. Try again when connected.';
  }finally{
   updateStatus.textContent=message;
   checkBtn.disabled=false;
  }
 },'about-secondary');
 updateActions.append(checkBtn);
 updateCard.append(node('h2','Updates'),updateStatus,updateActions);

 const links=node('section','','section-links');
 links.append(node('h2','Project links'),row('Design system','system.html'),row('Cookies and privacy','cookies.html'),row('Backup and recovery',193));
 if(window.openWalleySyncAvailable!==false)links.append(row('Account & sync','sync.html'));

 surface.append(hero,starCard,updateCard,specs,links);
}
function chevronSvg() {
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 svg.setAttribute('width','16');svg.setAttribute('height','16');
 svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');
 svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');
 svg.setAttribute('stroke-linejoin','round');
 const p=document.createElementNS('http://www.w3.org/2000/svg','path');
 p.setAttribute('d','m9 6 6 6-6 6');svg.append(p);return svg;
}
function settingRow(title,meta,to,highlight=false) {
 const a=anchor('',to,'setting-row');
 const right=node('span','','setting-row-meta');
 if(meta){const badge=node('span',meta,'setting-badge'+(highlight?' is-active':''));right.append(badge);}
 right.append(chevronSvg());
 a.append(node('span',title,'setting-row-label'),right);
 return a;
}
function settingSwitch(title,hint,configure) {
 const lab=node('label','','setting-switch');
 const copy=node('span','','setting-switch-copy');
 const sub=node('small',hint);
 copy.append(node('strong',title),sub);
 const input=node('input');input.type='checkbox';
 configure(input,sub);
 lab.append(copy,input);
 return {row:lab,input,sub};
}
function settingsScreen(surface) {
 const prefs=ledgerPreferences(),profile=loadProfile();
 let syncEmail='';
 try{
  if(!localStorage.getItem('ow-signed-out'))syncEmail=localStorage.getItem('openwalley-sync-email')||'';
 }catch{}
 let lockCfg=null;
 try{lockCfg=JSON.parse(localStorage.getItem('ow-screen-lock-v1'));}catch{}
 const lockText=lockCfg?(lockCfg.device?'PIN & device':'PIN active'):'Off';
 const qState=quickLinks.state();
 const soundChannel=deviceFeedback.channel();
 const soundOn=Boolean(soundChannel && deviceFeedback.preferences().sound);

 const workbench=node('div','','settings-workbench');

 // Top architectural profile & ledger status band
 const idCard=node('section','','settings-identity');
 const idTop=node('div','','settings-identity-top');
 const who=node('div','','settings-who');
 const avatar=node('div','','settings-avatar');
 const personName=profile?.name?.trim()||'';
 if(personName){avatar.textContent=personName[0].toUpperCase();}
 else{avatar.append(icon('wallet'));}
 const idMeta=node('div','','settings-id-meta');
 idMeta.append(node('h2',personName||'Local ledger'));
 const syncNote=window.openWalleySyncAvailable===false
  ?'Stored locally in this browser'
  :(syncEmail?'Signed in as '+syncEmail:'Local ledger in this browser');
 idMeta.append(node('p',syncNote,'subtle'));
 who.append(avatar,idMeta);

 const idActions=node('div','','settings-id-actions');
 idActions.append(anchor(personName?'Edit profile':'Set up profile',2,'settings-btn primary-link'));
 if(window.openWalleySyncAvailable!==false){
  idActions.append(anchor(syncEmail?'Manage sync':'Account & sync','sync.html','settings-btn secondary-link'));
 }
 idTop.append(who,idActions);

 const strip=node('nav','','settings-pills');
 strip.setAttribute('aria-label','Ledger summary');
 const makeChip=(label,val,to,active=false)=>{
  const chip=anchor('',to,'settings-chip'+(active?' is-active':''));
  chip.append(node('span',label),node('strong',val));return chip;
 };
 strip.append(
  makeChip('Currency',currencyCode,56),
  makeChip('Accounts',number(prefs.accounts.length),3),
  makeChip('Screen lock',lockText,59,Boolean(lockCfg))
 );
 idCard.append(idTop,strip);

 // Two-column body: Left sticky device switches + shortcuts; Right grouped directory
 const grid=node('div','','settings-grid');
 const rail=node('aside','','settings-rail');

 const devGroup=node('section','','settings-rail-section');
 devGroup.append(node('h2','This device'),node('p','Preferences stored only in this browser.','settings-sub'));
 const switchPanel=node('div','','settings-panel');

 const darkSwitch=settingSwitch('Dark mode','Use dark charcoal canvas',input=>{
  input.dataset.display='theme';
 });
 const maskSwitch=settingSwitch('Hide amounts',displayPreferences.masked?'Balances masked with ****':'Show plain amounts',input=>{
  input.dataset.display='masked';
  input.addEventListener('change',()=>{
   maskSwitch.sub.textContent=input.checked?'Balances masked with ****':'Show plain amounts';
  });
 });
 const soundStatus=node('p','','settings-live-status');
 soundStatus.setAttribute('role','status');
 const previewSound=button('Preview chime',async()=>{
  soundStatus.textContent=await deviceFeedback.confirm()?'Sound preview played.':'Sound preview unavailable.';
 },'settings-inline-action');
 previewSound.hidden=!soundOn;

 const soundRow=settingRow('Sound',soundOn?'On':soundChannel?'Off':'Desktop only','feedback-settings.html');
 const soundSwitch=settingSwitch('Desktop save sound',soundChannel?'Chime when saving records':'Desktop browsers only',input=>{
  input.checked=soundOn;
  input.disabled=!soundChannel;
  input.onchange=()=>{
   deviceFeedback.configure('sound',input.checked);
   const on=Boolean(soundChannel && deviceFeedback.preferences().sound);
   previewSound.hidden=!on;
   const badge=soundRow.querySelector('.setting-badge');
   if(badge)badge.textContent=on?'On':soundChannel?'Off':'Desktop only';
   if(!on)soundStatus.textContent='';
  };
 });

 const usageSwitch=settingSwitch('Anonymous usage counts','Optional daily counts & insights',input=>{
  try{input.checked=localStorage.getItem('ow-usage-consent')==='yes';}catch{input.checked=false;}
  input.onchange=()=>{
   try{localStorage.setItem('ow-usage-consent',input.checked?'yes':'no');}catch{}
   if(input.checked && typeof loadInsightsIfConsented==='function')loadInsightsIfConsented();
  };
 });

 switchPanel.append(darkSwitch.row,maskSwitch.row,soundSwitch.row,usageSwitch.row);
 devGroup.append(switchPanel,previewSound,soundStatus);

 const shortcutGroup=node('section','','settings-rail-section');
 shortcutGroup.append(node('h2','Device shortcuts'));
 const shortcutList=node('div','','settings-list');
 shortcutList.append(
  settingRow('Home quick links',number(qState.pins.length)+' of '+number(quickLinks.limit)+' pinned','quick-settings.html'),
  settingRow('Replay onboarding','6 slides','index.html?tour=1')
 );
 shortcutGroup.append(shortcutList);
 rail.append(devGroup,shortcutGroup);

 const dir=node('div','','settings-directory');
 const addGroup=(title,caption,rows)=>{
  const sec=node('section','','settings-dir-group');
  sec.append(node('h2',title),node('p',caption,'settings-sub'));
  const list=node('div','','settings-list');
  for(const item of rows)list.append(item);
  sec.append(list);
  dir.append(sec);
 };

 const countText=(arr,unit)=>arr?.length?number(arr.length)+' '+unit:'';
 addGroup('Ledger & automation','Accounts, currencies, categories, and automatic rules.',[
  settingRow('Accounts',number(prefs.accounts.length)+' active',3),
  settingRow('Currencies',currencyCode+(state.collections.currencies?.length?' + '+number(state.collections.currencies.length):''),56),
  settingRow('Categories',number(Object.keys(taxonomy).length)+' groups',5),
  settingRow('Labels',countText(state.collections.labels,'saved')||'Tags',27),
  settingRow('Templates',countText(state.collections.templates,'saved')||'Quick entries',40),
  settingRow('Filters','Search presets',45),
  settingRow('Automatic rules',countText(state.collections.rules,'saved')||'Categorization',47)
 ]);

 addGroup('Privacy, backups & alerts','Screen protection, encrypted portability, and system settings.',[
  settingRow('Security',lockText,59,Boolean(lockCfg)),
  settingRow('Backup and recovery','.owbak archive',193),
  settingRow('Personal data & privacy','Device storage',61),
  settingRow('Notifications','Alerts & reminders',58),
  soundRow,
  settingRow('Advanced settings','Format & cycles',60),
  settingRow('Delete local ledger','Reset device','#delete-ledger')
 ]);

 addGroup('Project & legal','Open-source repository and local policies.',[
  settingRow('About OpenWalley','Star on GitHub',194),
  settingRow('Design system','Tokens', 'system.html'),
  settingRow('Cookies and privacy','Local policy','cookies.html')
 ]);

 grid.append(rail,dir);
 workbench.append(idCard,grid);
 surface.append(workbench);
 displayPreferences.apply();
}
function visuals(c) {
 const el=node('div','','visual');
 if(c.visual==='scanner'){mountScanner(el);surface.append(el);return;}
 if(c.visual==='map'){el.classList.add('map-preview');el.append(icon('goal'),node('p','No recorded places'));}
 if(c.visual==='goal'){const goal=state.forms[87]||state.forms[93]||{};const saved=Number(goal['Saved already']||0)+Number(state.goalSaved||0),target=Number(goal['Target amount']||10000);
 const ratio=Math.max(0,Math.min(1,saved/(target||1)));
 const pctText=number(Math.round(saved/(target||1)*100))+'%';
 if(typeof gaugeSvg==='function'){el.append(gaugeSvg(ratio,pctText,'Goal progress '+pctText));}
 else{const progress=node('progress');progress.max=target||1;progress.value=saved;el.append(node('h2',pctText),progress);}
 el.append(node('p',displayAmount(saved)+' / '+displayAmount(target)+' '+currencyCode));}
 if(c.visual==='barcode'||c.visual==='qr'){el.dataset.code='';}
 surface.append(el);if(el.hasAttribute('data-code'))barcode(c,drafts.get(c.id)?.['Card number']??state.forms[c.id]?.['Card number']??c.fields.find(f=>f.name==='Card number').value);
}
function importLedger(){
 const label=node('label','Choose CSV or JSON'),file=node('input'),preview=node('div');
 file.type='file';file.accept='.csv,.json';label.append(file);surface.append(label,preview);
 preview.setAttribute('aria-live','polite');
 file.onchange=async()=>{
  preview.replaceChildren();
  const chosen=file.files[0];
  if(!chosen)return;
  try{
   if(chosen.size>2*1024*1024)throw Error('Choose a file smaller than 2 MB.');
   const text=await chosen.text();
   if(file.files[0]!==chosen)return;
   const rows=importRecords(text,chosen.name.toLowerCase().endsWith('.json'));
   const snapshot=localStorage.getItem(draftStore),prefs=localStorage.getItem(preferenceKey);
   const before=ledgerPreferences();
   if(before.currency!==currencyCode)throw Error('Currency changed. Reload this page before importing.');
   const accounts=importAccounts(rows,before.accounts);
   const missing=rows.some(r=>!r.dateTime);
   const date=node('input');date.type='date';date.value=localDate();
   preview.append(node('h2',rows.length+' records · '+currencyCode),
    node('p','These records will be added to your ledger. Importing the same file twice creates duplicates.'));
   if(missing){const field=node('label','Date for undated records');field.append(date);preview.append(field);}
   for(const r of rows.slice(0,5))preview.append(node('p',r.title+' · '+r.account+' · '+displayAmount(r.cents/100)));
   const status=node('p');
   const add=button('Add records',()=>{
    if(missing&&!date.value){date.focus();return;}
    if(snapshot!==localStorage.getItem(draftStore)||prefs!==localStorage.getItem(preferenceKey)){
     status.textContent='Ledger changed. Choose the file again.';return;
    }
    const next=rows.map(r=>({...r,dateTime:r.dateTime||date.value}));
    try{
     localStorage.setItem(draftStore,JSON.stringify([...next,...readLedger()]));
     try{savePreferences({...before,accounts});}
     catch(error){
      if(snapshot===null)localStorage.removeItem(draftStore);else localStorage.setItem(draftStore,snapshot);
      throw error;
     }
    }catch{status.textContent='Import failed. Check available browser storage.';return;}
    location.href='home.html#records';
   },'primary');
   preview.append(add,status);
  }catch(error){preview.textContent=error.message;}
 };
}
function upload(c) {
 if(c.id===68){importLedger();return;}
 const label=node('label','Add local receipt','upload');
 const file=node('input');file.type='file';file.accept='image/*';
 const note=node('p','Preview on this device.','subtle');let imageURL='';
 function displayReceipt(blob){
  const img=node('img');if(imageURL)URL.revokeObjectURL(imageURL);
  imageURL=URL.createObjectURL(blob);img.src=imageURL;img.alt='Local receipt';img.style.maxWidth='100%';note.append(img);
 }
 const receiptKey=(drafts.get(c.id)||state.forms[c.id]||{}).receiptKey;
 if(receiptKey)receiptStore('readonly',s=>s.get(receiptKey)).then(blob=>{if(blob&&note.isConnected)displayReceipt(blob);}).catch(()=>{});
 file.onchange=async()=>{if(imageURL)URL.revokeObjectURL(imageURL);const chosen=file.files[0];if(!chosen)return;note.replaceChildren(node('span',chosen.name+' · '+number(Math.ceil(chosen.size/1024))+' KB'));
   if(!chosen.type.startsWith('image/')||chosen.size>5*1024*1024){note.textContent='Choose an image smaller than 5 MB.';return;}
   displayReceipt(chosen);
   const key=receiptKey||'receipt-'+Date.now()+'-'+Math.random().toString(36).slice(2);
   try{await receiptStore('readwrite',s=>s.put(chosen,key));const model=drafts.get(c.id)||{};model.receiptKey=key;drafts.set(c.id,model);note.append(node('p','Stored on this device. Save to keep the attachment in this draft.'));}
   catch{note.append(node('p','Preview only. Device storage is unavailable.'));}
 };
 label.append(file,note);surface.append(label);
}
function pageAction(c,a) {
 const el=anchor(a.text,a.to);
 if(a.to===117)el.addEventListener('click',()=>{
   state.budgetOrigin=c.id;
   const selected=(drafts.get(c.id)?.Categories||'All').split(', ');
   drafts.set(117,Object.fromEntries(screens.get(117).fields.map(({name})=>[name,selected.includes('All')||selected.includes(name)])));
 });
 if(a.to===122)el.addEventListener('click',()=>{
   const d=drafts.get(c.id);drafts.set(120,{...d});
   drafts.set(122,{Repeat:d.Repeat,Every:d.Every,'Notify me':d['Notify me']});
 });
 if(a.to===10||a.to===26)el.addEventListener('click',()=>{state.categoryOrigin=c.id;});
 if([88,89].includes(c.id)&&a===c.actions[0]) el.addEventListener('click',()=>{state.goalStatus=c.id===88?'Paused':'Reached';persist();});
 if(c.id===82&&a.text==='Rename list')el.addEventListener('click',()=>drafts.set(79,{Name:lastList}));
 return el;
}
function sectionRows(c,s) {
 const sec=node('section','','section-links');if(s.title)sec.append(node('h2',s.title));
 if(s.title==='Subcategories')sec.id='subcategories';
 for(const a of s.rows){
   if(c.id===85&&state.goalStatus && a.to===86)continue;
   let el;
   if(c.selectTo){el=row(a.text,0,()=>{drafts.set(c.selectTo,{...drafts.get(c.selectTo),Category:a.text});go(c.selectTo);});}
   else{el=row(a.text,a.to);
    if(c.id===91||c.id===92) el.addEventListener('click',()=>drafts.set(93,{Name:a.text}));
    if(c.id===84)el.addEventListener('click',()=>{lastList=a.text;});}
   sec.append(el);
 }surface.append(sec);
}
function illustration(c) {
 const el=node('div','','story-art');el.setAttribute('aria-hidden','true');
 if([30,185,186].includes(c.id)){
  for(const name of ['Cash','Bank']){const card=node('div','','mini-account');card.append(icon(name==='Cash'?'wallet':'bank'),node('span',name));el.append(card);}
 }else if([33,189].includes(c.id)){
  const circle=node('div','','mini-ring');el.append(circle,node('span','Food · Travel · Other'));
 }else if([47,48,49,190].includes(c.id)){
  const items=c.id===190?['Review accounts','Set a budget','Track a goal']:['Match description','Apply category','Save rule'];
  for(const t of items)el.append(node('div','✓　'+t,'mini-row'));
 }else{
  const diagram=node('div','','mini-bars');for(const h of [32,50,43,72,92]){
    const bar=node('i');bar.style.height=h+'%';diagram.append(bar);
  }el.append(diagram);
 }
 surface.append(el);
}
function shareStats(text){
 return button('Share statistics',()=>{
  const preview=node('textarea');
  preview.value=text;preview.readOnly=true;preview.rows=text.split('\n').length+1;
  preview.setAttribute('aria-label','Summary to share');
  const status=node('p');status.setAttribute('role','status');
  const actions=node('div','','pills');
  function select(){preview.focus();preview.select();status.textContent='Select Copy on your device.';}
  if(navigator.share)actions.append(button('Share',async()=>{
   try{await navigator.share({text});}
   catch(error){if(error.name!=='AbortError')select();}
  },'primary'));
  actions.append(button('Copy summary',async()=>{
   try{await navigator.clipboard.writeText(text);status.textContent='Copied.';}
   catch{select();}
  },'secondary'));
  const image=node('div');
  actions.append(button('Create image',()=>statImage(text,image,status),'secondary'));
  openSheet('Share statistics',preview,actions,image,status);
  sheet.addEventListener('close',()=>{if(body.contains(preview))body.replaceChildren();},{once:true});
 },'primary');
}
function renderPage(c) {
 navigation(c);
 if(c.id===1){settingsScreen(surface);return;}
 if(c.id===171){accountDetail();return;}
 if(c.id===193){backupScreen(surface);return;}
 if(c.id===194){aboutScreen(surface);return;}
 if([114,118,123,167].includes(c.id)){
   const panel=node('section');
   let viewState=state;
   if(c.id===123){
     const sort=state.forms[125]?.['Sort by']||'',filter=state.forms[124]||{};
     const list=(state.collections.payments||[]).filter(p=>(!filter.Type||filter.Type==='All'||p.fields.Type===filter.Type)&&(!filter.Category||p.fields.Category?.toLowerCase().includes(filter.Category.toLowerCase())));
     list.sort((a,b)=>{if(sort.includes('Name'))return a.title.localeCompare(b.title)*(sort.includes('Z to A')?-1:1);return String(a.fields['Start date']).localeCompare(String(b.fields['Start date']))*(sort.includes('oldest')?1:-1);});
     viewState={...state,collections:{...state.collections,payments:list}};
   }
   planning.render(panel,readLedger(),viewState,c.id===114?'budgets':c.id===167?'notifications':'payments');
   surface.append(panel);
 }
 if(c.id===59){privacyLock.settings(surface);return;}
 if(c.id===3||c.id===169){accountManager();return;}
 if(c.id===29){accountManager();return;}
 if(c.id===70||c.id===71){showRates();return;}
 if(c.id===192){investmentLoans.createForm();return;}
 if(c.id===30)investmentLoans.overview();
 if(c.id>=127&&c.id<=152){
   const view=c.variant.split(' · ')[0];
   ledgerCharts.dashboard(surface,view,state.collections,{masked:displayPreferences.masked,share:shareStats});
   if(view==='Credit')surface.append(anchor('Manage debts',96,'pill'));
   if(view==='Outlook')surface.append(anchor('Manage planned payments',118,'pill'));
   return;
 }
 if(c.live){
  surface.querySelector('h1')?.remove();const frame=node('iframe');frame.src=c.live.replace('home.html#','home.html?embedded=1#');frame.title=c.variant+' calculator';frame.className='live-screen';
  surface.append(frame,anchor('Open full screen',c.live,'back-link'));return;
 }
 if(c.slide||[30,31,32,33,47,48,49].includes(c.id))illustration(c);
 if(c.slide)surface.append(node('p',c.slide+' of 6','step'));
 const emptyOnly=[72,76,78,114,118].includes(c.id)&&(state.collections[c.collectionView]?.length>0);
 if(c.hero&&!emptyOnly)surface.append(panel(c.hero,c.copy));else if(c.copy&&!c.charts&&!emptyOnly)surface.append(node('p',c.copy,'subtle'));
 if(c.notice)surface.append(node('p',c.notice,'draft-note'));
 if(c.id===94&&state.goalStatus==='Paused'||c.id===95&&state.goalStatus==='Reached')surface.append(row('Emergency fund',86));
 if(bankEnabled&&(c.id===3||c.id===169)){surface.append(row('Bank',29,()=>{drafts.set(29,{Name:'Bank'});go(29);}));}
 if(c.ledger){const l=ledger(c.ledger,c.masked,drafts.get(c.id)?.['Search records']||'');l.dataset.ledger='';surface.append(l);}
 if(c.charts){
   const view=c.charts;
   ledgerCharts.dashboard(surface,view,state.collections,{compact:true,masked:c.masked||displayPreferences.masked,account:c.id===171?'Cash':undefined});
 }
 if([166,170,172].includes(c.id))for(const card of state.collections.cards||[]){
   const view={'Actual balance':'Assets','Balance trend':'Balance','Cash flow':'Cash flow','Period comparison':'Cash flow','Spending breakdown':'Spending'}[card.title];
   if(view)ledgerCharts.dashboard(surface,view,state.collections,{compact:true,masked:c.masked||displayPreferences.masked});
 }
 if(c.visual)visuals(c);
 if(c.fields)showForm(c);
 if(c.id===51 && (state.forms[54]||drafts.get(51)?.Type))surface.append(node('small','Applies to '+(drafts.get(51)?.Type||state.forms[54].Type)));

 if(c.file)upload(c);if(c.items)shopping(c);if(![114,118,123].includes(c.id))drawCollections(c);
 if(c.sections)c.sections.forEach(s=>sectionRows(c,s));
 if(c.id===127||c.id===128||c.id===130){
   const filters=node('details');filters.append(node('summary','Accounts and filters'),row('Select accounts',3),row('Instant filter',45));surface.append(filters);
 }
 if(c.id===56)surface.append(button('Change base currency',currencySwitcher,'primary'));
 if(c.id===118 && state.collections.payments?.length)surface.append(anchor('View payments',123,'pill'));
 if(c.id===51)surface.append(row('Transfer rules',55));
 if(c.id===77||c.id===73||c.id===67)surface.append(anchor('Back to tools','#menu','back-link'));
 if(c.id===70&&state.ratePair)surface.append(node('p','Selected pair · '+state.ratePair));
 if(c.id===166)surface.append(row('Notifications',167),row('Wallet dashboard',176),row('Budgets & goals',168));
 if(c.actions){const actions=node('div','','actions');for(const a of c.actions)actions.append(pageAction(c,a));surface.append(scrollRow(actions));}

}
const overlayParents = {35:34,52:51,54:51,65:166,71:70,82:81,88:87,89:86,90:86,102:103,106:105,111:110,121:120,122:120,125:123,173:172,177:176};
function overlay(c,parentId) {
 const modal=byId('state-modal'),content=byId('modal-content');
 content.replaceChildren();
 const top=node('div','','row');top.append(node('h2',c.title),button('Close',()=>go(parentId)));
 top.firstChild.id='modal-title';content.append(top);
 // The sheet owns its save, selection and navigation controls; the underlying screen is inert.
 for(const child of Array.from(surface.children)){
  if(child.tagName==='H1'||child.classList.contains('eyeline'))continue;
  content.append(child);
 }
 surface.replaceChildren();
 const parent=screens.get(parentId);current=parent;renderPage(parent);current=c;
 modal.oncancel=e=>{e.preventDefault();go(parentId);};
 modal.showModal();
}
let hasRenderedRoute=false;
function renderRoute() {
 stopScanner?.();stopScanner=null;if(sheet.open)sheet.close();if(byId('state-modal').open)byId('state-modal').close();surface.replaceChildren();surface.style.colorScheme='';
 const hash=location.hash.slice(1),id=Number(hash);
 if ([62,63,64,126,184].includes(id)) history.replaceState(history.state,'','#menu');
 current=location.hash==='#menu'?null:screens.get(id);
 if(id>=185 && id<=191){
  location.replace('index.html?tour='+(id-184));return;
 }
 if(current){
  quickLinks.visitScreen(id);
  
  renderPage(current);
  if([166,170,172,183].includes(id)){
   const quick=node('section','','quick-home'),heading=node('div','','row');
   heading.append(node('h2','Quick links'),anchor('Customize','quick-settings.html'));
   const nav=node('nav');nav.id='quick-destinations';nav.setAttribute('aria-label','Quick destinations');
   quick.append(heading,scrollRow(nav));surface.querySelector('h1').after(quick);quickLinks.renderHome();
  }
  if(overlayParents[id])overlay(current,overlayParents[id]);
 }else menu();
 document.body.classList.toggle('menu-open',!current);
 const toggle=document.querySelector('.menu-entry');
 toggle.setAttribute('aria-expanded',String(!current));
 toggle.setAttribute('aria-label',current?'Open menu':'Close menu');
 if (!current && sessionStorage.getItem('ow-opening-menu')===location.href) {
   history.replaceState({...history.state,menuFromApp:true},'');
   sessionStorage.removeItem('ow-opening-menu');
 }
 byId('feedback').textContent=pendingMessage;pendingMessage='';
 document.title=(current?.title||'Menu')+' · OpenWalley';
 window.scrollTo(0,0);if(!byId('state-modal').open)surface.focus({preventScroll:true});
 if(hasRenderedRoute && current && !byId('state-modal').open && !matchMedia('(prefers-reduced-motion: reduce)').matches){
  try{
   surface.getAnimations?.().forEach(a=>a.cancel());
   surface.animate([{opacity:.01,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{duration:200,easing:'cubic-bezier(0.2, 0, 0, 1)'});
  }catch{}
 }
 hasRenderedRoute=true;
 if(current?.anchor)requestAnimationFrame(()=>{const target=current.anchor==='subcategories'?byId('subcategories'):surface.querySelector('form label:nth-last-of-type(3)');target?.scrollIntoView({block:'center'});});
}
window.addEventListener('storage',e=>{if(([1,59].includes(current?.id) && ['ow-screen-lock-v1','openwalley-theme','openwalley-device-feedback-v1','openwalley-sync-email',null].includes(e.key))||(current?.id===30 && e.key?.startsWith(investmentLoans.prefix))||(e.key===draftStore&&current?.charts)||e.key==='openwalley-hide-amounts'||e.key===null)renderRoute();});
window.addEventListener('pageshow',e=>{if(e.persisted)renderRoute();});
window.addEventListener('pagehide',()=>stopScanner?.());
window.addEventListener('hashchange',renderRoute);renderRoute();

document.querySelector('.menu-entry').addEventListener('click',event=>{
  if(current)return;
  event.preventDefault();event.stopPropagation();dismissMenu();
});
function dismissMenu() {
  if(history.state?.menuFromApp) history.back();
  else if(document.referrer && new URL(document.referrer).origin===location.origin && history.length>1)history.back();
  else location.replace('home.html');
}
document.addEventListener('click', event=>{
  if(current || event.target.closest('#privacy-gate') || event.target.closest('.menu-grid a,.amount-lock'))return;
  event.preventDefault();
  dismissMenu();
});
document.addEventListener('keydown',event=>{
  if(!current && !event.target.closest('#privacy-gate') && event.key==='Escape'){event.preventDefault();dismissMenu();}
});
window.addEventListener('amountvisibilitychange',()=>{
  if(!current)return;
  renderRoute();
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    for(const el of surface.querySelectorAll('.metric strong,[data-ledger],.finance-chart')){
      el.animate([{opacity:.35},{opacity:1}],{duration:180,easing:'ease-out'});
    }
  }
  document.querySelector('.amount-lock')?.focus({preventScroll:true});
});

window.addEventListener('ledgerreceived',e=>{if(!sheet.open&&!surface.querySelector('form')){if(e.detail.prefChanged)location.reload();else renderRoute();}});
