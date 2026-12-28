(function(root,factory){if(typeof module==='object')module.exports=factory(require('./weather'));else root.ETPlaces=factory(root.ETWeather)})(this,function(W){
'use strict';
function create(fetcher=globalThis.fetch.bind(globalThis),clock=()=>Date.now()){
 const geocoder=W.create(fetcher,clock);let last=0;
 return {search:city=>geocoder.search(city),async near(place){if(!W.validCoord(place))throw Error('Località non valida.');if(last&&clock()-last<5000)throw Error('Attendi qualche secondo prima di riprovare.');last=clock();
 const url=new URL('https://it.wikipedia.org/w/api.php');for(const [k,v] of Object.entries({action:'query',list:'geosearch',gscoord:place.lat.toFixed(4)+'|'+place.lon.toFixed(4),gsradius:'10000',gslimit:'15',format:'json',origin:'*'}))url.searchParams.set(k,v);
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000);try{const r=await fetcher(url.href,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:ctrl.signal});if(!r.ok)throw Object.assign(Error('Ricerca luoghi non disponibile ('+r.status+').'),{status:r.status});const x=await r.json();if(x.error||!Array.isArray(x.query?.geosearch))throw Error('Risposta luoghi non valida.');return {label:String(place.label||'Città').slice(0,160),fetchedAt:clock(),items:x.query.geosearch.filter(y=>Number.isSafeInteger(y.pageid)&&y.pageid>0&&typeof y.title==='string'&&Number.isFinite(y.dist)&&y.dist>=0).slice(0,15).map(y=>({pageid:y.pageid,title:y.title.slice(0,180),dist:y.dist}))}}finally{clearTimeout(timer)}}};
}
return {create};
});
