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
  refresh();
  return {get masked() { return masked; }, apply};
})();

if (!window.Capacitor?.isNativePlatform?.() && window.isSecureContext && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

function maskAmount() {
  return Array.from(crypto.getRandomValues(new Uint8Array(5)), n => '●◆■✦✳'[n % 5]).join('');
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

// Fixed cues stay at the viewport edge as the ledger moves beneath them.
(() => {
  const edges = ['top','bottom','left','right'].map(side => {
    const edge = document.createElement('div');
    edge.className = 'viewport-edge';
    edge.dataset.side = side;
    edge.setAttribute('aria-hidden','true');
    document.body.append(edge);
    return edge;
  });
  let pending = false;
  function update() {
    pending = false;
    const root = document.scrollingElement;
    const viewport = window.visualViewport;
    const top = viewport?.pageTop ?? root.scrollTop;
    const height = viewport?.height ?? root.clientHeight;
    const distances = [top,root.scrollHeight-height-top,
      root.scrollLeft,root.scrollWidth-root.clientWidth-root.scrollLeft];
    edges.forEach((edge,i)=>edge.toggleAttribute('data-more',distances[i]>1));
    const form = document.querySelector('#record-dialog[open] > #entry');
    if (form) {
      form.previousElementSibling.hidden = form.scrollTop <= 1;
      form.nextElementSibling.hidden = form.scrollHeight - form.clientHeight - form.scrollTop <= 1;
    }
    for (const surface of document.querySelectorAll('dialog[open]:not(#record-dialog),.select-popup')) {
      if (!surface.clientHeight) continue;
      if (surface.matches('dialog')) {
        const rect = surface.getBoundingClientRect();
        for (const side of ['top','bottom']) {
          let cue = surface.querySelector(':scope > .viewport-edge[data-side="'+side+'"]');
          if (!cue) {
            cue = edges[side==='top'?0:1].cloneNode(false);
            surface.append(cue);
          }
          cue.style.left = (rect.left+surface.clientLeft)+'px';
          cue.style.width = surface.clientWidth+'px';
          cue.style.top = (side==='top'?rect.top+surface.clientTop:rect.bottom-surface.clientTop-cue.offsetHeight)+'px';
          cue.style.bottom = 'auto';
          const distance = side==='top'?surface.scrollTop:surface.scrollHeight-surface.clientHeight-surface.scrollTop;
          cue.toggleAttribute('data-more',distance>1);
        }
        continue;
      }
      surface.style.setProperty('--fade-top',surface.scrollTop>1?'26px':'0px');
      surface.style.setProperty('--fade-bottom',surface.scrollHeight-surface.clientHeight-surface.scrollTop>1?'30px':'0px');
    }
  }
  function queue() {
    if (!pending) { pending=true; requestAnimationFrame(update); }
  }
  new ResizeObserver(queue).observe(document.body);
  new MutationObserver(queue).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','hidden']});
  document.addEventListener('scroll',queue,{capture:true,passive:true});
  document.addEventListener('toggle',queue,true);
  window.addEventListener('resize',queue);
  window.visualViewport?.addEventListener('resize',queue);
  window.visualViewport?.addEventListener('scroll',queue);
  queue();
})();
