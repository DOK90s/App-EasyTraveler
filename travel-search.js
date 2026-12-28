// Small supervised text classifier. Only ranks public records, never generates facts.
(function(root){
'use strict';
const examples={
 cafe:'caffè cappuccino dolce dolci merenda tranquillo colazione tè torta pausa bar',
 restaurant:'cena cenare ristorante tradizionale tipico tipica locale scozzese pesce pasta seduti',
 fast_food:'veloce panino economico risparmiare economica spendere poco pizza asporto hamburger'
};
const tokens=s=>s.toLowerCase().match(/[\p{L}]+/gu)||[];
const training=Object.entries(examples).map(([label,s])=>[label,tokens(s)]);
const vocab=new Set(training.flatMap(x=>x[1]));
function classify(text){
 const words=tokens(text).filter(w=>vocab.has(w));
 if(!words.length)return '';
 const scores=training.map(([label,doc])=>[label,words.reduce((n,w)=>
  n+Math.log((1+doc.filter(t=>t===w).length)/(vocab.size+doc.length)),0)]).sort((a,b)=>b[1]-a[1]);
 return scores[0][0];
}
function coord(value){
 const a=String(value).trim().split(/\s*,\s*/);
 if(a.length!==2||a.some(v=>! /^-?\d+(\.\d+)?$/.test(v)))return null;
 const [lat,lon]=a.map(Number);
 return Math.abs(lat)<=90&&Math.abs(lon)<=180?{lat,lon}:null;
}
async function request(url){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),18000);
 try{
  const r=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
  if(!r.ok)throw Object.assign(Error('Servizio non disponibile'),{status:r.status});
  return await r.json();
 }finally{clearTimeout(timer)}
}
async function search(p){
 const center=p.lat.toFixed(4)+','+p.lon.toFixed(4);
 const query='[out:json][timeout:12];nwr["amenity"~"^(restaurant|cafe|fast_food)$"]["name"](around:900,'+center+');out center 285;nwr["aeroway"="aerodrome"]["name"](around:35000,'+center+');out center 15;';
 const res=await request('https://overpass-api.de/api/interpreter?data='+encodeURIComponent(query));
 if(res.remark||!Array.isArray(res.elements))throw Error('Dati incompleti');
 const items=[];
 for(const x of res.elements){
  const t=x.tags||{},c=x.center||x;
  if(!['node','way','relation'].includes(x.type)||!Number.isSafeInteger(x.id)||!t.name||!ETWeather.validCoord(c))continue;
  items.push({name:String(t.name).slice(0,140),kind:t.aeroway==='aerodrome'?'airport':t.amenity,hours:String(t.opening_hours||'').slice(0,240),
   cuisine:String(t.cuisine||'').slice(0,80),lat:c.lat,lon:c.lon,ref:x.type+'/'+x.id});
 }
 if(!items.some(x=>x.kind!=='airport'))throw Error('Nessun risultato');
 return {items,center:p,label:p.label,time:Date.now(),sourceTime:res.osm3s?.timestamp_osm_base};
}
async function route(points){
 const coords=points.map(p=>p.lon.toFixed(5)+','+p.lat.toFixed(5)).join(';');
 const res=await request('https://router.project-osrm.org/route/v1/driving/'+coords+'?overview=simplified&geometries=geojson&steps=false');
 const r=res.routes?.[0],line=r?.geometry?.coordinates;
 if(res.code!=='Ok'||!Array.isArray(line)||line.length<2||line.length>10000||!Number.isFinite(r.distance)||!Number.isFinite(r.duration)||
  !line.every(([lon,lat])=>ETWeather.validCoord({lon,lat})))throw Error('Percorso mancante');
 return {line,km:(r.distance/1000).toFixed(1),minutes:Math.ceil(r.duration/60),time:Date.now()};
}
function chart(points,line=[]){
 if(points.length<2)return '';
 const cos=Math.max(.01,Math.cos(points[0].lat*Math.PI/180));
 const xy=([lon,lat])=>[lon*cos,-lat];
 const all=[...points.map(p=>[p.lon,p.lat]),...line].map(xy);
 const xs=all.map(a=>a[0]),ys=all.map(a=>a[1]);
 const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
 const scale=Math.min(270/(w||.00001),165/(h||.00001));
 const pixels=all.map(([a,b])=>[150+(a-x-w/2)*scale,105+(b-y-h/2)*scale]);
 const path=line.length?pixels.slice(points.length):pixels;
 return `<svg viewBox="0 0 300 210" role="img" aria-label="Coordinate delle tappe, nord in alto" style="background:#e2eee8;width:100%;border-radius:14px">
 <path d="M75 0V210M150 0V210M225 0V210M0 70H300M0 140H300" stroke="#c7dbd0"/>
 <text x="10" y="18" font-size="12" fill="#164c40">↑ N</text>
 <polyline fill="none" stroke="#247467" stroke-width="3" stroke-dasharray="${line.length?'none':'5 5'}" points="${path.join(' ')}"/>
 ${points.map((p,i)=>`<g transform="translate(${pixels[i]})"><circle r="11" fill="#164c40"/><text y="4" fill="white" text-anchor="middle" font-size="12">${p.n}</text></g>`).join('')}</svg>`;
}
const api={classify,coord,search,route,chart};
if(typeof module==='object')module.exports=api;else root.ETSearch=api;
})(globalThis);
