const suggest=document.getElementById('suggest');
function control(text,description,change,disabled=false){
  const b=document.createElement('button');
  b.textContent=text;b.setAttribute('aria-label',description);b.disabled=disabled;
  b.onclick=()=>{quickLinks.update(change);draw();document.querySelector('button[aria-label="'+description+'"]:not(:disabled)')?.focus();};
  return b;
}
function draw(){
  const s=quickLinks.state();
  suggest.checked=s.suggest;
  const pins=document.getElementById('pinned'),available=document.getElementById('available');
  pins.replaceChildren();available.replaceChildren();
  if(!s.pins.length)pins.textContent='No pinned links.';
  const row=(parent,name)=>{
    const div=document.createElement('div');div.className='quick-row';
    const title=document.createElement('span');title.textContent=name;div.append(title);parent.append(div);return div;
  };
  s.pins.forEach((id,index)=>{
    const {name}=quickLinks.destinations.find(d=>d.id===id);
    row(pins,name).append(control('↑','Move '+name+' earlier',v=>{
      [v.pins[index-1],v.pins[index]]=[v.pins[index],v.pins[index-1]];
    },index===0),control('Unpin','Unpin '+name,v=>{v.pins=v.pins.filter(x=>x!==id);}));
  });
  for(const {id,name} of quickLinks.destinations){
    if(s.pins.includes(id))continue;
    const hidden=s.hidden.includes(id);
    row(available,name).append(control('Pin','Pin '+name,v=>{
      v.hidden=v.hidden.filter(x=>x!==id);v.pins.push(id);
    },s.pins.length>=quickLinks.limit),control(hidden?'Show':'Hide',(hidden?'Show ':'Hide ')+name+' in suggestions',v=>{
      v.hidden=hidden?v.hidden.filter(x=>x!==id):[...v.hidden,id];
      v.recent=v.recent.filter(x=>x!==id);
    },!s.suggest));
  }
}
suggest.onchange=()=>{quickLinks.update(s=>{s.suggest=suggest.checked;if(!s.suggest)s.recent=[];});draw();};
window.addEventListener('pageshow',draw);window.addEventListener('storage',draw);draw();
