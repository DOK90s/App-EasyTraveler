import './ocr-parser.js';
import {assetNames} from './ocr-assets.mjs';
/* Local-only extraction with explicit action, bounded workers and no document persistence. */
const base=new URL('./',import.meta.url),vendor=new URL('ocr-vendor/',base),cacheName='easytraveler-ocr-local-v1';
const MAX_BYTES=12*1024*1024,MAX_PAGES=6,MAX_INPUT_PIXELS=24_000_000,MAX_RENDER_PIXELS=3_000_000,MAX_TEXT=100_000;
const own=p=>new URL(p,base).href;
let busy=false;
const err=(code,message)=>Object.assign(new Error(message),{code});
const check=s=>{if(s?.aborted)throw err('CANCELLED','Lettura annullata.')};
const bounded=(p,ms,signal,onCancel=()=>{})=>new Promise((resolve,reject)=>{
 let done=false;const finish=(f,v)=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',cancel);f(v)};
 const cancel=()=>{try{onCancel()}catch{}finish(reject,err('CANCELLED','Lettura annullata.'))};
 const timer=setTimeout(()=>{try{onCancel()}catch{}finish(reject,err('TIMEOUT','Lettura troppo lunga. Riprova con una pagina o foto più nitida.'))},ms);
 signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();Promise.resolve(p).then(v=>finish(resolve,v),e=>finish(reject,e));
});
function dims(b){if(b.length>=24&&b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71&&b[12]===73&&b[13]===72&&b[14]===68&&b[15]===82){const v=new DataView(b.buffer,b.byteOffset,b.byteLength);return {type:'image/png',w:v.getUint32(16),h:v.getUint32(20)}}
 if(b[0]===255&&b[1]===216){for(let i=2;i+8<b.length;){if(b[i++]!==255)break;while(b[i]===255)i++;const m=b[i++];if(m===217||m===218)break;if(m===1||m>=208&&m<=215)continue;const n=(b[i]<<8)|b[i+1];if(n<2||i+n>b.length)break;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(m))return {type:'image/jpeg',w:(b[i+5]<<8)|b[i+6],h:(b[i+3]<<8)|b[i+4]};i+=n}}
 return null}
function pdfSignature(b){return b.length>5&&String.fromCharCode(...b.slice(0,5))==='%PDF-'}
function makeCanvas(w,h){const c=document.createElement('canvas'),s=Math.min(1,Math.sqrt(MAX_RENDER_PIXELS/(w*h)),2200/Math.max(w,h));c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));return c}
function disposeCanvas(c){if(c){c.width=1;c.height=1}}
async function imageCanvas(bytes,info,signal){const blob=new Blob([bytes],{type:info.type}),url=URL.createObjectURL(blob),im=new Image();try{im.src=url;await bounded(im.decode?im.decode():new Promise((r,j)=>{im.onload=r;im.onerror=j}),20000,signal,()=>{im.src=''});check(signal);const c=makeCanvas(im.naturalWidth,im.naturalHeight),ctx=c.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height);return c}finally{URL.revokeObjectURL(url);im.src=''}}
function textFromPDF(content){let lines=[],line='',prevY=null;for(const it of content.items||[]){if(typeof it.str!=='string')continue;const y=it.transform?.[5];if(prevY!=null&&Number.isFinite(y)&&Math.abs(y-prevY)>Math.max(3,Math.abs(it.height||0)*0.45)&&line.trim()){lines.push(line.trim());line=''}line+=(line&&!line.endsWith(' ')?' ':'')+it.str;prevY=y;if(it.hasEOL&&line.trim()){lines.push(line.trim());line='';prevY=null}}
 if(line.trim())lines.push(line.trim());return lines.join('\n').slice(0,MAX_TEXT)}
export async function offlineStatus(){if(!('caches'in globalThis))return {supported:false,ready:false};const c=await caches.open(cacheName);const files=await Promise.all(assetNames.map(x=>c.match(own(x))));return {supported:true,ready:files.every(Boolean),cached:files.filter(Boolean).length,total:files.length}}
export async function prepareOffline({onProgress=()=>{},signal}={}){if(!('caches'in globalThis))throw err('CACHE_UNAVAILABLE','Cache offline non disponibile su questo dispositivo.');if(busy)throw err('BUSY','Una lettura è già in corso.');busy=true;try{const c=await caches.open(cacheName);let done=0;for(const a of assetNames){check(signal);const u=own(a);if(new URL(u).origin!==location.origin)throw err('NONLOCAL','Risorsa non locale.');if(!await c.match(u)){const r=await fetch(u,{credentials:'same-origin',cache:'no-store',signal});if(!r.ok||r.type==='opaque'||new URL(r.url).origin!==location.origin)throw err('OFFLINE_ASSET','Risorsa OCR mancante. Riprova con Internet.');await c.put(u,r)}onProgress({phase:'prepare',loaded:++done,total:assetNames.length})}return offlineStatus()}finally{busy=false}}
export async function clearOffline(){if(busy)throw err('BUSY','Lettura in corso.');if('caches'in globalThis)await caches.delete(cacheName)}
export async function extract(file,{onProgress=()=>{},signal,forceOCR=false,maxPages=MAX_PAGES}={}){
 if(busy)throw err('BUSY','Una lettura è già in corso.');if(!(file instanceof Blob)||file.size<1||file.size>MAX_BYTES)throw err('FILE_SIZE','File non valido o troppo grande (massimo 12 MB).');check(signal);busy=true;
 let worker=null,task=null,doc=null,currentCanvas=null,abandoned=false,createPromise=null,creating=false;const pages=[],warnings=[];
 async function stopWorker(){const w=worker;worker=null;if(w)try{await w.terminate()}catch{}}
 async function ocr(canvas,page){check(signal);if(!worker){const T=(await import(own('ocr-vendor/tesseract/tesseract.esm.min.js'))).default;check(signal);creating=true;createPromise=T.createWorker(['ita','eng'],1,{workerPath:own('ocr-vendor/tesseract/worker.min.js'),corePath:own('ocr-vendor/core'),langPath:own('ocr-vendor/lang'),workerBlobURL:false,cacheMethod:'none',gzip:true,logger:m=>{try{onProgress({phase:'ocr',page,stage:m.status,progress:Number(m.progress)||0})}catch{}},errorHandler:()=>{}});createPromise.then(async w=>{if(abandoned){try{await w.terminate()}catch{}}creating=false;if(abandoned)busy=false},()=>{creating=false;if(abandoned)busy=false});
 worker=await bounded(createPromise,60000,signal,()=>{abandoned=true});check(signal)}
 const result=await bounded(worker.recognize(canvas),65000,signal,()=>{abandoned=true;stopWorker()});check(signal);return {page,text:String(result.data.text||'').slice(0,MAX_TEXT),source:'ocr',confidence:Number(result.data.confidence)||0}}
 try{
 const bytes=new Uint8Array(await file.arrayBuffer());check(signal);
 if(pdfSignature(bytes)){const pdf=await import(own('ocr-vendor/pdf/pdf.min.mjs'));check(signal);pdf.GlobalWorkerOptions.workerSrc=own('ocr-vendor/pdf/pdf.worker.min.mjs');
 task=pdf.getDocument({data:bytes,isEvalSupported:false,enableXfa:false,disableRange:true,disableStream:true,disableAutoFetch:true,cMapUrl:own('ocr-vendor/pdf/cmaps/'),cMapPacked:true,standardFontDataUrl:own('ocr-vendor/pdf/standard_fonts/'),maxImageSize:MAX_INPUT_PIXELS,canvasMaxAreaInBytes:MAX_RENDER_PIXELS*4,useSystemFonts:true,verbosity:0});
 try{doc=await bounded(task.promise,30000,signal,()=>{task?.destroy().catch(()=>{})})}catch(e){if(e?.name==='PasswordException')throw err('PDF_PASSWORD','PDF protetto: usa una copia sbloccata sul tuo dispositivo.');throw e}
 const count=Math.min(doc.numPages,MAX_PAGES,Number.isInteger(maxPages)&&maxPages>0?maxPages:MAX_PAGES);if(count<doc.numPages)warnings.push('Letto soltanto un massimo di '+count+' pagine; controlla le restanti manualmente.');
 for(let n=1;n<=count;n++){check(signal);onProgress({phase:'pdf',page:n,total:count});const pg=await bounded(doc.getPage(n),20000,signal);try{const content=await bounded(pg.getTextContent({includeMarkedContent:false}),20000,signal),text=textFromPDF(content);if(!forceOCR&&text.replace(/\s/g,'').length>=24){pages.push({page:n,text,source:'pdf-text',confidence:null})}else{const vp=pg.getViewport({scale:1.9});currentCanvas=makeCanvas(vp.width,vp.height);const scale=currentCanvas.width/vp.width,viewport=pg.getViewport({scale:1.9*scale}),ctx=currentCanvas.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,currentCanvas.width,currentCanvas.height);const render=pg.render({canvasContext:ctx,viewport,background:'white'});await bounded(render.promise,30000,signal,()=>render.cancel());pages.push(await ocr(currentCanvas,n));disposeCanvas(currentCanvas);currentCanvas=null}}finally{pg.cleanup()}}
 }else{const info=dims(bytes);if(!info)throw err('FILE_TYPE','Formato non supportato. Usa PDF, JPEG o PNG (HEIC: esporta una foto JPEG).');if(!info.w||!info.h||info.w*info.h>MAX_INPUT_PIXELS||Math.max(info.w,info.h)>12000)throw err('PIXELS','Foto troppo grande: riduci la risoluzione e riprova.');currentCanvas=await imageCanvas(bytes,info,signal);pages.push(await ocr(currentCanvas,1))}
 const parsed=globalThis.ETOCRParser.parse(pages);return {pages,fields:parsed.fields,warnings:[...warnings,...parsed.warnings],requiresReview:true,localOnly:true};
 }catch(e){if(e?.code)throw e;throw err('READ_FAILED','Non è stato possibile leggere il file localmente. Controlla formato, connessione per il primo caricamento o integrità.')}
 finally{abandoned=true;disposeCanvas(currentCanvas);await stopWorker();if(task)try{await task.destroy()}catch{};if(createPromise&&!worker){/* Late worker is terminated by its own continuation. */}
 if(!creating)busy=false}
}
export const limits={maxBytes:MAX_BYTES,maxPages:MAX_PAGES,maxInputPixels:MAX_INPUT_PIXELS,maxRenderPixels:MAX_RENDER_PIXELS};
