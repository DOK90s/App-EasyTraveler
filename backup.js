/* EasyTraveler backup schema v5 — local-only, strict validation, non-destructive conflict resolution. */
(function(root){
  'use strict';
  const FORMAT='easytraveler-backup',VERSION=9,MAX_BYTES=2*1024*1024,MAX_TRIPS=100,MAX_ITEMS=1000,MAX_DELETED=5000;
  const ID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const modes=['Da sola/o','Coppia','Amici','Famiglia'],routes=['oneway','roundtrip','multileg'];
  const alerts=['Meteo','Trasporti','Prenotazioni','Budget','Sicurezza'];
  const clone=v=>JSON.parse(JSON.stringify(v));
  function id(){if(root.crypto.randomUUID)return root.crypto.randomUUID();const a=root.crypto.getRandomValues(new Uint8Array(16));a[6]=(a[6]&15)|64;a[8]=(a[8]&63)|128;const h=Array.from(a,x=>x.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20)}
  const isId=v=>typeof v==='string'&&ID_RE.test(v);
  function fresh(used){let n;do{n=id()}while(used.has(n));used.add(n);return n}
  function ensureIds(trips){const used=new Set;return trips.map(t=>{if(isId(t.id))t.id=t.id.toLowerCase();if(!isId(t.id)||used.has(t.id)){t.id=fresh(used)}else used.add(t.id);return t})}
  const error=(s)=>{throw new Error(s)};
  const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype;
  function checkKeys(o,allowed,label){if(!plain(o))error(label+': oggetto non valido.');for(const k of Object.keys(o))if(!allowed.includes(k))error(label+': campo non supportato.')}
  function rejectDanger(x,depth=0){if(depth>14)error('Struttura del file troppo complessa.');if(x&&typeof x==='object'){for(const k of Object.keys(x)){if(['__proto__','prototype','constructor'].includes(k))error('File bloccato: struttura non sicura.');rejectDanger(x[k],depth+1)}}}
  function text(v,max,label,empty=true){if(typeof v!=='string'||v.length>max||(!empty&&!v.trim()))error(label+': testo non valido.');return v}
  function boolean(v,label){if(typeof v!=='boolean')error(label+': valore non valido.');return v}
  function value(v,label){if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1e12)error(label+': importo non valido.');return v}
  function date(v,label){if(v==='')return '';if(typeof v!=='string'||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(v))error(label+': data non valida.');const d=new Date(v+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==v)error(label+': data non valida.');return v}
  function time(v,label){if(typeof v!=='string'||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(v))error(label+': ora non valida.');return v}
  function list(v,max,label,fn){if(!Array.isArray(v)||v.length>max)error(label+': elenco non valido.');return v.map(x=>fn(x))}
  function activity(o){
    if(o.duration!==undefined&&(!Number.isInteger(o.duration)||o.duration<1||o.duration>1440))error('Durata non valida.');
    if(o.kind!==undefined&&!['Attività','Trasferimento'].includes(o.kind))error('Tipo attività non valido.');
    checkKeys(o,['duration','kind','notes','title','time','fixed','date','location','legId'],'Attività');return {
    ...(o.duration!==undefined?{duration:o.duration}:{}),
    ...(o.kind!==undefined?{kind:o.kind}:{}),
    ...(o.notes!==undefined?{notes:text(o.notes,2000,'Note')}:{}),title:text(o.title,10000,'Attività',false),time:time(o.time,'Attività'),fixed:boolean(o.fixed,'Attività'),date:date(o.date??'','Attività'),location:text(o.location??'',10000,'Luogo'),...(o.legId!==undefined?{legId:o.legId}:{})}}
  const cats=['transportLodging','activityFood','uncategorized'];
  function expenseId(tripId,i){const src=String(tripId).toLowerCase()+':expense:'+i;let out='';for(let j=0;j<4;j++){let h=2166136261^Math.imul(j+1,2654435761);for(let k=0;k<src.length;k++)h=Math.imul(h^src.charCodeAt(k),16777619);out+=(h>>>0).toString(16).padStart(8,'0')}return out.slice(0,8)+'-'+out.slice(8,12)+'-4'+out.slice(13,16)+'-8'+out.slice(17,20)+'-'+out.slice(20)}
  function expense(o,tripId,i){checkKeys(o,['id','title','amount','payer','category','currency','eurEquivalent','bookingId','kind'],'Spesa');const idValue=o.id??expenseId(tripId,i),category=o.category??'uncategorized',currency=o.currency??'EUR',kind=o.kind??'expense',bookingId=o.bookingId??null;if(!isId(idValue)||!cats.includes(category)||!/^[A-Z]{3}$/.test(currency)||!['expense','refund'].includes(kind)||bookingId!==null&&!isId(bookingId))error('Spesa non valida.');return {id:idValue,title:text(o.title,10000,'Spesa',false),amount:value(o.amount,'Spesa'),payer:text(o.payer,10000,'Persona',false),category,currency,eurEquivalent:o.eurEquivalent==null?null:value(o.eurEquivalent,'Cambio confermato'),bookingId,kind}}
  function expenses(t){const a=list(t.expenses,MAX_ITEMS,'Spese',x=>x).map((x,i)=>expense(x,t.id,i));if(new Set(a.map(e=>e.id)).size!==a.length)error('Spese duplicate.');return a}
  function allocation(o){if(o===undefined)return {transportLodging:null,activityFood:null};checkKeys(o,['transportLodging','activityFood'],'Ripartizione');return Object.fromEntries(['transportLodging','activityFood'].map(k=>[k,o[k]==null?null:value(o[k],'Ripartizione')]))}
  function task(o){checkKeys(o,['title','who','done'],'Checklist');return {title:text(o.title,10000,'Checklist',false),who:text(o.who,10000,'Assegnazione',false),done:boolean(o.done,'Checklist')}}
  function memory(v,depth=0){if(depth>5)error('Ricordi: struttura troppo annidata.');if(v===null||typeof v==='boolean')return v;if(typeof v==='number'&&Number.isFinite(v))return v;if(typeof v==='string')return text(v,50000,'Ricordo');
    if(Array.isArray(v))return list(v,100,'Ricordi',x=>memory(x,depth+1));if(!plain(v))error('Ricordo non valido.');const keys=Object.keys(v);if(keys.length>40)error('Ricordo troppo complesso.');const out={};for(const k of keys){text(k,120,'Ricordo');if(['__proto__','prototype','constructor'].includes(k))error('Ricordo non sicuro.');out[k]=memory(v[k],depth+1)}return out}
  function canonicalTrip(t){
    checkKeys(t,['id','trip','destination','budget','expenses','activities','tasks','memories','alerts','notes','dark','mode','start','end','participants','legs','activeLegId','routeType','savedReturnDate','budgetAllocation','party','bookings','transportComparisons'],'Viaggio');
    if(!isId(t.id))error('Identificatore del viaggio non valido.');
    if(!modes.includes(t.mode))error('Tipo di viaggio non valido.');
    checkKeys(t.alerts,alerts,'Avvisi');const opts={};for(const k of alerts)opts[k]=boolean(t.alerts[k],'Avvisi');
    const start=date(t.start,'Partenza'),end=date(t.end,'Ritorno');if(start&&end&&end<start)error('Il ritorno precede la partenza.');
    const legs=t.legs===undefined?null:ETLegs.validate(t.legs);const routeType=t.routeType??(legs?'multileg':end?'roundtrip':'oneway'),savedReturnDate=date(t.savedReturnDate??'','Ritorno conservato');if(!routes.includes(routeType)||legs&&routeType!=='multileg'||routeType==='oneway'&&end)error('Tipo percorso incoerente.');const ids=legs?new Set(legs.map(x=>x.id)):new Set; if(legs&&(!ids.has(t.activeLegId)||t.destination!==ETLegs.summary(legs).destination||start!==ETLegs.summary(legs).start||end!==ETLegs.summary(legs).end))error('Itinerario incoerente.');if(!legs&&t.activeLegId!==undefined)error('Tappa attiva senza itinerario.');const party=ETParty.configure(t),bookings=list(t.bookings??[],1000,'Prenotazioni',ETLegs.booking),allBookings=[...bookings,...(legs||[]).flatMap(s=>s.bookings)];if(new Set(allBookings.map(b=>b.id)).size!==allBookings.length)error('Prenotazioni duplicate.');if(allBookings.some(b=>b.participantIds?.some(x=>!party.people.some(p=>p.id===x))))error('Partecipante prenotazione non valido.');const activities=list(t.activities,MAX_ITEMS,'Attività',activity);if(activities.some(a=>legs?!ids.has(a.legId):a.legId!==undefined))error('Attività associata a una tappa non valida.');return {id:t.id.toLowerCase(),trip:text(t.trip,120,'Nome viaggio',false),destination:text(t.destination,160,'Destinazione'),budget:value(t.budget,'Budget'),party,bookings,transportComparisons:ETTransportRecords.validate(t.transportComparisons??[]),budgetAllocation:allocation(t.budgetAllocation),expenses:expenses(t),activities,tasks:list(t.tasks,MAX_ITEMS,'Checklist',task),memories:list(t.memories,MAX_ITEMS,'Ricordi',memory),alerts:opts,notes:text(t.notes,50000,'Note'),dark:boolean(t.dark,'Tema'),mode:t.mode,routeType,savedReturnDate,start,end,participants:list(t.participants,30,'Partecipanti',v=>text(v,10000,'Partecipante')),...(legs?{legs,activeLegId:t.activeLegId}:{})}
  }
  function canonicalBook(book){
    checkKeys(book,['schemaVersion','active','activeId','trips','device','deletedTripIds'],'Archivio');if(![2,3,4,5,6,7,8,VERSION].includes(book.schemaVersion))error('Versione archivio non supportata.');
    if(book.schemaVersion===2&&book.trips?.some?.(t=>t.legs!==undefined||t.activeLegId!==undefined||t.activities?.some?.(a=>a.legId!==undefined)))error('Versione archivio incoerente.');
    if(book.schemaVersion<4&&book.trips?.some?.(t=>t.routeType!==undefined||t.savedReturnDate!==undefined))error('Versione percorso incoerente.');
    if(book.schemaVersion>=4&&book.trips?.some?.(t=>t.routeType===undefined))error('Tipo percorso mancante.');
    if(book.schemaVersion<5&&book.deletedTripIds!==undefined)error('Versione storico eliminazioni incoerente.');
    const trips=list(book.trips,MAX_TRIPS,'Viaggi',canonicalTrip),ids=new Set(trips.map(t=>t.id));if(ids.size!==trips.length)error('Il file contiene identificatori duplicati.');
    const deletedTripIds=book.schemaVersion>=5?list(book.deletedTripIds,MAX_DELETED,'Storico eliminazioni',x=>{if(!isId(x))error('Identificatore eliminato non valido.');return x.toLowerCase()}):[];
    if(new Set(deletedTripIds).size!==deletedTripIds.length||deletedTripIds.some(x=>ids.has(x)))error('Storico eliminazioni incoerente.');
    let activeId=null,active=-1;
    if(trips.length){if(!isId(book.activeId)||!ids.has(book.activeId.toLowerCase()))error('Viaggio attivo non valido.');activeId=book.activeId.toLowerCase();active=trips.findIndex(t=>t.id===activeId)}
    else if(book.schemaVersion<5||book.activeId!==null||book.active!==-1)error('Archivio vuoto non valido.');
    checkKeys(book.device,['theme'],'Impostazioni dispositivo');if(!['dark','light'].includes(book.device.theme))error('Tema dispositivo non valido.');
    return {schemaVersion:VERSION,active,activeId,trips,device:{theme:book.device.theme},deletedTripIds}
  }
  function encode(book){const canonical=canonicalBook(book),version=VERSION;canonical.schemaVersion=version;const out={format:FORMAT,schemaVersion:version,exportedAt:new Date().toISOString(),book:canonical};const s=JSON.stringify(out,null,2);if(new TextEncoder().encode(s).length>MAX_BYTES)error('Archivio troppo grande: limite 2 MB.');return s}
  function decode(s){if(typeof s!=='string'||new TextEncoder().encode(s).length>MAX_BYTES)error('File troppo grande: limite 2 MB.');let o;try{o=JSON.parse(s.replace(/^\uFEFF/,''))}catch(e){error('File JSON non valido.')}
    rejectDanger(o);checkKeys(o,['format','schemaVersion','exportedAt','book'],'Backup');if(o.format!==FORMAT||![2,3,4,5,6,7,8,VERSION].includes(o.schemaVersion)||o.book?.schemaVersion!==o.schemaVersion)error('Formato o versione del backup non supportati.');
    if(typeof o.exportedAt!=='string'||!Number.isFinite(Date.parse(o.exportedAt)))error('Data del backup non valida.');return canonicalBook(o.book)}
  function plan(local,incoming){
    const current=canonicalBook(local),other=canonicalBook(incoming),byId=new Map(current.trips.map(x=>[x.id,x])),deleted=new Set(current.deletedTripIds);
    const out={newTrips:[],identical:[],conflicts:[],restores:[],remoteDeletes:[]};
    for(const t of other.trips){const old=byId.get(t.id);if(deleted.has(t.id))out.restores.push({id:t.id,incoming:t});else if(!old)out.newTrips.push(t);else if(JSON.stringify(old)===JSON.stringify(t))out.identical.push(t);else out.conflicts.push({id:t.id,local:old,incoming:t})}
    for(const id of other.deletedTripIds)if(byId.has(id))out.remoteDeletes.push({id,local:byId.get(id)});
    return out;
  }
  function copyWithNewId(t,used,suffix){const x=clone(t);x.id=fresh(used);x.trip=x.trip.slice(0,120-suffix.length)+suffix;return x}
  function removeTrip(book,tripId){const current=canonicalBook(book),index=current.trips.findIndex(t=>t.id===tripId);if(index<0)error('Viaggio non trovato.');if(current.deletedTripIds.length>=MAX_DELETED)error('Storico eliminazioni pieno.');const trips=current.trips.filter(t=>t.id!==tripId),deletedTripIds=[...current.deletedTripIds,tripId];const activeId=current.activeId===tripId?(trips[Math.min(index,trips.length-1)]?.id||null):current.activeId;return canonicalBook({schemaVersion:VERSION,active:activeId?trips.findIndex(x=>x.id===activeId):-1,activeId,trips,device:current.device,deletedTripIds})}
  function apply(local,incoming,choices,options={}){
    const current=canonicalBook(local),other=canonicalBook(incoming),diff=plan(current,other),used=new Set([...current.trips.map(t=>t.id),...current.deletedTripIds,...other.deletedTripIds]);
    let trips=clone(current.trips),importedActive=other.activeId,added=0,copied=0,restored=0,skipped=diff.identical.length,deleted=0,restoredDeleted=0,skippedDeleted=0;const tombstones=new Set(current.deletedTripIds);
    for(const c of diff.remoteDeletes){const choice=choices&&choices['delete:'+c.id];if(!['keep','delete'].includes(choice))error('Scegli come gestire i viaggi eliminati nel backup.');if(choice==='delete'){trips=trips.filter(t=>t.id!==c.id);tombstones.add(c.id);deleted++}else skipped++}
    for(const id of other.deletedTripIds)if(!trips.some(t=>t.id===id))tombstones.add(id);
    for(const c of diff.restores){const choice=choices&&choices['restore:'+c.id];if(!['skip','restore'].includes(choice))error('Scegli se ripristinare i viaggi eliminati in precedenza.');if(choice==='restore'){tombstones.delete(c.id);trips.push(clone(c.incoming));restoredDeleted++}else skippedDeleted++}
    for(const t of diff.newTrips){used.add(t.id);trips.push(clone(t));added++}
    for(const c of diff.conflicts){const choice=choices&&choices[c.id];if(!['local','both','import'].includes(choice))error('Scegli come risolvere tutti i conflitti.');if(choice==='local'){skipped++;continue}
      if(choice==='both'){const copy=copyWithNewId(c.incoming,used,' (copia importata)');trips.push(copy);if(importedActive===c.id)importedActive=copy.id;copied++;continue}
      const i=trips.findIndex(t=>t.id===c.id);trips.push(copyWithNewId(c.local,used,' (copia precedente)'));trips[i]=clone(c.incoming);restored++;
    }
    const proposed=options.restoreActive?importedActive:current.activeId,activeId=trips.some(t=>t.id===proposed)?proposed:trips.some(t=>t.id===current.activeId)?current.activeId:trips[0]?.id||null;
    const result=canonicalBook({schemaVersion:VERSION,active:activeId?trips.findIndex(t=>t.id===activeId):-1,activeId,trips,device:options.restoreSettings?other.device:current.device,deletedTripIds:[...tombstones]});
    return {book:result,added,copied,restored,skipped,deleted,restoredDeleted,skippedDeleted};
  }
  root.ETBackup={VERSION,MAX_BYTES,isId,id,ensureIds,encode,decode,plan,apply,removeTrip,expenseId,expense,allocation};
})(window);