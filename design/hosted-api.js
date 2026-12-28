// Native HTTP uses the operating system cookie jar for the hosted session.
async function hostedApi(endpoint, body) {
  const method = body === undefined ? 'GET' : 'POST';
  const path = '/api/' + endpoint;
  const headers = body === undefined ? {} : {'Content-Type':'application/json'};
  let status, data;
  if (window.Capacitor?.isNativePlatform?.()) {
    const origin = 'https://openwalley.mteck.tech';
    try {
      const result = await Capacitor.nativePromise('CapacitorHttp','request',{
        url:origin + path, method, headers:{...headers,Origin:origin}, data:body,
        responseType:'json', connectTimeout:25000, readTimeout:45000
      });
      status=result.status; data=result.data;
      if(typeof data==='string'){try{data=JSON.parse(data);}catch{}}
    } catch (err) {
      const text=String(err?.message||err||'');
      if(/timed?\s*out|timeout|socket/i.test(text))
        throw Object.assign(Error('Request timed out. The hosted server may be waking up — try again.'),{status:504});
      throw Object.assign(Error('Unable to reach the hosted server. Check your connection and try again.'),{status:0});
    }
  } else {
    try {
      const opts={method,headers,body:JSON.stringify(body),cache:'no-store'};
      if(typeof AbortSignal?.timeout==='function')opts.signal=AbortSignal.timeout(30000);
      const response=await fetch(path,opts);
      status=response.status;
      const text=await response.text();
      try{data=text?JSON.parse(text):{};}catch{data={};}
    } catch (err) {
      if(err?.name==='TimeoutError'||err?.name==='AbortError')
        throw Object.assign(Error('Request timed out. The hosted server may be waking up — try again.'),{status:504});
      throw Object.assign(Error('Unable to reach the hosted server. Check your connection and try again.'),{status:0});
    }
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
