/* Explicit Firestore REST transaction adapter for future integration.
 * Dependency-injected base URL, bearer callback and fetch. No default project, no startup requests.
 * Only use against a local emulator until candidate rules are compiler/emulator-tested.
 */
(function(root,factory){if(typeof module==='object')module.exports=factory();else root.ETCollabRest=factory()})(this,function(){
'use strict';
const safePath=p=>typeof p==='string'&&p.split('/').every(x=>x&&x!=='.'&&x!=='..'&&!x.includes('?')&&!x.includes('#'));
function val(v){if(v===null)return {nullValue:null};if(typeof v==='boolean')return {booleanValue:v};if(typeof v==='number'&&Number.isSafeInteger(v))return {integerValue:String(v)};if(typeof v==='string')return {stringValue:v};if(v instanceof Date)return {timestampValue:v.toISOString()};if(Array.isArray(v))return {arrayValue:{values:v.map(val)}};if(v&&typeof v==='object')return {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,val(x)]))}};throw Error('UNSUPPORTED_VALUE')}
function unwrap(v){if('nullValue'in v)return null;if('booleanValue'in v)return v.booleanValue;if('integerValue'in v)return Number(v.integerValue);if('stringValue'in v)return v.stringValue;if('timestampValue'in v)return v.timestampValue;if('arrayValue'in v)return (v.arrayValue.values||[]).map(unwrap);if('mapValue'in v)return Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,x])=>[k,unwrap(x)]));throw Error('UNSUPPORTED_VALUE')}
function create({base,token,transport,allowNonLocal=false,optimisticBatch=false}){
 const url=new URL(base);if(!allowNonLocal&&!['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw Error('NON_LOCAL_DISABLED');if(!/\/v1\/projects\/[^/]+\/databases\/\(default\)\/?$/.test(url.pathname))throw Error('INVALID_BASE');
 const origin=base.replace(/\/$/,'');const name=url.pathname.replace(/^\/v1\//,'').replace(/\/$/,'')+'/documents/';
 const fetcher=transport||fetch.bind(globalThis);
 async function req(suffix,method,body){const bearer=await token(),headers={'Content-Type':'application/json'};if(bearer)headers.Authorization='Bearer '+bearer;
  const r=await fetcher(origin+suffix,{method,headers,cache:'no-store',body:body===undefined?undefined:JSON.stringify(body)});const j=await r.json();if(!r.ok){const e=new Error(j.error?.status||'FAILED');e.status=r.status;throw e}return j}
 const doc=p=>{if(!safePath(p))throw Error('INVALID_PATH');return '/documents/'+p.split('/').map(encodeURIComponent).join('/')};
 function write(op,p,v){doc(p);if(op==='delete')return {delete:name+p,currentDocument:{exists:true}};
  const fields={},transforms=[],mask=[];for(const [k,x] of Object.entries(v)){if(!/^[A-Za-z][A-Za-z0-9_]*$/.test(k))throw Error('INVALID_FIELD');if(x?.serverTimestamp===true&&Object.keys(x).length===1)transforms.push({fieldPath:k,setToServerValue:'REQUEST_TIME'});else{fields[k]=val(x);mask.push(k)}}
  const out={update:{name:name+p,fields},currentDocument:{exists:op==='update'}};if(op==='update')out.updateMask={fieldPaths:mask};if(transforms.length)out.updateTransforms=transforms;return out
 }
 async function read(p){try{const d=await req(doc(p),'GET');return Object.fromEntries(Object.entries(d.fields||{}).map(([k,v])=>[k,unwrap(v)]))}catch(e){if(e.status===404)return null;throw e}}
 async function list(p){const out=[];let page=null;do{const j=await req(doc(p)+'?pageSize=100'+(page?'&pageToken='+encodeURIComponent(page):''),'GET');for(const d of j.documents||[]){out.push({id:d.name.split('/').pop(),data:Object.fromEntries(Object.entries(d.fields||{}).map(([k,v])=>[k,unwrap(v)]))})}page=j.nextPageToken||null;if(out.length>5000)throw Error('LIST_LIMIT')}while(page);return out}
 return {get:read,list,async transaction(fn){for(let attempt=0;attempt<3;attempt++){if(optimisticBatch){try{const writes=[],versions=new Map(),tx={async get(p){if(writes.length)throw Error('READ_AFTER_WRITE');try{const d=await req(doc(p),'GET');versions.set(p,d.updateTime);return Object.fromEntries(Object.entries(d.fields||{}).map(([k,v])=>[k,unwrap(v)]))}catch(e){if(e.status===404){versions.set(p,null);return null}throw e}},create:(p,v)=>writes.push(write('create',p,v)),update:(p,v)=>{const w=write('update',p,v);if(versions.get(p))w.currentDocument={updateTime:versions.get(p)};writes.push(w)},delete:p=>{const w=write('delete',p);if(versions.get(p))w.currentDocument={updateTime:versions.get(p)};writes.push(w)}};const result=await fn(tx);if(writes.length)await req('/documents:commit','POST',{writes});return result}catch(e){if([409,412].includes(e.status)&&attempt<2)continue;throw e}}let tr;try{const start=await req('/documents:beginTransaction','POST',{options:{readWrite:{}}});tr=start.transaction;const writes=[],tx={async get(p){if(writes.length)throw Error('READ_AFTER_WRITE');try{const d=await req(doc(p)+'?transaction='+encodeURIComponent(tr),'GET');return Object.fromEntries(Object.entries(d.fields||{}).map(([k,v])=>[k,unwrap(v)]))}catch(e){if(e.status===404)return null;throw e}},create:(p,v)=>writes.push(write('create',p,v)),update:(p,v)=>writes.push(write('update',p,v)),delete:p=>writes.push(write('delete',p))};
   const result=await fn(tx);if(writes.length)await req('/documents:commit','POST',{writes,transaction:tr});else await req('/documents:rollback','POST',{transaction:tr});return result;
  }catch(e){if(tr)try{await req('/documents:rollback','POST',{transaction:tr})}catch{}if((e.status===409||e.message==='ABORTED')&&attempt<2)continue;throw e}}}};
}
return {create};
});
