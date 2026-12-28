// Dates on ledger records are local calendar dates. Use UTC day numbers for intervals
// so a daylight-saving change never adds or removes a bucket.
function gaugeSvg(ratio,valueText,ariaLabel){
 const clamped=Number.isFinite(ratio)?Math.max(0,Math.min(1,ratio)):0;
 const r=42,circ=Math.PI*r,offset=circ*(1-clamped);
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 112 68');svg.setAttribute('class','ow-gauge-svg');
 svg.setAttribute('role','img');svg.setAttribute('aria-label',ariaLabel||valueText);
 const track=document.createElementNS(ns,'path');
 track.setAttribute('d','M14 58 A42 42 0 0 1 98 58');
 track.setAttribute('fill','none');track.setAttribute('stroke','var(--rule)');
 track.setAttribute('stroke-width','9');track.setAttribute('stroke-linecap','round');
 const fill=document.createElementNS(ns,'path');
 fill.setAttribute('d','M14 58 A42 42 0 0 1 98 58');
 fill.setAttribute('fill','none');fill.setAttribute('stroke','var(--ink)');
 fill.setAttribute('stroke-width','9');fill.setAttribute('stroke-linecap','round');
 fill.setAttribute('stroke-dasharray',circ.toFixed(2));
 fill.setAttribute('stroke-dashoffset',offset.toFixed(2));
 fill.setAttribute('class','ow-gauge-fill');
 const label=document.createElementNS(ns,'text');
 label.setAttribute('x','56');label.setAttribute('y','56');
 label.setAttribute('text-anchor','middle');label.setAttribute('class','ow-gauge-value');
 label.textContent=valueText;
 svg.append(track,fill,label);
 return svg;
}
function gaugeCard(label,ratio,valueText,caption){
 const box=document.createElement('div');box.className='ow-gauge';
 const title=document.createElement('span');title.className='ow-gauge-label';title.textContent=label;
 box.append(gaugeSvg(ratio,valueText,label+' '+valueText),title);
 if(caption){const small=document.createElement('small');small.textContent=caption;box.append(small);}
 return box;
}
const ledgerCharts = (() => {
 const dayMs=86400000;
 const dayNumber=s=>Math.floor(Date.parse(s+'T00:00:00Z')/dayMs);
 const fmtDay=day=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(day*dayMs);
 const money=cents=>currencyCode+' '+(cents/100).toLocaleString('en-GB',{maximumFractionDigits:2});
 function element(tag,text,cls){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;}
 function figure(title){const f=element('figure',undefined,'finance-chart');f.append(element('figcaption',title));return f;}
 function summarize(records,period,account){
  const now=new Date(),today=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/dayMs);
  const events=records.slice().reverse().map(r=>({r,day:dayNumber(r.dateTime?.slice(0,10)||('2026-12-'+String(r.day||1).padStart(2,'0')))})).filter(e=>Number.isFinite(e.day)&&e.day<=today).sort((a,b)=>a.day-b.day||String(a.r.dateTime).localeCompare(String(b.r.dateTime)));
  const first=period==='All dates'?(events[0]?.day??today):today-(period==='7 days'?6:29);
  const balances={...opening},categories=new Map(),daily=new Map();
  const entries=[],flows=new Map();
  let income=0,expense=0,start=account==='All accounts'?opening.Cash+opening.Bank:(opening[account]||0);
  for(const {r,day} of events){
   balances[r.account]=(balances[r.account]||0)+r.cents;
   if(r.destination)balances[r.destination]=(balances[r.destination]||0)-r.cents;
   const source=account==='All accounts'||account===r.account,target=r.destination&&(account==='All accounts'||account===r.destination);
   if(!source&&!target)continue;
   const change=(source?r.cents:0)-(target?r.cents:0);
   if(day<first){start+=change;continue;}
   entries.push({day,change,time:r.dateTime?.slice(11,16)});
   daily.set(day,(daily.get(day)||0)+change);
   if(r.destination||r.category==='Opening')continue;
   const bucket=today-first>45?Date.UTC(new Date(day*dayMs).getUTCFullYear(),new Date(day*dayMs).getUTCMonth(),1)/dayMs:day;
   const flow=flows.get(bucket)||{day:bucket,income:0,expense:0};
   if(r.cents>0)flow.income+=r.cents;else flow.expense-=r.cents;
   flows.set(bucket,flow);
   if(r.cents>0)income+=r.cents;
   else {expense-=r.cents;categories.set(r.category,(categories.get(r.category)||0)-r.cents);}
  }
  const points=[],stride=Math.max(1,Math.ceil((today-first+1)/120));
  let balance=start;
  for(let day=first;day<=today;day++){
   balance+=daily.get(day)||0;
   if(day===first||day===today||(day-first)%stride===0)points.push({day,value:balance});
  }
  if(first===today && entries.length>1){
   points.length=0;
   let value=start;
   for(const [i,e] of entries.entries()){
    value+=e.change;
    points.push({day:today,value,label:(e.time||fmtDay(today))+' · #'+(i+1)});
   }
  }
  return {flows:[...flows.values()],monthly:today-first>45,points,balances,income,expense,categories,activity:daily.size>0};
 }
 function series(title,data,hidden=false){
  const f=figure(title);
  if(hidden){f.append(element('p','Amounts hidden.'));return f;}
  if(!data.activity && data.points.at(-1).value===0){f.append(element('p','Add a record to see your balance history.'));return f;}
  const values=data.points.map(p=>p.value);
  if(values.length===1){
   const point=data.points[0];
   f.append(element('output',fmtDay(point.day)+' · '+money(point.value)),
    element('div','First recorded balance','first-balance'));
   return f;
  }
  const geo=BklitGeometry;
  const layout=geo.computeSparklineLayout(values,{width:320,height:90,kind:'point',padding:{left:5,right:5,top:6,bottom:6},domain:geo.computeSparklineDomain(values)});
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 320 90');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
  for(const [d,fill,stroke] of [[geo.buildSparklineAreaPath(layout.points,'step',84),'currentColor','none'],[geo.buildSparklineLinePath(layout.points,'step'),'none','currentColor']]){
   const path=document.createElementNS(ns,'path');
   if(stroke==='none'){path.setAttribute('opacity','.09');}path.setAttribute('d',d);path.setAttribute('fill',fill);path.setAttribute('stroke',stroke);path.setAttribute('stroke-width','2');svg.append(path);
  }
  const dot=document.createElementNS(ns,'circle');dot.setAttribute('r','3.5');dot.setAttribute('fill','currentColor');svg.append(dot);
  const output=element('output'),slider=element('input');slider.type='range';slider.min=0;slider.max=values.length-1;slider.value=slider.max;slider.setAttribute('aria-label','Inspect balance by date');
  function select(i){const point=data.points[i];dot.setAttribute('cx',layout.points[i].x);dot.setAttribute('cy',layout.points[i].y);output.textContent=(point.label||fmtDay(point.day))+' · '+money(point.value);slider.setAttribute('aria-valuetext',output.textContent);}
  slider.oninput=()=>select(Number(slider.value));
  svg.onpointermove=svg.onpointerdown=e=>{const rect=svg.getBoundingClientRect();const i=Math.max(0,Math.min(values.length-1,Math.round((e.clientX-rect.left)/rect.width*(values.length-1))));slider.value=i;select(i);};
  const axis=element('div',undefined,'chart-axis'),delta=values.at(-1)-values[0];
  for(const p of [data.points[0],data.points.at(-1)])axis.append(element('span',p.label||fmtDay(p.day)));
  const change=(delta>0?'+':'')+money(delta)+(values[0]?' ('+(delta*100/Math.abs(values[0])).toFixed(1)+'%)':'');
  select(values.length-1);f.append(output,svg,axis,slider,element('small','Change from first point · '+change));return f;
 }
 function flowChart(data){
  const f=figure(data.monthly?'Monthly cash flow':'Daily cash flow');
  if(!data.flows.length){f.append(element('p','Add income or an expense to see cash flow.'));return f;}
  const tabs=element('div',undefined,'flow-tabs'),plot=element('div');
  function draw(cumulative){
   for(const b of tabs.children)b.setAttribute('aria-pressed',String((b.textContent==='Cumulative')===cumulative));
   let income=0,expense=0;
   const rows=data.flows.map(r=>{
    income+=r.income;expense+=r.expense;
    const label=data.monthly?fmtDay(r.day).replace(/^1 /,''):fmtDay(r.day);
    return cumulative?{label,income,expense}:{...r,label};
   });
   const max=Math.max(1,...rows.map(r=>Math.max(r.income,r.expense)));
   const bars=element('div',undefined,'flow-bars'),out=element('output');
   function inspect(i){
    const r=rows[i];
    out.textContent=r.label+' · Net '+money(r.income-r.expense)+' · Income '+money(r.income)+' · Expenses '+money(r.expense);
    for(const [j,b] of Array.from(bars.children).entries())b.setAttribute('aria-pressed',String(i===j));
   }
   rows.forEach((r,i)=>{
    const b=element('button');b.type='button';b.setAttribute('aria-label',r.label);
    for(const amount of [r.income,r.expense]){
     const bar=element('span');bar.style.height=(100*amount/max)+'%';b.append(bar);
    }
    b.onclick=b.onfocus=b.onpointerenter=()=>inspect(i);bars.append(b);
   });
   inspect(rows.length-1);
   const axis=element('div',undefined,'chart-axis');
   axis.append(element('span',rows[0].label));if(rows.length>1)axis.append(element('span',rows.at(-1).label));
   plot.replaceChildren(element('small','Solid · Income   /   Striped · Expenses'),bars,axis,out);
   bars.scrollLeft=bars.scrollWidth;
  }
  for(const label of ['Trend','Cumulative']){
   const b=element('button',label);b.type='button';b.onclick=()=>draw(label==='Cumulative');tabs.append(b);
  }
  f.append(tabs,plot);draw(false);return f;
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
 function monthly(records,account,now=new Date()){
  const year=now.getFullYear(),month=now.getMonth(),day=now.getDate();
  const periods=[month,month-1].map(m=>{
   const last=Math.min(day,new Date(year,m+1,0).getDate());
   const first=Date.UTC(year,m,1)/dayMs,end=first+last-1;
   let amount=0;
   for(const r of records){
    if(r.cents>=0||r.category==='Opening'||r.destination||(account!=='All accounts'&&r.account!==account))continue;
    const stamp=dayNumber(r.dateTime?.slice(0,10)||'2026-12-'+String(r.day||1).padStart(2,'0'));
    if(stamp>=first&&stamp<=end)amount-=r.cents;
   }
   return [fmtDay(end).replace(/^\d+ /,last===1?'1 ':'1–'+last+' '),amount];
  });
  const delta=periods[0][1]-periods[1][1],previous=periods[1][1];
  const percent=previous?' ('+(Math.abs(delta)*100/previous).toFixed(1)+'%)':'';
  const change=delta===0?'No change':money(Math.abs(delta))+(delta>0?' more':' less')+percent;
  return {periods,change};
 }
 function dashboard(container,view,collections={},opts={}){
  let period='All dates',account=opts.account||'All accounts';
  const content=element('div'),controls=element('div',undefined,'finance-controls');
  function paint(){
   const records=readLedger(),d=summarize(records,period,account);content.replaceChildren();
   if(opts.masked){content.append(element('p','Amounts hidden.'));return;}
   const accounts=ledgerAccounts.filter(n=>account==='All accounts'||n===account).map(n=>[n,d.balances[n]??0]);
   const totalBal=accounts.reduce((s,[,v])=>s+v,0);
   const spanDays=Math.max(1,d.points.at(-1).day-d.points[0].day+1);
   if(!['Outlook','Credit'].includes(view)){
    const gWrap=element('div',undefined,'ow-gauges-panel');
    const saveRatio=d.income>0?Math.max(0,(d.income-d.expense)/d.income):0;
    const spendRatio=d.income>0?Math.min(1,d.expense/d.income):(d.expense>0?1:0);
    gWrap.append(
     gaugeCard('Savings rate',saveRatio,d.income>0?Math.round(saveRatio*100)+'%':'—',d.income>0?money(Math.max(0,d.income-d.expense))+' saved':'No income'),
     gaugeCard('Expense ratio',spendRatio,d.income>0?Math.round((d.expense/d.income)*100)+'%':(d.expense>0?'100%':'0%'),d.income>0?money(d.expense)+' spent':'vs income')
    );
    const activeBudgets=(collections.budgets||[]).filter(i=>(i.fields?.Currency||currencyCode)===currencyCode&&Number(i.fields?.Amount)>0);
    if(activeBudgets.length && typeof planning!=='undefined'){
     const totals=activeBudgets.reduce((acc,i)=>{const b=planning.budget(i.fields,records);return {spent:acc.spent+b.spent,limit:acc.limit+b.limit};},{spent:0,limit:0});
     const bRatio=totals.limit>0?totals.spent/totals.limit:0;
     gWrap.append(gaugeCard('Budget used',Math.min(1,bRatio),Math.round(bRatio*100)+'%',money(totals.spent)+' / '+money(totals.limit)));
    }else if(d.expense>0 && totalBal>0){
     const daily=d.expense/spanDays;
     const days=Math.max(1,Math.round(totalBal/daily));
     gWrap.append(gaugeCard('Daily spend',Math.min(1,daily/Math.max(1,d.income/spanDays||daily)),days>365?'365d+':days+'d','est. runway'));
    }
    const gFig=figure('Key ratios');gFig.append(gWrap);content.append(gFig);
   }
   if(view==='Balance'||view==='Assets'){content.append(series('Balance over time',d),bars('Account balances today',accounts));}
   if(view==='Spending')content.append(bars('Spending by category',[...d.categories].sort((a,b)=>b[1]-a[1]),'No expenses in this period.'));
   if(view==='Cash flow'||view==='Reports')content.append(bars('Cash flow',[['Income',d.income],['Expenses',d.expense],['Net',d.income-d.expense]]));
   if(view==='Cash flow')content.append(flowChart(d));
   if(view==='Reports')content.append(bars('Expense breakdown',[...d.categories],'No expenses in this period.'));
   if(!opts.compact && ['Spending','Reports'].includes(view)){
    const catMoM=element('section',undefined,'finance-chart');
    catMoM.append(element('figcaption','Category change vs last month'));
    const now=new Date(),y=now.getFullYear(),m=now.getMonth(),day=now.getDate();
    const ranges=[m,m-1].map(mm=>{const last=Math.min(day,new Date(y,mm+1,0).getDate());const s=Date.UTC(y,mm,1)/dayMs;return [s,s+last-1];});
    const byCat=[new Map(),new Map()];
    for(const r of records){
     if(r.cents>=0||r.category==='Opening'||r.destination||(account!=='All accounts'&&r.account!==account))continue;
     const stamp=dayNumber(r.dateTime?.slice(0,10)||'2026-12-'+String(r.day||1).padStart(2,'0'));
     ranges.forEach(([s,e],idx)=>{if(stamp>=s&&stamp<=e)byCat[idx].set(r.category,(byCat[idx].get(r.category)||0)-r.cents);});
    }
    const names=[...new Set([...byCat[0].keys(),...byCat[1].keys()])].sort();
    if(!names.length)catMoM.append(element('p','No category spending to compare yet.'));
    for(const name of names){
     const cur=byCat[0].get(name)||0,prev=byCat[1].get(name)||0,delta=cur-prev;
     const row=element('div',undefined,'datum');
     const pct=prev>0?' ('+(delta>0?'+':'')+(delta*100/prev).toFixed(0)+'%)':'';
     row.append(element('span',name),element('strong',(delta>0?'+':delta<0?'−':'')+money(Math.abs(delta))+pct));
     catMoM.append(row);
    }
    content.append(catMoM);
   }
   const summary=['OpenWalley · '+view];
   if(view==='Outlook'||view==='Credit'){
    const items=(collections[view==='Outlook'?'payments':'debts']||[]).filter(i=>(i.fields?.Currency||currencyCode)===currencyCode);
    const amounts=items.map(i=>Number(i.fields?.Amount)).filter(v=>Number.isFinite(v)&&v>0);
    summary.push((view==='Credit'?'Recorded debts':'Planned payments')+' · '+amounts.length,
     'Total face value · '+money(amounts.reduce((sum,v)=>sum+Math.round(v*100),0)));
    content.append(bars(view==='Outlook'?'Saved planned payments':'Recorded debts',items.filter(i=>Number(i.fields?.Amount)>0).map(i=>[i.title,Math.round(Number(i.fields.Amount)*100)]),view==='Outlook'?'Create a planned payment to see it here.':'Add a debt to see it here.'));
   }else{
    const last=d.points.at(-1);
    summary.push(account==='All accounts'?account:'Selected account',fmtDay(d.points[0].day)+' – '+fmtDay(last.day));
    if(view==='Balance'||view==='Assets'){
     summary.push('Balance · '+money(last.value));
    }else{
     if(view!=='Spending')summary.push('Income · '+money(d.income));
     summary.push('Expenses · '+money(d.expense));
     if(view!=='Spending')summary.push('Net · '+money(d.income-d.expense));
     if(view!=='Cash flow')for(const [name,value] of d.categories)summary.push(name+' · '+money(value));
    }
   }
   if(!opts.compact && ['Spending','Reports'].includes(view)){
    const {periods,change}=monthly(records,account);
    const comparison=bars('Month to date vs last month',periods);
    comparison.append(element('p',change));content.append(comparison);
    summary.push('Month to date',...periods.map(([label,v])=>label+' · '+money(v)),change);
   }
   if(opts.share)content.append(opts.share(summary.join('\n')));
  }
  function group(label,options,selected,change){const g=element('div');g.setAttribute('role','group');g.setAttribute('aria-label',label);
   for(const n of options){const b=element('button',n);b.type='button';b.setAttribute('aria-pressed',String(n===selected));b.onclick=()=>{change(n);for(const item of g.children)item.setAttribute('aria-pressed',String(item===b));paint();};g.append(b);}controls.append(scrollRow(g));}
  if(!opts.compact&&!['Credit','Outlook'].includes(view)){
   group('Date range',['7 days','30 days','All dates'],period,v=>period=v);
   group('Accounts',['All accounts',...ledgerAccounts],account,v=>account=v);
  }
  container.append(controls,content);paint();return paint;
 }
 return {dashboard,series,summarize,monthly};
})();
