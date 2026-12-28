// Only the reviewed, filtered summary enters the image. Never capture the page.
// Uses OpenWalley's monochrome DESIGN_SYSTEM.md palette, typography, and ledger mark.
function renderSummaryCardCanvas({ heading, subheading = '', badge = '', rows = [], ariaLabel = '' }) {
  const explicit = document.documentElement.dataset.theme;
  const dark = explicit ? explicit === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  const palette = dark
    ? { page: '#151515', surface: '#303030', ink: '#f2f2f2', quiet: '#bcbcbc', rule: '#484848', edge: '#808080' }
    : { page: '#ffffff', surface: '#e6e6e6', ink: '#171717', quiet: '#535353', rule: '#d1d1d1', edge: '#808080' };

  const padX = 72;
  const innerW = 1080 - padX * 2;
  const cardTop = 324;
  const rowH = 88;
  const cardH = Math.max(120, rows.length * rowH + 40);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = cardTop + cardH + 116;

  const ctx = canvas.getContext('2d');
  ctx.fillStyle = palette.page;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle folded-ledger mark in monochrome ink (matches design/brand/mark.svg).
  ctx.save();
  ctx.translate(padX, 66);
  ctx.scale(1.05, 1.05);
  ctx.fillStyle = palette.ink;
  ctx.fill(new Path2D('M3 9 20 15.5V38L3 31.5ZM23 14 38 5v22l-15 9ZM42 13l3-1.5v19L23 42v-3.5L42 28.5Z'));
  ctx.restore();

  function write(value, x, y, font, colour, align = 'left', max = innerW) {
    ctx.font = font;
    ctx.fillStyle = colour;
    ctx.textAlign = align;
    ctx.fillText(value, x, y, max);
  }

  write('OpenWalley', padX + 66, 106, '650 38px Bricolage, sans-serif', palette.ink, 'left', innerW * 0.6);
  if (badge) write(badge, padX + innerW, 106, '500 30px DM, sans-serif', palette.quiet, 'right', innerW * 0.34);
  write(heading, padX, 214, '650 76px Bricolage, sans-serif', palette.ink);
  write(subheading, padX, 276, '400 34px DM, sans-serif', palette.quiet);

  // Framed monochrome summary card (8px scaled proportionally -> 16px on 1080px).
  ctx.fillStyle = palette.surface;
  ctx.strokeStyle = palette.edge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(padX, cardTop, innerW, cardH, 16);
  ctx.fill();
  ctx.stroke();

  const rowPad = 48;
  rows.forEach(([label, value], i) => {
    const y = cardTop + 20 + i * rowH;
    if (i > 0) {
      ctx.fillStyle = palette.rule;
      ctx.fillRect(padX + rowPad, y, innerW - rowPad * 2, 2);
    }
    write(label, padX + rowPad, y + 58, '400 34px DM, sans-serif', value ? palette.quiet : palette.ink, 'left', value ? innerW * 0.44 : innerW - rowPad * 2);
    if (value) {
      write(value, padX + innerW - rowPad, y + 58, '600 36px DM, sans-serif', palette.ink, 'right', innerW * 0.48);
    }
  });

  write('openwalley.mteck.tech', padX, canvas.height - 54, '400 26px DM, sans-serif', palette.quiet);

  canvas.style.cssText = 'display:block;width:100%;height:auto;border-radius:8px;outline:1px solid rgba(128,128,128,.35);outline-offset:-1px';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', ariaLabel);
  return canvas;
}

function statImage(text, target, status) {
  const [title, account, ...lines] = text.split('\n');
  const rows = lines.map(line => {
    const [label, value = ''] = line.split(' · ');
    return [label, value];
  });
  const canvas = renderSummaryCardCanvas({
    heading: title.split(' · ').at(-1) || 'Statistics',
    subheading: account || '',
    rows,
    ariaLabel: text
  });
  target.replaceChildren(canvas);

  try {
    const url = canvas.toDataURL('image/png');
    if (!url.startsWith('data:image/png;')) throw Error();
    const download = button('Download PNG', () => {
      const a = node('a');
      a.href = url;
      a.download = 'openwalley-statistics.png';
      a.click();
    }, 'secondary');
    target.append(download);
    if (navigator.share && navigator.canShare) {
      const bytes = Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0));
      const file = new File([bytes], 'openwalley-statistics.png', { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        download.before(button('Share image', async () => {
          try { await navigator.share({ files: [file] }); }
          catch (e) { if (e.name !== 'AbortError') status.textContent = 'Download the image to share it from your device.'; }
        }, 'primary'));
      }
    }
    canvas.scrollIntoView({ block: 'nearest' });
  } catch {
    status.textContent = 'Could not prepare the image. Copy the summary instead.';
  }
}
