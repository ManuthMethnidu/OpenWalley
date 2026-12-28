import {readFile} from 'node:fs/promises';
// Run against scripts/dev.py only, in a disposable Chromium context.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try {
  const context=await browser.newContext({baseURL:'http://localhost:8080',reducedMotion:'reduce',viewport:{width:375,height:812}});
  const errors=[];
  context.on('page',tab=>tab.on('pageerror',e=>errors.push(e.message)));
  context.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  const page=await context.newPage();
  page.setDefaultTimeout(6000);
  const click=text=>page.getByText(text,{exact:true}).first().click();
  const visit=id=>page.goto('/screens.html#'+id);
  const visible=text=>page.getByText(text,{exact:true}).first().waitFor();
  await page.goto('/');
  assert.equal(await page.evaluate(()=>window.openWalleySyncAvailable),false);
  await click('Start now');
  await click('Continue locally');
  await page.fill('[name=name]','Test');
  await click('Continue');
  await click('Enter opening balance');
  await page.fill('[name=Cash]','1000');
  await page.check('#use-bank');
  await page.click('#balances .primary');
  await click('Add your first record');
  for(const [kind,value,title] of [['expense','25','Private shop'],['income','55','Private salary'],['transfer','100','Private move']]){
    if(kind!=='expense')await page.goto('/home.html#new-'+kind);
    await page.fill('[name=amount]',value);
    await click('More details');
    await page.fill('input[name=description]',title);
    await page.click('#save');
    await page.waitForSelector('#record-dialog',{state:'hidden'});
  }
  await page.goto('/home.html#records');
  await page.fill('#query','salary');
  assert.equal(await page.locator('.record-row').count(),1);
  await visit(149);
  await click('7 days');
  await click('Cash');
  await page.evaluate(()=>Object.defineProperty(navigator,'share',{value:async({text})=>{window.shared=text;}}));
  await click('Share statistics');
  const summary=await page.inputValue('#sheet textarea');
  assert.match(summary,/Income · LKR 55\nExpenses · LKR 25\nNet · LKR 30/);
  assert.doesNotMatch(summary,/Private|Cash/);
  await click('Share');
  assert.equal(await page.evaluate(()=>window.shared),summary);
  await click('Close');
  await page.click('.amount-lock');
  await visible('Amounts hidden.');
  assert.equal(await page.getByRole('button',{name:'Share statistics'}).count(),0);
  await page.click('.amount-lock');
  await visit(68);
  const upload=data=>page.locator('input[type=file]').setInputFiles({name:'test.csv',mimeType:'text/csv',buffer:Buffer.from(data)});
  await upload('Name,Amount (USD)\nFee,-1');
  await visible('Choose a file in LKR. Currency conversion is unavailable.');
  await upload('Name,Amount (LKR),Account\nDeposit,125.5,Savings\nCoffee,-25.25,Savings');
  await click('Add records');
  await page.waitForURL('**/home.html#records');
  await visit(127);
  await page.getByRole('button',{name:'Savings',exact:true}).click();
  await click('Share statistics');
  assert.match(await page.inputValue('textarea'),/Balance · LKR 100.25/);
  await click('Close');
  await visit(67);
  const download=page.waitForEvent('download');
  await click('CSV');
  assert.equal((await download).suggestedFilename(),'openwalley-records.csv');

  for(const [id,list,title] of [[115,114,'Budget test'],[119,123,'Payment test'],[101,96,'Debt test'],[93,85,'Goal test'],[77,76,'Warranty test'],[74,72,'Card test']]){
    await visit(id);
    await page.fill('#surface input[name="Name"],#surface input[name="Card name"]',title);
    if(await page.locator('#surface input[name=Amount]').count())await page.fill('#surface input[name=Amount]','120');
    await page.click('#surface form button[type=submit]');
    await page.waitForURL('**/screens.html#'+list);
    await page.reload();
    await page.getByText(title,{exact:false}).first().waitFor();
  }
  for(const id of [127,133,135,140,147,149,152]){
    await visit(id);
    await click('Share statistics');
    const text=await page.inputValue('#sheet textarea');
    assert.doesNotMatch(text,/Private|Payment test|Debt test|NaN/);
    if([133,147].includes(id))assert.match(text,/LKR 120/);
    await click('Close');
  }

  await visit(43);
  await page.fill('input[name=Name]','Coffee break');
  await page.fill('input[name=Amount]','75');
  await page.click('#surface form button[type=submit]');
  await page.waitForURL('**/screens.html#40');
  await page.goto('/home.html');
  await click('View all');
  await page.click('#quick-add-toggle');
  await click('Template · Coffee break');
  assert.equal(await page.inputValue('input[name=amount]'),'75');
  await page.click('#save');
  await page.waitForSelector('#record-dialog',{state:'hidden'});
  await page.click('#quick-add-toggle');
  await click('New record');
  await page.click('#cancel');
  await visit(140);
  await visible('Month to date vs last month');
  assert.deepEqual(await page.evaluate(()=>ledgerCharts.monthly([
    {account:'A',category:'Food',dateTime:'2026-01-02',cents:-300},
    {account:'A',category:'Food',dateTime:'2025-12-05',cents:-200},
    {account:'A',category:'Food',dateTime:'2025-12-10',cents:-900},
    {account:'B',category:'Food',dateTime:'2026-01-02',cents:-500}
  ],'A',new Date(2026,0,6)).periods.map(p=>p[1])),[300,200]);
  assert.equal(await page.evaluate(()=>planning.next({'Start date':'2024-01-31',Frequency:'Recurrent',Repeat:'Monthly'},'2024-02-20')),'2024-02-29');
  await click('Share statistics');
  await click('Create image');
  await visible('Download PNG');
  const png=page.waitForEvent('download',{timeout:15000});
  await click('Download PNG');
  const imageBytes=await readFile(await (await png).path());
  assert.equal(imageBytes.subarray(1,4).toString(),'PNG');
  await click('Close');

  await visit(115);
  await page.fill('[name=Name]','Test limit');
  await page.fill('[name=Amount]','100');
  await page.click('#surface form button[type=submit]');
  await page.waitForURL('**/screens.html#114');
  await visit(119);
  await page.fill('[name=Name]','Test reminder');
  await page.fill('[name=Amount]','120');
  await click('Recurrent');
  await page.fill('[name=Every]','2');
  await page.click('#surface form button[type=submit]');
  await page.waitForURL('**/screens.html#123');
  const cal=page.waitForEvent('download');
  await page.locator('.plan-item').filter({hasText:'Test reminder'}).getByText('Add to calendar').click();
  const ics=await readFile(await (await cal).path(),'utf8');
  assert.match(ics,/RRULE:FREQ=MONTHLY;INTERVAL=2/);
  assert.doesNotMatch(ics,/Test reminder/);
  await page.goto('/home.html');
  await page.locator('#upcoming').getByText('Test limit · Over budget').waitFor();
  await page.locator('#upcoming').getByText('Test reminder · Due today').waitFor();
  await page.locator('#upcoming .plan-item').filter({hasText:'Test reminder'}).getByText('Dismiss reminder').click();
  await page.reload();
  assert.doesNotMatch(await page.innerText('#upcoming'),/Test reminder/);

  await visit(193);
  const progress=await page.evaluate(()=>planning.budget({Amount:'100',Period:'Monthly',Categories:'Food',Account:'Cash'},[
    {account:'Cash',cents:-8000,category:'Food',dateTime:'2026-02-07'},
    {account:'Cash',cents:-9000,category:'Travel',dateTime:'2026-02-07'},
    {account:'Cash',cents:-5000,category:'Food',dateTime:'2026-01-31'}
  ],'2026-02-14'));
  assert.equal(progress.ratio,.8);
  assert.equal(progress.forecast,16000);
  await page.evaluate(async()=>{
    const blob=await (await fetch('brand/icon-192.png')).blob();
    await receiptStore('readwrite',store=>store.put(blob,'test-image'));
    state.forms[165]={receiptKey:'test-image'};persist();
  });
  const pass='release test passphrase';
  await page.getByLabel('New backup password').fill(pass);
  await page.getByLabel('Confirm backup password').fill(pass);
  const backup=page.waitForEvent('download');
  await click('Download encrypted backup');
  const bytes=await readFile(await (await backup).path());
  assert.ok(!bytes.includes('Coffee break'));
  const recovered=await browser.newContext({baseURL:'http://localhost:8080',reducedMotion:'reduce'});
  const other=await recovered.newPage();
  other.setDefaultTimeout(7000);
  await other.goto('/');
  await other.getByText('Start now').click();
  await other.getByText('Restore encrypted backup').click();
  const uploadBackup=buffer=>other.getByLabel('Backup file').setInputFiles({name:'test.owbak',mimeType:'application/octet-stream',buffer});
  const checkBackup=async password=>{
    await other.getByLabel('Backup password',{exact:true}).fill(password);
    await other.getByText('Preview recovery').click();
  };
  await uploadBackup(bytes);
  await checkBackup('Wrong password');
  await other.getByText(/Incorrect password/).waitFor();
  const damaged=Buffer.from(bytes);damaged[damaged.length-1]^=1;
  await uploadBackup(damaged);
  await checkBackup(pass);
  await other.getByText(/Incorrect password/).waitFor();
  await uploadBackup(bytes);
  await checkBackup(pass);
  await other.getByRole('checkbox').check();
  assert.equal(await other.evaluate(()=>readLedger().length),0);
  await other.getByText('Replace local ledger').click();
  await other.waitForURL('**/home.html');
  assert.deepEqual(await other.evaluate(()=>readLedger()),await page.evaluate(()=>readLedger()));
  assert.match(await other.innerText('#upcoming'),/Test limit/);
  await other.goto('/screens.html#193');
  assert.ok(await other.evaluate(async()=>{
    const blob=await receiptStore('readonly',store=>store.get(state.forms[165].receiptKey));
    return blob?.type==='image/png' && blob.size>0;
  }));
  await recovered.close();
  console.log('Quick add, comparisons, PNG, budget alerts, recurrence, iCalendar and authenticated recovery passed.');

  const cdp=await context.newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator',{options:{
    protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,isUserVerified:true
  }});
  await visit(59);
  await page.getByLabel('PIN (6–12 digits)').fill('135790');
  await page.getByLabel('Confirm PIN').fill('135790');
  await click('Enable screen lock');
  await click('Enable device unlock');
  await visible('Remove device unlock');
  await click('Lock now');
  await page.keyboard.press('Escape');
  await page.fill('#privacy-gate input','123456');
  await click('Unlock');
  await visible('Verification failed. Try again.');
  assert.ok(await page.locator('#surface').isHidden());
  await click('Use device unlock');
  await visible('Lock now');
  // Simulate the visibility events and elapsed time without sleeping a minute.
  await page.evaluate(()=>{
    const now=Date.now;
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
    Date.now=()=>now()+61000;
    document.dispatchEvent(new Event('visibilitychange'));
    Date.now=now;
  });
  await visible('OpenWalley is locked');
  await click('Use device unlock');
  await visible('Lock now');
  const tab=await context.newPage();
  await tab.goto('/home.html#records');
  await tab.fill('#privacy-gate input','135790');
  await tab.click('#privacy-gate .primary');
  await tab.locator('#query').waitFor();
  await tab.close();
  await page.fill('.privacy-settings input','135790');
  await click('Turn off lock');
  await visible('Enable screen lock');
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await context.setOffline(true);
  await page.goto('/');
  await page.waitForURL('**/home.html');
  await context.setOffline(false);
  console.log('Ledger, sharing, import, export, PIN, virtual WebAuthn and offline launch passed.');

  await visit('menu');
  const ids=await page.evaluate(()=>Array.from(screens.keys()));
  for(const width of [375,768,1440]){
    await page.setViewportSize({width,height:width===375?812:900});
    for(const name of ['quick-settings','feedback-settings','sync','cookies','record-patterns','system','404','home']){
      await page.goto('/'+name+'.html');
      const styled=await page.evaluate(async()=>{
        await document.fonts.ready;
        return Boolean(getComputedStyle(document.documentElement).getPropertyValue('--ink')) &&
          [...document.querySelectorAll('link[rel=stylesheet]')].every(link=>link.sheet) &&
          document.documentElement.scrollWidth<=innerWidth;
      });
      assert.ok(styled,'Missing styles or overflow on '+name+' at '+width);
      if(name==='system')await page.locator('#example-chart svg').waitFor();
    }
    for(const colorScheme of ['dark','light']){
      await page.emulateMedia({colorScheme});
      await page.click('#quick-add-toggle');
      await page.mouse.move(1,1); // Check the resting token, not the hover color.
      const positioned=await page.evaluate(()=>{
        const group=document.querySelector('#quick-add'),button=document.querySelector('#quick-add-toggle');
        const rect=button.getBoundingClientRect(),menu=document.querySelector('#quick-add-options').getBoundingClientRect();
        const style=getComputedStyle(button);
        return getComputedStyle(group).position==='fixed' && rect.width>=44 && rect.height>=44 &&
          rect.right<=innerWidth && rect.bottom<=innerHeight && menu.bottom<rect.top && menu.left>=0 &&
          style.backgroundColor===getComputedStyle(document.documentElement).color;
      });
      assert.ok(positioned,'Quick add lost positioning or theme at '+width+' '+colorScheme);
      await page.keyboard.press('Escape');
    }
    await visit('menu');
    for(const id of ids){
      if(id>=185&&id<=191){
        await visit(id);
        await page.waitForURL('**/index.html?tour=*');
        await visit('menu');
        continue;
      }
      const result=await page.evaluate(id=>{
        history.replaceState(null,'','#'+id);
        renderRoute();
        const surface=document.getElementById('surface');
        return surface.childElementCount>0 && getComputedStyle(surface).maxWidth!=='none' &&
          document.documentElement.scrollWidth<=innerWidth;
      },id);
      assert.ok(result,'Empty or overflowing screen '+id+' at '+width);
    }
    console.log(ids.length+' routes rendered at '+width+'px.');
  }
  await visit(1);
  assert.ok(await page.locator('.settings-workbench').isVisible(),'Redesigned Settings workbench missing');
  assert.ok(await page.locator('.setting-switch input').count()>=4,'Expected 4 live device switches in Settings');
  await page.locator('.setting-switch input[data-display="theme"]').evaluate(el=>el.click());
  await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark'||document.documentElement.dataset.theme==='light');
  await page.locator('.setting-switch input[data-display="masked"]').evaluate(el=>el.click());
  assert.equal(await page.locator('.amount-lock').getAttribute('aria-pressed'),'true');
  await page.locator('.setting-switch input[data-display="masked"]').evaluate(el=>el.click());
  assert.equal(await page.locator('.amount-lock').getAttribute('aria-pressed'),'false');
  await click('Delete local ledger');
  assert.equal(await page.locator('#sheet button[type=submit]').isDisabled(),true,'Delete local ledger should require DELETE confirmation');
  await page.fill('#sheet input','DELETE');
  assert.equal(await page.locator('#sheet button[type=submit]').isDisabled(),false,'Delete local ledger should enable after typing DELETE');
  await click('Close');
  await page.goto('/home.html');
  assert.ok(await page.locator('.home-gauges .ow-gauge-svg').count()>=2,'Expected gauges on Home');
  await visit(114);
  assert.ok(await page.locator('.ow-gauge-svg').count()>=1,'Expected gauge on Budgets');
  assert.ok(await page.locator('.plan-actions').getByRole('button',{name:'Edit'}).count()>=1,'Expected Edit button on Budgets');
  await visit(123);
  assert.ok(await page.locator('.plan-actions').getByRole('button',{name:'Edit'}).count()>=1,'Expected Edit button on Planned payments');
  await visit(86);
  assert.ok(await page.locator('.ow-gauge-svg').count()>=1,'Expected gauge on Goal detail');
  await visit(81);
  assert.ok(await page.locator('.shopping-item').getByRole('button',{name:'Edit'}).count()>=1,'Expected Edit on shopping items');
  await visit(140);
  await click('Share statistics');
  await click('Create image');
  const bgRgb=await page.locator('#sheet-body canvas').evaluate(c=>{const d=c.getContext('2d').getImageData(4,4,1,1).data;return [d[0],d[1],d[2]];});
  assert.ok(bgRgb[0]===bgRgb[1]&&bgRgb[1]===bgRgb[2],'Stat image background must be monochrome OpenWalley canvas, got '+bgRgb);
  await click('Close');
  await visit(194);
  assert.ok(await page.getByRole('button',{name:'Check for updates'}).isVisible(),'Missing Check for updates in About');
  assert.ok(await page.locator('.about-specs .datum span:first-child').filter({hasText:'Version'}).isVisible(),'Missing Version row in About');
  await visit(90);
  const padBtns=page.locator('.keypad-grid button');
  assert.equal(await padBtns.count(),12);
  const firstKeyBox=await padBtns.first().boundingBox();
  assert.ok(firstKeyBox.width>=44 && firstKeyBox.height>=44,'Goal keypad button smaller than 44px');
  await visit(171);
  assert.match(await page.textContent('#surface .eyeline'),/‹ Accounts/);
  await page.setViewportSize({width:390,height:844});
  await visit(194);
  const storageRects=await page.locator('.about-specs .datum span:first-child').filter({hasText:'Storage'}).evaluate(el=>el.getClientRects().length);
  assert.equal(storageRects,1,'About Storage label wrapped mid-word on mobile');
  await page.setViewportSize({width:1440,height:900});
  const star=page.locator('a.about-cta');
  assert.equal(await star.getAttribute('href'),'https://github.com/ManuthMethnidu/OpenWalley');
  assert.match(await star.textContent(),/Star on GitHub/);
  assert.ok((await star.boundingBox()).height>=44,'Star CTA tap target height < 44px');
  await page.evaluate(()=>{
    localStorage.setItem('ow-exchange-rates',JSON.stringify({date:'2026-12-17',savedAt:Date.now(),rates:{USD:1,LKR:333.5,EUR:0.93}}));
    state.collections.currencies=[{title:'EUR',fields:{Currency:'EUR',Rate:'0.0028','Inverse rate':'358',Code:'EUR',Symbol:'EUR'},screen:57}];
    persist();
  });
  await visit(56);
  await click('Change base currency');
  await page.locator('#sheet select').selectOption('EUR');
  await page.click('#sheet button[type=submit]');
  await page.waitForLoadState('networkidle');
  assert.equal(await page.locator('#surface .navrow').filter({hasText:'EUR'}).count(),1,'Duplicate EUR entry after base switch');
  await visit(74);
  await page.fill('input[name="Card number"]','1234567890');
  const itfPng=await page.locator('[data-code] > div').screenshot();
  await visit(75);
  await page.fill('input[name="Card number"]','https://openwalley.mteck.tech/card/99');
  const qrPng=await page.locator('[data-code] img').screenshot();
  await visit(73);
  await page.locator('.scan-pick input[type=file]').setInputFiles({name:'itf.png',mimeType:'image/png',buffer:itfPng});
  await page.waitForFunction(()=>location.hash==='#74');
  assert.equal(await page.inputValue('input[name="Card number"]'),'1234567890');
  await visit(73);
  await page.locator('.scan-pick input[type=file]').setInputFiles({name:'qr.png',mimeType:'image/png',buffer:qrPng});
  await page.waitForFunction(()=>location.hash==='#75');
  assert.equal(await page.inputValue('input[name="Card number"]'),'https://openwalley.mteck.tech/card/99');
  await visit(3);
  await click('Savings');
  await click('Edit opening balance');
  page.once('dialog',d=>d.accept());
  await click('Delete account');
  await page.waitForSelector('#sheet',{state:'hidden'});
  await page.goto('/home.html#records');
  await page.locator('.record-row').filter({hasText:'Savings'}).filter({hasText:'Coffee'}).click();
  await click('Edit record');
  await page.locator('#entry input[name=account]:checked + span').getByText('Savings (deleted)',{exact:true}).waitFor();
  await page.fill('#entry input[name=amount]','30');
  await click('Save changes');
  await page.waitForSelector('#record-dialog',{state:'hidden'});
  await page.reload();
  assert.deepEqual(await page.evaluate(()=>{const r=readLedger().find(x=>x.title==='Coffee');return [r?.account,r?.cents];}),['Savings',-3000]);
  assert.deepEqual(errors,[]);
  const notFoundPage=await context.newPage();
  const notFoundErrors=[];
  notFoundPage.on('pageerror',e=>notFoundErrors.push(e.message));
  notFoundPage.on('response',r=>{if(r.status()>=400 && new URL(r.url()).pathname!=='/missing/route')notFoundErrors.push(r.status()+' '+r.url());});
  const missing=await notFoundPage.goto('/missing/route');
  assert.equal(missing.status(),404);
  assert.equal(await notFoundPage.textContent('h1'),'Page not found');
  assert.equal(await notFoundPage.textContent('#missing-path'),'/missing/route');
  assert.deepEqual(notFoundErrors,[]);
  await notFoundPage.close();
} finally {
  await browser.close();
}
