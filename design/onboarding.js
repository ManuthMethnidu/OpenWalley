const doneKey = window.openWalleyTrial ? 'openwalley-setup-complete' : draftStore + '-complete';
const balanceForm=document.getElementById('balances');
const notice=document.getElementById('notice');
function showStep(id){
  for(const step of ['tour','welcome','profile','history','balances','ready']) document.getElementById(step).hidden=step!==id;
  const heading=document.querySelector(id==='tour' ? '.tour-slide:not([hidden]) h2' : '#'+id+' h2');
  heading.tabIndex=-1;
  heading.focus();
}
function existingLedger(){
  return localStorage.getItem(doneKey)||localStorage.getItem(draftStore)||localStorage.getItem('openwalley-sync-email');
}
const slides = [...document.querySelectorAll('.tour-slide')];
const dots = document.getElementById('tour-dots');
const previous = document.getElementById('tour-prev');
const next = document.getElementById('tour-next');
const tourStage = document.getElementById('tour-stage');
const requestedSlide = Number(new URLSearchParams(location.search).get('tour'));
const replay = Number.isInteger(requestedSlide) && requestedSlide >= 1 && requestedSlide <= 7;
let slideIndex = 0;

function selectSlide(index) {
  slideIndex = Math.max(0, Math.min(slides.length - 1, index));
  slides.forEach((slide, i) => {
    slide.hidden = i !== slideIndex;
    if (i === slideIndex) dots.children[i].setAttribute('aria-current', 'step');
    else dots.children[i].removeAttribute('aria-current');
  });
  previous.textContent = 'Back';
  const lastSlide = slideIndex === slides.length - 1;
  next.textContent = lastSlide ? 'Get started' : 'Next';
  document.getElementById('start-setup').hidden = lastSlide;

}
slides.forEach((slide, index) => {
  const dot = document.createElement('button');
  dot.type = 'button';
  dot.setAttribute('aria-label', 'Slide ' + (index + 1) + ' of ' + slides.length + ', ' + slide.querySelector('h2').textContent);
  dot.onclick = () => selectSlide(index);
  dots.append(dot);
});
previous.onclick = () => {
  if (slideIndex > 0) selectSlide(slideIndex - 1);
  else if (replay) location.assign('screens.html#menu');
  else location.assign('index.html?tour=1');
};
next.onclick = () => {
  if (slideIndex === slides.length - 1) startSetup();
  else selectSlide(slideIndex + 1);
};
document.querySelector('.tour-nav').addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  selectSlide(slideIndex + (event.key === 'ArrowLeft' ? -1 : 1));
  dots.children[slideIndex].focus();
});
let touchStart;
tourStage.addEventListener('touchstart', event => {
  touchStart = event.touches.length === 1 ? event.touches[0] : null;
}, {passive:true});
tourStage.addEventListener('touchcancel', () => { touchStart = null; });
tourStage.addEventListener('touchend', event => {
  if (!touchStart) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - touchStart.clientX;
  const dy = touch.clientY - touchStart.clientY;
  touchStart = null;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) selectSlide(slideIndex + (dx < 0 ? 1 : -1));
}, {passive:true});

const params = new URLSearchParams(location.search);
const profileForm = document.getElementById('profile');
currencyOptions(profileForm.elements.currency,currencyCode);
profileForm.elements.currency.disabled=!!localStorage.getItem(preferenceKey) && !!localStorage.getItem('openwalley-sync-email');
const bankChoice = document.getElementById('use-bank');
const manual = document.getElementById('manual');
const fileInput = document.getElementById('import-file');
const importButton = document.getElementById('use-import');
const dateLabel = document.getElementById('import-date-label');
const dateInput = document.getElementById('import-date');
const summary = document.getElementById('import-summary');
let imported = [];
let snapshot;
let previousRows = [];
let keepDemoOpening = false;

function beginProfile() {
  if (loadProfile()) { location.assign('home.html'); return; }
  snapshot = localStorage.getItem(draftStore);
  const legacy = !window.openWalleyTrial && localStorage.getItem('openwalley-preview-records-v1');
  previousRows = snapshot || legacy ? readLedger() : [];
  keepDemoOpening = !!(demoOpening && (snapshot || legacy));
  if (previousRows.length || keepDemoOpening) {
    manual.textContent = 'Use my existing balance';
    document.getElementById('history-copy').textContent = 'Your existing records will be kept. You can add records from a file.';
  }
  showStep('profile');
}
function startSetup() { showStep('welcome'); }
document.getElementById('start-setup').onclick = startSetup;
document.getElementById('local').onclick = beginProfile;
if (window.openWalleySyncAvailable === false) {
  document.querySelector('#welcome p').textContent = 'Set up your ledger on this device.';
  for (const link of document.querySelectorAll('#welcome a:not([href="screens.html#193"])')) link.hidden = true;
}
document.getElementById('connect').hidden = !window.openWalleyTrial || window.openWalleySyncAvailable === false;
for (const button of document.querySelectorAll('[data-back]')) button.onclick = () => {
  notice.textContent = '';
  showStep(button.dataset.back);
};
selectSlide(replay ? requestedSlide - 1 : 0);
if (params.get('setup') === 'profile' || (!replay && !loadProfile() && localStorage.getItem(profileKey+'-pending'))) beginProfile();
else if (requestedSlide === 7) startSetup();
else if (!replay && (loadProfile() || (window.openWalleyTrial && existingLedger()))) location.replace('home.html');

profileForm.onsubmit = event => {
  event.preventDefault();
  if (!profileForm.elements.name.value.trim() || profileForm.elements.name.value.trim().length>32) { profileForm.elements.name.focus(); return; }
  document.querySelectorAll('[data-currency]').forEach(el=>el.textContent=profileForm.elements.currency.value);
  showStep('history');
};
bankChoice.onchange = () => {
  document.getElementById('bank-balance').hidden = !bankChoice.checked;
  balanceForm.elements.Bank.disabled = !bankChoice.checked;
};
bankChoice.onchange();
manual.onclick = () => {
  if (previousRows.length || keepDemoOpening) complete([], bankEnabled);
  else showStep('balances');
};
let readVersion = 0;
fileInput.onchange = async () => {
  const version = ++readVersion;
  const file = fileInput.files[0];
  imported = []; importButton.disabled = true; dateLabel.hidden = true; summary.textContent = '';
  if (!file) return;
  try {
    if (file.size > 2 * 1024 * 1024) throw Error('Choose a file smaller than 2 MB.');
    const rows = importRecords(await file.text(), file.name.toLowerCase().endsWith('.json'),profileForm.elements.currency.value);
    if (version !== readVersion) return;
    imported = rows;
    dateLabel.hidden = !rows.some(r=>!r.dateTime);
    summary.textContent = rows.length+' records ready to add.';
    importButton.disabled = false;
  } catch (err) { if (version === readVersion) summary.textContent = err.message; }
};
importButton.onclick = () => {
  if (!imported.length) return;
  if (!dateLabel.hidden && !dateInput.value) { dateInput.focus(); summary.textContent = 'Choose a date for records missing a date.'; return; }
  complete(imported.map(row=>({...row,dateTime:row.dateTime || dateInput.value})), false);
};
function complete(entries, bank) {
  try {
    if (loadProfile()) { location.replace('home.html'); return; }
    if (snapshot !== localStorage.getItem(draftStore)) {
      notice.textContent = 'Your ledger changed in another tab. Reopen setup to use its latest balance.'; return;
    }
    const rows = [...entries,...previousRows];
    const profile = {name:profileForm.elements.name.value.trim(),age:profileForm.elements.age.value || null,
      bank:bank || keepDemoOpening || rows.some(r=>r.account==='Bank'||r.destination==='Bank'),legacyOpening:keepDemoOpening};
    const saved = JSON.stringify(rows);
    localStorage.setItem(draftStore,saved);
    try { localStorage.setItem(profileKey,JSON.stringify(profile)); }
    catch (err) {
      if (localStorage.getItem(draftStore) === saved) {
        if (snapshot === null) localStorage.removeItem(draftStore); else localStorage.setItem(draftStore,snapshot);
      }
      throw err;
    }
    if(!localStorage.getItem(preferenceKey))savePreferences({currency:profileForm.elements.currency.value,accounts:importAccounts(rows,profile.bank?['Cash','Bank']:['Cash'])});
    localStorage.setItem(doneKey,'1');
    localStorage.removeItem(profileKey+'-pending');
    document.getElementById('ready-text').textContent = profile.name+', your ledger is ready on this device.';
    notice.textContent = ''; showStep('ready');
  } catch { notice.textContent='Could not save setup on this device. Check available browser storage.'; }
}
balanceForm.onsubmit = event => {
  event.preventDefault();
  const entries = [];
  const now = new Date();
  const dateTime = new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,16);
  for (const account of (bankChoice.checked ? ['Cash','Bank'] : ['Cash'])) {
    const input = balanceForm.elements[account];
    const raw = input.value.trim().replace(',','.') || '0';
    if (!/^-?\d{1,9}(\.\d{1,2})?$/.test(raw) || (account==='Cash' && Number(raw)<0)) {
      markInvalid(input); input.focus(); notice.textContent = 'Enter a valid '+account.toLowerCase()+' balance with up to two decimals.'; return;
    }
    const cents = Math.round(Number(raw)*100);
    if (cents) entries.push({id:'opening-'+account.toLowerCase(),title:'Opening balance',account,category:'Opening',cents,dateTime});
  }
  complete(entries,bankChoice.checked);
};

document.getElementById('ready').addEventListener('click', event => {
  if (event.target.closest('a[href^="home.html"]')) {
    try { sessionStorage.setItem('ow-enter-home','1'); } catch {}
  }
});
