// Investment amounts use integer LKR cents. Each completed period rounds once.
const investmentLoans = (() => {
  const prefix = draftStore + '-investment-loan-';
  const money = cents => currencyCode+' ' + displayAmount(cents / 100);
  const newId = () => window.crypto.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2);
  const cadence = months => months === 1 ? 'monthly' : 'annually';

  function dueDate(start, months) {
    const [year, month, day] = start.split('-').map(Number);
    const lastDay = new Date(Date.UTC(year, month - 1 + months + 1, 0));
    lastDay.setUTCDate(Math.min(day, lastDay.getUTCDate()));
    return lastDay.toISOString().slice(0, 10);
  }

  function schedule(loan, today) {
    const periodRate = loan.rate / 100 * loan.interval / loan.rateMonths;
    let balance = loan.principal;
    let earned = 0;
    let months = loan.interval;
    let next = dueDate(loan.start, months);
    while (next <= today) {
      const interest = Math.round(balance * periodRate);
      earned += interest;
      if (loan.compound) balance += interest;
      if (!Number.isSafeInteger(balance) || !Number.isSafeInteger(earned)) return null;
      months += loan.interval;
      next = dueDate(loan.start, months);
    }
    return {balance, earned, next, installment: Math.round(balance * periodRate)};
  }

  function save(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch {
      byId('feedback').textContent = 'Could not save to device storage. Your entry is still open.';
      return false;
    }
  }

  function inputField(form, label, type, attributes = {}) {
    const wrapper = node('label', label);
    const input = node('input');
    Object.assign(input, {type, required: true}, attributes);
    wrapper.append(input);
    form.append(wrapper);
    return input;
  }

  function createForm() {
    const form = node('form');
    const name = inputField(form, 'Borrower or loan name', 'text', {maxLength: 80});
    const principal = inputField(form, 'Principal ('+currencyCode+')', 'number', {min: '0.01', max: '999999999999', step: '0.01', placeholder: '50000'});
    const start = inputField(form, 'Start date', 'date', {min: '1900-01-01', max: '9998-12-31', value: localDate()});
    const rate = inputField(form, 'Interest rate (%)', 'number', {min: '0', max: '100', step: 'any', placeholder: '7'});
    const terms = {};
    const estimate = node('p', '', 'subtle');
    estimate.setAttribute('aria-live', 'polite');
    function values() {
      return {
        name: name.value.trim(), principal: Math.round(principal.valueAsNumber * 100),
        start: start.value, rate: rate.valueAsNumber,
        rateMonths: terms['Rate applies'] === 'Per year' ? 12 : 1,
        interval: terms['Interest frequency'] === 'Monthly' ? 1 : 12,
        compound: terms['Interest treatment'] === 'Add to loan balance'
      };
    }
    function preview() {
      const loan = values();
      estimate.textContent = principal.value && principal.validity.valid && rate.value && rate.validity.valid
        ? 'First scheduled interest · ' + money(Math.round(loan.principal * loan.rate / 100 * loan.interval / loan.rateMonths))
        : '';
    }
    for (const spec of [choice('Rate applies', ['Per year', 'Per month']),
      choice('Interest frequency', ['Monthly', 'Annually']),
      choice('Interest treatment', ['Pay out as income', 'Add to loan balance'])]) {
      form.append(renderField(spec, terms, (key, value) => { terms[key] = value; preview(); }));
    }
    form.oninput = preview;
    form.append(estimate, node('button', 'Save loan', 'primary'));
    form.onsubmit = event => {
      event.preventDefault();
      const loan = values();
      if (!loan.name) { name.value = ''; name.reportValidity(); return; }
      const id = newId();
      if (save(prefix + id, loan)) go(30);
    };
    surface.append(form);
  }

  function metric(label, value) {
    const line = node('div', '', 'datum');
    line.append(node('span', label), node('strong', value));
    return line;
  }

  function payoutForm(key, loan) {
    const form = node('form');
    const amount = inputField(form, 'Payout received ('+currencyCode+')', 'number', {min: '0.01', max: '999999999999', step: '0.01'});
    const when = inputField(form, 'Date received', 'date', {min: loan.start, max: localDate(), value: localDate()});
    form.append(node('button', 'Record income', 'primary'));
    form.onsubmit = event => {
      event.preventDefault();
      const payout = {date: when.value, cents: Math.round(amount.valueAsNumber * 100)};
      const id = newId();
      if (save(key + '/payout/' + id, payout)) renderRoute();
    };
    return form;
  }

  function overview() {
    surface.append(node('h2', 'Peer-to-peer loans'), anchor('Add a loan', 192, 'primary-link'));
    let keys;
    try { keys = Object.keys(localStorage).filter(key => key.startsWith(prefix)); }
    catch { surface.append(node('p', 'Device storage is unavailable.')); return; }
    for (const key of keys.filter(key => !key.includes('/'))) {
      const loan = JSON.parse(localStorage.getItem(key));
      if (!loan) continue;
      const today = localDate();
      const summary = schedule(loan, today);
      const details = node('details', '', 'investment-loan');
      details.append(node('summary', loan.name), metric('Principal', money(loan.principal)),
        metric('Start date', loan.start), metric('Rate', loan.rate + '% per ' + (loan.rateMonths === 1 ? 'month' : 'year')),
        metric(loan.compound ? 'Compounds' : 'Pays out', cadence(loan.interval)));
      if (summary) {
        details.append(metric('Loan balance', money(summary.balance)),
          metric(loan.compound ? 'Interest added to balance' : 'Scheduled interest to date', money(summary.earned)),
          metric('Next scheduled interest · ' + summary.next, money(summary.installment)));
      } else {
        details.append(node('p', 'The calculated balance exceeds the supported amount.'));
      }
      if (!loan.compound) {
        const payouts = keys.filter(k => k.startsWith(key + '/payout/'))
          .map(k => JSON.parse(localStorage.getItem(k))).filter(Boolean)
          .sort((a, b) => b.date.localeCompare(a.date));
        details.append(metric('Income received', money(payouts.reduce((sum, p) => sum + p.cents, 0))));
        for (const payout of payouts) details.append(metric(payout.date, money(payout.cents)));
        if (loan.start <= today) details.append(payoutForm(key, loan));
      }
      surface.append(details);
    }
  }
  return {prefix, createForm, overview};
})();
