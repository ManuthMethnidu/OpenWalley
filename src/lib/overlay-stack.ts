type CloseFn = () => void;

const stack: CloseFn[] = [];
let keyAttached = false;

function onKeyDown(e: KeyboardEvent) {
  if (e.key !== "Escape") return;
  if (closeTopOverlay()) {
    e.preventDefault();
    e.stopPropagation();
  }
}

function ensureKeyListener() {
  if (typeof window === "undefined" || keyAttached) return;
  keyAttached = true;
  window.addEventListener("keydown", onKeyDown, true);
}

export function registerOverlay(closeFn: CloseFn): () => void {
  ensureKeyListener();
  stack.push(closeFn);
  return () => {
    const idx = stack.lastIndexOf(closeFn);
    if (idx !== -1) stack.splice(idx, 1);
  };
}

export function closeTopOverlay(): boolean {
  const fn = stack[stack.length - 1];
  if (!fn) return false;
  fn();
  return true;
}

export function hasOpenOverlay(): boolean {
  return stack.length > 0;
}
