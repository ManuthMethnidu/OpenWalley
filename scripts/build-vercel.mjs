// Vercel Build Output API v3: only the browser application is published.
import {cp,mkdir,writeFile} from 'node:fs/promises';
const out='.vercel/output';
await mkdir(out,{recursive:true});
await cp('design',out+'/static',{recursive:true});
const backend=process.env.OW_SYNC_ORIGIN;
const routes=[];
if(backend){
  const url=new URL(backend);
  if(url.protocol!=='https:'||url.origin!==backend)throw Error('OW_SYNC_ORIGIN must be a bare HTTPS origin.');
  routes.push({src:'/api/(.*)',dest:backend+'/api/$1',headers:{'cache-control':'no-store'}});
}
routes.push({handle:'filesystem'});
await writeFile(out+'/config.json',JSON.stringify({version:3,routes}));
await writeFile(out+'/static/trial-config.js','window.openWalleyTrial=true;window.openWalleySyncAvailable='+Boolean(backend)+';\n');
