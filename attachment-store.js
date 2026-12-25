/* Local private attachment store; no network, cloud, OCR text, or automatic account migration. */
(function(root,factory){if(typeof module==='object')module.exports=factory();else root.ETAttachments=factory()})(typeof window==='object'?window:globalThis,function(){
'use strict';
const DB='easytraveler-private-attachments-v1',STORE='attachments',ID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const E=(code,message)=>Object.assign(new Error(message),{code});
const fail=()=>E('NOT_FOUND','Allegato non disponibile per questo viaggio/prenotazione.');
const privateScope=()=>E('SCOPE_CHANGED','Account cambiato: riapri la prenotazione prima di continuare.');
const asId=(x,label)=>{if(typeof x!=='string'||!ID.test(x))throw E('BAD_ID',label+' non valido.');return x.toLowerCase()};
function uuid(){if(globalThis.crypto?.randomUUID)return crypto.randomUUID();const a=crypto.getRandomValues(new Uint8Array(16));a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;let h=Array.from(a,x=>x.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20)}
function cleanName(value,mime){let n=String(value||'').replace(/[\\/\u0000-\u001f\u007f]/g,'_').trim().slice(0,160);if(!n||n==='.'||n==='..')n='allegato'+({'application/pdf':'.pdf','image/jpeg':'.jpg','image/png':'.png'}[mime]||'');return n}
function meta(x){return {id:x.id,tripId:x.tripId,bookingId:x.bookingId,name:x.name,mime:x.mime,size:x.size,createdAt:x.createdAt}}
function translate(e){if(e?.code&&typeof e.code==='string')return e;const name=e?.name||'';if(name==='UnknownError'&&/Blob\/File data|blob.*object store/i.test(String(e?.message)))return E('BLOB_UNSUPPORTED','Il browser richiede la memorizzazione binaria compatibile.');if(name==='QuotaExceededError')return E('QUOTA','Spazio del dispositivo esaurito. Elimina allegati non necessari.');if(name==='SecurityError'||name==='InvalidStateError'||name==='NotSupportedError')return E('STORAGE_UNAVAILABLE','Archivio locale non disponibile su questo browser.');return E('STORAGE_ERROR','Operazione locale non riuscita. Riprova senza cambiare account.')}
function open(){return new Promise((resolve,reject)=>{if(!globalThis.indexedDB){reject(E('STORAGE_UNAVAILABLE','Archivio locale non disponibile.'));return}let r,settled=false;try{r=indexedDB.open(DB,1)}catch(e){reject(translate(e));return}
 r.onupgradeneeded=()=>{const db=r.result;if(!db.objectStoreNames.contains(STORE)){const s=db.createObjectStore(STORE,{keyPath:'id'});s.createIndex('scope','scope',{unique:false});s.createIndex('scopeTrip',['scope','tripId'],{unique:false});s.createIndex('scopeTripBooking',['scope','tripId','bookingId'],{unique:false})}};
 r.onerror=()=>{if(!settled){settled=true;reject(translate(r.error))}};r.onblocked=()=>{if(!settled){settled=true;reject(E('STORAGE_BLOCKED','Archivio occupato: chiudi le altre schede e riprova.'))}};
 r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>db.close();if(settled){db.close();return}settled=true;resolve(db)}
})}
async function sniff(blob){const b=new Uint8Array(await blob.slice(0,16).arrayBuffer());if(b.length>=5&&b[0]===37&&b[1]===80&&b[2]===68&&b[3]===70&&b[4]===45)return'application/pdf';if(b.length>=4&&b[0]===255&&b[1]===216&&b[2]===255)return'image/jpeg';if(b.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v))return'image/png';throw E('UNSUPPORTED','Formato non supportato: scegli PDF, JPEG o PNG.') }
function create({identity,maxFileBytes=12*1024*1024,maxScopeBytes=60*1024*1024}={}){
 if(typeof identity!=='function'||!Number.isSafeInteger(maxFileBytes)||!Number.isSafeInteger(maxScopeBytes)||maxFileBytes<1||maxScopeBytes<maxFileBytes||maxFileBytes>12*1024*1024||maxScopeBytes>60*1024*1024)throw E('CONFIG','Configurazione archivio non valida.');
 function scope(){let u;try{u=identity()}catch{throw privateScope()}if(u===null)return 'device:guest';if(typeof u!=='string'||!u||u.length>128||/[\u0000-\u001f]/.test(u))throw E('IDENTITY_UNAVAILABLE','Attendi la verifica del profilo o accedi come ospite.');return 'account:'+u}
 function check(s){if(scope()!==s)throw privateScope()}
 async function transact(s,mode,body){check(s);const db=await open();try{check(s);return await new Promise((resolve,reject)=>{let tx,aborted=null,out;try{tx=db.transaction(STORE,mode)}catch(e){reject(translate(e));return}
 const abort=e=>{aborted=e;try{tx.abort()}catch{}};
 const guard=fn=>event=>{try{check(s);fn(event)}catch(e){abort(e)}};
 tx.onabort=()=>reject(aborted||translate(tx.error));tx.onerror=event=>{if(!aborted)aborted=translate(event.target?.error||tx.error)};tx.oncomplete=()=>{try{if(aborted)throw aborted;check(s);resolve(out)}catch(e){reject(e)}};
 try{check(s);body(tx.objectStore(STORE),guard,x=>{out=x},abort)}catch(e){abort(e)}
 })}finally{db.close()}}
 async function put({tripId,bookingId,blob,name,mime}={}){const s=scope();tripId=asId(tripId,'Viaggio');bookingId=asId(bookingId,'Prenotazione');if(!(blob instanceof Blob)||blob.size<1)throw E('BAD_FILE','File non valido.');if(blob.size>maxFileBytes)throw E('FILE_TOO_LARGE','Il file supera il limite consentito.');
 let actual;try{actual=await sniff(blob)}catch(e){throw translate(e)}check(s);
 for(const t of [mime,blob.type])if(t&&t.toLowerCase()!=='application/octet-stream'&&t.toLowerCase()!==actual)throw E('MIME_MISMATCH','Tipo file non coerente con il contenuto.');
 const record={id:uuid(),scope:s,tripId,bookingId,blob:blob.slice(0,blob.size,actual),name:cleanName(name,actual),mime:actual,size:blob.size,createdAt:new Date().toISOString()};
 const write=record=>transact(s,'readwrite',(store,guard,set,abort)=>{let total=0;const r=store.index('scope').openCursor(IDBKeyRange.only(s));r.onsuccess=guard(()=>{const c=r.result;if(c){total+=Number(c.value.size)||0;c.continue();return}if(total+record.size>maxScopeBytes){abort(E('SCOPE_QUOTA','Limite allegati del profilo raggiunto. Elimina un file e riprova.'));return}const w=store.add(record);w.onsuccess=guard(()=>set(meta(record)))})});try{return await write(record)}catch(e){if(e.code!=='BLOB_UNSUPPORTED')throw e;check(s);let bytes;try{bytes=await blob.arrayBuffer()}catch(x){throw translate(x)}check(s);const fallback={...record,bytes};delete fallback.blob;return write(fallback)}}
 async function list({tripId,bookingId}={}){const s=scope();tripId=asId(tripId,'Viaggio');if(bookingId!==undefined)bookingId=asId(bookingId,'Prenotazione');
 return transact(s,'readonly',(store,guard,set)=>{const a=[],r=bookingId===undefined?store.index('scopeTrip').openCursor(IDBKeyRange.only([s,tripId])):store.index('scopeTripBooking').openCursor(IDBKeyRange.only([s,tripId,bookingId]));r.onsuccess=guard(()=>{const c=r.result;if(c){if(c.value.scope===s&&c.value.tripId===tripId&&(bookingId===undefined||c.value.bookingId===bookingId))a.push(meta(c.value));c.continue()}else set(a.sort((x,y)=>x.createdAt.localeCompare(y.createdAt)||x.id.localeCompare(y.id)))})})}
 async function get(id,{tripId,bookingId}={}){const s=scope();id=asId(id,'Allegato');tripId=asId(tripId,'Viaggio');bookingId=asId(bookingId,'Prenotazione');return transact(s,'readonly',(store,guard,set,abort)=>{const r=store.get(id);r.onsuccess=guard(()=>{const x=r.result;if(!x||x.scope!==s||x.tripId!==tripId||x.bookingId!==bookingId){abort(fail());return}if(x.blob instanceof Blob)set(x.blob);else if(x.bytes instanceof ArrayBuffer&&x.bytes.byteLength===x.size)set(new Blob([x.bytes],{type:x.mime}));else abort(fail())})})}
 async function remove(id,{tripId,bookingId}={}){const s=scope();id=asId(id,'Allegato');tripId=asId(tripId,'Viaggio');bookingId=asId(bookingId,'Prenotazione');return transact(s,'readwrite',(store,guard,set,abort)=>{const r=store.get(id);r.onsuccess=guard(()=>{const x=r.result;if(!x||x.scope!==s||x.tripId!==tripId||x.bookingId!==bookingId){abort(fail());return}const w=store.delete(id);w.onsuccess=guard(()=>set(true))})})}
 async function removeTrip(tripId){const s=scope();tripId=asId(tripId,'Viaggio');return transact(s,'readwrite',(store,guard,set)=>{let n=0;const r=store.index('scopeTrip').openCursor(IDBKeyRange.only([s,tripId]));r.onsuccess=guard(()=>{const c=r.result;if(!c){set(n);return}if(c.value.scope!==s||c.value.tripId!==tripId)throw privateScope();const w=c.delete();w.onsuccess=guard(()=>{n++;c.continue()})})})}
 return {put,list,get,remove,removeTrip};
}
return {create};
});
