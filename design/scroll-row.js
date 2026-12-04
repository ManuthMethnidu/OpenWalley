// The host holds the two stationary edge cues; its child is the native scroller.
customElements.define('scroll-row', class extends HTMLElement {
  connectedCallback() {
    const row = this.firstElementChild;
    if (!row) return;
    const update = () => {
      const remaining = row.scrollWidth - row.clientWidth;
      this.toggleAttribute('more-left', row.scrollLeft > 1);
      this.toggleAttribute('more-right', remaining - row.scrollLeft > 1);
    };
    const size = new ResizeObserver(update);
    const observeControls = () => {
      size.disconnect();
      size.observe(row);
      for (const control of row.children) size.observe(control);
      update();
    };
    const changes = new MutationObserver(observeControls);
    changes.observe(row, {childList:true});
    row.addEventListener('scroll', update, {passive:true});
    observeControls();
    this.cleanup = () => {
      row.removeEventListener('scroll', update);
      changes.disconnect();
      size.disconnect();
    };
  }

  disconnectedCallback() {
    this.cleanup?.();
  }
});

function scrollRow(controls) {
  const row = document.createElement('scroll-row');
  row.append(controls);
  return row;
}
