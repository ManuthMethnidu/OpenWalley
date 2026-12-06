import "number-flow";
import NumberFlow from 'number-flow';

// A masked flow only receives a placeholder value. Real digits leave the DOM immediately.
export function balance(host: HTMLElement, cents: number, hidden: boolean) {
  const state = String(hidden);
  const changed = host.dataset.privacy !== state;
  host.dataset.privacy = state;
  let flow = host.firstElementChild as NumberFlow | null;
  if (!flow || changed) {
    flow = document.createElement('number-flow');
    flow.locales = 'en-GB';
    flow.trend = 0;
    flow.numberPrefix = hidden ? '****' : '';
    host.replaceChildren(flow);
  }
  if (hidden) host.setAttribute('aria-label', 'Amount hidden');
  else host.removeAttribute('aria-label');
  flow.update(hidden ? 0 : cents / 100);
  if (changed && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    flow.animate([{opacity: .4, transform: 'translateY(.15em)'}, {opacity: 1, transform: 'none'}],
      {duration: 180, easing: 'ease-out'});
  }
}
