// Serve three successive releases from one origin with aggressively cached assets.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,cp,readFile,writeFile,appendFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import {chromium} from 'playwright';
import {versionWeb} from './version-web.mjs';

const dir=await mkdtemp(join(tmpdir(),'ow-update-'));
let active;
const types={'.js':'application/javascript','.html':'text/html','.css':'text/css','.ttf':'font/ttf','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'};
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const file=path==='/'?'index.html':path.slice(1);
  try{
    const data=await readFile(join(active,file));
    const cache=file==='sw.js'||file.endsWith('.html')?'no-cache':'max-age=31536000, immutable';
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':cache});
    res.end(data);
  }catch{res.writeHead(404);res.end();}
});
let browser;
try{
  const versions=[];
  for(const n of [0,1,2]){
    const path=join(dir,String(n));
    await cp('design',path,{recursive:true});
    await writeFile(join(path,'trial-config.js'),'window.openWalleyTrial=true;window.openWalleySyncAvailable=false;');
    await appendFile(join(path,'home.css'),'\n:root{--test-release:'+n+'}\n');
    await appendFile(join(path,'home.js'),'\ndocument.body.dataset.testRelease="'+n+'";\n');
    versions.push({path,release:await versionWeb(path)});
  }
  active=versions[0].path;
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const context=await browser.newContext({baseURL:'http://127.0.0.1:'+server.address().port,viewport:{width:375,height:812},reducedMotion:'reduce'});
  const page=await context.newPage();
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/screens.html#menu');
  await page.evaluate(async()=>{
    localStorage.setItem(draftStore,JSON.stringify([{id:'test',account:'Cash',title:'Keep this',category:'Income',cents:500,dateTime:'2026-01-01'}]));
    await navigator.serviceWorker.ready;
  });
  await page.goto('/home.html');
  async function check(n){
    await page.waitForFunction(n=>document.body?.dataset.testRelease===String(n),n);
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--test-release').trim()),String(n));
    assert.equal(await page.locator('meta[name=ow-release]').getAttribute('content'),versions[n].release);
    assert.equal(await page.evaluate(()=>readLedger()[0].title),'Keep this');
  }
  async function deploy(n){
    active=versions[n].path;
    await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update();});
  }
  await check(0);
  await deploy(1);
  await check(1);
  await page.click('#add');
  await page.fill('[name=amount]','37.25');
  await deploy(2);
  await page.waitForSelector('#ow-update');
  assert.equal(await page.inputValue('[name=amount]'),'37.25');
  await page.click('#cancel');
  await page.click('#ow-update');
  await check(2);
  await context.setOffline(true);
  await page.reload();
  await check(2);
  await page.goto('/screens.html#193');
  await page.getByText('Download encrypted backup').waitFor();
  assert.deepEqual(errors,[]);
  console.log('Cached upgrades passed. Idle Home refreshed, unsaved entry survived, updated shell worked offline.');
}finally{
  await browser?.close();
  server.close();
  await rm(dir,{recursive:true,force:true});
}
