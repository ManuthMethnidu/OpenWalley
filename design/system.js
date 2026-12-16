// The component examples use a fixed sample currency and no personal ledger data.
const currencyCode='LKR';
const grid = document.querySelector('.icon-specimens');
const picker = document.getElementById('picker');
const opener = document.getElementById('choose-category');
const search = document.getElementById('category-search');
const options = document.getElementById('category-options');
let selectedCategory = 'Groceries';

for (const name of Object.keys(categoryPaths)) {
  const sample = document.createElement('span');
  showCategory(sample, name);
  grid.append(sample);

  const choice = document.createElement('button');
  showCategory(choice, name);
  choice.value = name;
  choice.addEventListener('click', () => {
    selectedCategory = name;
    opener.textContent = 'Category · ' + name;
    picker.close();
  });
  options.append(choice);
}
document.querySelector('[data-icon]').append(categoryIcon('Groceries'));

function filterCategories() {
  const query = search.value.trim().toLowerCase();
  let matches = 0;
  for (const choice of options.children) {
    choice.hidden = !choice.value.toLowerCase().includes(query);
    choice.setAttribute('aria-pressed', String(choice.value === selectedCategory));
    if (!choice.hidden) matches++;
  }
  document.getElementById('no-categories').hidden = matches > 0;
}

opener.addEventListener('click', () => {
  search.value = '';
  filterCategories();
  picker.showModal();
  search.focus();
});
search.addEventListener('input', filterCategories);
const amount = document.getElementById('sample-invalid');
amount.addEventListener('input', () => {
  const valid = /^\d+(\.\d{1,2})?$/.test(amount.value) && Number(amount.value) > 0;
  amount.setAttribute('aria-invalid', String(!valid));
  document.getElementById('amount-help').hidden = valid;
});

const modes = document.querySelector('fieldset.modes');
const draftAmount = document.getElementById('draft-amount');
const draftHelp = document.getElementById('draft-help');
const draftTotal = document.getElementById('draft-total');
const draftContext = document.getElementById('draft-context');
const draftNote = document.getElementById('sample-note');
const exampleStatus = document.getElementById('example-status');
const saveExample = document.getElementById('save-example');
const transfer = document.getElementById('transfer-example');
const route = document.getElementById('transfer-route');
let fromCash = true;

function updateDraft() {
  const kind = modes.querySelector(':checked').value;
  const isTransfer = kind === 'transfer';
  const valid = /^\d+(\.\d{1,2})?$/.test(draftAmount.value) && Number(draftAmount.value) > 0;
  const sign = kind === 'expense' ? '−' : kind === 'income' ? '+' : '';
  const formatted = Number(draftAmount.value).toLocaleString('en-GB', {maximumFractionDigits:2});

  opener.hidden = kind !== 'expense';
  transfer.hidden = !isTransfer;
  route.textContent = fromCash ? 'Cash → Bank' : 'Bank → Cash';
  const context = isTransfer ? route.textContent : kind === 'income' ? 'Cash · Income' : 'Cash · ' + selectedCategory;
  draftContext.textContent = draftNote.value.trim() ? context + ' · ' + draftNote.value.trim() : context;
  draftTotal.textContent = valid ? sign + formatted + ' LKR' : '—';
  draftAmount.setAttribute('aria-invalid', String(!valid));
  draftHelp.textContent = valid ? 'Use up to two decimal places.' : 'Enter an amount above zero with up to two decimal places.';
  saveExample.disabled = !valid;
  exampleStatus.textContent = 'This example stays on this page.';
}

modes.addEventListener('change', updateDraft);
draftAmount.addEventListener('input', updateDraft);
draftNote.addEventListener('input', updateDraft);
picker.addEventListener('close', updateDraft);
document.getElementById('swap-route').addEventListener('click', () => {
  fromCash = !fromCash;
  updateDraft();
});
saveExample.addEventListener('click', () => {
  exampleStatus.textContent = 'Example saved. ' + draftContext.textContent + ', ' + draftTotal.textContent + '.';
});
updateDraft();

const dailyBalances = [80000, 79500, 79500, 86000, 85250, 84250, 84250];
const firstDay = Date.UTC(2026, 10, 26) / 86400000;
document.getElementById('example-chart').append(ledgerCharts.series('Sample balance history', {
  activity: true,
  points: dailyBalances.map((balance, index) => ({day:firstDay + index, value:balance * 100}))
}));
