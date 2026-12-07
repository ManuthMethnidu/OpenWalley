// One USD snapshot supplies every display currency by cross-rate.
export async function exchangeRates(pool) {
  const db=await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query('SELECT pg_advisory_xact_lock(76401393)');
    let {rows:[row]}=await db.query("SELECT rates,to_char(rate_date,'YYYY-MM-DD') AS date, refreshed_at > now()-interval '12 hours' AS fresh FROM ow_hosted.exchange_rates WHERE base='USD'");
    if (!row?.fresh) {
      try {
        const response=await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json',{signal:AbortSignal.timeout(6000)});
        if(!response.ok)throw Error();
        const {date,usd}=await response.json();
        const supported=new Set(Intl.supportedValuesOf('currency'));
        const rates=Object.fromEntries(Object.entries(usd).map(([k,v])=>[k.toUpperCase(),v]).filter(([k,v])=>supported.has(k)&&typeof v==='number'&&Number.isFinite(v)&&v>0));
        if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||rates.USD!==1||!rates.LKR)throw Error();
        await db.query("INSERT INTO ow_hosted.exchange_rates VALUES ('USD',$1,$2,now()) ON CONFLICT(base) DO UPDATE SET rates=excluded.rates,rate_date=excluded.rate_date,refreshed_at=now()",[JSON.stringify(rates),date]);
        row={date,rates,fresh:true};
      } catch { if(!row)throw Error('Currency rates unavailable'); }
    }
    await db.query('COMMIT');
    return Response.json({base:'USD',date:row.date,rates:row.rates},{headers:{'Cache-Control':'public, max-age=600'}});
  } catch {await db.query('ROLLBACK');return Response.json({error:'Exchange rates are unavailable.'},{status:503});}
  finally {db.release();}
}
