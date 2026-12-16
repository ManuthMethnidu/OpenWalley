// Only the reviewed, filtered summary enters the image. Never capture the page.
function statImage(text,target,status){
 const [title,account,...lines]=text.split('\n');
 const canvas=document.createElement('canvas');
 canvas.width=1080;canvas.height=390+lines.length*88;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#122036';ctx.fillRect(0,0,canvas.width,canvas.height);
 function write(value,x,y,size,colour,align='left',max=920){
   ctx.font='600 '+size+'px DM, sans-serif';
   ctx.fillStyle=colour;ctx.textAlign=align;ctx.fillText(value,x,y,max);
 }
 write('OpenWalley',76,98,40,'#a6caff');
 write(title.split(' · ').at(-1),76,206,80,'white');
 write(account,76,278,36,'#cad9ef');
 lines.forEach((line,i)=>{
   const y=320+i*88;
   ctx.fillStyle='#33445d';ctx.fillRect(76,y,928,2);
   const [label,value]=line.split(' · ');
   write(label,76,y+58,36,'#d5e2f6','left',value?480:920);
   if(value)write(value,1004,y+58,38,'#fff','right',428);
 });
 canvas.style.cssText='display:block;width:100%;height:auto;border-radius:12px';
 canvas.setAttribute('role','img');canvas.setAttribute('aria-label',text);
 target.replaceChildren(canvas);
 // Encode once on request so the download is ready even when idle tasks are delayed.
 try{
   const url=canvas.toDataURL('image/png');
   if(!url.startsWith('data:image/png;'))throw Error();
   const download=button('Download PNG',()=>{
     const a=node('a');a.href=url;a.download='openwalley-statistics.png';a.click();
   },'secondary');
   target.append(download);
   if(navigator.share && navigator.canShare){
     const bytes=Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0));
     const file=new File([bytes],'openwalley-statistics.png',{type:'image/png'});
     if(navigator.canShare({files:[file]}))download.before(button('Share image',async()=>{
       try{await navigator.share({files:[file]});}
       catch(e){if(e.name!=='AbortError')status.textContent='Download the image to share it from your device.';}
     },'primary'));
   }
   canvas.scrollIntoView({block:'nearest'});
 }catch{status.textContent='Could not prepare the image. Copy the summary instead.';}
}
