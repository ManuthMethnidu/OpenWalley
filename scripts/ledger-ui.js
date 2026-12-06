import 'number-flow';
import MiniSearch from 'minisearch';

const synonyms = { groceries:'food supermarket', food:'groceries meals', travel:'transport fare', salary:'income pay', cash:'wallet', bank:'account' };
let cachedRows, index;
export function invalidateSearch(){cachedRows=null;}
export function search(rows, query) {
  if (!query.trim()) return rows;
  if (cachedRows !== rows) {
    index = new MiniSearch({fields:['title','category','account','aliases'], searchOptions:{boost:{title:3},prefix:true,fuzzy:0.2}});
    index.addAll(rows.map((r,id) => {
      const category = [r.category,r.label].filter(Boolean).join(' ');
      const account = [r.account,r.destination].filter(Boolean).join(' ');
      const words = [r.title,category,account].join(' ').toLowerCase().split(/\W+/);
      return {id,title:r.title,category,account,aliases:words.map(w=>synonyms[w]||'').join(' ')};
    }));
    cachedRows = rows;
  }
  return index.search(query).map(hit=>rows[hit.id]);
}
export function balance(el,cents,hidden) {
  const switched = el.dataset.privacy !== undefined && el.dataset.privacy !== String(hidden);
  el.dataset.privacy = String(hidden);
  if(hidden){
    el.textContent=maskAmount();
    el.setAttribute('aria-label','Amount hidden');
  }else{
    el.removeAttribute('aria-label');
    let flow=el.firstElementChild;
    if(!flow){flow=document.createElement('number-flow');flow.locales='en-GB';flow.trend=0;el.replaceChildren(flow);}
    flow.update(cents/100);
  }
  if(switched && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    el.animate([{opacity:.35,translate:'0 .12em'},{opacity:1,translate:'0 0'}],{duration:180,easing:'ease-out'});
  }
}
export function shareButton(title,text) {
  const button=document.createElement('button');
  button.type='button';button.className='item-share';button.textContent='Share';
  button.setAttribute('aria-label','Share '+title);
  button.onclick=async()=>{
    if(navigator.share){
      try{await navigator.share({text});return;}catch(error){if(error.name==='AbortError')return;}
    }
    const dialog=document.createElement('dialog'),input=document.createElement('textarea'),close=document.createElement('button');
    input.readOnly=true;input.value=text;input.setAttribute('aria-label','Text to share');close.textContent='Done';close.onclick=()=>dialog.close();
    dialog.append(input,close);document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();input.select();
  };
  return button;
}

export function optionMenu(name, options, current, update) {
  const field=document.createElement('label'), select=document.createElement('select');
  field.textContent=name;select.name=name;
  for(const value of options)select.add(new Option(value,value,false,value===current));
  if(!options.includes(current))select.selectedIndex=-1;
  field.append(select);select.onchange=()=>update(name,select.value);
  if(!('showPopover' in HTMLElement.prototype))return field;
  const wrap=document.createElement('div'), trigger=document.createElement('button'), menu=document.createElement('div');
  const label=document.createElement('span');label.textContent=name;
  trigger.type='button';trigger.className='select-trigger';trigger.textContent=current||'Choose';
  trigger.setAttribute('aria-label',name+', '+trigger.textContent);trigger.setAttribute('aria-haspopup','menu');
  menu.popover='auto';menu.className='select-popup';menu.setAttribute('role','menu');menu.setAttribute('aria-label',name);
  for(const opt of options){
    const choice=document.createElement('button');choice.type='button';choice.textContent=opt;
    choice.setAttribute('role','menuitemradio');choice.setAttribute('aria-checked',String(opt===current));
    choice.onclick=()=>{
      for(const item of menu.children)item.setAttribute('aria-checked',String(item===choice));
      trigger.textContent=opt;trigger.setAttribute('aria-label',name+', '+opt);update(name,opt);menu.hidePopover();trigger.focus();
    };menu.append(choice);
  }
  function dismiss(event){if(!menu.contains(event.target))menu.hidePopover();}
  menu.ontoggle=({newState})=>{
    trigger.setAttribute('aria-expanded',String(newState==='open'));
    if(newState==='open')document.addEventListener('scroll',dismiss,true);
    else document.removeEventListener('scroll',dismiss,true);
  };
  function open(){
    menu.showPopover();const r=trigger.getBoundingClientRect();
    const below=innerHeight-r.bottom-8,above=r.top-8,flip=below<Math.min(480,menu.scrollHeight)&&above>below;
    Object.assign(menu.style,{width:r.width+'px',left:r.left+'px',maxHeight:Math.min(480,flip?above:below)+'px',top:flip?'auto':(r.bottom+4)+'px',bottom:flip?(innerHeight-r.top+4)+'px':'auto',transformOrigin:flip?'bottom':'top'});
    (menu.querySelector('[aria-checked=true]')||menu.firstChild).focus({preventScroll:true});
  }
  trigger.setAttribute('aria-expanded','false');
  trigger.onclick=()=>menu.matches(':popover-open')?menu.hidePopover():open();
  trigger.onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();open();}};
  menu.onkeydown=e=>{
    const items=[...menu.children],i=items.indexOf(document.activeElement);
    const next={ArrowDown:(i+1)%items.length,ArrowUp:(i-1+items.length)%items.length,Home:0,End:items.length-1}[e.key];
    if(next!==undefined){e.preventDefault();items[next].focus();}
    if(e.key==='Escape'){menu.hidePopover();trigger.focus();}
    if(e.key==='Tab')menu.hidePopover();
  };
  wrap.append(label,trigger,menu);return wrap;
}
