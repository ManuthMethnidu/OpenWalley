// Dates on ledger records are local calendar dates. Use UTC day numbers for intervals
// so a daylight-saving change never adds or removes a bucket.
const ledgerCharts = (() => {
 const dayMs=86400000;
 const dayNumber=s=>Math.floor(Date.parse(s+'T00:00:00Z')/dayMs);
 const fmtDay=day=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(day*dayMs);
 const money=cents=>currencyCode+' '+(cents/100).toLocaleString('en-GB',{maximumFractionDigits:2});
 function element(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;}
 function figure(title){const f=element('figure',undefined,'finance-chart');f.append(element('figcaption',title));return f;}
 function summarize(records,period,account){
  const now=new Date(),today=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/dayMs);
  const events=records.map(r=>({r,day:dayNumber(r.dateTime?.slice(0,10)||('2026-12-'+String(r.day||1).padStart(2,'0')))})).filter(e=>Number.isFinite(e.day)&&e.day<=today).sort((a,b)=>a.day-b.day);
  const first=period==='All dates'?(events[0]?.day??today):today-(period==='7 days'?6:29);
  const balances={...opening},categories=new Map(),daily=new Map();
  let income=0,expense=0,start=account==='All accounts'?opening.Cash+opening.Bank:(opening[account]||0);
  for(const {r,day} of events){
   balances[r.account]+=r.cents;
   if(r.destination)balances[r.destination]-=r.cents;
   const source=account==='All accounts'||account===r.account,target=r.destination&&(account==='All accounts'||account===r.destination);
   if(!source&&!target)continue;
   const change=(source?r.cents:0)-(target?r.cents:0);
   if(day<first){start+=change;continue;}
   daily.set(day,(daily.get(day)||0)+change);
   if(r.destination||r.category==='Opening')continue;
   if(r.cents>0)income+=r.cents;
   else {expense-=r.cents;categories.set(r.category,(categories.get(r.category)||0)-r.cents);}
  }
  const points=[],stride=Math.max(1,Math.ceil((today-first+1)/120));
  let balance=start;
  for(let day=first;day<=today;day++){
   balance+=daily.get(day)||0;
   if(day===first||day===today||(day-first)%stride===0)points.push({day,value:balance});
  }
  return {points,balances,income,expense,categories,activity:daily.size>0};
 }
 function series(title,data,hidden=false){
  const f=figure(title);
  if(hidden){f.append(element('p','Amounts hidden.'));return f;}
  if(!data.activity && data.points.at(-1).value===0){f.append(element('p','Add a record to see your balance history.'));return f;}
  const values=data.points.map(p=>p.value);
  const geo=BklitGeometry;
  const layout=geo.computeSparklineLayout(values,{width:320,height:90,kind:'point',padding:{left:5,right:5,top:6,bottom:6},domain:geo.computeSparklineDomain(values)});
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 320 90');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
  for(const [d,fill,stroke] of [[geo.buildSparklineAreaPath(layout.points,'step',84),'var(--surface)','none'],[geo.buildSparklineLinePath(layout.points,'step'),'none','currentColor']]){
   const path=document.createElementNS(ns,'path');path.setAttribute('d',d);path.setAttribute('fill',fill);path.setAttribute('stroke',stroke);path.setAttribute('stroke-width','2');svg.append(path);
  }
  const dot=document.createElementNS(ns,'circle');dot.setAttribute('r','3.5');dot.setAttribute('fill','currentColor');svg.append(dot);
  const output=element('output'),slider=element('input');slider.type='range';slider.min=0;slider.max=values.length-1;slider.value=slider.max;slider.setAttribute('aria-label','Inspect balance by date');
  function select(i){const point=data.points[i];dot.setAttribute('cx',layout.points[i].x);dot.setAttribute('cy',layout.points[i].y);output.textContent=fmtDay(point.day)+' · '+money(point.value);slider.setAttribute('aria-valuetext',output.textContent);}
  slider.oninput=()=>select(Number(slider.value));
  svg.onpointermove=svg.onpointerdown=e=>{const rect=svg.getBoundingClientRect();const i=Math.max(0,Math.min(values.length-1,Math.round((e.clientX-rect.left)/rect.width*(values.length-1))));slider.value=i;select(i);};
  select(values.length-1);f.append(output,svg);if(values.length>1)f.append(slider);return f;
 }
 function bars(title,entries,empty){
  const f=figure(title),max=Math.max(1,...entries.map(([,v])=>Math.abs(v)));
  if(!entries.length){f.append(element('p',empty));return f;}
  for(const [name,cents] of entries){
   const row=element('div',undefined,'finance-row');row.append(element('span',name),element('strong',money(cents)));
   const track=element('div',undefined,'finance-track'),fill=element('i');fill.style.width=Math.abs(cents)*100/max+'%';track.append(fill);f.append(row,track);
  }
  return f;
 }
 function dashboard(container,view,collections={},opts={}){
  let period='All dates',account=opts.account||'All accounts';
  const content=element('div'),controls=element('div',undefined,'finance-controls');
  function paint(){
   const d=summarize(readLedger(),period,account);content.replaceChildren();
   if(opts.masked){content.append(element('p','Amounts hidden.'));return;}
   const accounts=ledgerAccounts.filter(n=>account==='All accounts'||n===account).map(n=>[n,d.balances[n]]);
   if(view==='Balance'||view==='Assets'){content.append(series('Balance over time',d),bars('Account balances today',accounts));}
   if(view==='Spending')content.append(bars('Spending by category',[...d.categories].sort((a,b)=>b[1]-a[1]),'No expenses in this period.'));
   if(view==='Cash flow'||view==='Reports')content.append(bars('Cash flow',[['Income',d.income],['Expenses',d.expense],['Net',d.income-d.expense]]));
   if(view==='Reports')content.append(bars('Expense breakdown',[...d.categories],'No expenses in this period.'));
   if(view==='Outlook'||view==='Credit'){
    const items=(collections[view==='Outlook'?'payments':'debts']||[]).filter(i=>(i.fields?.Currency||currencyCode)===currencyCode);
    content.append(bars(view==='Outlook'?'Saved planned payments':'Recorded debts',items.filter(i=>Number(i.fields?.Amount)>0).map(i=>[i.title,Math.round(Number(i.fields.Amount)*100)]),view==='Outlook'?'Create a planned payment to see it here.':'Add a debt to see it here.'));
   }
  }
  function group(label,options,selected,change){const g=element('div');g.setAttribute('role','group');g.setAttribute('aria-label',label);
   for(const n of options){const b=element('button',n);b.type='button';b.setAttribute('aria-pressed',String(n===selected));b.onclick=()=>{change(n);for(const item of g.children)item.setAttribute('aria-pressed',String(item===b));paint();};g.append(b);}controls.append(scrollRow(g));}
  if(!opts.compact&&!['Credit','Outlook'].includes(view)){
   group('Date range',['7 days','30 days','All dates'],period,v=>period=v);
   group('Accounts',['All accounts',...ledgerAccounts],account,v=>account=v);
  }
  container.append(controls,content);paint();return paint;
 }
 return {dashboard,series,summarize};
})();
