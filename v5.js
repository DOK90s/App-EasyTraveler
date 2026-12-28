/* V5: local multi-trip workspace. No requests containing personal trip data. */
(function(){
  'use strict';
  const key='easytraveler-v5-trips-route-v9',previousKey='easytraveler-v5-trips-route-v8',olderKey='easytraveler-v5-trips-route-v7',older4Key='easytraveler-v5-trips-route-v6',older5Key='easytraveler-v5-trips-route-v5',older6Key='easytraveler-v5-trips-route-v4',legacyKey='easytraveler-v5-trips',legacyMarkerKey='easytraveler-v4-legacy-marker',previousMarkerKey='easytraveler-v9-legacy-marker',olderMarkerKey='easytraveler-v8-legacy-marker',older4MarkerKey='easytraveler-v7-legacy-marker',older5MarkerKey='easytraveler-v6-legacy-marker',older6MarkerKey='easytraveler-v5-legacy-marker';
  const routes=['oneway','roundtrip','multileg'],routeLabels={oneway:'Solo andata',roundtrip:'Andata e ritorno',multileg:'Multi-tratta'};
  function fingerprint(s){s=String(s??'');let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return s.length+':'+(h>>>0)}
  let legacyChanged=false;function checkLegacy(){try{let changed=false;for(const [k,m] of [[legacyKey,legacyMarkerKey],[previousKey,previousMarkerKey],[olderKey,olderMarkerKey],[older4Key,older4MarkerKey],[older5Key,older5MarkerKey],[older6Key,older6MarkerKey]]){const raw=localStorage.getItem(k),mark=localStorage.getItem(m);if(mark===null)localStorage.setItem(m,fingerprint(raw));else changed=changed||mark!==fingerprint(raw)}legacyChanged=changed}catch{}}checkLegacy();
  const clone=o=>JSON.parse(JSON.stringify(o));
  const modes=['Da sola/o','Coppia','Amici','Famiglia'];
  const dateOK=s=>typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  function cleanTrip(t){
    const base=clone(seed);
    const x={...base,...t};
    x.id=ETBackup.isId(x.id)?x.id:ETBackup.id();
    x.trip=String(x.trip||'Nuovo viaggio').slice(0,120);
    x.destination=String(x.destination||'').slice(0,160);
    x.mode=modes.includes(x.mode)?x.mode:'Da sola/o';
    x.start=dateOK(x.start)?x.start:'';
    x.end=dateOK(x.end)?x.end:'';
    x.savedReturnDate=dateOK(x.savedReturnDate)?x.savedReturnDate:'';
    x.routeType=Array.isArray(x.legs)?'multileg':routes.includes(x.routeType)?x.routeType:x.end?'roundtrip':'oneway';
    if(x.routeType==='oneway'&&x.end){if(!x.savedReturnDate)x.savedReturnDate=x.end;else if(x.savedReturnDate!==x.end)x.routeType='roundtrip';if(x.routeType==='oneway')x.end=''}
    x.participants=Array.isArray(x.participants)?x.participants.filter(p=>typeof p==='string').slice(0,30):[];
    x.activities=Array.isArray(x.activities)?x.activities:[];
    x.expenses=(Array.isArray(x.expenses)?x.expenses:[]).map((e,i)=>ETBackup.expense(e,x.id,i));x.budgetAllocation=ETBackup.allocation(x.budgetAllocation);x.party=ETParty.configure(x);x.transportComparisons=ETTransportRecords.validate(x.transportComparisons??[]);x.bookings=(x.bookings||[]).map(ETLegs.booking);
    x.tasks=Array.isArray(x.tasks)?x.tasks:[];
    x.notes=String(x.notes||'');
    return x;
  }
  let book,editIndex=-1,tripEditor=false,storageReadError=false;
  try {
    const authoritative=localStorage.getItem(key),raw=authoritative??localStorage.getItem(previousKey)??localStorage.getItem(olderKey)??localStorage.getItem(older4Key)??localStorage.getItem(older5Key)??localStorage.getItem(older6Key)??localStorage.getItem(legacyKey);
    if(raw){try{const data=JSON.parse(raw);if(data&&Array.isArray(data.trips)&&Number.isInteger(data.active)&&(data.trips.length?data.active>=0&&data.active<data.trips.length:data.schemaVersion>=5&&data.active===-1&&data.activeId===null)){
      const deletedTripIds=Array.isArray(data.deletedTripIds)?data.deletedTripIds.filter(ETBackup.isId):[];
      book={active:data.active,trips:data.trips.map(cleanTrip),device:data.device,deletedTripIds};
      if(authoritative&&(!Array.isArray(data.deletedTripIds)||data.schemaVersion!==9||deletedTripIds.length!==data.deletedTripIds.length||new Set(deletedTripIds).size!==deletedTripIds.length||data.trips.some(t=>deletedTripIds.includes(t.id)))){book=null;storageReadError=true}
    }else if(authoritative)storageReadError=true}catch(e){if(authoritative)storageReadError=true}}
  }catch(e){storageReadError=true}
  if(!book)book={active:-1,activeId:null,trips:[],deletedTripIds:[]};
  book.trips=ETBackup.ensureIds(book.trips);book.schemaVersion=ETBackup.VERSION;book.activeId=book.trips[book.active]?.id||null;
  const emptyState=()=>cleanTrip({...clone(seed),id:ETBackup.id(),trip:'Nuovo viaggio',destination:'',activities:[],tasks:[],expenses:[],start:'',end:''});
  state=book.active>=0?clone(book.trips[book.active]):emptyState();
  let themeDark=state.dark;try{const t=localStorage.getItem('easytraveler-theme');if(t!==null)themeDark=t==='dark';else if(book.device&&['dark','light'].includes(book.device.theme))themeDark=book.device.theme==='dark';}catch(e){}state.dark=themeDark;book.device={theme:themeDark?'dark':'light'};
  function persist(){
    if(book.active>=0&&book.trips[book.active]){book.trips[book.active]=clone(state);book.activeId=state.id}else{book.active=-1;book.activeId=null}
    book.schemaVersion=ETBackup.VERSION;book.device={theme:themeDark?'dark':'light'};
    if(storageReadError){const n=document.getElementById('v5-status');if(n)n.textContent='Archivio non leggibile: i dati originali non vengono sovrascritti. Ripristina da un backup.';return false}
    try{localStorage.setItem(key,JSON.stringify(book));return true}catch(e){const n=document.getElementById('v5-status');if(n)n.textContent='Salvataggio non riuscito: memoria del dispositivo piena o bloccata.';return false}
  }
  const main=document.querySelector('main.app');
  const bar=document.createElement('section'); bar.id='trip-bar'; bar.className='tripbar';
  document.getElementById('content').before(bar);
  const oldRender=render; const oldSaveNotes=saveNotes;
  const niceDate=s=>{if(!dateOK(s))return 'Senza data'; return s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4)};
  function selectedMode(){return modes.map(m=>'<option value="'+esc(m)+'"'+(m===state.mode?' selected':'')+'>'+esc(m==='Amici'?'Amici / gruppo':m)+'</option>').join('')}
  function routeOptions(selected,locked){return routes.map(r=>'<option value="'+r+'" '+(r===selected?'selected':'')+' '+(locked&&r!=='multileg'?'disabled':'')+'>'+routeLabels[r]+'</option>').join('')}
  function tripForm(){
    const active=Array.isArray(state.legs),draft=state.routeType==='multileg'&&!active;
    const destination=active?'<div class="notice"><b>Multi-tratta attiva</b><br>Destinazioni, date e trasporti si gestiscono nelle singole tappe, senza alterare prenotazioni.</div>':'<label>Destinazione (facoltativa per iniziare)<input name="destination" maxlength="160" value="'+esc(state.destination)+'"></label><div class="grid"><label>Partenza<input type="date" name="start" value="'+esc(state.start)+'"></label><label id="return-field" '+(state.routeType==='roundtrip'?'':'hidden')+'>Ritorno<input type="date" name="end" value="'+esc(state.routeType==='roundtrip'?state.end:state.end||state.savedReturnDate||'')+'"></label></div>'+(state.savedReturnDate?'<p class="service-note">Una precedente data di ritorno è conservata e recuperabile passando ad Andata e ritorno.</p>':'');
    return '<form class="v5-form" onsubmit="ET5.saveTrip(event)"><label>Nome del viaggio<input name="trip" maxlength="120" required value="'+esc(state.trip)+'"></label><label>Tipo di viaggio (compagnia)<select name="mode">'+selectedMode()+'</select></label><label>Tipo di percorso<select name="routeType" onchange="ET5.editorRouteChanged(this)">'+routeOptions(state.routeType,active)+'</select></label>'+destination+'<small>Gestisci numero e nomi dei partecipanti nella sezione Compagnia.</small><div class="row"><button>Salva viaggio</button><button type="button" class="secondary" onclick="ET5.closeEditor()">Chiudi</button></div><div class="notice"><b>'+(active?'Organizza le destinazioni':draft?'Multi-tratta in preparazione':'Più mete in un solo viaggio')+'</b><br>'+(active?'Modifica ogni tappa separatamente.':'Puoi attivare il percorso anche senza aver scelto la prima città.')+'<br><button type="button" class="secondary" onclick="ET5.activateMultiFromEditor()">'+(active?'Gestisci tappe':draft?'Continua multi-tratta':'Attiva multi-tratta')+'</button></div></form>';
  }
  function mapView(){
    const active=state.legs?ETLegs.active(state):null,legs=state.legs||[],city=active?.city||state.destination,ready=!!city&&navigator.onLine;
    const mapLink=(name,provider)=>{const q=encodeURIComponent(name);return provider==='google'?'https://www.google.com/maps/search/?api=1&query='+q:'https://maps.apple.com/?q='+q};
    const rows=state.legs?legs.map((s,i)=>'<article class="route-stop"><span class="route-number">'+(i+1)+'</span><div><b>'+esc(s.city)+'</b><br><small>'+esc(s.transport||'Mezzo da definire')+(s.departureDate?' · '+esc(s.departureDate):'')+'</small><div class="row"><a href="'+mapLink(s.city,'google')+'" target="_blank" rel="noopener noreferrer">Google Maps ↗</a><a href="'+mapLink(s.city,'apple')+'" target="_blank" rel="noopener noreferrer">Apple Maps ↗</a></div></div></article>').join(''):'<article class="route-stop"><span class="route-number">1</span><div><b>'+esc(city||'Nessuna destinazione impostata')+'</b><div class="row"><a href="'+mapLink(city,'google')+'" target="_blank" rel="noopener noreferrer">Google Maps ↗</a><a href="'+mapLink(city,'apple')+'" target="_blank" rel="noopener noreferrer">Apple Maps ↗</a></div></div></article>';
    const overview=state.legs&&legs.length>1&&legs.length<=5?'<p><a href="https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(legs[0].city)+'&destination='+encodeURIComponent(legs.at(-1).city)+(legs.length>2?'&waypoints='+encodeURIComponent(legs.slice(1,-1).map(s=>s.city).join('|')):'')+'" target="_blank" rel="noopener noreferrer">Apri il percorso ordinato completo in Google Maps ↗</a></p>':'';
    const segments=state.legs?legs.slice(1).map((s,i)=>{const from=legs[i],mode=({Treno:'transit',Aereo:'transit',Bus:'transit',Traghetto:'transit','A piedi':'walking',Auto:'driving'})[s.transport]||'transit',u='https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(from.city)+'&destination='+encodeURIComponent(s.city)+'&travelmode='+mode;return '<p class="route-segment"><small>'+esc(from.city)+' → '+esc(s.city)+' · '+esc(s.transport||'Mezzo da scegliere')+'</small><br><a href="'+u+'" target="_blank" rel="noopener noreferrer">Apri collegamento ↗</a></p>'}).join(''):'';
    return panel('<h2>Destinazioni del viaggio</h2><p class="muted">Le tappe rimangono disponibili offline. I collegamenti esterni si aprono solo quando li tocchi e richiedono Internet.</p>'+(state.legs?'<label class="v5-form">Tappa attiva<select aria-label="Destinazione mappa" onchange="ETMulti.select(this.value)">'+legs.map(s=>'<option value="'+s.id+'" '+(active?.id===s.id?'selected':'')+'>'+esc(s.city)+'</option>').join('')+'</select></label>':'')+overview+'<div class="route-overview">'+rows+segments+'</div>'+(ready?'<div class="row"><button onclick="openMap(\'google\')">Apri tappa attiva in Google Maps ↗</button><button class="secondary" onclick="openMap(\'apple\')">Apri tappa attiva in Apple Maps ↗</button></div>':'<p class="notice">Imposta una destinazione e connettiti per aprire il navigatore.</p>')+'<p class="service-note">Le mappe e i percorsi effettivi vengono forniti dal navigatore scelto. L’app non stima distanze, orari o tariffe.</p>');
  }
  function setRouteFields(x,type,options={}){
    if(!routes.includes(type))throw Error('Percorso non valido.');
    if(x.legs&&type!=='multileg')throw Error('Le tappe salvate restano in multi-tratta per non perdere riferimenti.');
    const currentEnd=x.end||'',previous=x.savedReturnDate||'',oldType=x.routeType;
    if(type==='oneway'){x.savedReturnDate=(options.inputEnd&&dateOK(options.inputEnd)?options.inputEnd:'')||currentEnd||previous;x.end=''}
    else if(type==='roundtrip'&&!x.legs){const requested=options.hasEnd?options.end:(currentEnd||previous);if(requested&&x.start&&requested<x.start){if(options.hasEnd)throw Error('Il ritorno deve essere successivo alla partenza.');x.savedReturnDate=requested;x.end=''}else{x.end=requested||'';if(x.end)x.savedReturnDate=x.end}}
    else if(type==='multileg'&&!x.legs){if(oldType==='oneway')x.end='';else if(oldType==='roundtrip'&&options.hasEnd)x.end=options.end||currentEnd}
    x.routeType=type;return x;
  }
  function saveTripFields(form,forceType){if(!form.reportValidity())return false;const f=new FormData(form),next=clone(state),type=forceType||String(f.get('routeType')||state.routeType);next.trip=String(f.get('trip')||'Nuovo viaggio').trim();if(!next.legs){next.destination=String(f.get('destination')||'').trim();next.start=String(f.get('start')||'');}next.mode=f.get('mode');next.party=ETParty.configure(next);
    try{setRouteFields(next,type,{hasEnd:!next.legs&&(type==='roundtrip'||type==='multileg'&&state.routeType==='roundtrip'),end:String(f.get('end')||''),inputEnd:String(f.get('end')||'')});if(type==='multileg'&&next.start&&next.end&&next.end<next.start)throw Error('La fine della prima tappa precede la partenza.')}catch(e){alert(e.message);return false}
    state=next;tripEditor=false;return true
  }
  function changeRoute(type){try{const next=setRouteFields(clone(state),type);state=next;render();if(type==='multileg'&&!state.legs){goto('home');ETMulti.activate()}}catch(e){alert(e.message);render()}}
  function newAgenda(){
    const activity=editIndex>=0?state.activities[editIndex]:null;
    const items=state.activities.map((x,i)=>({x,i})).sort((a,b)=>((a.x.date||'9999')+' '+a.x.time).localeCompare((b.x.date||'9999')+' '+b.x.time));
    let last=null;
    const rows=items.map(({x,i})=>{
      const d=x.date||'';const heading=d!==last?'<h3 class="day">'+esc(niceDate(d))+'</h3>':'';last=d;
      return heading+`<div class="item"><div class="flex"><span><b>${esc(x.time)}</b> · ${esc(x.title)}<br><small>${esc(x.kind||'Attività')} · ${x.duration?esc(x.duration)+' min · ':''}${x.notes?esc(x.notes)+' · ':''}${ETEvening.conflicts([x],state.activities.filter(a=>a!==x)).length?'⚠ Sovrapposizione · ':''}${x.fixed?'Vincolante':'Flessibile'}${x.location?' · '+esc(x.location):''}${state.legs?' · '+esc(ETLegs.list(state).find(s=>s.id===x.legId)?.city||'Tappa non assegnata'):''}</small></span><div class="row small-actions"><button class="secondary" onclick="ET5.editActivity(${i})">Modifica</button><button class="secondary" onclick="ET5.deleteActivity(${i})">Elimina</button></div></div></div>`;
    }).join('');
    return panel(`<h2>Programma flessibile</h2><p class="muted">Organizza le giornate, modifica orari e luoghi o segna una prenotazione come vincolante.</p>${rows||'<div class="notice">Nessuna tappa. Aggiungi la prima!</div>'}<h2 class="day">${activity?'Modifica attività':'Nuova attività'}</h2><form class="v5-form" onsubmit="ET5.saveActivity(event)"><label>Attività<input name="title" required maxlength="160" value="${esc(activity?.title||'')}"></label><div class="grid"><label>Data<input name="date" type="date" value="${esc(activity?.date||(ETLegs.active(state)?.start||state.start))}"></label><label>Ora<input name="time" type="time" required value="${esc(activity?.time||'14:00')}"></label></div>${state.legs?'<label>Destinazione<select name="legId">'+state.legs.map(s=>'<option value="'+s.id+'" '+(s.id===(activity?.legId||state.activeLegId)?'selected':'')+'>'+esc(s.city)+'</option>').join('')+'</select></label>':''}<label>Tipo<select name="kind"><option>Attività</option><option ${activity?.kind==='Trasferimento'?'selected':''}>Trasferimento</option></select></label><label>Durata (minuti)<input type="number" min="1" max="1440" name="duration" value="${esc(activity?.duration||'')}"></label><label>Note<textarea name="notes" maxlength="2000">${esc(activity?.notes||'')}</textarea></label><label>Luogo / indirizzo (facoltativo)<input name="location" maxlength="180" value="${esc(activity?.location||'')}"></label><label class="switch"><input type="checkbox" name="fixed" ${activity?.fixed?'checked':''}> Vincolante</label><div class="row"><button>${activity?'Salva modifiche':'Aggiungi'}</button>${activity?'<button type="button" class="secondary" onclick="ET5.cancelEdit()">Annulla</button>':''}</div></form>`);
  }
  const localDay=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const localTime=(d=new Date())=>String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
  function dashboard(){
    const today=localDay(),now=localTime(),derived=ETBudget.derive(ETPartyUI.budgetTrip(state)),spent=derived.total.knownTotal/100,budget=Number(state.budget)||0,remaining=budget-spent;
    const complete=state.tasks.filter(x=>x.done).length,total=state.tasks.length,preparePct=total?Math.round(100*complete/total):0;
    const spentPct=budget?Math.min(100,Math.max(0,100*spent/budget)):0;
    const dated=state.activities.filter(x=>dateOK(x.date)).sort((a,b)=>(a.date+' '+a.time).localeCompare(b.date+' '+b.time));
    const scheduled=dated.filter(x=>x.date>today||(x.date===today&&String(x.time)>=now));
    const undated=state.activities.filter(x=>!dateOK(x.date)).sort((a,b)=>String(a.time).localeCompare(String(b.time)));
    const upcoming=scheduled.concat(undated).slice(0,3);
    const dateRange=state.start?(niceDate(state.start)+(state.end?' – '+niceDate(state.end):'')):'Date da definire';
    const tripStatus=state.start&&today<state.start?'In programma':state.end&&today>state.end?'Viaggio concluso':state.start?'In viaggio':'In preparazione';
    const ticketArt='<svg class="ticket-art" aria-hidden="true" viewBox="0 0 180 180" fill="none" stroke="currentColor"><circle cx="90" cy="90" r="77"/><circle cx="90" cy="90" r="62"/><circle cx="90" cy="90" r="55" stroke-dasharray="2 6"/><path d="M90 12 103 77 168 90 103 103 90 168 77 103 12 90 77 77Z" stroke-width="2"/><path d="M45 45 90 78 135 45 102 90 135 135 90 102 45 135 78 90Z"/><circle cx="90" cy="90" r="7"/></svg>';
    const tips=[];
    if(!state.start)tips.push('Definisci le date per ordinare il viaggio per giornata.');
    if(total>complete)tips.push('Restano '+(total-complete)+' preparativi da completare.');
    if(total===0)tips.push('Crea la checklist con ciò che vuoi portare.');
    if(budget&&remaining<0)tips.push('Hai superato il budget di '+money(Math.abs(remaining))+'.');
    else if(budget&&spent/budget>=.8)tips.push('Hai utilizzato almeno l’80% del budget.');
    if(!state.activities.length)tips.push('Aggiungi la prima attività all’agenda.');
    if(!tips.length)tips.push('Il viaggio è organizzato. Controlla l’agenda per i prossimi appuntamenti.');
    const section=(title,button,action)=>`<div class="section-head"><h2>${title}</h2><button class="text-btn" onclick="${action}">${button} &#8250;</button></div>`;
    return `<section class="hero journey-ticket">${ticketArt}<div class="hero-copy"><small class="eyebrow">${esc(tripStatus)} • IL TUO VIAGGIO</small><h2>${esc(state.trip)}</h2><div class="destination">${esc(state.legs?ETLegs.summary(state.legs).route:state.destination||'Destinazione da definire')}</div><div class="ticket-meta"><span>${esc(dateRange)}</span><span>${esc(state.mode)}${' · '+ETParty.active(state).length+' persone'}</span></div></div></section>
    <div class="grid metric-grid">${panel(`<div class="metric-label">Budget residuo noto</div><div class="stat">${money(remaining)}</div><div class="meter ${remaining<0?'over':''}" role="progressbar" aria-label="Budget impiegato" aria-valuenow="${Math.round(spentPct)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${spentPct}%"></span></div><small>${money(spent)} pagati/impegnati${budget?'':' · imposta budget'}${derived.knownRemainingOnly?' · parziale':''}</small><div><button class="text-btn" onclick="goto('more');moreTab('budget')">Budget &#8250;</button></div>`)}${panel(`<div class="metric-label">Preparativi</div><div class="stat">${complete}/${total}</div><div class="meter" role="progressbar" aria-label="Checklist completata" aria-valuenow="${preparePct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${preparePct}%"></span></div><small>${total?preparePct+'% completato':'Nessun compito'}</small><div><button class="text-btn" onclick="goto('more');moreTab('tasks')">Checklist &#8250;</button></div>`)}</div>
    ${panel(section('Prossime tappe','Agenda',"goto('agenda')")+ (upcoming.length?upcoming.map(x=>`<div class="timeline-item"><div class="timeline-time">${esc(x.time||'--:--')}</div><div class="timeline-title">${esc(x.title)}<small>${esc(x.date?niceDate(x.date):'Data da assegnare')}${x.location?' · '+esc(x.location):''}${state.legs?' · '+esc(ETLegs.list(state).find(s=>s.id===x.legId)?.city||'Tappa non assegnata'):''}</small></div><span class="tag ${x.fixed?'fixed':''}">${esc(x.kind||'Attività')} · ${x.duration?esc(x.duration)+' min · ':''}${x.notes?esc(x.notes)+' · ':''}${ETEvening.conflicts([x],state.activities.filter(a=>a!==x)).length?'⚠ Sovrapposizione · ':''}${x.fixed?'Vincolante':'Libera'}</span></div>`).join(''):'<p class="muted">Nessuna tappa futura. Organizza il prossimo giorno.</p>'))}
    ${panel('<div class="service-label">Dal tuo programma · funzionano offline</div><h2 style="margin-top:5px">Da tenere a mente</h2>'+tips.map(t=>'<div class="local-tip"><span class="tip-mark" aria-hidden="true">i</span>'+esc(t)+'</div>').join(''))}
    <div class="status-strip"><span class="status-dot ${navigator.onLine?'':'offline'}"></span><span id="local-connection">${navigator.onLine?'Online · dati locali':'Offline · dati locali'}</span></div>`;
  }
  let pendingBackup=null, backupStatus='', backupBusy=false, backupReadToken=0;
  let backupChoices={};let backupOptions={restoreActive:true,restoreSettings:true};
  function fileShareAvailable(){try{return typeof File==='function'&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&navigator.canShare({files:[new File(['{}'],'EasyTraveler-backup.json',{type:'application/json'})]});}catch(e){return false}}
  function backupBook(){persist();return clone(book)}
  function choicesReady(){if(!pendingBackup)return false;const d=pendingBackup.diff;return d.conflicts.every(x=>['local','both','import'].includes(backupChoices[x.id]))&&d.restores.every(x=>['skip','restore'].includes(backupChoices['restore:'+x.id]))&&d.remoteDeletes.every(x=>['keep','delete'].includes(backupChoices['delete:'+x.id]))}
  function deletionReview(diff){const radio=(key,values)=>'<div role="radiogroup" class="backup-choices">'+values.map(([value,label])=>'<label class="backup-choice"><input type="radio" name="'+esc(key)+'" value="'+value+'" '+(backupChoices[key]===value?'checked':'')+' onchange="ET52.choose(\''+key+'\',this.value)"><span>'+label+'</span></label>').join('')+'</div>';return diff.restores.map(x=>'<section class="backup-conflict"><h3>'+esc(x.incoming.trip)+'</h3><p>Questo viaggio era stato eliminato su questo dispositivo. Il vecchio backup non lo ripristina automaticamente.</p>'+radio('restore:'+x.id,[['skip','Mantieni eliminato'],['restore','Ripristina esplicitamente il viaggio']])+'</section>').join('')+diff.remoteDeletes.map(x=>'<section class="backup-conflict"><h3>'+esc(x.local.trip)+'</h3><p>Il backup contiene la registrazione della sua eliminazione. Nessuna cancellazione automatica.</p>'+radio('delete:'+x.id,[['keep','Mantieni il viaggio locale'],['delete','Conferma eliminazione anche su questo dispositivo']])+'</section>').join('')}
  function showBackup(){const nav=document.querySelector('#content > .row');if(nav&&!nav.querySelector('[data-sync-tab]')){const b=document.createElement('button');b.type='button';b.dataset.syncTab='true';b.className=more==='sync'?'':'secondary';b.textContent='Profilo e backup';b.onclick=()=>moreTab('sync');nav.append(b)}
    if(more!=='sync')return;
    const c=document.getElementById('content');
    let review='';
    if(pendingBackup){
      const diff=pendingBackup.diff;
      const summary=t=>esc(t.destination||'Destinazione non definita')+' · '+esc(t.start?niceDate(t.start):'Date da definire')+' · '+esc(money(t.budget))+' budget · '+t.activities.length+' tappe · '+t.tasks.length+' preparativi';
      const detailed=t=>esc(JSON.stringify({periodo:[t.start,t.end],partecipanti:t.participants,budget:t.budget,spese:t.expenses,agenda:t.activities,checklist:t.tasks,note:t.notes,ricordi:t.memories,avvisi:t.alerts,tipo:t.mode,itinerario:t.legs,tappaAttiva:t.activeLegId},null,2));
      review=panel(`<div class="service-label">Controllo prima dell’importazione</div><h2 style="margin-top:5px">Rivedi il backup</h2><p class="muted">${diff.newTrips.length} nuovi · ${diff.identical.length} già identici · ${diff.conflicts.length} conflitti · ${diff.restores.length+diff.remoteDeletes.length} eliminazioni da rivedere. Nessuna modifica applicata.</p>
        ${diff.newTrips.length?'<p><b>Nuovi viaggi:</b> '+diff.newTrips.map(t=>esc(t.trip)).join(', ')+'</p>':''}
        ${diff.conflicts.map(x=>`<section class="backup-conflict"><h3>${esc(x.local.trip)}</h3><div class="backup-compare"><div><small>SU QUESTO DISPOSITIVO</small><p>${summary(x.local)}</p></div><div><small>DAL BACKUP</small><p>${summary(x.incoming)}</p></div></div><details><summary>Confronta tutti i dati</summary><h4>Locale</h4><pre>${detailed(x.local)}</pre><h4>Backup</h4><pre>${detailed(x.incoming)}</pre></details><div role="radiogroup" aria-label="Risoluzione del conflitto" class="backup-choices">${[['local','Mantieni il viaggio locale'],['both','Mantieni entrambi (nuova copia importata)'],['import','Usa il backup e conserva la versione locale come copia']].map(([value,label])=>`<label class="backup-choice"><input type="radio" name="conflict-${x.id}" value="${value}" ${backupChoices[x.id]===value?'checked':''} onchange="ET52.choose('${x.id}',this.value)"> <span>${label}</span></label>`).join('')}</div></section>`).join('')}
        ${deletionReview(diff)}<div class="backup-choices"><label class="backup-choice"><input type="checkbox" id="backup-restore-theme" onchange="ET52.option('restoreSettings',this.checked)" ${backupOptions.restoreSettings?'checked':''}> <span>Ripristina le impostazioni del dispositivo (tema ${pendingBackup.incoming.device.theme==='dark'?'scuro':'chiaro'})</span></label><label class="backup-choice"><input type="checkbox" id="backup-restore-active" onchange="ET52.option('restoreActive',this.checked)" ${backupOptions.restoreActive?'checked':''}> <span>Apri il viaggio selezionato nel backup</span></label></div><div class="notice">Nessun viaggio viene eliminato o ripristinato automaticamente. Se scegli la versione del backup, la precedente viene conservata come copia indipendente.</div><div class="row"><button id="backup-apply" onclick="ET52.applyBackup()" ${choicesReady()?'':'disabled'}>Applica importazione</button><button class="secondary" onclick="ET52.cancelBackup()">Annulla</button></div>`);
    }
    c.insertAdjacentHTML('beforeend',panel(`<div class="service-label">Modalità privata · offline</div><h2 style="margin-top:5px">Backup locale su File</h2><p>Un file JSON contiene viaggi, agenda, budget, prenotazioni confermate, checklist, note, tema e avvisi. Non include i PDF o le foto allegati: scaricali separatamente. Ripristinalo anche dopo aver cancellato i dati del browser.</p><div class="backup-count"><span class="stat">${book.trips.length}</span><span>${book.trips.length===1?'viaggio salvato':'viaggi salvati'}<br><small>Solo su questo dispositivo</small></span></div><div class="backup-actions"><button onclick="ET52.download()">Scarica sul telefono</button><label class="backup-file-label">Ripristina da File<input type="file" id="backup-file" accept=".json,application/json" onchange="ET52.readFile(this.files[0])" ${backupBusy?'disabled':''}></label>${fileShareAvailable()?'<button type="button" class="secondary backup-share" onclick="ET52.shareFile()">Salva/condividi backup</button>':''}</div><p class="service-note">Su iPhone salva il backup nell’app File (Download o Su iPhone); su Android nella cartella Download. Il file rimane fuori dai dati del browser: uscire dall’account o cancellare i dati del sito non elimina il file salvato. Puoi poi ripristinarlo. Nessun backup è creato automaticamente. Il JSON non è cifrato: conservalo in un luogo privato.</p><div role="status" id="backup-result">${backupBusy?'Controllo del file…':esc(backupStatus)}</div>`)+review+panel(ETAccount.html({render,book:backupBook,canUpload:()=>!storageReadError,reviewCloud(incoming,version){const current=backupBook();pendingBackup={incoming,diff:ETBackup.plan(current,incoming),snapshot:JSON.stringify(current),cloudVersion:version};backupChoices={};backupOptions={restoreActive:true,restoreSettings:true};backupStatus='Backup cloud ricevuto. Rivedi prima di applicare.'},cancelCloud(){if(pendingBackup?.cloudVersion){pendingBackup=null;backupChoices={};backupStatus='Importazione cloud annullata.'}}})));
  }
  window.ET52={
    download(){
      if(storageReadError){backupStatus='Archivio non leggibile. I dati originali restano intatti: ripristina da un backup valido.';render();return}try{const json=ETBackup.encode(backupBook()),blob=new Blob([json],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='EasyTraveler-backup-'+localDay()+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);backupStatus='Backup preparato. Controlla la cartella dei file scaricati.';render()}catch(e){backupStatus='Impossibile esportare: '+e.message;render()}
    },
    async shareFile(){if(storageReadError){backupStatus='Archivio non leggibile. Ripristina prima da un backup valido.';render();return}try{if(!fileShareAvailable()){backupStatus='Usa Scarica backup JSON per salvare nell’app File.';render();return}const json=ETBackup.encode(backupBook()),file=new File([json],'EasyTraveler-backup-'+localDay()+'.json',{type:'application/json'});await navigator.share({files:[file],title:'Backup EasyTraveler'});backupStatus='Condivisione conclusa. Verifica di aver selezionato Salva su File.';render()}catch(e){backupStatus=e.name==='AbortError'?'Salvataggio annullato.':'Non è stato possibile aprire il menu di condivisione. Usa Scarica backup JSON.';render()}},
    option(k,v){if(['restoreActive','restoreSettings'].includes(k))backupOptions[k]=Boolean(v)},
    readFile(file){const token=++backupReadToken;pendingBackup=null;backupChoices={};backupOptions={restoreActive:true,restoreSettings:true};backupStatus='';
      if(!file){backupBusy=false;render();return}
      if(file.size>ETBackup.MAX_BYTES){backupBusy=false;backupStatus='File troppo grande: limite 2 MB. Nessun dato modificato.';render();return}
      backupBusy=true;render();const reader=new FileReader();
      reader.onload=()=>{if(token!==backupReadToken)return;backupBusy=false;try{const incoming=ETBackup.decode(String(reader.result)),current=backupBook();pendingBackup={incoming,diff:ETBackup.plan(current,incoming),snapshot:JSON.stringify(current)};backupStatus='File valido. Rivedi le modifiche prima di applicarle.'}catch(e){backupStatus='Importazione bloccata: '+e.message+' Nessun dato modificato.'}render()};
      reader.onerror=()=>{if(token!==backupReadToken)return;backupBusy=false;backupStatus='Impossibile leggere il file. Nessun dato modificato.';render()};reader.readAsText(file);
    },
    choose(id,value){if(!pendingBackup)return;const d=pendingBackup.diff,valid=d.conflicts.some(x=>x.id===id)&&['local','both','import'].includes(value)||d.restores.some(x=>'restore:'+x.id===id)&&['skip','restore'].includes(value)||d.remoteDeletes.some(x=>'delete:'+x.id===id)&&['keep','delete'].includes(value);if(!valid)return;backupChoices[id]=value;const btn=document.getElementById('backup-apply');if(btn)btn.disabled=!choicesReady()},
    cancelBackup(){backupReadToken++;backupBusy=false;pendingBackup=null;backupChoices={};backupOptions={restoreActive:true,restoreSettings:true};backupStatus='Importazione annullata. Nessun dato modificato.';render()},
    applyBackup(){
      if(!pendingBackup||!choicesReady())return;
      try{const current=backupBook();if(JSON.stringify(current)!==pendingBackup.snapshot){pendingBackup.diff=ETBackup.plan(current,pendingBackup.incoming);pendingBackup.snapshot=JSON.stringify(current);backupChoices={};backupStatus='I dati locali sono cambiati. Rivedi di nuovo le scelte.';render();return}
        const result=ETBackup.apply(current,pendingBackup.incoming,backupChoices,backupOptions);
        localStorage.setItem(key,JSON.stringify(result.book));
        book=result.book;storageReadError=false;themeDark=book.device.theme==='dark';try{localStorage.setItem('easytraveler-theme',book.device.theme)}catch(e){}state=book.active>=0?clone(book.trips[book.active]):emptyState();state.dark=themeDark;editIndex=-1;tripEditor=false;
        if(pendingBackup.cloudVersion)ETAccount.reviewed(pendingBackup.cloudVersion);pendingBackup=null;backupChoices={};backupOptions={restoreActive:true,restoreSettings:true};backupStatus='Importazione completata · '+result.added+' nuovi, '+result.copied+' copie importate, '+result.restored+' ripristinati con copia locale, '+result.skipped+' invariati, '+result.deleted+' eliminati su conferma, '+result.restoredDeleted+' ripristinati esplicitamente, '+result.skippedDeleted+' mantenuti eliminati.';render();
      }catch(e){backupStatus='Importazione non applicata: '+e.message+' Nessun viaggio eliminato.';render()}
    }
  };
  function commitSmart(proposal){
    if(proposal.kind==='evening'){
      const previous=state;
      state={...state,activities:[...state.activities,...proposal.rows]};
      if(!persist()){state=previous;book.trips[book.active]=clone(previous);throw Error('Salvataggio locale non riuscito.')}
      editIndex=-1;
      return;
    }
    if(proposal.kind==='transport-comparison'){if(proposal.tripId!==state.id)throw Error('Viaggio cambiato.');const previous=state;state={...state,transportComparisons:ETTransportRecords.validate(proposal.plans)};if(!persist()){state=previous;throw Error('Salvataggio locale non riuscito.')}return}if(proposal.kind==='planner'){state=ETPlanner.apply(state,proposal.proposal,proposal.approvals);editIndex=-1;tripEditor=false;persist();return}const before=state.activities.length;const next=ETSmartCore.apply(state,proposal);if(next.legs&&next.activities.length>before)next.activities[next.activities.length-1]=ETLegs.activityFor(next,next.activities.at(-1),next.activeLegId);if(next.legs&&proposal.kind==='route')throw Error('Ottimizza le tappe manualmente per un viaggio multi-tratta.');state=next;editIndex=-1;tripEditor=false;persist();}
  let pendingDelete=null,deleteFocus=null,tripNotice='';
  function closeDelete(){pendingDelete=null;document.getElementById('trip-delete-dialog')?.remove();deleteFocus?.focus?.();deleteFocus=null}
  function showDelete(){
    if(book.active<0||storageReadError||!book.trips[book.active])return;
    if(document.getElementById('trip-delete-dialog'))return;
    pendingDelete={id:state.id,name:state.trip};deleteFocus=document.activeElement;
    const overlay=document.createElement('div');overlay.id='trip-delete-dialog';overlay.className='delete-overlay';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','delete-trip-heading');
    overlay.innerHTML='<div class="panel delete-dialog"><div class="service-label">Eliminazione locale</div><h2 id="delete-trip-heading">Eliminare '+esc(state.trip)+'?</h2><p>Il viaggio personale, le sue tappe, attività e prenotazioni verranno rimossi da questo dispositivo, insieme agli allegati del profilo corrente. I gruppi condivisi e i dati degli altri membri restano invariati.</p><p class="service-note">Se hai un vecchio backup potrai ripristinarlo solo con una scelta esplicita. Per aggiornare il backup online, scegli Salva online dopo la cancellazione.</p><div class="row"><button id="delete-trip-cancel" class="secondary" onclick="ET5.cancelDelete()">Annulla</button><button id="delete-trip-confirm" class="danger-action" onclick="ET5.confirmDelete()">Elimina</button></div></div>';
    overlay.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeDelete()}if(e.key==='Tab'){const buttons=overlay.querySelectorAll('button');if(e.shiftKey&&document.activeElement===buttons[0]){e.preventDefault();buttons[buttons.length-1].focus()}else if(!e.shiftKey&&document.activeElement===buttons[buttons.length-1]){e.preventDefault();buttons[0].focus()}}});
    document.body.append(overlay);overlay.querySelector('#delete-trip-cancel').focus();
  }
  function performDelete(){if(!pendingDelete||book.active<0||pendingDelete.id!==state.id||!book.trips.some(t=>t.id===pendingDelete.id))return;const id=pendingDelete.id,name=pendingDelete.name;
    try{if(!persist())throw Error('Impossibile salvare i dati locali.');const next=ETBackup.removeTrip(book,id);localStorage.setItem(key,JSON.stringify(next));book=next;state=book.active>=0?clone(book.trips[book.active]):emptyState();state.dark=themeDark;editIndex=-1;tripEditor=false;closeDelete();tripNotice='Viaggio '+name+' eliminato su questo dispositivo. Il backup online non è stato modificato.';goto('home');Promise.all([ETBookingUI.cleanupTrip(id),ETDiaryUI.cleanupTrip(id)]).catch(()=>{tripNotice='Viaggio eliminato. Non è stato possibile rimuovere tutti gli allegati del profilo corrente. Ripristina il viaggio per rivederli.';render()})}
    catch(e){alert('Eliminazione non applicata: '+e.message);closeDelete()}
  }
  function emptyRender(){
    document.body.classList.toggle('dark',themeDark);
    for(const b of document.querySelectorAll('#nav button'))b.classList.toggle('active',b.dataset.tab===tab);
    document.getElementById('heading').textContent=({home:'I miei viaggi',agenda:'Agenda',map:'Mappe',discover:'Scopri',more:'Strumenti'})[tab];document.querySelector('meta[name=theme-color]').content=themeDark?'#191a1c':'#f4efe6';
    bar.innerHTML='<div class="flex"><div><small>VIAGGI PERSONALI</small><h2>0 viaggi</h2></div><button onclick="ET5.newTrip()" '+(storageReadError?'disabled':'')+'>+ Crea viaggio</button></div><small id="v5-status" role="status">'+esc(tripNotice)+'</small>'+(legacyChanged?'<div class="notice">Una vecchia scheda ha modificato lo storico. Il nuovo archivio non è stato sovrascritto; chiudi la vecchia scheda e importa esplicitamente un suo backup se necessario.</div>':'');
    const content=document.getElementById('content');if(tab==='more'){if(!['sync','collab-live'].includes(more))more='sync';content.innerHTML='<div class="row"></div>';showBackup();ETCollabLive.mount({active:more==='collab-live',render,localTrip:()=>book.active>=0?clone(state):null})}else{content.innerHTML=panel('<h2>Nessun viaggio personale</h2><p>Puoi creare un nuovo viaggio o ripristinare un backup privato da Altro. I gruppi condivisi rimangono separati.</p>');if(tab==='home')ETCollabLive.banner()}
    persist();
  }
  render=function(){
    const oldWish=document.querySelector('form[onsubmit*="planWish"] textarea');
    const wish=tab==='home'&&oldWish?.dataset.trip===state.id?oldWish.value:'';
    if(tab!=='more'||more!=='docs'||book.active<0)ETBookingUI.leave();if(tab!=='more'||more!=='memories'||book.active<0)ETDiaryUI.leave();if(tab!=='map'||book.active<0)ETRouteUI.leave();
    if(book.active<0){emptyRender();return}oldRender();
    bar.innerHTML='<div class="flex"><label class="trip-selector"><small>IL TUO VIAGGIO</small><select aria-label="Seleziona viaggio" onchange="ET5.switchTrip(this.value)">'+book.trips.map((t,i)=>'<option value="'+i+'" '+(i===book.active?' selected':'')+'>'+esc(i===book.active?state.trip:t.trip)+'</option>').join('')+'</select></label><button class="secondary" onclick="ET5.newTrip()">+ Nuovo</button></div>'+(!tripEditor?'<div class="trip-options"><label class="trip-mode-quick"><small>Compagnia</small><select aria-label="Tipo di viaggio" onchange="ET5.changeMode(this.value)">'+selectedMode()+'</select></label><label class="trip-mode-quick"><small>Percorso</small><select aria-label="Tipo di percorso" onchange="ET5.changeRoute(this.value)">'+routeOptions(state.routeType,!!state.legs)+'</select></label></div><div class="flex trip-meta"><small>'+(state.start?niceDate(state.start):'')+(state.end?' – '+niceDate(state.end):'')+'</small><button class="text-btn" onclick="ET5.openEditor()">Modifica viaggio</button><button type="button" class="text-btn danger-text" onclick="ET5.deleteTrip()">Elimina viaggio</button></div>':tripForm())+'<small id="v5-status" role="status">'+esc(tripNotice)+'</small>'+(legacyChanged?'<div class="notice">È stata rilevata una modifica in una vecchia scheda. I dati della nuova versione non sono stati sovrascritti. Chiudi la vecchia scheda. Per recuperare eventuali modifiche esporta il backup dalla versione precedente e importalo qui.</div>':'');
    if(tab==='agenda')document.getElementById('content').innerHTML=newAgenda();
    if(tab==='map'){document.getElementById('content').innerHTML=mapView();ETRouteUI.mount({trip:()=>clone(state),commit:x=>{const before=state;state=x;if(!persist()){state=before;throw Error('Salvataggio locale non riuscito.')}},render})}
    if(tab==='home') document.getElementById('content').innerHTML=dashboard();
    if(tab==='more'){if(more==='memories')ETDiaryUI.mount({trip:()=>clone(state)});if(more==='alerts')ETCalendar.mount({trip:()=>clone(state)});if(more==='docs')ETBookingUI.mount({trip:()=>clone(state),commit:x=>{const before=state;state=x;if(!persist()){state=before;throw Error('Salvataggio locale non riuscito.')}},render});if(more==='budget'){ETBudgetUI.mount({trip:()=>clone(state),commit:x=>{state=x;persist()},render});ETPartyUI.budget({trip:()=>clone(state),commit:x=>{state=x;persist()},render});}showBackup();ETCollabLive.mount({active:more==='collab-live',render,localTrip:()=>book.active>=0?clone(state):null});ETSmartUI.mount({active:more==='smart',render,trip:()=>clone(state),commit:commitSmart});}
    if(tab==='home'){ETBookingUI.home();ETPartyUI.mount({trip:()=>clone(state),commit:x=>{state=x;persist()},render});ETCollabLive.banner();ETSmartUI.home({render,trip:()=>clone(state),commit:commitSmart});
      const field=document.querySelector('form[onsubmit*="planWish"] textarea');
      if(field){field.dataset.trip=state.id;field.value=wish;}
    }
    if(tab==='discover')ETSmartUI.discovery({render,trip:()=>clone(state),commit:commitSmart});
    document.getElementById('heading').textContent=({home:'Il mio viaggio',agenda:'Agenda',map:'Mappe',discover:'Scopri',more:'Strumenti'})[tab];
    document.getElementById('theme').textContent=state.dark?'☀':'☾';
    document.querySelector('meta[name=theme-color]').content=state.dark?'#191a1c':'#f4efe6';
    ETMulti.mount({trip:()=>clone(state),render,editing:tripEditor,setRoute:changeRoute,commit:x=>{state=x;persist()}});
    persist();
  };
  window.ET5={
    switchTrip(value){closeDelete();tripNotice='';const i=Number(value);if(!Number.isInteger(i)||i<0||i>=book.trips.length)return;persist();book.active=i;state=clone(book.trips[i]);state.dark=themeDark;editIndex=-1;tripEditor=false;render();},
    newTrip(){if(storageReadError){alert('Ripristina prima l’archivio da un backup.');return}closeDelete();tripNotice='';persist();let newId;do{newId=ETBackup.id()}while(book.deletedTripIds.includes(newId)||book.trips.some(t=>t.id===newId));const x=cleanTrip({...clone(seed),id:newId,trip:'Nuovo viaggio',destination:'',budget:0,expenses:[],activities:[],tasks:[],notes:'',memories:[],start:'',end:'',participants:[],dark:state.dark});book.trips.push(x);book.active=book.trips.length-1;state=clone(x);editIndex=-1;tripEditor=true;render();bar.scrollIntoView({block:'start'});},
    deleteTrip(){showDelete()},cancelDelete(){closeDelete()},confirmDelete(){performDelete()},
    changeMode(mode){if(book.active<0||!modes.includes(mode))return;state.mode=mode;state.party=ETParty.configure(state);render();},
    openEditor(){tripEditor=true;render();},
    closeEditor(){tripEditor=false;render();},
    changeRoute(type){changeRoute(type)},editorRouteChanged(select){const label=document.getElementById('return-field');if(label)label.hidden=select.value!=='roundtrip'},
    saveTrip(e){e.preventDefault();if(!saveTripFields(e.target))return;if(state.routeType==='multileg'&&!state.legs){goto('home');ETMulti.activate()}else render()},
    activateMultiFromEditor(){const form=document.querySelector('#trip-bar form');if(!form||!saveTripFields(form,'multileg'))return;goto('home');ETMulti.activate()},
    editActivity(i){editIndex=i;render();document.querySelector('#content form').scrollIntoView({block:'center'});},
    cancelEdit(){editIndex=-1;render();},
    deleteActivity(i){if(confirm('Eliminare questa attività?')){state.activities.splice(i,1);editIndex=-1;render();}},
    saveActivity(e){e.preventDefault();const f=new FormData(e.target);let x={kind:f.get('kind'),notes:f.get('notes'),...(f.get('duration')?{duration:Number(f.get('duration'))}:{}),title:f.get('title').trim(),date:f.get('date'),time:f.get('time'),location:f.get('location').trim(),fixed:f.has('fixed')};if(state.legs){try{x=ETLegs.activityFor(state,x,String(f.get('legId')||''))}catch(e){alert(e.message);return}}if(editIndex>=0)state.activities[editIndex]=x;else state.activities.push(x);editIndex=-1;render();}
  };
  openMap=function(provider){const city=state.legs?ETLegs.active(state)?.city:state.destination;if(!city||!navigator.onLine)return;const q=encodeURIComponent(city);window.open(provider==='google'?'https://www.google.com/maps/search/?api=1&query='+q:'https://maps.apple.com/?q='+q,'_blank','noopener,noreferrer')};
  const baseSetField=setField;setField=function(k,v){if(state.legs&&['destination','start','end'].includes(k)){alert('Modifica le destinazioni nella sezione Itinerario.');render();return}baseSetField(k,v)};
  setDark=function(v){themeDark=Boolean(v);state.dark=themeDark;try{localStorage.setItem('easytraveler-theme',themeDark?'dark':'light');}catch(e){}render();};
  function connection(){const el=document.getElementById('local-connection');if(el){el.textContent=navigator.onLine?'Online · dati locali':'Offline · dati locali';el.previousElementSibling.classList.toggle('offline',!navigator.onLine);}}window.addEventListener('online',connection);window.addEventListener('offline',connection);
  saveNotes=function(){oldSaveNotes();persist();};window.addEventListener('storage',e=>{if([legacyKey,previousKey,olderKey,older4Key,older5Key,older6Key].includes(e.key)){checkLegacy();if(legacyChanged)render()}});
  render();
})();