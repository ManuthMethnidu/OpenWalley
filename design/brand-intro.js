// Animate the actual masthead elements. Their untransformed positions are the destination.
(async function playBrandIntro() {
  const root = document.documentElement;
  if (!root.classList.contains('intro-running')) return;

  const curtain = document.getElementById('intro-curtain');
  const name = document.querySelector('.brand-name');
  const symbol = document.querySelector('.brand-symbol');
  const leaf = symbol.querySelector('.brand-leaf');
  const main = document.querySelector('main');
  const menu = document.querySelector('header a');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const animations = [];
  const duration = 2850;
  const ease = 'cubic-bezier(.32, 0, .18, 1)';
  const initialWidth = document.documentElement.clientWidth;
  let finished = false;

  function finish() {
    if (finished) return;
    finished = true;
    clearTimeout(window.introFallback);
    root.classList.remove('intro-running', 'intro-ready');
    main.inert = false;
    menu.inert = false;
    animations.forEach(animation => animation.cancel());
    window.removeEventListener('resize', resized);
    window.removeEventListener('pagehide', finish);
    window.removeEventListener('keydown', escape);
    reduced.removeEventListener('change', finish);
    curtain.removeEventListener('click', finish);
  }
  function resized() {
    if (root.clientWidth !== initialWidth) finish();
  }
  function escape(event) {
    if (event.key === 'Escape') finish();
  }
  function animate(element, frames) {
    const animation = element.animate(frames, {duration, fill:'both'});
    animations.push(animation);
    return animation;
  }
  function position(element, x, y, scale) {
    const box = element.getBoundingClientRect();
    const dx = x - box.left - box.width / 2;
    const dy = y - box.top - box.height / 2;
    return 'translate(' + dx + 'px,' + dy + 'px) scale(' + scale + ')';
  }

  try {
    main.inert = true;
    menu.inert = true;
    curtain.addEventListener('click', finish);
    window.addEventListener('keydown', escape);
    window.addEventListener('pagehide', finish);
    window.addEventListener('resize', resized);
    reduced.addEventListener('change', finish);
    // Bound the wait for the local font on a slow phone.
    await Promise.race([document.fonts.load('650 28px Bricolage'), new Promise(resolve => setTimeout(resolve, 300))]);
    if (finished || !root.classList.contains('intro-running') || reduced.matches) return;
    clearTimeout(window.introFallback);
    window.introFallback = setTimeout(finish, duration + 600);

    const x = root.clientWidth / 2;
    const y = (window.visualViewport?.height || window.innerHeight) / 2;
    const scale = Math.min(2.35, (x * 1.56) / name.offsetWidth);
    const nameCenter = position(name, x, y, scale);
    const below = position(name, x, y + 52, scale);
    const logoCenter = position(symbol, x, y - 13, Math.min(86, x * .48) / symbol.clientWidth);
    const dock = 'translate(0px,0px) scale(1)';
    const ink = getComputedStyle(name).color;
    const white = '#fff';
    root.classList.add('intro-ready');
    animate(name, [
      {offset:0, transform:position(name,x-32,y,scale), opacity:0, filter:'blur(9px)', color:white},
      {offset:.055, transform:position(name,x-32,y,scale), opacity:0, filter:'blur(9px)', color:white, easing:ease},
      {offset:.27, transform:nameCenter, opacity:1, filter:'blur(0px)', color:white},
      {offset:.34, transform:nameCenter, opacity:1, filter:'blur(0px)', color:white, easing:ease},
      {offset:.53, transform:below, opacity:1, filter:'blur(0px)', color:white},
      {offset:.68, transform:below, opacity:1, filter:'blur(0px)', color:white, easing:ease},
      {offset:1, transform:dock, opacity:1, filter:'blur(0px)', color:ink}
    ]);
    animate(symbol, [
      {offset:0, transform:logoCenter, opacity:0, filter:'blur(9px)', color:white},
      {offset:.44, transform:logoCenter, opacity:0, filter:'blur(9px)', color:white, easing:ease},
      {offset:.54, transform:logoCenter, opacity:1, filter:'blur(0px)', color:white},
      {offset:.68, transform:logoCenter, opacity:1, filter:'blur(0px)', color:white, easing:ease},
      {offset:1, transform:dock, opacity:1, filter:'blur(0px)', color:ink}
    ]);
    animate(leaf, [
      {offset:0, transform:'scaleX(-.86)', opacity:.55},
      {offset:.48, transform:'scaleX(-.86)', opacity:.55, easing:ease},
      {offset:.66, transform:'scaleX(1)', opacity:1},
      {offset:1, transform:'scaleX(1)', opacity:1}
    ]);
    const reveal = animate(curtain, [
      {offset:0, opacity:1}, {offset:.68, opacity:1, easing:ease}, {offset:1, opacity:0}
    ]);
    await reveal.finished;
  } catch {
    // Cancelled animations and browsers without the full animation API use the settled header.
  } finally {
    finish();
  }
})();
