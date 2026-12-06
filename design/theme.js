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
