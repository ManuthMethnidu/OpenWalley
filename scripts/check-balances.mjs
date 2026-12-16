import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try{
 for(const width of [375,1440]){
  const page=await browser.newPage({baseURL:'http://localhost:8080',viewport:{width,height:840},serviceWorkers:'block'});
  page.setDefaultTimeout(4000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const click=text=>page.getByText(text,{exact:true}).first().click();
  await page.goto('/home.html');
  await page.evaluate(()=>{
   const dateTime=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16);
   savePreferences({accounts:['Cash','Bank'],currency:'NZD'});
   const rows=[['Food',-127],['Income',243500],['Opening',99999999999]].map(([category,cents],i)=>({account:'Bank',dateTime,category,cents,id:'r'+i,title:category}));
   localStorage.setItem(draftStore,JSON.stringify(rows));
  });
  await page.reload();
  await page.locator('#home-trend svg').waitFor();
  await page.locator('.accounts a').filter({hasText:'Bank'}).click();
  await page.locator('.metric').filter({hasText:'Bank'}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await click('Reset to zero');await click('Confirm reset');
  const summary=()=>page.evaluate(()=>{const rows=readLedger(),d=ledgerCharts.summarize(rows,'All dates','Bank');return [d.balances.Bank,d.income,d.expense,rows.length];});
  assert.deepEqual(await summary(),[0,243500,127,5]);
  await click('Edit opening balance');
  await page.locator('#sheet input[type=number]').fill('999999998.99');
  await page.locator('#sheet button[type=submit]').click();
  await page.locator('#surface .navrow').filter({hasText:'Bank'}).click();
  assert.deepEqual(await summary(),[-100,243500,127,5]);
  await click('Adjust balance');
  await page.locator('#sheet input').fill('12.50');await click('Save adjustment');
  assert.deepEqual(await summary(),[1250,243500,127,6]);
  await click('View records');await page.locator('#ledger-period').selectOption('7');
  assert.match(await page.locator('.group-day').first().textContent(),/Balance 12.5/);
  await page.goto('/screens.html#135');
  await click('Cumulative');
  assert.match(await page.locator('.flow-bars + .chart-axis + output').textContent(),/2,433.73/);
  await page.goto('/screens.html#70');
  await page.evaluate(async()=>{
    let calls=0;
    window.openWalleySyncAvailable=true;
    window.hostedApi=async()=>{calls++;return {date:'2026-12-14',rates:{NZD:2,USD:1}};};
    await showRates();await showRates();
    if(calls!==1)throw Error('Expected a single request');
    const key='ow-exchange-rates';
    localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)),savedAt:0}));
    window.openWalleySyncAvailable=false;await showRates();
    if(!surface.textContent.includes('Last known rates'))throw Error('Missing cached fallback');
  });
  assert.deepEqual(errors,[]);
  console.log(width,'balance reset, edit, adjustment, history, cash flow and rates passed');
  await page.close();
 }
}finally{await browser.close();}
