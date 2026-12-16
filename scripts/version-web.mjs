// Use the same release ID for the document, asset URLs and offline shell.
// Hash the finished build, including the deployment-specific trial configuration.
import {createHash} from 'node:crypto';
import {readdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

export async function versionWeb(root){
  const paths=(await readdir(root,{recursive:true,withFileTypes:true}))
    .filter(entry=>entry.isFile())
    .map(entry=>join(entry.parentPath,entry.name).slice(join(root).length+1)).sort();
  const hash=createHash('sha256');
  for(const file of paths)hash.update(file+'\0').update(await readFile(join(root,file)));
  const release=hash.digest('hex').slice(0,16);
  for(const file of paths){
    if(!/\.(html|css)$/.test(file) && !['sw.js','ledger-sync.js'].includes(file))continue;
    const path=join(root,file);
    let text=await readFile(path,'utf8');
    if(file==='sw.js'){
      text=text.replace(/const cacheName = 'openwalley-shell-[^']+';/,"const cacheName = 'openwalley-shell-"+release+"';");
    }else{
      if(file.endsWith('.html'))text=text.replace('<head>','<head><meta name="ow-release" content="'+release+'">');
      text=text.replace(/((?:src=|href=|url\(|import\s*\(?|from\s*)["'](?:\.\/)?[\w./-]+\.(?:css|js|webmanifest))(?:\?v=[\w.-]+)?(?=["'])/g,'$1?v='+release);
    }
    await writeFile(path,text);
  }
  return release;
}
