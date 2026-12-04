// Only destination IDs and display preferences are stored on this browser.
const quickLinks = (() => {
  const limit = 4;
  const storageKey = 'openwalley-' + (window.openWalleyTrial ? 'trial' : 'preview') + '-quick-links-v1';
  const destinations = [
    ['add','Add record',157,160], ['records','Records',153,156],
    ['budgets','Budgets',114,117], ['stats','Statistics',127,152],
    ['accounts','Accounts',3,4], ['payments','Planned payments',118,125],
    ['goals','Goals',85,95], ['debts','Debts',96,106],
    ['investments','Investments',30,35], ['shopping','Shopping lists',78,84],
    ['warranties','Warranties',76,77], ['cards','Loyalty cards',72,75],
    ['rates','Currency rates',70,71], ['imports','Imports',68,68],
    ['exports','Exports',67,67], ['places','Locations',66,66],
    ['templates','Templates',40,44], ['categories','Categories',5,26]
  ].map(([id,name,start,end]) => ({id,name,start,end,
    href:id==='add'?'home.html#add-record':id==='records'?'home.html#records':'screens.html#'+start}));
  const byId = new Map(destinations.map(d=>[d.id,d]));
  const defaults = ['add','records','budgets','stats'];
  let fallback = {};
  function state() {
    let data = fallback;
    try { data = JSON.parse(localStorage.getItem(storageKey)) || fallback; } catch {}
    const ids = xs => Array.isArray(xs) ? [...new Set(xs.filter(id=>byId.has(id)))] : [];
    return {pins:ids(data.pins).slice(0,limit),recent:ids(data.recent),hidden:ids(data.hidden),suggest:data.suggest!==false};
  }
  function update(fn) {
    const data = state();
    fn(data);
    fallback = data;
    try { localStorage.setItem(storageKey,JSON.stringify(data)); } catch {}
    renderHome();
  }
  function visit(id) {
    const data = state();
    if (!byId.has(id) || !data.suggest || data.hidden.includes(id) || data.recent[0]===id) return;
    update(s=>{ s.recent=[id,...s.recent.filter(v=>v!==id)]; });
  }
  function renderHome() {
    const host=document.getElementById('quick-destinations');
    if(!host)return;
    const s=state();
    const suggestions=s.suggest?[...s.recent,...defaults].filter(id=>!s.hidden.includes(id)):[];
    const links=[...new Set([...s.pins,...suggestions])].slice(0,limit);
    host.replaceChildren();
    for(const id of links){
      const d=byId.get(id),a=document.createElement('a');
      a.href=d.href; a.textContent=d.name;
      if(document.getElementById('entry') && ['add','records'].includes(id)){
        a.onclick=e=>{
          if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
          e.preventDefault();
          if(id==='add')document.getElementById('add').click();
          else if(!document.body.classList.contains('records-view'))document.getElementById('expand').click();
        };
      }
      host.append(a);
    }
    if(!links.length)host.textContent='Pin a destination in Settings to show it here.';
  }
  window.addEventListener('storage',e=>{if(e.key===storageKey||e.key===null)renderHome();});
  window.addEventListener('pageshow',renderHome);
  return {destinations,limit,state,update,visit,renderHome,visitScreen(id){
    const d=destinations.find(d=>id>=d.start&&id<=d.end);
    if(d)visit(d.id);
  }};
})();
