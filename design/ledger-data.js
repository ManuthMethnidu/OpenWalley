// Shared source for the working ledger, account previews and exports.
const draftStore = window.openWalleyTrial ? 'openwalley-local-ledger-v1' : 'openwalley-preview-ledger-v2';
const profileKey = draftStore + '-profile';
function loadProfile() {
  try { return JSON.parse(localStorage.getItem(profileKey)) || null; }
  catch { return null; }
}
const deviceProfile = loadProfile();
const demoOpening = !window.openWalleyTrial && (!deviceProfile || deviceProfile.legacyOpening);
const opening = !demoOpening ? {Cash:0,Bank:0} : { Cash: 1848000, Bank: 877000 };
const shades = { Food: 'var(--food)', Travel: 'var(--travel)', Other: 'var(--other)' };
function readLedger() {
  const sample = !demoOpening ? [] : [
    { title:'Groceries',account:'Cash',category:'Food',cents:-245000,day:2 },
    { title:'Monthly pay',account:'Bank',category:'Income',cents:7500000,day:1 },
    { title:'Train fare',account:'Cash',category:'Travel',cents:-18000,day:1 },
    { title:'Market shop',account:'Bank',category:'Food',cents:-655000,day:1 },
    { title:'Transit pass',account:'Bank',category:'Travel',cents:-522000,day:1 },
    { title:'Household supplies',account:'Cash',category:'Other',cents:-360000,day:1 }
  ];
  try {
    const snapshot = localStorage.getItem(draftStore);
    const rows = JSON.parse(snapshot || (!window.openWalleyTrial && localStorage.getItem('openwalley-preview-records-v1')) || '[]');
    if (!Array.isArray(rows)) return sample;
    const valid = rows.filter(r => r && typeof r.title === 'string' && typeof r.account==='string'
      && Number.isSafeInteger(r.cents) && (r.category === 'Opening' || (r.cents > 0 ? r.category === 'Income' : Object.hasOwn(shades,r.category)
      || (r.category === 'Transfer' && typeof r.destination==='string' && r.destination !== r.account))));
    return snapshot && valid.length ? valid : [...valid,...sample];
  } catch { return sample; }
}

function hasLegacySetup() {
  try { return !!localStorage.getItem('openwalley-setup-complete'); } catch { return false; }
}
const bankEnabled = (deviceProfile ? deviceProfile.bank === true : demoOpening || hasLegacySetup())
  || readLedger().some(row => row.account === 'Bank' || row.destination === 'Bank');


const preferenceKey=draftStore+'-preferences';
function ledgerPreferences(){
  try { const value=JSON.parse(localStorage.getItem(preferenceKey)); if(value)return value; } catch {}
  return {currency:'LKR',accounts:bankEnabled?['Cash','Bank']:['Cash']};
}
function savePreferences(value){
  localStorage.setItem(preferenceKey,JSON.stringify(value));
  window.dispatchEvent(new Event('ledgerchange'));
}
function currencyOptions(select,selected){
  const names=new Intl.DisplayNames(['en'],{type:'currency'});
  const codes=Intl.supportedValuesOf?.('currency') || ['LKR','USD','EUR','GBP','INR','JPY','AUD','CAD'];
  select.replaceChildren(...codes.map(code=>new Option(code+' · '+names.of(code),code)));
  select.value=selected;
}
const currencyCode=ledgerPreferences().currency;

const ledgerAccounts=ledgerPreferences().accounts;
