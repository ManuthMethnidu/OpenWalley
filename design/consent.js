const usageChoice=document.getElementById('usage');
usageChoice.checked=localStorage.getItem('ow-usage-consent')==='yes';
usageChoice.onchange=()=>{
  localStorage.setItem('ow-usage-consent',usageChoice.checked?'yes':'no');
  if(usageChoice.checked && typeof loadInsightsIfConsented==='function')loadInsightsIfConsented();
};
