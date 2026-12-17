// Native HTTP uses the operating system cookie jar for the hosted session.
async function hostedApi(endpoint, body) {
  const method = body === undefined ? 'GET' : 'POST';
  const path = '/api/' + endpoint;
  const headers = body === undefined ? {} : {'Content-Type':'application/json'};
  let status, data;
  if (window.Capacitor?.isNativePlatform?.()) {
    const origin = 'https://openwalley.mteck.tech';
    const result = await Capacitor.nativePromise('CapacitorHttp','request',{
      url:origin + path, method, headers:{...headers,Origin:origin}, data:body,
      responseType:'json', connectTimeout:12000, readTimeout:20000
    });
    status=result.status; data=result.data;
    if(typeof data==='string'){try{data=JSON.parse(data);}catch{}}
  } else {
    const response=await fetch(path,{method,headers,body:JSON.stringify(body),cache:'no-store'});
    status=response.status;
    const text=await response.text();
    try{data=text?JSON.parse(text):{};}catch{data={};}
  }
  if(status<200 || status>=300)throw Object.assign(Error(data?.error || 'Hosted service unavailable.'),{status});
  return data;
}

// WKWebView uses a custom origin. Subscribe in an HTTPS frame on our own site.
function watchFromIphone(load,changed,failed,signal){
  const origin='https://openwalley.mteck.tech',frame=document.createElement('iframe');
  frame.hidden=true;frame.title='Ledger updates';frame.src=origin+'/live-bridge.html';
  let watchdog=setTimeout(failed,20000);
  async function receive(event){
    if(event.origin!==origin||event.source!==frame.contentWindow)return;
    clearTimeout(watchdog);
    try{
      if(event.data?.type==='query'){
        const value=await load();
        if(!signal.aborted)frame.contentWindow.postMessage({type:'query',value},origin);
      }else if(event.data?.type==='revision')changed(event.data.revision);
      else if(event.data?.type==='failed')failed();
    }catch{failed();}
  }
  window.addEventListener('message',receive);
  frame.onload=()=>frame.contentWindow.postMessage({type:'start'},origin);
  signal.addEventListener('abort',()=>{clearTimeout(watchdog);window.removeEventListener('message',receive);frame.remove();},{once:true});
  document.body.append(frame);
}
