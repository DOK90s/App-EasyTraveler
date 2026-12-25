/* V5: local multi-trip workspace. No requests containing personal trip data. */
(function(){
  'use strict';
  const key='easytraveler-v5-trips-route-v4',legacyKey='easytraveler-v5-trips',legacyMarkerKey='easytraveler-v4-legacy-marker';
  const routes=['oneway','roundtrip','multileg'],routeLabels={oneway:'Solo andata',roundtrip:'Andata e ritorno',multileg:'Multi-tratta'};
  function fingerprint(s){s=String(s??'');let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return s.length+':'+(h>>>0)}
  let legacyChanged=false;try{const raw=localStorage.getItem(legacyKey),mark=localStorage.getItem(legacyMarkerKey);if(mark===null)localStorage.setItem(legacyMarkerKey,fingerprint(raw));else legacyChanged=mark!==fingerprint(raw)}catch{}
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
    x.expenses=Array.isArray(x.expenses)?x.expenses:[];
    x.tasks=Array.isArray(x.tasks)?x.tasks:[];
    x.notes=String(x.notes||'');
    return x;
  }
  let book, editIndex=-1, tripEditor=false;
  try { const data=JSON.parse(localStorage.getItem(key)||localStorage.getItem(legacyKey)||'null');
    if(data && Array.isArray(data.trips) && data.trips.length && Number.isInteger(data.active) && data.active>=0 && data.active<data.trips.length)
      book={active:data.active,trips:data.trips.map(cleanTrip),device:data.device};
  }catch(e){}
  if(!book) book={active:0,trips:[cleanTrip(state)]};
  book.trips=ETBackup.ensureIds(book.trips);book.schemaVersion=ETBackup.VERSION;book.activeId=book.trips[book.active].id;
  state=clone(book.trips[book.active]);
  let themeDark=state.dark;try{const t=localStorage.getItem('easytraveler-theme');if(t!==null)themeDark=t==='dark';else if(book.device&&['dark','light'].includes(book.device.theme))themeDark=book.device.theme==='dark';}catch(e){}state.dark=themeDark;book.device={theme:themeDark?'dark':'light'};
  function persist(){
    book.trips[book.active]=clone(state);book.schemaVersion=ETBackup.VERSION;book.activeId=state.id;book.device={theme:themeDark?'dark':'light'};
    try{localStorage.setItem(key,JSON.stringify(book));}catch(e){document.getElementById('v5-status').textContent='Salvataggio non riuscito: memoria del dispositivo piena o bloccata.';}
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
    return '<form class="v5-form" onsubmit="ET5.saveTrip(event)"><label>Nome del viaggio<input name="trip" maxlength="120" required value="'+esc(state.trip)+'"></label><label>Tipo di viaggio (compagnia)<select name="mode">'+selectedMode()+'</select></label><label>Tipo di percorso<select name="routeType" onchange="ET5.editorRouteChanged(this)">'+routeOptions(state.routeType,active)+'</select></label>'+destination+'<label>Partecipanti (separati da virgola)<input name="participants" value="'+esc(state.participants.join(', '))+'"></label><div class="row"><button>Salva viaggio</button><button type="button" class="secondary" onclick="ET5.closeEditor()">Chiudi</button></div><div class="notice"><b>'+(active?'Organizza le destinazioni':draft?'Multi-tratta in preparazione':'Più mete in un solo viaggio')+'</b><br>'+(active?'Modifica ogni tappa separatamente.':'Puoi attivare il percorso anche senza aver scelto la prima città.')+'<br><button type="button" class="secondary" onclick="ET5.activateMultiFromEditor()">'+(active?'Gestisci tappe':draft?'Continua multi-tratta':'Attiva multi-tratta')+'</button></div></form>';
  }
  function mapView(){
    const active=state.legs?ETLegs.active(state):null,city=active?.city||state.destination,ready=!!city&&navigator.onLine,rows=state.activities.filter(x=>!active||x.legId===active.id);
    return panel('<h2>Destinazione e navigazione</h2>'+(active?'<label class="v5-form">Tappa da consultare<select aria-label="Destinazione mappa" onchange="ETMulti.select(this.value)">'+state.legs.map(s=>'<option value="'+s.id+'" '+(active.id===s.id?'selected':'')+'>'+esc(s.city)+'</option>').join('')+'</select></label>':'<p>'+esc(city||'Nessuna destinazione impostata')+'</p>')+'<p class="muted">'+(city?'Apri '+esc(city)+' nel navigatore scelto.':'Aggiungi una destinazione prima di aprire la mappa.')+'</p><div class="row"><button onclick="openMap(\'google\')" '+(ready?'':'disabled')+'>Google Maps ↗</button><button class="secondary" onclick="openMap(\'apple\')" '+(ready?'':'disabled')+'>Apple Maps ↗</button></div><p class="muted">Solo dopo il tocco viene aperto il servizio esterno con il nome della città. Le attività salvate restano consultabili offline; la navigazione richiede connessione.</p><h2>Attività della destinazione</h2>'+(rows.length?rows.map(x=>'<div class="item"><b>'+esc(x.title)+'</b><br><small>'+esc(x.date?niceDate(x.date):'Data da assegnare')+' · '+esc(x.time)+'</small></div>').join(''):'<p class="muted">Nessuna attività associata.</p>'));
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
  function saveTripFields(form,forceType){if(!form.reportValidity())return false;const f=new FormData(form),next=clone(state),type=forceType||String(f.get('routeType')||state.routeType);next.trip=String(f.get('trip')||'Nuovo viaggio').trim();if(!next.legs){next.destination=String(f.get('destination')||'').trim();next.start=String(f.get('start')||'');}next.mode=f.get('mode');next.participants=String(f.get('participants')||'').split(',').map(p=>p.trim()).filter(Boolean).slice(0,30);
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
      return heading+`<div class="item"><div class="flex"><span><b>${esc(x.time)}</b> · ${esc(x.title)}<br><small>${x.fixed?'Vincolante':'Flessibile'}${x.location?' · '+esc(x.location):''}${state.legs?' · '+esc(ETLegs.list(state).find(s=>s.id===x.legId)?.city||'Tappa non assegnata'):''}</small></span><div class="row small-actions"><button class="secondary" onclick="ET5.editActivity(${i})">Modifica</button><button class="secondary" onclick="ET5.deleteActivity(${i})">Elimina</button></div></div></div>`;
    }).join('');
    return panel(`<h2>Programma flessibile</h2><p class="muted">Organizza le giornate, modifica orari e luoghi o segna una prenotazione come vincolante.</p>${rows||'<div class="notice">Nessuna tappa. Aggiungi la prima!</div>'}<h2 class="day">${activity?'Modifica attività':'Nuova attività'}</h2><form class="v5-form" onsubmit="ET5.saveActivity(event)"><label>Attività<input name="title" required maxlength="160" value="${esc(activity?.title||'')}"></label><div class="grid"><label>Data<input name="date" type="date" value="${esc(activity?.date||(ETLegs.active(state)?.start||state.start))}"></label><label>Ora<input name="time" type="time" required value="${esc(activity?.time||'14:00')}"></label></div>${state.legs?'<label>Destinazione<select name="legId">'+state.legs.map(s=>'<option value="'+s.id+'" '+(s.id===(activity?.legId||state.activeLegId)?'selected':'')+'>'+esc(s.city)+'</option>').join('')+'</select></label>':''}<label>Luogo / indirizzo (facoltativo)<input name="location" maxlength="180" value="${esc(activity?.location||'')}"></label><label class="switch"><input type="checkbox" name="fixed" ${activity?.fixed?'checked':''}> Vincolante</label><div class="row"><button>${activity?'Salva modifiche':'Aggiungi'}</button>${activity?'<button type="button" class="secondary" onclick="ET5.cancelEdit()">Annulla</button>':''}</div></form>`);
  }
  const localDay=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const localTime=(d=new Date())=>String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
  function dashboard(){
    const today=localDay(),now=localTime(),spent=sum(),budget=Number(state.budget)||0,remaining=budget-spent;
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
    return `<section class="hero journey-ticket">${ticketArt}<div class="hero-copy"><small class="eyebrow">${esc(tripStatus)} • IL TUO VIAGGIO</small><h2>${esc(state.trip)}</h2><div class="destination">${esc(state.legs?ETLegs.summary(state.legs).route:state.destination||'Destinazione da definire')}</div><div class="ticket-meta"><span>${esc(dateRange)}</span><span>${esc(state.mode)}${state.participants.length?' · '+state.participants.length+' partecipanti':''}</span></div></div></section>
    <div class="grid metric-grid">${panel(`<div class="metric-label">Budget residuo</div><div class="stat">${money(remaining)}</div><div class="meter ${remaining<0?'over':''}" role="progressbar" aria-label="Budget impiegato" aria-valuenow="${Math.round(spentPct)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${spentPct}%"></span></div><small>${money(spent)} spesi${budget?'':' · imposta budget'}</small><div><button class="text-btn" onclick="goto('more');moreTab('budget')">Budget &#8250;</button></div>`)}${panel(`<div class="metric-label">Preparativi</div><div class="stat">${complete}/${total}</div><div class="meter" role="progressbar" aria-label="Checklist completata" aria-valuenow="${preparePct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${preparePct}%"></span></div><small>${total?preparePct+'% completato':'Nessun compito'}</small><div><button class="text-btn" onclick="goto('more');moreTab('tasks')">Checklist &#8250;</button></div>`)}</div>
    ${panel(section('Prossime tappe','Agenda',"goto('agenda')")+ (upcoming.length?upcoming.map(x=>`<div class="timeline-item"><div class="timeline-time">${esc(x.time||'--:--')}</div><div class="timeline-title">${esc(x.title)}<small>${esc(x.date?niceDate(x.date):'Data da assegnare')}${x.location?' · '+esc(x.location):''}${state.legs?' · '+esc(ETLegs.list(state).find(s=>s.id===x.legId)?.city||'Tappa non assegnata'):''}</small></div><span class="tag ${x.fixed?'fixed':''}">${x.fixed?'Vincolante':'Libera'}</span></div>`).join(''):'<p class="muted">Nessuna tappa futura. Organizza il prossimo giorno.</p>'))}
    ${panel('<div class="service-label">Dal tuo programma · funzionano offline</div><h2 style="margin-top:5px">Da tenere a mente</h2>'+tips.map(t=>'<div class="local-tip"><span class="tip-mark" aria-hidden="true">i</span>'+esc(t)+'</div>').join(''))}
    <div class="status-strip"><span class="status-dot ${navigator.onLine?'':'offline'}"></span><span id="local-connection">${navigator.onLine?'Online · dati locali':'Offline · dati locali'}</span></div>`;
  }
  let pendingBackup=null, backupStatus='', backupBusy=false, backupReadToken=0;
  let backupChoices={};let backupOptions={restoreActive:true,restoreSettings:true};
  function fileShareAvailable(){try{return typeof File==='function'&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&navigator.canShare({files:[new File(['{}'],'EasyTraveler-backup.json',{type:'application/json'})]});}catch(e){return false}}
  function backupBook(){persist();return clone(book)}
  function showBackup(){const nav=document.querySelector('#content > .row');if(nav&&!nav.querySelector('[data-sync-tab]')){const b=document.createElement('button');b.type='button';b.dataset.syncTab='true';b.className=more==='sync'?'':'secondary';b.textContent='Profilo e backup';b.onclick=()=>moreTab('sync');nav.append(b)}
    if(more!=='sync')return;
    const c=document.getElementById('content');
    let review='';
    if(pendingBackup){
      const diff=pendingBackup.diff;
      const summary=t=>esc(t.destination||'Destinazione non definita')+' · '+esc(t.start?niceDate(t.start):'Date da definire')+' · '+esc(money(t.budget))+' budget · '+t.activities.length+' tappe · '+t.tasks.length+' preparativi';
      const detailed=t=>esc(JSON.stringify({periodo:[t.start,t.end],partecipanti:t.participants,budget:t.budget,spese:t.expenses,agenda:t.activities,checklist:t.tasks,note:t.notes,ricordi:t.memories,avvisi:t.alerts,tipo:t.mode,itinerario:t.legs,tappaAttiva:t.activeLegId},null,2));
      review=panel(`<div class="service-label">Controllo prima dell’importazione</div><h2 style="margin-top:5px">Rivedi il backup</h2><p class="muted">${diff.newTrips.length} nuovi · ${diff.identical.length} già identici · ${diff.conflicts.length} conflitti. Nessuna modifica applicata.</p>
        ${diff.newTrips.length?'<p><b>Nuovi viaggi:</b> '+diff.newTrips.map(t=>esc(t.trip)).join(', ')+'</p>':''}
        ${diff.conflicts.map(x=>`<section class="backup-conflict"><h3>${esc(x.local.trip)}</h3><div class="backup-compare"><div><small>SU QUESTO DISPOSITIVO</small><p>${summary(x.local)}</p></div><div><small>DAL BACKUP</small><p>${summary(x.incoming)}</p></div></div><details><summary>Confronta tutti i dati</summary><h4>Locale</h4><pre>${detailed(x.local)}</pre><h4>Backup</h4><pre>${detailed(x.incoming)}</pre></details><div role="radiogroup" aria-label="Risoluzione del conflitto" class="backup-choices">${[['local','Mantieni il viaggio locale'],['both','Mantieni entrambi (nuova copia importata)'],['import','Usa il backup e conserva la versione locale come copia']].map(([value,label])=>`<label class="backup-choice"><input type="radio" name="conflict-${x.id}" value="${value}" ${backupChoices[x.id]===value?'checked':''} onchange="ET52.choose('${x.id}',this.value)"> <span>${label}</span></label>`).join('')}</div></section>`).join('')}
        <div class="backup-choices"><label class="backup-choice"><input type="checkbox" id="backup-restore-theme" onchange="ET52.option('restoreSettings',this.checked)" ${backupOptions.restoreSettings?'checked':''}> <span>Ripristina le impostazioni del dispositivo (tema ${pendingBackup.incoming.device.theme==='dark'?'scuro':'chiaro'})</span></label><label class="backup-choice"><input type="checkbox" id="backup-restore-active" onchange="ET52.option('restoreActive',this.checked)" ${backupOptions.restoreActive?'checked':''}> <span>Apri il viaggio selezionato nel backup</span></label></div><div class="notice">L’importazione non elimina viaggi esistenti. Se scegli la versione del backup, la precedente viene conservata come copia indipendente.</div><div class="row"><button id="backup-apply" onclick="ET52.applyBackup()" ${diff.conflicts.every(x=>backupChoices[x.id])?'':'disabled'}>Applica importazione</button><button class="secondary" onclick="ET52.cancelBackup()">Annulla</button></div>`);
    }
    c.insertAdjacentHTML('beforeend',panel(`<div class="service-label">Modalità privata · offline</div><h2 style="margin-top:5px">Backup locale su File</h2><p>Un file JSON contiene viaggi, agenda, budget, checklist, note, tema e avvisi. Ripristinalo anche dopo aver cancellato i dati del browser.</p><div class="backup-count"><span class="stat">${book.trips.length}</span><span>${book.trips.length===1?'viaggio salvato':'viaggi salvati'}<br><small>Solo su questo dispositivo</small></span></div><div class="backup-actions"><button onclick="ET52.download()">Scarica sul telefono</button><label class="backup-file-label">Ripristina da File<input type="file" id="backup-file" accept=".json,application/json" onchange="ET52.readFile(this.files[0])" ${backupBusy?'disabled':''}></label>${fileShareAvailable()?'<button type="button" class="secondary backup-share" onclick="ET52.shareFile()">Salva/condividi backup</button>':''}</div><p class="service-note">Su iPhone salva il backup nell’app File (Download o Su iPhone); su Android nella cartella Download. Il file rimane fuori dai dati del browser: uscire dall’account o cancellare i dati del sito non elimina il file salvato. Puoi poi ripristinarlo. Nessun backup è creato automaticamente. Il JSON non è cifrato: conservalo in un luogo privato.</p><div role="status" id="backup-result">${backupBusy?'Controllo del file…':esc(backupStatus)}</div>`)+review+panel(ETAccount.html({render,book:backupBook,reviewCloud(incoming,version){const current=backupBook();pendingBackup={incoming,diff:ETBackup.plan(current,incoming),snapshot:JSON.stringify(current),cloudVersion:version};backupChoices={};backupOptions={restoreActive:true,restoreSettings:true};backupStatus='Backup cloud ricevuto. Rivedi prima di applicare.'},cancelCloud(){if(pendingBackup?.cloudVersion){pendingBackup=null;backupChoices={};backupStatus='Importazione cloud annullata.'}}})));
  }
  window.ET52={
    download(){
      try{const json=ETBackup.encode(backupBook()),blob=new Blob([json],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='EasyTraveler-backup-'+localDay()+'.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);backupStatus='Backup preparato. Controlla la cartella dei file scaricati.';render()}catch(e){backupStatus='Impossibile esportare: '+e.message;render()}
    },
    async shareFile(){try{if(!fileShareAvailable()){backupStatus='Usa Scarica backup JSON per salvare nell’app File.';render();return}const json=ETBackup.encode(backupBook()),file=new File([json],'EasyTraveler-backup-'+localDay()+'.json',{type:'application/json'});await navigator.share({files:[file],title:'Backup EasyTraveler'});backupStatus='Condivisione conclusa. Verifica di aver selezionato Salva su File.';render()}catch(e){backupStatus=e.name==='AbortError'?'Salvataggio annullato.':'Non è stato possibile aprire il menu di condivisione. Usa Scarica backup JSON.';render()}},
    option(k,v){if(['restoreActive','restoreSettings'].includes(k))backupOptions[k]=Boolean(v)},
    readFile(file){const token=++backupReadToken;pendingBackup=null;backupChoices={};backupOptions={restoreActive:true,restoreSettings:true};backupStatus='';
      if(!file){backupBusy=false;render();return}
      if(file.size>ETBackup.MAX_BYTES){backupBusy=false;backupStatus='File troppo grande: limite 2 MB. Nessun dato modificato.';render();return}
      backupBusy=true;render();const reader=new FileReader();
      reader.onload=()=>{if(token!==backupReadToken)return;backupBusy=false;try{const incoming=ETBackup.decode(String(reader.result)),current=backupBook();pendingBackup={incoming,diff:ETBackup.plan(current,incoming),snapshot:JSON.stringify(current)};backupStatus='File valido. Rivedi le modifiche prima di applicarle.'}catch(e){backupStatus='Importazione bloccata: '+e.message+' Nessun dato modificato.'}render()};
      reader.onerror=()=>{if(token!==backupReadToken)return;backupBusy=false;backupStatus='Impossibile leggere il file. Nessun dato modificato.';render()};reader.readAsText(file);
    },
    choose(id,value){if(!pendingBackup||!pendingBackup.diff.conflicts.some(x=>x.id===id)||!['local','both','import'].includes(value))return;backupChoices[id]=value;const btn=document.getElementById('backup-apply');if(btn)btn.disabled=!pendingBackup.diff.conflicts.every(x=>backupChoices[x.id])},
    cancelBackup(){backupReadToken++;backupBusy=false;pendingBackup=null;backupChoices={};backupOptions={restoreActive:true,restoreSettings:true};backupStatus='Importazione annullata. Nessun dato modificato.';render()},
    applyBackup(){
      if(!pendingBackup)return;
      try{const current=backupBook();if(JSON.stringify(current)!==pendingBackup.snapshot){pendingBackup.diff=ETBackup.plan(current,pendingBackup.incoming);pendingBackup.snapshot=JSON.stringify(current);backupChoices={};backupStatus='I dati locali sono cambiati. Rivedi di nuovo le scelte.';render();return}
        const result=ETBackup.apply(current,pendingBackup.incoming,backupChoices,backupOptions);
        localStorage.setItem(key,JSON.stringify(result.book));
        book=result.book;themeDark=book.device.theme==='dark';try{localStorage.setItem('easytraveler-theme',book.device.theme)}catch(e){}state=clone(book.trips[book.active]);state.dark=themeDark;editIndex=-1;tripEditor=false;
        if(pendingBackup.cloudVersion)ETAccount.reviewed(pendingBackup.cloudVersion);pendingBackup=null;backupChoices={};backupOptions={restoreActive:true,restoreSettings:true};backupStatus='Importazione completata · '+result.added+' nuovi, '+result.copied+' copie importate, '+result.restored+' ripristinati con copia locale, '+result.skipped+' invariati.';render();
      }catch(e){backupStatus='Importazione non applicata: '+e.message+' Nessun viaggio eliminato.';render()}
    }
  };
  function commitSmart(proposal){if(proposal.kind==='planner'){state=ETPlanner.apply(state,proposal.proposal,proposal.approvals);editIndex=-1;tripEditor=false;persist();return}const before=state.activities.length;const next=ETSmartCore.apply(state,proposal);if(next.legs&&next.activities.length>before)next.activities[next.activities.length-1]=ETLegs.activityFor(next,next.activities.at(-1),next.activeLegId);if(next.legs&&proposal.kind==='route')throw Error('Ottimizza le tappe manualmente per un viaggio multi-tratta.');state=next;editIndex=-1;tripEditor=false;persist();}
  render=function(){
    oldRender();
    bar.innerHTML='<div class="flex"><label class="trip-selector"><small>IL TUO VIAGGIO</small><select aria-label="Seleziona viaggio" onchange="ET5.switchTrip(this.value)">'+book.trips.map((t,i)=>'<option value="'+i+'" '+(i===book.active?' selected':'')+'>'+esc(i===book.active?state.trip:t.trip)+'</option>').join('')+'</select></label><button class="secondary" onclick="ET5.newTrip()">+ Nuovo</button></div>'+(!tripEditor?'<div class="trip-options"><label class="trip-mode-quick"><small>Compagnia</small><select aria-label="Tipo di viaggio" onchange="ET5.changeMode(this.value)">'+selectedMode()+'</select></label><label class="trip-mode-quick"><small>Percorso</small><select aria-label="Tipo di percorso" onchange="ET5.changeRoute(this.value)">'+routeOptions(state.routeType,!!state.legs)+'</select></label></div><div class="flex trip-meta"><small>'+(state.start?niceDate(state.start):'')+(state.end?' – '+niceDate(state.end):'')+'</small><button class="text-btn" onclick="ET5.openEditor()">Modifica viaggio</button></div>':tripForm())+'<small id="v5-status" role="status"></small>'+(legacyChanged?'<div class="notice">È stata rilevata una modifica in una vecchia scheda. I dati della nuova versione non sono stati sovrascritti. Chiudi la vecchia scheda. Per recuperare eventuali modifiche esporta il backup dalla versione precedente e importalo qui.</div>':'');
    if(tab==='agenda')document.getElementById('content').innerHTML=newAgenda();
    if(tab==='map')document.getElementById('content').innerHTML=mapView();
    if(tab==='home') document.getElementById('content').innerHTML=dashboard();
    if(tab==='more'){showBackup();ETCollabLive.mount({active:more==='collab-live',render});ETSmartUI.mount({active:more==='smart',render,trip:()=>clone(state),commit:commitSmart});}
    if(tab==='home'){ETCollabLive.banner();ETSmartUI.home({render,trip:()=>clone(state),commit:commitSmart});}
    if(tab==='discover')ETSmartUI.discovery({render,trip:()=>clone(state),commit:commitSmart});
    document.getElementById('heading').textContent=({home:'Il mio viaggio',agenda:'Agenda',map:'Mappe',discover:'Scopri',more:'Strumenti'})[tab];
    document.getElementById('theme').textContent=state.dark?'☀':'☾';
    document.querySelector('meta[name=theme-color]').content=state.dark?'#191a1c':'#f4efe6';
    ETMulti.mount({trip:()=>clone(state),render,editing:tripEditor,setRoute:changeRoute,commit:x=>{state=x;persist()}});
    persist();
  };
  window.ET5={
    switchTrip(value){const i=Number(value);if(!Number.isInteger(i)||i<0||i>=book.trips.length)return;persist();book.active=i;state=clone(book.trips[i]);state.dark=themeDark;editIndex=-1;tripEditor=false;render();},
    newTrip(){persist();const x=cleanTrip({...clone(seed),id:ETBackup.id(),trip:'Nuovo viaggio',destination:'',budget:0,expenses:[],activities:[],tasks:[],notes:'',memories:[],start:'',end:'',participants:[],dark:state.dark});book.trips.push(x);book.active=book.trips.length-1;state=clone(x);editIndex=-1;tripEditor=true;render();bar.scrollIntoView({block:'start'});},
    changeMode(mode){if(!modes.includes(mode))return;state.mode=mode;render();},
    openEditor(){tripEditor=true;render();},
    closeEditor(){tripEditor=false;render();},
    changeRoute(type){changeRoute(type)},editorRouteChanged(select){const label=document.getElementById('return-field');if(label)label.hidden=select.value!=='roundtrip'},
    saveTrip(e){e.preventDefault();if(!saveTripFields(e.target))return;if(state.routeType==='multileg'&&!state.legs){goto('home');ETMulti.activate()}else render()},
    activateMultiFromEditor(){const form=document.querySelector('#trip-bar form');if(!form||!saveTripFields(form,'multileg'))return;goto('home');ETMulti.activate()},
    editActivity(i){editIndex=i;render();document.querySelector('#content form').scrollIntoView({block:'center'});},
    cancelEdit(){editIndex=-1;render();},
    deleteActivity(i){if(confirm('Eliminare questa attività?')){state.activities.splice(i,1);editIndex=-1;render();}},
    saveActivity(e){e.preventDefault();const f=new FormData(e.target);let x={title:f.get('title').trim(),date:f.get('date'),time:f.get('time'),location:f.get('location').trim(),fixed:f.has('fixed')};if(state.legs){try{x=ETLegs.activityFor(state,x,String(f.get('legId')||''))}catch(e){alert(e.message);return}}if(editIndex>=0)state.activities[editIndex]=x;else state.activities.push(x);editIndex=-1;render();}
  };
  openMap=function(provider){const city=state.legs?ETLegs.active(state)?.city:state.destination;if(!city||!navigator.onLine)return;const q=encodeURIComponent(city);window.open(provider==='google'?'https://www.google.com/maps/search/?api=1&query='+q:'https://maps.apple.com/?q='+q,'_blank','noopener,noreferrer')};
  const baseSetField=setField;setField=function(k,v){if(state.legs&&['destination','start','end'].includes(k)){alert('Modifica le destinazioni nella sezione Itinerario.');render();return}baseSetField(k,v)};
  setDark=function(v){themeDark=Boolean(v);state.dark=themeDark;try{localStorage.setItem('easytraveler-theme',themeDark?'dark':'light');}catch(e){}render();};
  function connection(){const el=document.getElementById('local-connection');if(el){el.textContent=navigator.onLine?'Online · dati locali':'Offline · dati locali';el.previousElementSibling.classList.toggle('offline',!navigator.onLine);}}window.addEventListener('online',connection);window.addEventListener('offline',connection);
  saveNotes=function(){oldSaveNotes();persist();};window.addEventListener('storage',e=>{if(e.key===legacyKey){try{legacyChanged=localStorage.getItem(legacyMarkerKey)!==fingerprint(localStorage.getItem(legacyKey));if(legacyChanged)render()}catch{}}});
  render();
})();