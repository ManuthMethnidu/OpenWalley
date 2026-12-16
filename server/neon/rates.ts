// A single public USD snapshot covers all users. Never forward ledger data.
const feeds=[
  'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json',
  'https://latest.currency-api.pages.dev/v1/currencies/usd.min.json',
];

async function latest(previousDate?:string) {
  const supported=new Set(Intl.supportedValuesOf('currency'));
  for(const url of feeds){
    try{
      const response=await fetch(url,{signal:AbortSignal.timeout(4500)});
      if(!response.ok)continue;
      const {date,usd}=await response.json();
      if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||
         Date.parse(date)>Date.now()+86400000 || (previousDate && date<previousDate))continue;
      const rates=Object.fromEntries(Object.entries(usd)
        .map(([k,v])=>[k.toUpperCase(),v] as const)
        .filter(([k,v])=>supported.has(k)&&typeof v==='number'&&Number.isFinite(v)&&v>0));
      if(rates.USD===1 && rates.LKR && rates.EUR && Object.keys(rates).length>=100)return {date,rates};
    }catch{ /* Try the independent mirror, then the last good snapshot. */ }
  }
}

const lookup=`SELECT rates,to_char(rate_date,'YYYY-MM-DD') AS date,
  refreshed_at > now()-interval '12 hours' AS fresh
  FROM ow_hosted.exchange_rates WHERE base='USD'`;
export async function exchangeRates(pool) {
  const db=await pool.connect();
  try{
    let row=(await db.query(lookup)).rows[0];
    if(!row?.fresh){
      await db.query('BEGIN');
      // Readers can keep using stale data while a single request refreshes it.
      const locked = !row || (await db.query('SELECT pg_try_advisory_xact_lock(76401393) AS ok')).rows[0].ok;
      if(locked){
        if(!row)await db.query('SELECT pg_advisory_xact_lock(76401393)');
        row=(await db.query(lookup)).rows[0];
        if(!row?.fresh){
          const updated=await latest(row?.date);
          if(updated){
            await db.query(`INSERT INTO ow_hosted.exchange_rates(base,rates,rate_date,refreshed_at)
              VALUES ('USD',$1,$2,now()) ON CONFLICT(base) DO UPDATE
              SET rates=excluded.rates,rate_date=excluded.rate_date,refreshed_at=now()`,[JSON.stringify(updated.rates),updated.date]);
            row={...updated,fresh:true};
          }
        }
      }
      await db.query('COMMIT');
    }
    if(!row)throw Error('No rates');
    const stale=!row.fresh || Date.now()-Date.parse(row.date)>3*86400000;
    return Response.json({base:'USD',date:row.date,rates:row.rates,stale},
      {headers:{'Cache-Control':'public, max-age='+(stale?60:600)}});
  }catch{
    await db.query('ROLLBACK');
    return Response.json({error:'Exchange rates are unavailable.'},{status:503});
  }finally{db.release();}
}
