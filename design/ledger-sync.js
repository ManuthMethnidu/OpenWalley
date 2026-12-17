// Shared by Home, account settings and the dedicated sync screen.
const ledgerSync=(()=>{
  const emailKey='openwalley-sync-email', baseKey='openwalley-sync-base', prefBase=baseKey+'-preferences';
  const choices=new Map();
  let running,revision=-1,controller,timer,repeat=false;
  const equal=(a,b)=> a===b || (!!a && !!b && Object.keys({...a,...b}).every(k=>JSON.stringify(a[k])===JSON.stringify(b[k])));
  const publicRow=({id,title,category,account,cents,dateTime,day,label,destination})=>
    JSON.parse(JSON.stringify({id,title,category,account,cents,dateTime,day,label,destination}));
  const active=()=>localStorage.getItem('ow-signed-out')?null:localStorage.getItem(emailKey);
  async function loadPairRates(from,to){
    const snapshot=await ledgerRates.load({allowPublic:true,pair:[from,to]});
    if(!(snapshot?.rates?.[from]>0 && snapshot?.rates?.[to]>0))throw Error('Could not load exchange rates to convert '+from+' to '+to+'.');
    return snapshot.rates;
  }
  async function exchange(){
    const email=active();
    if(!email)return;
    const cloud=await hostedApi('pull',{email});
    const localSnapshot=localStorage.getItem(draftStore), prefSnapshot=localStorage.getItem(preferenceKey);
    const originals=new Map(readLedger().map(r=>[r.id,r]));
    const rawLocal=new Map([...originals].map(([id,r])=>[id,publicRow(r)]));
    const local=new Map([...rawLocal].map(([id,r])=>[id,{...r}]));
    const base=new Map(JSON.parse(localStorage.getItem(baseKey)||'[]').map(r=>[r.id,r]));
    const remote=new Map(cloud.records.map(r=>[r.id,r]));
    const prior=JSON.parse(localStorage.getItem(prefBase)||'null');
    const here=prefSnapshot?JSON.parse(prefSnapshot):null;
    const localCurrency=(here||(local.size||loadProfile()?ledgerPreferences():null))?.currency;
    const cloudCurrency=cloud.preferences?.currency;
    const localChangedCurrency=Boolean(prior && cloudCurrency && localCurrency && localCurrency!==prior.currency && prior.currency===cloudCurrency);
    const targetCurrency=localChangedCurrency?localCurrency:(cloudCurrency||localCurrency);
    let convertedFrom=null;
    if(cloudCurrency && localCurrency && cloudCurrency!==localCurrency){
      if(localChangedCurrency){
        const incoming=[...remote.values(),...base.values()];
        if(incoming.length){
          const rates=await loadPairRates(cloudCurrency,localCurrency);
          for(const [id,r] of remote)remote.set(id,{...r,cents:ledgerRates.convert(r.cents,cloudCurrency,localCurrency,rates)});
          for(const [id,b] of base)base.set(id,{...b,cents:ledgerRates.convert(b.cents,cloudCurrency,localCurrency,rates)});
        }
      }else{
        const toConvert=[...local.entries()].filter(([id,r])=>!prior || !equal(r,base.get(id)));
        if(toConvert.length){
          const rates=await loadPairRates(localCurrency,cloudCurrency);
          for(const [id,r] of toConvert){
            const cents=ledgerRates.convert(r.cents,localCurrency,cloudCurrency,rates);
            local.set(id,{...r,cents});
            const orig=originals.get(id);
            if(orig)originals.set(id,{...orig,cents});
          }
          convertedFrom=localCurrency;
        }
      }
    }
    const conflicts=[], merged=[];
    for(const id of new Set([...local.keys(),...remote.keys()])){
      const l=local.get(id),r=remote.get(id),b=base.get(id);
      let value;
      if(equal(l,r)||equal(r,b))value=l;
      else if(equal(l,b))value=r;
      else {
        const pick=choices.get(id);
        if(pick&&equal(pick.local,l)&&equal(pick.remote,r))value=pick.value;
        else {conflicts.push({id,local:l,remote:r});continue;}
      }
      if(value)merged.push(value);
    }
    if(conflicts.length)return {conflicts,currency:targetCurrency};
    let prefs=here||cloud.preferences||(loadProfile()?ledgerPreferences():undefined);
    if(cloud.preferences && (!prior || equal(here,prior))){
      if(!prior && here?.accounts?.length){
        const used=new Set([...local.values()].flatMap(r=>[r.account,r.destination].filter(Boolean)));
        prefs={...cloud.preferences,accounts:[...new Set([...cloud.preferences.accounts,...here.accounts.filter(n=>used.has(n))])].slice(0,100)};
      }else prefs=cloud.preferences;
    }else if(prior && cloud.preferences && here){
      prefs={currency:targetCurrency,accounts:[...new Set([...here.accounts,...cloud.preferences.accounts])].filter(n=>
        !prior.accounts.includes(n)||(here.accounts.includes(n)&&cloud.preferences.accounts.includes(n)))};
    }
    if(active()!==email)return;
    revision=cloud.revision;
    if(merged.length!==remote.size || merged.some(r=>!equal(r,remote.get(r.id))) || (prefs&&!equal(prefs,cloud.preferences))){
      revision=(await hostedApi('push',{email,revision,records:merged,preferences:prefs,usage:localStorage.getItem('ow-usage-consent')==='yes'})).revision;
    }
    if(active()!==email)return;
    // Record the actual common ancestor even if the user edited during the request.
    localStorage.setItem(baseKey,JSON.stringify(merged));
    if(prefs)localStorage.setItem(prefBase,JSON.stringify(prefs));
    if(localStorage.getItem(draftStore)!==localSnapshot||localStorage.getItem(preferenceKey)!==prefSnapshot){repeat=true;return;}
    const changed=merged.length!==rawLocal.size||merged.some(r=>!equal(r,rawLocal.get(r.id)));
    if(changed)localStorage.setItem(draftStore,JSON.stringify(merged.map(r=>({...r,metadata:originals.get(r.id)?.metadata||{}}))));
    const prefChanged=prefs&&!equal(prefs,here);
    if(prefChanged)localStorage.setItem(preferenceKey,JSON.stringify(prefs));
    choices.clear();
    if(changed||prefChanged)window.dispatchEvent(new CustomEvent('ledgerreceived',{detail:{prefChanged}}));
    return {count:merged.length,conflicts:[],currency:prefs?.currency||targetCurrency||localCurrency,convertedFrom};
  }
  function sync(){
    if(running){repeat=true;return running;}
    const run=()=>navigator.locks?navigator.locks.request('openwalley-sync',exchange):exchange();
    running=run().finally(()=>{running=null;if(repeat){repeat=false;schedule();}});
    return running;
  }
  function schedule(){
    clearTimeout(timer);
    if(!active()||document.hidden)return;
    timer=setTimeout(()=>sync().then(r=>{
      if(r?.conflicts.length)report('Conflicting changes. Open Account & sync to choose which edit to keep.');
    }).catch(e=>{if(e.status===409)schedule();else report(e.message);}),160);
  }
  function report(text){const el=document.getElementById('status')||document.getElementById('feedback');if(el)el.textContent=text;}
  function stop(){controller?.abort();controller=null;clearTimeout(timer);}
  async function start(){
    if(controller||!window.openWalleySyncAvailable||!active()||document.hidden)return;
    const current=new AbortController();controller=current;
    schedule();
    try {
      const {watchRevision}=await import('./screens/vendor/neon-watch.js');
      if(current.signal.aborted)return;
      const watch=window.Capacitor?.getPlatform?.()==='ios'?watchFromIphone:watchRevision;
      await watch(()=>hostedApi('watch',{email:active()}),v=>{if(v>revision)schedule();},()=>{if(!current.signal.aborted){stop();setTimeout(start,15000);}},current.signal);
    }catch{if(!current.signal.aborted){stop();setTimeout(start,15000);}}
  }
  window.addEventListener('ledgerchange',schedule);
  window.addEventListener('storage',e=>{if(e.key===draftStore||e.key===preferenceKey)schedule();});
  window.addEventListener('pagehide',stop);
  window.addEventListener('pageshow',start);
  window.addEventListener('online',()=>{start();schedule();});
  document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
  return {sync,start,stop,choices,baseKey,prefBase};
})();
