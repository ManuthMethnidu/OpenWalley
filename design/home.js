const records = readLedger();
const get = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
let expanded = location.hash === '#records';
const recordAccount=sessionStorage.getItem('ow-record-account');
sessionStorage.removeItem('ow-record-account');
let accountFilter=expanded&&ledgerAccounts.includes(recordAccount)?recordAccount:'All accounts';
let currentRecord = null;
function recordStamp(record) {
  return record.dateTime || '2026-12-' + String(record.day).padStart(2,'0');
}
function categoryName(record) {
  if (record.label) return record.label;
  if (Object.hasOwn(categoryPaths, record.title)) return record.title;
  return {Food:'Groceries', Travel:'Train fare'}[record.category] || record.category;
}
function showDetail(record) {
  currentRecord = record;
  get('edit-record').hidden=record.category==='Opening';
  showCategory(get('detail-category'), categoryName(record));
  get('detail-amount').textContent = (hidden || record.destination ? '' : record.cents < 0 ? '−' : '+') + money(Math.abs(record.cents)) + ' '+currencyCode;
  const items = [['Account',record.account],['To account',record.destination],['Category',record.category],['Date',recordStamp(record).replace('T',' · ')],['Note',record.title],...Object.entries(record.metadata||{}).filter(([key,value])=>value&&!['Note','Date','Time','receiptKey'].includes(key))];
  get('detail-fields').replaceChildren();
  for (const [label,value] of items) {
    if (!value) continue;
    const term = document.createElement('dt'), detail = document.createElement('dd');
    term.textContent = label; detail.textContent = value;
    get('detail-fields').append(term,detail);
  }
  get('detail').showModal();
}
get('back-records').onclick = () => get('detail').close();
let hidden = displayPreferences.masked;

function money(cents) {
  if (hidden) return maskAmount();
  return (cents / 100).toLocaleString('en-GB', {maximumFractionDigits: 2});
}
function render() {
  for (const el of document.querySelectorAll('[data-bank]')) el.hidden = !bankEnabled;
  const balances=Object.assign(Object.create(null),opening);
  const spent = {Food: 0, Travel: 0, Other: 0};
  for (const record of records) {
    balances[record.account]=(balances[record.account]||0)+record.cents;
    if (record.category === 'Transfer') balances[record.destination]=(balances[record.destination]||0)-record.cents;
    else if (record.category !== "Opening" && record.cents < 0) spent[record.category] -= record.cents;
  }
  function showBalance(host,cents){
    const length=money(cents).length;
    host.style.setProperty('--amount-length',length);
    (host.closest('.accounts>div')||host.parentElement).classList.toggle('long-amount',length>8);
    ledgerUI.balance(host,cents,hidden);
  }
  const accounts=document.querySelector('.accounts');
  accounts.replaceChildren();
  for(const name of ledgerAccounts){
    const card=document.createElement('div'), amount=document.createElement('strong');
    const link=document.createElement('a');link.href='screens.html#171';
    link.onclick=()=>sessionStorage.setItem('ow-account',name);
    link.append(name,amount);card.append(link);accounts.append(card);showBalance(amount,balances[name]||0);
  }
  showBalance(get('balance'),ledgerAccounts.reduce((sum,name)=>sum+(balances[name]||0),0));
  document.querySelectorAll('[data-currency]').forEach(el=>el.textContent=currencyCode);
  get('add').disabled=get('quick-add-toggle').disabled=!ledgerAccounts.length;
  planning.home(get('upcoming'),records);
  if(!ledgerAccounts.length){const link=document.createElement('a');link.href='screens.html#3';link.textContent='Add an account';accounts.append(link);}
  const total = Object.values(spent).reduce((sum, cents) => sum + cents, 0);
  get('total').textContent = currencyCode+' ' + money(total);
  get('bar').replaceChildren();
  get('legend').replaceChildren();
  for (const [category, cents] of Object.entries(spent)) {
    const percentage = total ? cents * 100 / total : 0;
    const segment = document.createElement('span');
    segment.style.flexGrow = cents;
    segment.style.backgroundColor = shades[category];
    get('bar').append(segment);
    const label = document.createElement('span');
    label.style.flexBasis = percentage + '%';
    label.textContent = category + ' ' + Math.round(percentage) + '%';
    get('legend').append(label);
  }
  get('list').replaceChildren();
  const query = get('query').value.trim().toLowerCase();
  const closing=new Map(),net=new Map();
  const all=accountFilter==='All accounts';
  let running=all?opening.Cash+opening.Bank:opening[accountFilter]||0;
  if(expanded)for(const r of records.slice().reverse().sort((a,b)=>recordStamp(a).localeCompare(recordStamp(b)))){
    const date=recordStamp(r).slice(0,10);
    const change=((all||r.account===accountFilter)?r.cents:0)-(r.destination&&(all||r.destination===accountFilter)?r.cents:0);
    running+=change;closing.set(date,running);net.set(date,(net.get(date)||0)+change);
  }
  const since=new Date();since.setDate(since.getDate()-Number(get('ledger-period').value)+1);since.setHours(0,0,0,0);
  const visible = expanded ? ledgerUI.search(records,query).filter(r =>
    (!Number(get('ledger-period').value)||new Date(recordStamp(r).slice(0,10)+'T12:00')>=since)&&
    (accountFilter === 'All accounts' || r.account === accountFilter || r.destination === accountFilter)
  ).sort((a,b) => query ? 0 : recordStamp(b).localeCompare(recordStamp(a))) : records.slice(0,3);
  let day = '';
  if (!visible.length) {
    const empty = document.createElement('li');
    empty.textContent = records.length ? 'No matching records.' : 'No records yet.';
    get('list').append(empty);
  }
  for (const record of visible) {
    const stamp = recordStamp(record).slice(0,10);
    if (expanded && stamp !== day) {
      const heading = document.createElement('li');
      heading.className = 'group-day';
      heading.textContent = new Date(stamp+'T12:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'long',year:'numeric'});
      if(!query&&!hidden)heading.append(document.createElement('br'), 'Balance '+money(closing.get(stamp))+' · Net '+money(net.get(stamp)));
      get('list').append(heading); day = stamp;
    }
    const row = document.createElement('li');
    const description = document.createElement('div');
    description.textContent = record.title;
    const meta = document.createElement('span');
    meta.className = 'meta';
    const route = record.destination ? record.account + ' → ' + record.destination : record.account;
    const when = record.dateTime?.length===10 ? new Date(stamp+'T12:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}) : record.dateTime ? new Date(record.dateTime).toLocaleString('en-GB', {day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}) : record.day + ' Dec 2026';
    meta.textContent = [route, record.label, when].filter(Boolean).join(' · ');
    const amount = document.createElement('span');
    amount.className = 'value';
    amount.textContent = hidden ? money(record.cents) : (record.destination ? '' : record.cents < 0 ? '−' : '+') + money(Math.abs(record.cents));
    description.append(meta);
    const button = document.createElement('button');
    button.className = 'record-row';
    button.onclick = () => showDetail(record);
    button.append(categoryIcon(categoryName(record)), description, amount);
    row.append(button);
    get('list').append(row);
  }
  try {
    get('home-trend').replaceChildren(ledgerCharts.series('Balance over time',ledgerCharts.summarize(records,'All dates','All accounts'),hidden));
  } catch { get('home-trend').textContent = 'Balance history unavailable.'; }
}
function setListView() {
  if(expanded)quickLinks.visit("records");

  document.body.classList.toggle('records-view',expanded);
  get('record-filters').hidden = !expanded;
  get('expand').setAttribute('aria-expanded', expanded);
  get('expand').textContent = expanded ? 'Back to Home' : 'View all';
  get('records-title').textContent = expanded ? 'All records' : 'Recent records';
  render();
  quickLinks.renderHome();
};
get('expand').onclick = () => { expanded = !expanded; setListView(); };
window.addEventListener('hashchange',()=>{
  if(location.hash==='#records' || !location.hash){
    expanded=location.hash==='#records';
    setListView();
  }
});
get('ledger-period').onchange=render;
get('query').oninput = render;
const chips=document.querySelector('.chips');
chips.replaceChildren(...['All accounts',...ledgerAccounts].map(n=>{const b=document.createElement('button');b.textContent=n;b.setAttribute('aria-pressed',String(n===accountFilter));return b;}));
for (const chip of document.querySelectorAll('.chips button')) {
  chip.onclick = () => {
    accountFilter = chip.textContent;
    for (const item of chip.parentElement.children) item.setAttribute('aria-pressed',String(item === chip));
    render();
  };
}
function refreshPrivacy() {
  if (hidden === displayPreferences.masked) return;
  hidden = displayPreferences.masked;
  render();
  if (get('detail').open && currentRecord) showDetail(currentRecord);
}
window.addEventListener('amountvisibilitychange',refreshPrivacy);
window.addEventListener('pageshow', refreshPrivacy);
window.addEventListener('storage', refreshPrivacy);
setListView();

function refreshPlans(){planning.home(get('upcoming'),records);}
window.addEventListener('storage',event=>{
  if(event.key==='openwalley-screen-prototype-v1')refreshPlans();
});
window.addEventListener('pageshow',refreshPlans);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPlans();});
setInterval(()=>{if(!document.hidden)refreshPlans();},60000);
