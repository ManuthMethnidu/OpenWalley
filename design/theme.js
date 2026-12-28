function loadInsightsIfConsented() {
  try {
    if (localStorage.getItem('ow-usage-consent') !== 'yes') return;
    if (document.querySelector('script[data-ow-insights]')) return;
    if (location.protocol === 'https:' && !window.Capacitor && location.hostname !== 'localhost') {
      window.va ||= function () { (window.vaq ||= []).push(arguments); };
      const insights = document.createElement('script');
      insights.src = '/_vercel/insights/script.js';
      insights.dataset.owInsights = '1';
      document.head.append(insights);
    }
  } catch {}
}
loadInsightsIfConsented();
// These display preferences belong to this browser, including when a page is restored by Back.
const displayPreferences = (() => {
  const deviceTheme = matchMedia('(prefers-color-scheme: dark)');
  const themeKey = 'openwalley-theme';
  const amountsKey = 'openwalley-hide-amounts';
  let theme;
  let masked = false;

  function refresh() {
    try {
      theme = localStorage.getItem(themeKey);
      masked = localStorage.getItem(amountsKey) === 'true';
    } catch { /* Keep in-memory choices if browser storage is unavailable. */ }
    apply();
  }
  function apply() {
    if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme;
    else delete document.documentElement.dataset.theme;
    const lock=document.querySelector('.amount-lock');
    if(lock) {
      lock.setAttribute('aria-pressed',String(masked));
      lock.querySelector('.shackle').setAttribute('d',masked?'M8 11V7a4 4 0 0 1 8 0v4':'M8 11V7a4 4 0 0 1 8 0');
      lock.title=masked?'Show amounts':'Hide amounts';
      lock.setAttribute('aria-label',lock.title);
    }
    for (const input of document.querySelectorAll('input[data-display]')) {
      input.checked = input.dataset.display === 'theme' ? (theme ? theme === 'dark' : deviceTheme.matches) : masked;
    }
  }
  document.addEventListener('change', event => {
    const preference = event.target.dataset.display;
    if (!preference) return;
    const dark = preference === 'theme';
    if (dark) theme = event.target.checked ? 'dark' : 'light';
    else masked = event.target.checked;
    try { localStorage.setItem(dark ? themeKey : amountsKey, dark ? theme : String(masked)); } catch {}
    apply();
  });
  deviceTheme.addEventListener('change', apply);
  window.addEventListener('pageshow', refresh);
  window.addEventListener('storage', refresh);
  const menu=document.querySelector('header .menu-entry');
  if(menu) {
    const lock=document.createElement('button');
    lock.type='button';lock.className='amount-lock';lock.setAttribute('aria-label','Hide amounts');
    lock.innerHTML='<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path class="shackle" d="M8 11V7a4 4 0 0 1 8 0"/><path d="M12 15v2"/></svg>';
    menu.before(lock);
    lock.onclick=()=>{
      masked=!masked;
      try {localStorage.setItem(amountsKey,String(masked));}catch{}
      apply();window.dispatchEvent(new Event('amountvisibilitychange'));
    };
    document.addEventListener('click',event=>{
      const link=event.target.closest('a[href]');
      if(!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
      const url=new URL(link.href);
      if(url.origin===location.origin && url.pathname.endsWith('/screens.html') && url.hash==='#menu' && url.href!==location.href){
        sessionStorage.setItem('ow-opening-menu',url.href);
      }
    },true);
  }
  refresh();
  return {get masked() { return masked; }, apply};
})();

if (!window.Capacitor?.isNativePlatform?.() && window.isSecureContext && 'serviceWorker' in navigator) {
  const workers=navigator.serviceWorker;
  const release=document.querySelector('meta[name="ow-release"]')?.content;
  // Only reload an idle Home page automatically. Keep drafts and open dialogs intact.
  if(release && window===top){
    const checkVersion=()=>workers.controller?.postMessage('ow-release');
    workers.addEventListener('controllerchange',checkVersion);
    workers.addEventListener('message',event=>{
      const next=event.data?.release;
      if(!next || next===release || event.source!==workers.controller || document.getElementById('ow-update'))return;
      const idle=()=>location.pathname.endsWith('/home.html') && !location.hash && !document.body.classList.contains('records-view') &&
        !document.hidden && !document.documentElement.hasAttribute('data-locked') &&
        !document.querySelector('dialog[open], input:focus, textarea:focus, #quick-add-toggle[aria-expanded=true]');
      if(navigator.onLine && idle()){location.reload();return;}
      const update=document.createElement('button');
      update.id='ow-update';update.type='button';update.textContent='Update ready · Reload after saving';
      update.onclick=()=>location.reload();
      document.body.prepend(update);
    });
  }
  window.addEventListener('load',async()=>{
    try{
      const registration=await workers.register('/sw.js',{updateViaCache:'none'});
      let lastCheck=Date.now();
      function refresh(){
        if(document.hidden || !navigator.onLine || Date.now()-lastCheck<60000)return;
        lastCheck=Date.now();
        registration.update().catch(()=>{});
      }
      document.addEventListener('visibilitychange',refresh);
      window.addEventListener('online',refresh);
      setInterval(refresh,15*60*1000);
    }catch{ /* The ledger also runs without offline caching. */ }
  });
}

function maskAmount() {
  return '****';
}
function markInvalid(input) {
  input.setAttribute('aria-invalid','true');
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    input.animate([0,-4,4,-2,0].map(x=>({transform:'translateX('+x+'px)'})),180);
  }
}
document.addEventListener('invalid', e=>markInvalid(e.target), true);
document.addEventListener('input', e=>e.target.removeAttribute('aria-invalid'));
document.addEventListener('pointerdown', e=>{
  const button=e.target.closest('button,.primary,.secondary');
  if(!button)return;
  const rect=button.getBoundingClientRect();
  button.style.transformOrigin=(e.clientX-rect.left)+'px '+(e.clientY-rect.top)+'px';
});

(function routeNativeAuthDeepLink() {
  if (!window.Capacitor?.isNativePlatform?.() || location.pathname.endsWith('/sync.html')) return;
  const seenKey = 'ow-seen-launch-handoff';
  const forward = (rawUrl, fromLaunch) => {
    if (!rawUrl) return;
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === 'io.github.manuthmethnidu.openwalley.preview:' && parsed.host === 'auth') {
        const handoff = parsed.searchParams.get('handoff');
        if (!handoff || handoff.length > 4096) return;
        if (fromLaunch) {
          try { if (sessionStorage.getItem(seenKey) === handoff) return; } catch {}
        }
        try { sessionStorage.setItem(seenKey, handoff); } catch {}
        location.replace('sync.html?handoff=' + encodeURIComponent(handoff));
      }
    } catch {}
  };
  try {
    const appPlugin = window.Capacitor?.Plugins?.App;
    appPlugin?.addListener?.('appUrlOpen', ({ url }) => forward(url, false));
    appPlugin?.getLaunchUrl?.().then(res => forward(res?.url, true));
  } catch {}
})();
