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
  get('edit-record').hidden=false;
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
get('share-record').onclick = async () => {
  if (!currentRecord) return;
  if (hidden) {
    get('status').textContent = 'Show amounts before sharing a record.';
    get('detail').close();
    return;
  }
  const r = currentRecord;
  const sign = r.destination ? '' : r.cents < 0 ? '−' : '+';
  const amountText = sign + money(Math.abs(r.cents)) + ' ' + currencyCode;
  const badge = r.destination ? 'Transfer' : r.category === 'Opening' ? 'Opening' : r.cents < 0 ? 'Expense' : 'Income';
  const dateText = recordStamp(r).replace('T', ' ');
  const rows = [
    r.destination ? ['Transfer', r.account + ' → ' + r.destination] : ['Account', r.account],
    ['Category', r.label || r.category],
    ['Date', dateText]
  ];
  if (r.metadata?.Payee) rows.push(['Payee', r.metadata.Payee]);
  if (r.metadata?.Labels) rows.push(['Labels', r.metadata.Labels]);
  const text = [r.title, 'Amount: ' + amountText, ...rows.map(([k, v]) => k + ': ' + v)].join('\n');

  try { await document.fonts?.ready; } catch {}
  const canvas = renderSummaryCardCanvas({
    heading: amountText,
    subheading: r.title,
    badge,
    rows,
    ariaLabel: text
  });

  const modal = document.createElement('dialog');
  modal.setAttribute('aria-label', 'Share record');
  const heading = document.createElement('h2'); heading.textContent = 'Share record'; heading.style.margin = '0 0 14px';
  const statusLine = document.createElement('p'); statusLine.setAttribute('role', 'status'); statusLine.className = 'note'; statusLine.hidden = true;
  const setStatus = msg => { statusLine.textContent = msg; statusLine.hidden = !msg; };
  const actions = document.createElement('div'); actions.className = 'detail-actions';

  let url = '', file = null;
  try {
    url = canvas.toDataURL('image/png');
    if (url.startsWith('data:image/png;')) {
      const bytes = Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0));
      file = new File([bytes], 'openwalley-record.png', { type: 'image/png' });
    }
  } catch {
    setStatus('Could not prepare the image. Copy the summary instead.');
  }

  const canShareImage = Boolean(file && navigator.share && navigator.canShare?.({ files: [file] }));
  if (canShareImage) {
    const shareImg = document.createElement('button');
    shareImg.type = 'button'; shareImg.className = 'primary'; shareImg.textContent = 'Share image';
    shareImg.onclick = async () => {
      try { await navigator.share({ title: r.title, files: [file] }); }
      catch (err) { if (err.name !== 'AbortError') setStatus('Download the image to share it from your device.'); }
    };
    actions.append(shareImg);
  }
  if (url) {
    const download = document.createElement('button');
    download.type = 'button'; download.className = canShareImage ? 'secondary' : 'primary'; download.textContent = 'Download PNG';
    download.onclick = () => {
      const a = document.createElement('a');
      a.href = url; a.download = 'openwalley-record.png'; a.click();
    };
    actions.append(download);
  }
  const row = document.createElement('div'); row.className = 'detail-actions-row';
  const copy = document.createElement('button'); copy.type = 'button'; copy.className = 'secondary'; copy.textContent = 'Copy text';
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(text); copy.textContent = 'Copied'; }
    catch {
      const box = document.createElement('textarea'); box.readOnly = true; box.rows = 5; box.value = text;
      modal.insertBefore(box, actions); box.select();
      setStatus('Select and copy the summary above.');
    }
  };
  const close = document.createElement('button'); close.type = 'button'; close.className = 'secondary'; close.textContent = 'Done';
  close.onclick = () => modal.close();
  row.append(copy, close);
  actions.append(row);

  modal.append(heading, canvas, statusLine, actions);
  document.body.append(modal); modal.onclose = () => modal.remove(); modal.showModal();
};
get('delete-record').onclick = () => {
  if (!currentRecord) return;
  if (!confirm('Delete "' + currentRecord.title + '"? Balances will update immediately.')) return;
  const idx = records.indexOf(currentRecord);
  if (idx === -1) return;
  records.splice(idx, 1);
  ledgerUI.invalidateSearch();
  let note = 'Record deleted.';
  try {
    localStorage.setItem(draftStore, JSON.stringify(records));
    if (typeof savedLedgerSnapshot !== 'undefined') savedLedgerSnapshot = localStorage.getItem(draftStore);
    window.dispatchEvent(new Event('ledgerchange'));
    void deviceFeedback.confirm();
  } catch {
    note = 'Record deleted for this session. Browser storage is unavailable.';
  }
  get('detail').close();
  currentRecord = null;
  render();
  get('status').textContent = note;
};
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
  const spendingSec = document.querySelector('.spending');
  let homeGauges = spendingSec.querySelector('.home-gauges');
  if (!homeGauges) {
    homeGauges = document.createElement('div');
    homeGauges.className = 'home-gauges ow-gauges-panel';
    spendingSec.append(homeGauges);
  }
  homeGauges.replaceChildren();
  if (!hidden && typeof gaugeCard === 'function') {
    const summary = ledgerCharts.summarize(records, '30 days', 'All accounts');
    const saveRatio = summary.income > 0 ? Math.max(0, (summary.income - summary.expense) / summary.income) : 0;
    const spendRatio = summary.income > 0 ? Math.min(1, summary.expense / summary.income) : (summary.expense > 0 ? 1 : 0);
    homeGauges.append(
      gaugeCard('30d savings', saveRatio, summary.income > 0 ? Math.round(saveRatio * 100) + '%' : '—', summary.income > 0 ? 'of income' : 'No income'),
      gaugeCard('30d spent', spendRatio, summary.income > 0 ? Math.round((summary.expense / summary.income) * 100) + '%' : (summary.expense > 0 ? '100%' : '0%'), money(summary.expense) + ' ' + currencyCode)
    );
    const saved = typeof planning !== 'undefined' ? (planning.read().collections?.budgets || []).filter(b => (b.fields?.Currency || currencyCode) === currencyCode && Number(b.fields?.Amount) > 0) : [];
    if (saved.length) {
      const top = saved.map(b => ({ title: b.title, ...planning.budget(b.fields, records) })).sort((a, b) => b.ratio - a.ratio)[0];
      homeGauges.append(gaugeCard(top.title, Math.min(1, top.ratio), Math.round(top.ratio * 100) + '%', top.ratio >= 1 ? 'Over budget' : 'Budget used'));
    }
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
