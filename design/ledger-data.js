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

const ledgerRates=(()=>{
  const key='ow-exchange-rates';
  const feeds=[
    'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json',
    'https://latest.currency-api.pages.dev/v1/currencies/usd.min.json',
  ];
  let memory=null;
  const freshEnough=(s,pair)=>{
    if(!s?.rates?.USD || !s.date)return false;
    if(pair && !(s.rates[pair[0]]>0 && s.rates[pair[1]]>0))return false;
    const age=Date.now()-s.savedAt;
    return age>=0 && age<(s.stale?60000:600000);
  };
  function readCache(){
    try{const s=JSON.parse(localStorage.getItem(key));if(s?.rates?.USD)return s;}catch{}
    if(memory?.rates?.USD)return memory;
    return null;
  }
  function saveCache(snapshot){
    memory={...snapshot,savedAt:Date.now()};
    try{localStorage.setItem(key,JSON.stringify(memory));}catch{}
    return memory;
  }
  async function fetchPublic(){
    const supported=new Set(Intl.supportedValuesOf?.('currency')||['USD','LKR','EUR','GBP','INR','JPY','AUD','CAD']);
    for(const url of feeds){
      try{
        const res=await fetch(url,{cache:'no-cache',signal:AbortSignal.timeout(5000)});
        if(!res.ok)continue;
        const {date,usd}=await res.json();
        if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||Date.parse(date)>Date.now()+86400000||!usd)continue;
        const rates=Object.fromEntries(Object.entries(usd).map(([k,v])=>[k.toUpperCase(),v]).filter(([k,v])=>supported.has(k)&&typeof v==='number'&&Number.isFinite(v)&&v>0));
        if(rates.USD===1 && rates.LKR && rates.EUR && Object.keys(rates).length>=100)return {base:'USD',date,rates,stale:false};
      }catch{}
    }
    return null;
  }
  async function load({force=false,allowPublic=true,pair=null}={}){
    const cached=readCache();
    if(!force && freshEnough(cached,pair))return {...cached,offline:false};
    if(window.openWalleySyncAvailable!==false && typeof hostedApi==='function'){
      try{
        const fresh=await hostedApi('rates');
        if(fresh?.rates?.USD && fresh.date && (!pair || (fresh.rates[pair[0]]>0 && fresh.rates[pair[1]]>0))){
          return {...saveCache(fresh),offline:false};
        }
      }catch{}
    }
    if(allowPublic){
      const publicRates=await fetchPublic();
      if(publicRates && (!pair || (publicRates.rates[pair[0]]>0 && publicRates.rates[pair[1]]>0))){
        return {...saveCache(publicRates),offline:false};
      }
    }
    if(cached?.rates?.USD && (!pair || (cached.rates[pair[0]]>0 && cached.rates[pair[1]]>0))){
      return {...cached,offline:true};
    }
    return null;
  }
  function convert(cents,from,to,rates){
    if(from===to)return cents;
    const factor=rates?.[to]/rates?.[from];
    if(!Number.isFinite(factor)||factor<=0)throw Error('No exchange rate available for '+from+' to '+to+'.');
    const next=Math.round(cents*factor);
    const value=next===0&&cents!==0?Math.sign(cents):next;
    if(!Number.isSafeInteger(value)||Math.abs(value)>=1e11)throw Error('Converted amount exceeds the supported ledger limit.');
    return value;
  }
  return {load,readCache,convert};
})();
