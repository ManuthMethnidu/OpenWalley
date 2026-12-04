// Read quoted CSV (including embedded commas, newlines and escaped quotes).
function csvRows(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i=0; i<text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i+1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && c === ',') { row.push(field.trim()); field = ''; }
    else if (!quoted && (c === '\n' || c === '\r')) {
      if (c === '\r' && text[i+1] === '\n') i++;
      row.push(field.trim()); if (row.some(Boolean)) rows.push(row);
      row = []; field = '';
    } else field += c;
  }
  if (quoted) throw Error('A CSV field has an unclosed quote.');
  row.push(field.trim()); if (row.some(Boolean)) rows.push(row);
  return rows;
}
function importRecords(text, json) {
  text = text.replace(/^\uFEFF/, '');
  let items;
  if (json) {
    items = JSON.parse(text);
    if (!Array.isArray(items)) items = items?.records;
  } else {
    const [header,...rows] = csvRows(text);
    const names = (header || []).map(s=>s.toLowerCase());
    if (!names.some(s=>['name','title','description'].includes(s)) || !names.some(s=>['amount','amount (lkr)'].includes(s))) {
      throw Error('Include Name and Amount columns. Use a minus sign for expenses.');
    }
    items = rows.map(row => {
      const r = Object.fromEntries(names.map((key,i)=>[key,row[i]||'']));
      const amount = r.amount || r['amount (lkr)'];
      return {title:r.name||r.title||r.description,account:r.account,category:r.category,
        cents:/^[+-]?\d+(\.\d{1,2})?$/.test(amount)?Math.round(Number(amount)*100):NaN,
        destination:r.destination,dateTime:r.date||r.datetime};
    });
  }
  if (!Array.isArray(items) || !items.length || items.length>10000) throw Error('Choose a file with 1–10,000 records.');
  return items.map((r,i) => {
    const invalid = reason => { throw Error('Record '+(i+1)+': '+reason); };
    if (!r || typeof r.title !== 'string' || !r.title.trim()) invalid('a name is required.');
    if (!Number.isSafeInteger(r.cents) || !r.cents || Math.abs(r.cents)>=100000000000) invalid('enter a nonzero amount with up to two decimals.');
    const account = r.account || 'Cash';
    if (!['Cash','Bank'].includes(account)) invalid('choose Cash or Bank.');
    const originalCategory = String(r.category || '').trim();
    const known = ['Opening','Transfer','Income','Food','Travel','Other'];
    const category = known.find(name=>name.toLowerCase()===originalCategory.toLowerCase()) || (r.cents>0?'Income':'Other');
    const transfer = category==='Transfer';
    if (category!=='Opening' && ((category==='Income') !== (r.cents>0))) invalid('check the sign of the amount.');
    const destination = transfer ? r.destination || (account==='Cash'?'Bank':'Cash') : undefined;
    if (transfer && (!['Cash','Bank'].includes(destination)||destination===account)) invalid('invalid transfer destination.');
    let dateTime = r.dateTime || (r.day ? '2026-12-'+String(r.day).padStart(2,'0') : '');
    if (dateTime && (!/^\d{4}-\d\d-\d\d(T\d\d:\d\d(:\d\d)?)?$/.test(dateTime) || !Number.isFinite(Date.parse(dateTime)) || new Date(dateTime.slice(0,10)+'T00:00:00Z').toISOString().slice(0,10)!==dateTime.slice(0,10))) invalid('use YYYY-MM-DD for dates.');
    return {id:'import-'+Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),title:r.title.trim(),account,category,label:r.label || (category===originalCategory?'':originalCategory),cents:r.cents,destination,dateTime};
  });
}
