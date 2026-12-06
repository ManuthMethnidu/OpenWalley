// Device preferences stay in this browser. Financial records never carry feedback settings.
const deviceFeedback = (() => {
  const key = 'openwalley-device-feedback-v1';
  const touch = matchMedia('(any-pointer: coarse)');
  // Chrome may report a fine pointer when a phone has a mouse attached.
  const isPhone = () => navigator.userAgentData?.mobile || /Android|iPhone|iPod/i.test(navigator.userAgent) && navigator.maxTouchPoints > 0;
  const Audio = window.AudioContext || window.webkitAudioContext;
  let context;
  let memory = { haptics: true, sound: false };

  function preferences() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved) memory = { haptics: saved.haptics !== false, sound: saved.sound === true };
    } catch { /* Keep in-memory preferences when storage is unavailable. */ }
    return {...memory};
  }

  function configure(channel, enabled) {
    memory = {...preferences(), [channel]: enabled};
    try { localStorage.setItem(key, JSON.stringify(memory)); } catch { return false; }
    return true;
  }

  const nativeHaptics = window.Capacitor?.Plugins?.Haptics;
  async function pulse(duration) {
    if (nativeHaptics) {
      try { await nativeHaptics.vibrate({duration}); return true; }
      catch { /* Fall back to the browser API if the bridge is unavailable. */ }
    }
    return navigator.vibrate?.(duration) ?? false;
  }

  function channel() {
    if (nativeHaptics) return 'haptics';
    if (isPhone() || (touch.matches && !matchMedia('(pointer: fine)').matches)) return typeof navigator.vibrate === 'function' ? 'haptics' : null;
    return Audio ? 'sound' : null;
  }

  async function confirm({ preview = false } = {}) {
    const mode = channel();
    if (!mode || !preferences()[mode] || document.hidden) return false;
    try {
      if (mode === 'haptics') {
        if (!preview) return pulse(90);
        if (!nativeHaptics) return navigator.vibrate([180, 100, 180]);
        if (!await pulse(180)) return false;
        await new Promise(resolve => setTimeout(resolve,280));
        return pulse(180);
      }
      context ||= new Audio();
      if (context.state !== 'running') await context.resume();
      if (context.state !== 'running' || document.hidden || !preferences().sound) return false;
      const tone = context.createOscillator();
      const level = context.createGain();
      const now = context.currentTime;
      tone.frequency.setValueAtTime(480, now);
      level.gain.setValueAtTime(0, now);
      level.gain.linearRampToValueAtTime(0.045, now + 0.008);
      level.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
      tone.connect(level).connect(context.destination);
      tone.onended = () => { tone.disconnect(); level.disconnect(); };
      tone.start(now);
      tone.stop(now + 0.09);
      return true;
    } catch { return false; }
  }
  document.addEventListener('click', event => {
    const control = event.target.closest?.('button,a[href],summary,[role="button"],input:is([type="radio"],[type="checkbox"])');
    if (!event.isTrusted || !control || control.matches(':disabled,[aria-disabled="true"],#preview')) return;
    const touchTap = event.pointerType === 'touch' || event.sourceCapabilities?.firesTouchEvents;
    if ((!touchTap && channel() !== 'haptics') || (!nativeHaptics && typeof navigator.vibrate !== 'function')) return;
    if (!preferences().haptics || document.hidden) return;
    const keypad = !!control.closest('.keypad');
    const nativeTap = window.Capacitor?.Plugins?.TouchFeedback;
    if (nativeTap) {
      void nativeTap.tap({keypad}).then(result => {
        if (result.fallback) return pulse(keypad ? 65 : 85);
      }).catch(() => pulse(keypad ? 65 : 85));
    } else {
      void pulse(keypad ? 65 : 85);
    }
  }, true);
  return {preferences, configure, channel, confirm, touch};
})();
