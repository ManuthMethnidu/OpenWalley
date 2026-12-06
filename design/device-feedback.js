// Device preferences stay in this browser. Financial records never carry feedback settings.
const deviceFeedback = (() => {
  const key = 'openwalley-device-feedback-v1';
  const touch = matchMedia('(any-pointer: coarse)');
  // Chrome may report a fine pointer when a phone has a mouse attached.
  const isPhone = () => navigator.userAgentData?.mobile || /Android|iPhone|iPod/i.test(navigator.userAgent) && navigator.maxTouchPoints > 0;
  const Audio = window.AudioContext || window.webkitAudioContext;
  let context;
  let memory = { sound: false };

  function preferences() {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved) memory = { sound: saved.sound === true };
    } catch { /* Keep in-memory preferences when storage is unavailable. */ }
    return {...memory};
  }

  function configure(channel, enabled) {
    memory = {...preferences(), [channel]: enabled};
    try { localStorage.setItem(key, JSON.stringify(memory)); } catch { return false; }
    return true;
  }

  function channel() { return isPhone() || touch.matches || !Audio ? null : 'sound'; }

  async function confirm() {
    if (!channel() || !preferences().sound || document.hidden) return false;
    try {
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
  return {preferences, configure, channel, confirm, touch};
})();
