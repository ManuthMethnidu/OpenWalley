// Receipt bytes are kept in IndexedDB on the device. Only a local key enters the draft.
function receiptStore(mode,operation) {
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('openwalley-preview-attachments',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('receipts');
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{
   const db=open.result,tx=db.transaction('receipts',mode);
   const req=operation(tx.objectStore('receipts'));
   tx.oncomplete=()=>{db.close();resolve(req.result);};
   tx.onabort=()=>{db.close();reject(tx.error);};
  };
 });
}
