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
    const valid = rows.filter(r => r && typeof r.title === 'string' && Object.hasOwn(opening,r.account)
      && Number.isSafeInteger(r.cents) && (r.category === 'Opening' || (r.cents > 0 ? r.category === 'Income' : Object.hasOwn(shades,r.category)
      || (r.category === 'Transfer' && Object.hasOwn(opening,r.destination) && r.destination !== r.account))));
    return snapshot && valid.length ? valid : [...valid,...sample];
  } catch { return sample; }
}

function hasLegacySetup() {
  try { return !!localStorage.getItem('openwalley-setup-complete'); } catch { return false; }
}
const bankEnabled = (deviceProfile ? deviceProfile.bank === true : demoOpening || hasLegacySetup())
  || readLedger().some(row => row.account === 'Bank' || row.destination === 'Bank');
const ledgerAccounts = bankEnabled ? ['Cash','Bank'] : ['Cash'];
