import { cp, mkdir, rm, writeFile } from 'node:fs/promises';

const webDir = new URL('../build/mobile/', import.meta.url);
const source = new URL('../design/', import.meta.url);
await rm(webDir, { recursive: true, force: true });
await mkdir(webDir, { recursive: true });
await cp(source, webDir, { recursive: true });
const {build}=await import('esbuild');
await build({entryPoints:['scripts/neon-watch.js'],bundle:true,minify:true,format:'esm',outfile:new URL('screens/vendor/neon-watch.js',webDir).pathname});
await cp(new URL('../node_modules/@capacitor/core/dist/capacitor.js',import.meta.url),new URL('capacitor-runtime.js',webDir));
const {readFile}=await import('node:fs/promises');
const pkg=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
const appVersion=String(pkg.version||'1.2.0').replace(/\.0$/,'');
for(const name of ['index','home','screens','sync']){const file=new URL(name+'.html',webDir);await writeFile(file,(await readFile(file,'utf8')).replace('<head>','<head><meta name="ow-version" content="'+appVersion+'"><script src="capacitor-runtime.js"></script>'));}
await writeFile(new URL('trial-config.js', webDir),
  'window.openWalleyTrial = true;\nwindow.openWalleySyncAvailable = true;\n');
