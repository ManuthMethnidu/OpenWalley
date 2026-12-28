// Calendar arithmetic uses UTC as a date-only representation of local days.
const planning=(()=>{
  const key='openwalley-screen-prototype-v1';
  function read(){
    try{return JSON.parse(localStorage.getItem(key))||{};}catch{return {};}
  }
  const iso=d=>d.toISOString().slice(0,10);
  const today=()=>{const now=new Date();return iso(new Date(now.getTime()-now.getTimezoneOffset()*60000));};
  const stamp=r=>r.dateTime?.slice(0,10)||'2026-12-'+String(r.day||1).padStart(2,'0');
  const day=86400000;
  const money=c=>displayPreferences.masked?'****':currencyCode+' '+(c/100).toLocaleString('en-GB',{maximumFractionDigits:2});
  const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  function next(f,date=today()){
    const start=f['Start date'];
    if(!start || !Number.isFinite(Date.parse(start)))return null;
    if(f.Frequency!=='Recurrent'||start>=date)return start;
    const interval=Math.max(1,Math.min(999,Math.floor(Number(f.Every)||1)));
    const repeat=f.Repeat||f.Recurrence||'Monthly';
    const from=new Date(start),to=new Date(date);
    if(repeat!=='Monthly'){
      const step=interval*(repeat==='Weekly'?7:1)*day;
      return iso(new Date(+from+Math.ceil((to-from)/step)*step));
    }
    const diff=(to.getUTCFullYear()-from.getUTCFullYear())*12+to.getUTCMonth()-from.getUTCMonth();
    function month(offset){
      const target=new Date(Date.UTC(from.getUTCFullYear(),from.getUTCMonth()+offset+1,0));
      target.setUTCDate(Math.min(from.getUTCDate(),target.getUTCDate()));
      return iso(target);
    }
    const offset=Math.floor(diff/interval)*interval;
    return month(offset)>=date?month(offset):month(offset+interval);
  }
  function calendar(item){
    const f=item.fields,start=f['Start date'].replaceAll('-','');
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//OpenWalley//Payment reminders//EN','BEGIN:VEVENT',
      'UID:'+Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')+'@openwalley','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z',
      'DTSTART:'+start+'T090000','DURATION:PT15M','SUMMARY:OpenWalley payment reminder'];
    if(f.Frequency==='Recurrent'){
      const frequency=f.Repeat||f.Recurrence||'Monthly';
      const n=Number(start.slice(-2));
      const clamp=frequency==='Monthly'&&n>28?';BYMONTHDAY='+Array.from({length:n-27},(_,i)=>28+i).join(',')+';BYSETPOS=-1':'';
      lines.push('RRULE:FREQ='+frequency.toUpperCase()+';INTERVAL='+(Number(f.Every)||1)+clamp);
    }
    lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Check planned payment','TRIGGER:PT0S','END:VALARM','END:VEVENT','END:VCALENDAR','');
    const a=el('a');
    a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}));
    a.download='openwalley-reminder.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  function budget(f,rows,date=today()){
    const start=new Date(date);
    if(f.Period==='Weekly')start.setUTCDate(start.getUTCDate()-(start.getUTCDay()+6)%7);
    else if(f.Period==='Yearly')start.setUTCMonth(0,1);
    else start.setUTCDate(1);
    const first=iso(start),limit=Math.round(Number(f.Amount)*100);
    const categories=(f.Categories||'All').split(/,\s*/);
    const labels=(f.Labels||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);
    let spent=0;
    for(const r of rows){
      if(r.cents>=0||r.destination||r.category==='Opening'||stamp(r)<first||stamp(r)>date)continue;
      if(f.Account && f.Account!=='All accounts' && f.Account!==r.account)continue;
      const alias={Food:'Food & Drinks',Travel:'Transportation',Other:'Others'}[r.category];
      if(!categories.some(c=>['All',alias,r.category,r.label,r.title].includes(c)))continue;
      const tags=String(r.metadata?.Labels||'').toLowerCase().split(/,\s*/);
      if(labels.length&&!labels.some(l=>tags.includes(l)))continue;
      spent-=r.cents;
    }
    const end=new Date(start);
    if(f.Period==='Weekly')end.setUTCDate(end.getUTCDate()+7);
    else if(f.Period==='Yearly')end.setUTCFullYear(end.getUTCFullYear()+1);
    else end.setUTCMonth(end.getUTCMonth()+1);
    const elapsed=(Date.parse(date)-start)/day+1;
    const forecast=Math.round(spent*((end-start)/day)/elapsed);
    return {spent,limit,ratio:spent/limit,forecast};
  }
  function render(parent,rows,data,mode){
    parent.replaceChildren();
    const prefs=data.forms?.[58]||{},date=today(),all=data.collections||{};
    const notifications=mode==='home'||mode==='notifications';
    if(mode==='budgets'||(notifications&&prefs.Budgets!==false)){
      for(const item of all.budgets||[]){
        const f=item.fields;
        if((f.Currency||currencyCode)!==currencyCode || !(Number(f.Amount)>0))continue;
        const {spent,limit,ratio,forecast}=budget(f,rows,date);
        const over=ratio>=1;
        const trending=!over && f['Trending over']!==false && forecast>limit;
        const alert=over?f['Over budget']!==false:trending||(ratio>=.8 && f['Alert at 80%']!==false);
        if(notifications&&!alert)continue;
        const card=el('div');card.className='plan-item '+(over?'over':ratio>=.8||trending?'warn':'');
        const line=el(notifications?'a':'div');
        if(notifications)line.href='screens.html#114';
        line.append(el('strong',item.title+' · '+(spent>limit?'Over budget':over?'Limit reached':Math.floor(ratio*100)+'% used')));
        if(typeof gaugeSvg==='function' && !notifications){
          const g=gaugeSvg(Math.min(1,Math.max(0,ratio)),Math.round(ratio*100)+'%',item.title+' budget used');
          line.append(g);
        } else {
          const bar=el('progress');bar.max=limit;bar.value=Math.min(spent,limit);bar.setAttribute('aria-label',item.title+' budget used');
          line.append(bar);
        }
        line.append(el('small',f.Period+' · '+money(spent)+' of '+money(limit)));
        if(trending)line.append(el('small','Trending over · '+money(forecast)+' at this pace'));
        card.append(line);
        if(!notifications && typeof state!=='undefined' && typeof go==='function'){
          const acts=el('div');acts.className='plan-actions';
          const editBtn=el('button','Edit');editBtn.type='button';editBtn.className='secondary';
          editBtn.onclick=()=>{state.editingItem={collection:'budgets',title:item.title};drafts.set(115,{...f});go(115);};
          const delBtn=el('button','Delete');delBtn.type='button';delBtn.className='secondary danger-button';
          delBtn.onclick=()=>{
            if(!confirm('Delete budget "'+item.title+'"?'))return;
            state.collections.budgets=(state.collections.budgets||[]).filter(b=>b.title!==item.title);
            if(typeof persist==='function')persist();
            renderRoute();
          };
          acts.append(editBtn,delBtn);card.append(acts);
        }
        parent.append(card);
      }
    }
    if(mode==='payments'||(notifications&&prefs['Planned payments']!==false)){
      const list=(all.payments||[]).map(item=>({item,due:next(item.fields,date)})).filter(p=>p.due).sort((a,b)=>a.due.localeCompare(b.due));
      for(const {item,due} of list){
        const f=item.fields;
        if(notifications&&(!f['Notify me']||f.dismissed===due||Date.parse(due)-Date.parse(date)>7*day))continue;
        const card=el('div');card.className='plan-item';
        const line=el(notifications?'a':'div');if(notifications)line.href='screens.html#123';
        const when=due===date?'Due today':due<date?'Overdue':'Upcoming';
        line.append(el('strong',item.title+' · '+when),el('small',due+(f.Frequency==='Recurrent'?' · '+(f.Repeat||f.Recurrence||'Monthly')+' × '+(f.Every||1):'')));
        card.append(line);
        if(!notifications && window.crypto?.getRandomValues){
          const acts=el('div');acts.className='plan-actions';
          const download=el('button','Add to calendar');download.type='button';
          download.onclick=()=>calendar(item);acts.append(download);
          if(typeof state!=='undefined' && typeof go==='function'){
            const editBtn=el('button','Edit');editBtn.type='button';editBtn.className='secondary';
            editBtn.onclick=()=>{state.editingItem={collection:'payments',title:item.title};drafts.set(120,{...f});go(120);};
            const delBtn=el('button','Delete');delBtn.type='button';delBtn.className='secondary danger-button';
            delBtn.onclick=()=>{
              if(!confirm('Delete planned payment "'+item.title+'"?'))return;
              state.collections.payments=(state.collections.payments||[]).filter(p=>p.title!==item.title);
              if(typeof persist==='function')persist();
              renderRoute();
            };
            acts.append(editBtn,delBtn);
          }
          card.append(acts);
        }
        if(notifications){
          const dismiss=el('button','Dismiss reminder');
          dismiss.onclick=()=>{
            const fresh=read(),saved=fresh.collections?.payments?.find(p=>p.title===item.title);
            if(!saved || next(saved.fields)!==due)return;
            saved.fields.dismissed=due;
            localStorage.setItem(key,JSON.stringify(fresh));
            if(mode==='home')home(parent,rows);
            else {state.collections.payments=fresh.collections.payments;renderRoute();}
          };
          card.append(dismiss);
        }
        parent.append(card);
      }
    }
    if(mode==='notifications'&&!parent.childElementCount)parent.append(el('p','No reminders or budget alerts today.'));
    if(mode==='payments'&&parent.childElementCount)parent.append(el('small','Import the calendar file for a 9 am local reminder. It omits names and amounts. Update or remove imported events in your calendar.'));
  }
  function home(parent,rows){render(parent,rows,read(),'home');}
  return {read,render,home,budget,next};
})();
