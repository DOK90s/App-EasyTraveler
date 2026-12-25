/* Local deterministic itinerary ideas from user-selected, previously retrieved public Wikipedia results. */
(function(root,factory){if(typeof module==='object')module.exports=factory();else root.ETPlanner=factory()})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const DAY=86400000,MAX_DAYS=14,MAX_RESULTS=15,MAX_ROWS=168;
const paceCaps={tranquillo:1,medio:2,intenso:3};
function modePolicy(mode){const policies={
 'Da sola/o':{label:'Da sola/o',defaultPace:'medio',advice:['Puoi scegliere un ritmo flessibile e lasciare spazio alle pause.','Verifica i collegamenti di ritorno e condividi il programma con una persona di fiducia se ti fa comodo; non è una valutazione di sicurezza.']},
 Coppia:{label:'Coppia',defaultPace:'medio',advice:['Scegli interessi condivisi; aggiungi Romantico solo se vi piace.','Lascia tempo libero per un’esperienza o una pausa scelta insieme.']},
 Amici:{label:'Amici / gruppo',defaultPace:'medio',advice:['Proponi alternative e concorda i luoghi insieme prima di fissare gli orari.','Lascia un punto di ritrovo e tempo per eventuali interessi diversi; nessun costo condiviso viene registrato automaticamente.']},
 Famiglia:{label:'Famiglia',defaultPace:'tranquillo',advice:['Lascia più pause e valuta tempi, accessibilità e interessi di tutte le persone.','Controlla direttamente eventuali limiti di età o requisiti delle attività; non assumiamo età o necessità specifiche.']}
};return policies[mode]||policies['Da sola/o']}
const groups={arte:/\b(museo|musei|galleria|pinacoteca|teatro|arte|basilica|duomo|cattedrale|palazzo|gallery|museum|art)\b/,natura:/\b(parco|giardino|giardini|bosco|monte|lago|fiume|riserva|orto|park|garden|forest|river)\b/,storia:/\b(castello|fortezza|torre|mura|arco|rovine|palazzo|chiesa|basilica|cattedrale|duomo|museo|archivio|castle|tower|historic)\b/,gastronomia:/\b(mercato|mercati|market|mercado|pescheria|cantina)\b/,romantico:/\b(giardino|giardini|piazza|ponte|belvedere|lungomare|park|garden|bridge|viewpoint)\b/,passeggiate:/\b(parco|giardino|giardini|piazza|ponte|viale|lungomare|lungarno|park|garden|square|bridge)\b/,relax:/\b(parco|giardino|giardini|belvedere|lago|terme|park|garden|spa)\b/};
const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
const publicText=(x,max)=>typeof x==='string'&&x.trim().length>0&&x.length<=max&&!/[<>\u0000-\u001f]/.test(x);
function validDate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s}
const err=s=>{throw Error(s)};
function stops(trip){if(Array.isArray(trip.legs))return trip.legs;if(!trip.destination)return [];return [{id:trip.id,city:trip.destination,start:trip.start||'',end:trip.end||(trip.routeType==='oneway'?trip.start||'':''),departureDate:'',departureTime:'',arrivalDate:'',arrivalTime:''}]}
function signature(trip){return JSON.stringify({id:trip.id,mode:trip.mode||'',routeType:trip.routeType||'',stops:stops(trip).map(s=>[s.id,s.city,s.start,s.end,s.arrivalDate,s.arrivalTime,s.departureDate,s.departureTime]),activities:(trip.activities||[]).map(a=>[a.legId||'',a.title,a.location,a.date,a.time,a.fixed])})}
function matchesCity(city,label){if(!publicText(city,160)||!publicText(label,160))return false;return norm(city)===norm(label)||norm(city.split(',')[0])===norm(label.split(',')[0])}
function days(s,limit){if(!validDate(s.start)||!validDate(s.end)||s.start>s.end)return [''];const a=[];for(let t=Date.parse(s.start+'T00:00:00Z'),end=Date.parse(s.end+'T00:00:00Z');t<=end&&a.length<limit;t+=DAY)a.push(new Date(t).toISOString().slice(0,10));return a}
function activityStop(trip,a){return Array.isArray(trip.legs)?a.legId:trip.id}
function build({trip,selectedStopIds,caches,interests=[],pace=undefined,maxDaysPerStop=7,now=Date.now()}){
 const policy=modePolicy(trip?.mode);pace=pace??policy.defaultPace;
 if(!trip||typeof trip.id!=='string'||!Array.isArray(trip.activities)||!Array.isArray(selectedStopIds)||!selectedStopIds.length||selectedStopIds.length>30||!caches||typeof caches!=='object'||!paceCaps[pace]||!Number.isInteger(maxDaysPerStop)||maxDaysPerStop<1||maxDaysPerStop>MAX_DAYS||!Array.isArray(interests)||interests.length>4||new Set(interests).size!==interests.length||interests.some(k=>!Object.prototype.hasOwnProperty.call(groups,k)))err('PARAMETRI_NON_VALIDI');
 const all=stops(trip),ids=new Set(selectedStopIds);if(ids.size!==selectedStopIds.length||[...ids].some(id=>!all.some(s=>s.id===id)))err('TAPPA_NON_VALIDA');
 const used=new Set,rows=[],warnings=[],countByDate=new Map;
 const globalTitle=new Map;
 for(const a of trip.activities){if(validDate(a.date))countByDate.set(a.date,(countByDate.get(a.date)||0)+1);const id=activityStop(trip,a);if(!globalTitle.has(id))globalTitle.set(id,new Set);globalTitle.get(id).add(norm(a.title));globalTitle.get(id).add(norm(a.location))}
 const transfers=new Set;for(let i=0;i<all.length;i++){const s=all[i],next=all[i+1];for(const d of [s.arrivalDate,s.departureDate,next?.departureDate])if(validDate(d))transfers.add(d);if(next?.start&&s.end===next.start)transfers.add(s.end)}
 const datesSeen=new Map; // ensures shared date capacity across stops
 for(const s of all.filter(s=>ids.has(s.id))){
  const cached=caches[Array.isArray(trip.legs)?trip.id+':'+s.id:trip.id]||(Array.isArray(trip.legs)&&s.id===trip.id?caches[trip.id]:null);
  if(!cached||!Array.isArray(cached.items)||!Number.isFinite(cached.fetchedAt)||cached.fetchedAt<0||cached.fetchedAt>now+5*60000){warnings.push({stopId:s.id,city:s.city,code:'NO_RESULTS',message:'Cerca prima luoghi pubblici per questa tappa.'});continue}
  if(!matchesCity(s.city,cached.label)){warnings.push({stopId:s.id,city:s.city,code:'CITY_MISMATCH',message:'I risultati salvati si riferiscono a un nome di città diverso; ripeti la ricerca per la tappa.'});continue}
  if(now-cached.fetchedAt>7*DAY)warnings.push({stopId:s.id,city:s.city,code:'STALE',message:'Risultati consultati più di sette giorni fa; utilizzabili come idee, da verificare.'});
  const localSeen=new Set,existing=globalTitle.get(s.id)||new Set;
  const candidates=cached.items.slice(0,MAX_RESULTS).filter(x=>x&&Number.isSafeInteger(x.pageid)&&x.pageid>0&&publicText(x.title,180)&&Number.isFinite(x.dist)&&x.dist>=0&&x.dist<=10000&&!existing.has(norm(x.title))).map(x=>{const hits=interests.filter(k=>groups[k].test(norm(x.title)));return {pageid:x.pageid,title:x.title.trim(),dist:Math.round(x.dist),hits}}).sort((a,b)=>b.hits.length-a.hits.length||a.dist-b.dist||a.pageid-b.pageid).filter(x=>{const k=norm(x.title);if(localSeen.has(k)||used.has(x.pageid))return false;localSeen.add(k);return true});
  if(!candidates.length){warnings.push({stopId:s.id,city:s.city,code:'NO_NEW_PLACES',message:'Nessun nuovo luogo utilizzabile nei risultati salvati.'});continue}
  const dateList=days(s,maxDaysPerStop);if(!dateList[0])warnings.push({stopId:s.id,city:s.city,code:'NO_DATES',message:'Date della tappa incomplete: idee senza giorno e senza orario.'});else if((Date.parse(s.end+'T00:00:00Z')-Date.parse(s.start+'T00:00:00Z'))/DAY+1>maxDaysPerStop)warnings.push({stopId:s.id,city:s.city,code:'DATE_LIMIT',message:'La proposta riguarda solo i primi '+maxDaysPerStop+' giorni della tappa.'});
  let cursor=0;
  for(const date of dateList){
   const cap=date&&transfers.has(date)?1:paceCaps[pace],already=date?countByDate.get(date)||0:0,planned=date?datesSeen.get(date)||0:0,free=Math.max(0,cap-already-planned);
   if(!free)continue;
   for(let j=0;j<free&&cursor<candidates.length&&rows.length<Math.min(MAX_ROWS,Math.max(0,1000-trip.activities.length));j++){
    const c=candidates[cursor++];if(used.has(c.pageid))continue;used.add(c.pageid);
    const daySlot=already+planned+j;
    rows.push({id:s.id+':'+c.pageid+':'+(date||'undated'),stopId:s.id,city:s.city,date,title:c.title,pageid:c.pageid,dist:c.dist,reason:c.hits.length?'Parole nel nome compatibili con: '+c.hits.join(', '):'Vicino al centro cittadino (distanza in linea d’aria)',sourceLabel:cached.label,fetchedAt:cached.fetchedAt,approxSlot:date?(transfers.has(date)?'Giorno di trasferimento: verifica il tempo disponibile':daySlot===0?'Mattina indicativa':daySlot===1?'Pomeriggio indicativo':'Terza idea: da collocare'):'Senza giorno',sourceUrl:'https://it.wikipedia.org/?curid='+c.pageid});
    if(date)datesSeen.set(date,(datesSeen.get(date)||0)+1);
   }
  }
  if(!rows.some(x=>x.stopId===s.id))warnings.push({stopId:s.id,city:s.city,code:'NO_SPACE',message:'Le attività esistenti occupano la capacità indicativa delle date: nessuna aggiunta proposta.'});
 }
 return {tripId:trip.id,base:signature(trip),rows,warnings,source:'Wikipedia GeoSearch (CC BY-SA), città GeoNames/Open-Meteo',pace,mode:policy.label,modeAdvice:policy.advice,disclaimer:'Idee ricavate dai nomi e dalla distanza al centro del luogo: non sono itinerari stradali, classificazioni certe, orari reali, disponibilità o costi verificati.'};
}
function apply(trip,proposal,approvals){
 if(!trip||!proposal||proposal.tripId!==trip.id||proposal.base!==signature(trip))err('PROPOSTA_NON_AGGIORNATA');
 if(!Array.isArray(proposal.rows)||proposal.rows.length>MAX_ROWS||!Array.isArray(approvals)||!approvals.length||approvals.some(x=>!x||typeof x.id!=='string'||!validDate(x.date)||typeof x.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(x.time))||new Set(approvals.map(x=>x.id)).size!==approvals.length)err('ORA_E_DATA_DA_CONFERMARE');
 const all=stops(trip),approved=new Map(approvals.map(x=>[x.id,x]));if([...approved.keys()].some(id=>!proposal.rows.some(r=>r.id===id)))err('SELEZIONE_NON_VALIDA');
 if(trip.activities.length+approvals.length>1000)err('TROPPE_ATTIVITA');
 const result=JSON.parse(JSON.stringify(trip)),seen=new Set(result.activities.map(a=>activityStop(trip,a)+':'+norm(a.title))),slots=new Set(result.activities.filter(a=>validDate(a.date)&&typeof a.time==='string').map(a=>a.date+':'+a.time));
 for(const row of proposal.rows.filter(r=>approved.has(r.id))){
  const stop=all.find(s=>s.id===row.stopId),chosen=approved.get(row.id);if(!stop||row.city!==stop.city||!publicText(row.title,180)||!Number.isSafeInteger(row.pageid)||row.pageid<=0||row.id!==stop.id+':'+row.pageid+':'+(row.date||'undated')||row.sourceUrl!=='https://it.wikipedia.org/?curid='+row.pageid||!matchesCity(stop.city,row.sourceLabel)||stop.start&&chosen.date<stop.start||stop.end&&chosen.date>stop.end)err('IDEA_NON_VALIDA');
  const k=stop.id+':'+norm(row.title),slot=chosen.date+':'+chosen.time;if(seen.has(k))err('IDEA_DUPLICATA');if(slots.has(slot))err('ORARIO_GIA_OCCUPATO');seen.add(k);slots.add(slot);
  result.activities.push({title:row.title,date:chosen.date,time:chosen.time,location:row.title+', '+stop.city,fixed:false,...(Array.isArray(trip.legs)?{legId:stop.id}:{})});
 }
 return result;
}
return Object.freeze({build,apply,matchesCity,signature,modePolicy});
});
