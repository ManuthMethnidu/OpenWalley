// Vercel Build Output API v3: only the browser application is published.
import {versionWeb} from './version-web.mjs';
import {cp,mkdir,writeFile} from 'node:fs/promises';
const out='.vercel/output';
await mkdir(out,{recursive:true});
await cp('design',out+'/static',{recursive:true});
// Development uses the linked Neon branch. Only the official production site
// defaults to OpenWalley's hosted backend. Forks can set their own origin.
const branchOrigin=process.env.NEON_BRANCH_ID && process.env.NEON_FUNCTION_HOST_SUFFIX
  ? 'https://'+process.env.NEON_BRANCH_ID+'-hello'+process.env.NEON_FUNCTION_HOST_SUFFIX : undefined;
const official=process.env.VERCEL_ENV==='production' && process.env.VERCEL_GIT_REPO_OWNER?.toLowerCase()==='manuthmethnidu' && process.env.VERCEL_GIT_REPO_SLUG?.toLowerCase()==='openwalley';
const backend=process.env.OW_SYNC_ORIGIN || branchOrigin || (official ? 'https://br-solitary-fog-biz8zdoa-hello.compute.c-5.ap-southeast-1.aws.neon.tech' : undefined);
if(backend){
  const {build}=await import('esbuild');
  await build({entryPoints:['scripts/neon-watch.js'],bundle:true,minify:true,format:'esm',outfile:out+'/static/screens/vendor/neon-watch.js'});
}
const routes=[];
if(backend){
  const url=new URL(backend);
  if(url.protocol!=='https:'||url.origin!==backend)throw Error('OW_SYNC_ORIGIN must be a bare HTTPS origin.');
  routes.push({src:'/api/(.*)',dest:backend+'/api/$1',headers:{'cache-control':'no-store'}});
}
// Returning users must revalidate the document and update script, even without a worker.
routes.push({src:'/(.*[.](html|js|css|webmanifest))?',headers:{'cache-control':'no-cache, must-revalidate'},continue:true});
routes.push({handle:'filesystem'});
routes.push({src:'/(?!(?:api|_vercel)/).*',status:404,dest:'/404.html'});
await writeFile(out+'/config.json',JSON.stringify({version:3,routes}));
await writeFile(out+'/static/trial-config.js','window.openWalleyTrial=true;window.openWalleySyncAvailable='+Boolean(backend)+';\n');
await versionWeb(out+'/static');
