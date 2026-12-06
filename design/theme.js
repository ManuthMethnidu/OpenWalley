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
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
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
