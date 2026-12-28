(()=>{
  const toggle=get('quick-add-toggle'),options=get('quick-add-options');
  function close(){
    toggle.setAttribute('aria-expanded','false');
    options.hidden=true;
    options.replaceChildren();
  }
  function action(title,path,run){
    const button=document.createElement('button');
    button.type='button';
    button.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="'+path+'"/></svg>';
    button.append(title);
    button.onclick=()=>{close();run();};
    options.append(button);
  }
  function useTemplate(t){
    openEditor();
    const f=t.fields;
    fields.kind.value=['Expense','Income','Transfer'].includes(f.Type)?f.Type:'Expense';
    if(f.Type==='Transfer' && ledgerAccounts.length<2){
      dialog.close();get('status').textContent='Add another account to use a transfer template.';return;
    }
    if(ledgerAccounts.includes(f.Account)){
      form.querySelectorAll('[name=account]').forEach(r=>r.checked=r.value===f.Account);
      if(f.Type==='Transfer')fields.destination.value=ledgerAccounts.find(a=>a!==f.Account);
    }
    selectedCategory=Object.values(groups).flat().includes(f.Category)?f.Category:'Other';
    showCategory(get('pick'),selectedCategory);
    fields.description.value=f.Note||t.title;
    fields.amount.value=f.Amount||'';
    entryMetadata={...f};
    for(const key of ['Name','Amount','Type','Account','Category','Note'])delete entryMetadata[key];
    updateMode();
  }
  toggle.onclick=event=>{
    if(!options.hidden){close();return;}
    const templates=planning.read().collections?.templates||[];
    const copy='M8 8h12v13H8z M4 16V3h12';
    const shown=templates.slice(0,3);
    for(const t of shown)action('Template · '+t.title,copy,()=>useTemplate(t));
    if(templates.length>shown.length)action('More templates ('+(templates.length-shown.length)+')',copy,()=>location.href='screens.html#40');
    else if(!templates.length)action('Create template',copy,()=>location.href='screens.html#43');
    action('New record','M4 16 16 4l4 4L8 20l-5 1z M13 7l4 4',()=>openEditor());
    options.hidden=false;
    toggle.setAttribute('aria-expanded','true');
    if(!event.detail)options.lastElementChild.focus({preventScroll:true});
    options.scrollTop=options.scrollHeight;
  };
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('#quick-add'))close();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!options.hidden){close();toggle.focus();}});
  window.addEventListener('hashchange',close);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)close();});
})();
