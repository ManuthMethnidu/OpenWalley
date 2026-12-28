const form = document.getElementById('entry');
const fields = form.elements;
const accountValue=()=>form.querySelector('[name=account]:checked')?.value;
const message = get('entry-message');
let left = null;
let operation = '';
let fresh = false;

function resetCalculation() {
  left = null;
  operation = '';
  fresh = false;
  message.textContent = '';
}
function readAmount() {
  const raw = fields.amount.value.trim().replace(',', '.');
  if (!/^\d{1,9}(\.\d{0,2})?$/.test(raw)) return null;
  const [whole, fraction = ''] = raw.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}
function calculate() {
  const right = readAmount();
  if (right === null || (operation === '÷' && right === 0)) return false;
  const results = {'+': left + right, '−': left - right, '×': Math.round(left * right / 100), '÷': Math.round(left * 100 / right)};
  const result = results[operation];
  if (!Number.isSafeInteger(result) || result < 0 || result >= 100000000000) return false;
  fields.amount.value = (result / 100).toFixed(2);
  resetCalculation();
  fresh = true;
  return true;
}
function press(key) {
  if (['+', '−', '×', '÷', '='].includes(key)) {
    if (operation && (!fresh || key === '=')) {
      if (fresh || !calculate()) {
        message.textContent = 'Enter a valid second amount.';
        return;
      }
    }
    if (key === '=') return;
    left = readAmount();
    if (left === null) { message.textContent = 'Enter an amount first.'; return; }
    operation = key;
    fresh = true;
    message.textContent = fields.amount.value + ' ' + key;
    return;
  }
  const previous = fresh ? '' : fields.amount.value;
  fresh = false;
  let next = key === '⌫' ? previous.slice(0, -1) : previous + key;
  if (next === '.') next = '0.';
  if (/^\d{0,9}(\.\d{0,2})?$/.test(next)) {
    fields.amount.value = next;
    fields.amount.removeAttribute('aria-invalid');
  }
}
for (const key of ['7','8','9','÷','4','5','6','×','1','2','3','−','.','0','⌫','+','=']) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = key;
  if (key === '⌫') button.setAttribute('aria-label','Backspace');
  button.onclick = () => { press(key); updateReceivingAmount(); };
  form.querySelector('.keypad').append(button);
}
const groups = {Food: ['Groceries', 'Restaurants'], Travel: ['Train fare', 'Bus fare'], Other: ['Housing', 'Shopping', 'Other']};
let selectedCategory, pendingCategory, draftDate;
const dateForm = get('date-form');
function updateReceivingAmount() {
  get('receives').textContent = fields.destination.value + ' receives ' + money(readAmount() || 0) + ' '+currencyCode;
}
function updateMode() {
  const isOpeningEdit = editing?.category === 'Opening';
  const transfer = !isOpeningEdit && fields.kind.value === 'Transfer';
  form.querySelector('[value=Transfer]').parentElement.hidden = isOpeningEdit || form.querySelectorAll('[name=account]').length < 2;
  get('category-field').hidden = isOpeningEdit || fields.kind.value !== 'Expense';
  get('destination-field').hidden = !transfer;
  get('receives').hidden = !transfer;
  get('account-label').textContent = transfer ? 'From account' : 'Account';
  get('save').textContent = editing ? 'Save changes' : transfer ? 'Save transfer' : 'Save record';
  updateReceivingAmount();
}
form.onchange = updateMode;
fields.amount.oninput = () => { fresh = false; updateReceivingAmount(); };
function showSummary(panel) {
  const sign = {Expense:'−',Income:'+',Transfer:''}[fields.kind.value];
  panel.querySelector('.draft-summary').textContent = sign + money(readAmount() || 0) + ' '+currencyCode+' · ' + accountValue();
}
function categoryButton(name) {
  const button = document.createElement('button');
  button.type = 'button';
  showCategory(button, name);
  button.setAttribute('aria-pressed', String(name === pendingCategory));
  button.onclick = () => { pendingCategory = name; drawChoices(); };
  return button;
}
function drawChoices() {
  const query = get('search-category').value.trim().toLowerCase();
  get('frequent').hidden = Boolean(query);
  get('shortcuts').replaceChildren(...['Groceries','Train fare'].map(categoryButton));
  const choices = get('choices');
  choices.replaceChildren();
  for (const [group, names] of Object.entries(groups)) {
    const matches = names.filter(name => (group + ' ' + name).toLowerCase().includes(query));
    if (!matches.length) continue;
    const heading = document.createElement('h3');
    heading.textContent = group;
    choices.append(heading, ...matches.map(categoryButton));
  }
  if (!choices.childElementCount) choices.textContent = 'No matching categories.';
  get('apply-category').textContent = 'Use ' + pendingCategory;
}
get('pick').onclick = () => {
  pendingCategory = selectedCategory;
  get('search-category').value = '';
  drawChoices(); showSummary(get('categories')); get('categories').showModal();
};
get('search-category').oninput = drawChoices;
get('apply-category').onclick = () => {
  selectedCategory = pendingCategory;
  showCategory(get('pick'), selectedCategory);
  get('categories').close();
};
function displayDate() {
  get('edit-date').textContent = 'Date & time · ' + draftDate.replace('T', ' ');
}
get('edit-date').onclick = () => {
  [dateForm.elements.date.value, dateForm.elements.time.value] = draftDate.split('T');
  get('draft-note').textContent = fields.description.value;
  showSummary(get('date-editor')); get('date-editor').showModal();
};
dateForm.onsubmit = event => {
  event.preventDefault();
  draftDate = dateForm.elements.date.value + 'T' + dateForm.elements.time.value;
  displayDate(); get('date-editor').close();
};
let editing = null;
let savedLedgerSnapshot = localStorage.getItem(draftStore);
window.addEventListener('storage', event => {
  if (event.key === draftStore && !dialog.open) location.reload();
});
let entryMetadata = {};
function openEditor(record = null) {
  if(!record && !ledgerAccounts.length){location.href='screens.html#3';return;}
  if(!record)quickLinks.visit("add");
  editing = record;
  entryMetadata = record?.metadata || {};
  const choices=[...new Set([...ledgerAccounts,...(record?[record.account,record.destination].filter(Boolean):[])])];
  const displayAccount=name=>ledgerAccounts.includes(name)?name:name+' (deleted)';
  form.querySelector('.selectors').classList.toggle('many-accounts',choices.length>2||choices.some(name=>displayAccount(name).length>6));
  for(const field of ['account','destination']){
    const group=form.querySelector('[name='+field+']').closest('.modes');
    group.replaceChildren(...choices.map((name,index)=>{
      const lab=document.createElement('label'),radio=document.createElement('input'),span=document.createElement('span');
      radio.type='radio';radio.name=field;radio.value=name;radio.checked=index===(field==='destination'&&choices.length>1?1:0);
      radio.defaultChecked=radio.checked;span.textContent=displayAccount(name);lab.append(radio,span);return lab;
    }));
  }
  form.querySelector('[value=Transfer]').parentElement.hidden=choices.length<2;
  form.reset(); fields.amount.removeAttribute('aria-invalid'); resetCalculation();
  selectedCategory = 'Groceries';
  showCategory(get('pick'), selectedCategory);
  const now = new Date();
  draftDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0,16);
  if (editing) {
    fields.kind.value = editing.category === 'Opening' ? (editing.cents < 0 ? 'Expense' : 'Income') : editing.destination ? 'Transfer' : editing.cents > 0 ? 'Income' : 'Expense';
    fields.amount.value = String(Math.abs(editing.cents) / 100);
    form.querySelectorAll('[name=account]').forEach(el=>el.checked=el.value===editing.account);
    if (editing.destination) fields.destination.value = editing.destination;
    selectedCategory = categoryName(editing);
    if (!Object.values(groups).flat().includes(selectedCategory)) selectedCategory = 'Other';
    showCategory(get('pick'), selectedCategory);
    fields.description.value = editing.title;
    if (fields.payee) fields.payee.value = editing.metadata?.Payee || '';
    if (fields.labels) fields.labels.value = editing.metadata?.Labels || '';
    draftDate = editing.dateTime || recordStamp(editing) + 'T00:00';
  }
  get('entry-title').textContent = editing ? 'Edit record' : 'New record';
  if(!editing){
    try {
      const staged=JSON.parse(sessionStorage.getItem('openwalley-next-record'));
      if(staged){
        sessionStorage.removeItem('openwalley-next-record');entryMetadata=staged;
        fields.description.value=staged.Note||'';
        if(staged.Date)draftDate=staged.Date+'T'+(staged.Time||'12:00');
      }
    }catch{}
  }
  displayDate(); updateMode();
  form.querySelector('details').open = false;
  dialog.showModal();
};
get('add').onclick = () => openEditor();
get('edit-record').onclick = () => openEditor(currentRecord);
get('cancel').onclick = () => dialog.close();
form.onsubmit = event => {
  event.preventDefault();
  if (operation && (fresh || !calculate())) {
    message.textContent = 'Complete the calculation before saving.';
    return;
  }
  const amount = readAmount();
  if (!amount) {
    markInvalid(fields.amount);
    message.textContent = 'Enter an amount greater than zero with up to two decimal places.';
    return;
  }
  if (window.openWalleyTrial && savedLedgerSnapshot !== localStorage.getItem(draftStore)) {
    message.textContent = 'Another tab changed this ledger. Copy your entry and reload before saving.';
    return;
  }
  const kind = fields.kind.value;
  const transfer = kind === 'Transfer';
  const account = accountValue();
  if (!account) {
    message.textContent = 'Choose an account before saving.';
    return;
  }
  const destination = transfer ? fields.destination.value : undefined;
  if (transfer && (!destination || account === destination)) {
    message.textContent = 'Choose two different accounts.';
    return;
  }
  const isOpeningEdit = editing?.category === 'Opening';
  const category = isOpeningEdit ? 'Opening' : kind === 'Expense' ? Object.keys(groups).find(group => groups[group].includes(selectedCategory)) : kind;
  const label = isOpeningEdit ? '' : kind === 'Expense' ? selectedCategory : '';
  const title = fields.description.value.trim() || (isOpeningEdit ? editing.title : (label || kind));
  const nextMeta = { ...entryMetadata };
  if (fields.payee) { const v = fields.payee.value.trim(); if (v) nextMeta.Payee = v; else delete nextMeta.Payee; }
  if (fields.labels) { const v = fields.labels.value.trim(); if (v) nextMeta.Labels = v; else delete nextMeta.Labels; }
  const updated = {title, category, metadata:nextMeta, label: title === label ? '' : label,
    account, destination,
    cents: kind === 'Income' ? amount : -amount, dateTime: draftDate};
  if (window.openWalleyTrial) updated.id = editing?.id || (crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), n=>n.toString(16).padStart(2,'0')).join(''));
  ledgerUI.invalidateSearch();
  if (editing) Object.assign(editing,updated);
  else records.unshift(updated);
  let confirmation = editing ? 'Changes saved.' : 'Record added.';
  try { localStorage.setItem(draftStore, JSON.stringify(records)); savedLedgerSnapshot=localStorage.getItem(draftStore); window.dispatchEvent(new Event("ledgerchange")); void deviceFeedback.confirm(); }
  catch { confirmation = 'Record added for this session. Browser storage is unavailable.'; }
  render();
  dialog.close();
  if (editing) get('detail').close();
  get('status').textContent = confirmation;
};
if(new URLSearchParams(location.search).has("embedded")) document.body.classList.add("embedded-entry");
const launchKinds = {'#new-expense':'Expense','#new-income':'Income','#new-transfer':'Transfer'};
async function launchRecord() {
  const hash=location.hash;
  if (dialog.open || !(launchKinds[hash] || ['#add-record','#pick-category'].includes(hash))) return;
  const arrivals = document.querySelector('.home-mast .identity').getAnimations();
  await Promise.allSettled(arrivals.map(a=>a.finished));
  if(location.hash!==hash || dialog.open)return;
  if(document.documentElement.hasAttribute('data-locked')){
    window.addEventListener('privacyunlock',launchRecord,{once:true});
    return;
  }
  openEditor();
  fields.kind.value = hash === '#new-transfer' && ledgerAccounts.length<2 ? 'Expense' : launchKinds[hash] || 'Expense';
  updateMode();
  if (hash === '#pick-category') get('pick').click();
}
launchRecord();
window.addEventListener('hashchange',launchRecord);
dialog.addEventListener('close',()=>{
  if (launchKinds[location.hash] || ['#add-record','#pick-category'].includes(location.hash))
    history.replaceState(history.state,'',location.pathname+location.search);
});

window.addEventListener('ledgerreceived',e=>{
  if(e.detail.prefChanged && !dialog.open){location.reload();return;}
  if(dialog.open){dialog.addEventListener('close',()=>location.reload(),{once:true});return;}
  records.splice(0,records.length,...readLedger()); savedLedgerSnapshot=localStorage.getItem(draftStore);
  ledgerUI.invalidateSearch();render();
});
