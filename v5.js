/* V5: local multi-trip workspace. No requests containing personal trip data. */
(function(){
  'use strict';
  const key='easytraveler-v5-trips';
  const clone=o=>JSON.parse(JSON.stringify(o));
  const modes=['Da sola/o','Coppia','Amici','Famiglia'];
  const dateOK=s=>typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  function cleanTrip(t){
    const base=clone(seed);
    const x={...base,...t};
    x.trip=String(x.trip||'Nuovo viaggio').slice(0,120);
    x.destination=String(x.destination||'').slice(0,160);
    x.mode=modes.includes(x.mode)?x.mode:'Da sola/o';
    x.start=dateOK(x.start)?x.start:'';
    x.end=dateOK(x.end)?x.end:'';
    x.participants=Array.isArray(x.participants)?x.participants.filter(p=>typeof p==='string').slice(0,30):[];
    x.activities=Array.isArray(x.activities)?x.activities:[];
    x.expenses=Array.isArray(x.expenses)?x.expenses:[];
    x.tasks=Array.isArray(x.tasks)?x.tasks:[];
    x.notes=String(x.notes||'');
    return x;
  }
  let book, editIndex=-1, tripEditor=false;
  try { const data=JSON.parse(localStorage.getItem(key)||'null');
    if(data && Array.isArray(data.trips) && data.trips.length && Number.isInteger(data.active) && data.active>=0 && data.active<data.trips.length)
      book={active:data.active,trips:data.trips.map(cleanTrip)};
  }catch(e){}
  if(!book) book={active:0,trips:[cleanTrip(state)]};
  state=clone(book.trips[book.active]);
  let themeDark=state.dark;try{const t=localStorage.getItem('easytraveler-theme');if(t!==null)themeDark=t==='dark';}catch(e){}state.dark=themeDark;
  function persist(){
    book.trips[book.active]=clone(state);
    try{localStorage.setItem(key,JSON.stringify(book));}catch(e){document.getElementById('v5-status').textContent='Salvataggio non riuscito: memoria del dispositivo piena o bloccata.';}
  }
  const main=document.querySelector('main.app');
  const bar=document.createElement('section'); bar.id='trip-bar'; bar.className='tripbar';
  document.getElementById('content').before(bar);
  const oldRender=render; const oldSaveNotes=saveNotes;
  const niceDate=s=>{if(!dateOK(s))return 'Senza data'; return s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4)};
  function selectedMode(){return modes.map(m=>'<option'+(m===state.mode?' selected':'')+'>'+esc(m)+'</option>').join('')}
  function tripForm(){
    return `<form class="v5-form" onsubmit="ET5.saveTrip(event)"><label>Nome del viaggio<input name="trip" maxlength="120" required value="${esc(state.trip)}"></label><label>Destinazione<input name="destination" maxlength="160" required value="${esc(state.destination)}"></label><label>Tipo di viaggio<select name="mode">${selectedMode()}</select></label><div class="grid"><label>Partenza<input type="date" name="start" value="${esc(state.start)}"></label><label>Ritorno<input type="date" name="end" value="${esc(state.end)}"></label></div><label>Partecipanti (separati da virgola)<input name="participants" value="${esc(state.participants.join(', '))}"></label><div class="row"><button>Salva viaggio</button><button type="button" class="secondary" onclick="ET5.closeEditor()">Chiudi</button></div></form>`;
  }
  function newAgenda(){
    const activity=editIndex>=0?state.activities[editIndex]:null;
    const items=state.activities.map((x,i)=>({x,i})).sort((a,b)=>((a.x.date||'9999')+' '+a.x.time).localeCompare((b.x.date||'9999')+' '+b.x.time));
    let last=null;
    const rows=items.map(({x,i})=>{
      const d=x.date||'';const heading=d!==last?'<h3 class="day">'+esc(niceDate(d))+'</h3>':'';last=d;
      return heading+`<div class="item"><div class="flex"><span><b>${esc(x.time)}</b> · ${esc(x.title)}<br><small>${x.fixed?'Vincolante':'Flessibile'}${x.location?' · '+esc(x.location):''}</small></span><div class="row small-actions"><button class="secondary" onclick="ET5.editActivity(${i})">Modifica</button><button class="secondary" onclick="ET5.deleteActivity(${i})">Elimina</button></div></div></div>`;
    }).join('');
    return panel(`<h2>Programma flessibile</h2><p class="muted">Organizza le giornate, modifica orari e luoghi o segna una prenotazione come vincolante.</p>${rows||'<div class="notice">Nessuna tappa. Aggiungi la prima!</div>'}<h2 class="day">${activity?'Modifica attività':'Nuova attività'}</h2><form class="v5-form" onsubmit="ET5.saveActivity(event)"><label>Attività<input name="title" required maxlength="160" value="${esc(activity?.title||'')}"></label><div class="grid"><label>Data<input name="date" type="date" value="${esc(activity?.date||state.start)}"></label><label>Ora<input name="time" type="time" required value="${esc(activity?.time||'14:00')}"></label></div><label>Luogo / indirizzo (facoltativo)<input name="location" maxlength="180" value="${esc(activity?.location||'')}"></label><label class="switch"><input type="checkbox" name="fixed" ${activity?.fixed?'checked':''}> Vincolante</label><div class="row"><button>${activity?'Salva modifiche':'Aggiungi'}</button>${activity?'<button type="button" class="secondary" onclick="ET5.cancelEdit()">Annulla</button>':''}</div></form>`);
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
    return `<section class="hero journey-ticket">${ticketArt}<div class="hero-copy"><small class="eyebrow">${esc(tripStatus)} • IL TUO VIAGGIO</small><h2>${esc(state.trip)}</h2><div class="destination">${esc(state.destination||'Destinazione da definire')}</div><div class="ticket-meta"><span>${esc(dateRange)}</span><span>${esc(state.mode)}${state.participants.length?' · '+state.participants.length+' partecipanti':''}</span></div></div></section>
    <div class="grid metric-grid">${panel(`<div class="metric-label">Budget residuo</div><div class="stat">${money(remaining)}</div><div class="meter ${remaining<0?'over':''}" role="progressbar" aria-label="Budget impiegato" aria-valuenow="${Math.round(spentPct)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${spentPct}%"></span></div><small>${money(spent)} spesi${budget?'':' · imposta budget'}</small><div><button class="text-btn" onclick="goto('more');moreTab('budget')">Budget &#8250;</button></div>`)}${panel(`<div class="metric-label">Preparativi</div><div class="stat">${complete}/${total}</div><div class="meter" role="progressbar" aria-label="Checklist completata" aria-valuenow="${preparePct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${preparePct}%"></span></div><small>${total?preparePct+'% completato':'Nessun compito'}</small><div><button class="text-btn" onclick="goto('more');moreTab('tasks')">Checklist &#8250;</button></div>`)}</div>
    ${panel(section('Prossime tappe','Agenda',"goto('agenda')")+ (upcoming.length?upcoming.map(x=>`<div class="timeline-item"><div class="timeline-time">${esc(x.time||'--:--')}</div><div class="timeline-title">${esc(x.title)}<small>${esc(x.date?niceDate(x.date):'Data da assegnare')}${x.location?' · '+esc(x.location):''}</small></div><span class="tag ${x.fixed?'fixed':''}">${x.fixed?'Vincolante':'Libera'}</span></div>`).join(''):'<p class="muted">Nessuna tappa futura. Organizza il prossimo giorno.</p>'))}
    ${panel('<div class="service-label">Dal tuo programma · funzionano offline</div><h2 style="margin-top:5px">Da tenere a mente</h2>'+tips.map(t=>'<div class="local-tip"><span class="tip-mark" aria-hidden="true">i</span>'+esc(t)+'</div>').join(''))}
    ${panel('<div class="service-label">Funzionalità in arrivo</div><h2 style="margin-top:5px">Compagno di viaggio</h2><p class="service-note">Meteo in tempo reale, suggerimenti AI, sincronizzazione e notifiche condivise non sono ancora attivi. Per ora i dati rimangono su questo dispositivo.</p>')}
    <div class="status-strip"><span class="status-dot ${navigator.onLine?'':'offline'}"></span><span id="local-connection">${navigator.onLine?'Online · dati locali':'Offline · dati locali'}</span></div>`;
  }
  render=function(){
    oldRender();
    bar.innerHTML=`<div class="flex"><label class="trip-selector"><small>IL TUO VIAGGIO</small><select aria-label="Seleziona viaggio" onchange="ET5.switchTrip(this.value)">${book.trips.map((t,i)=>'<option value="'+i+'"'+(i===book.active?' selected':'')+'>'+esc(i===book.active?state.trip:t.trip)+'</option>').join('')}</select></label><button class="secondary" onclick="ET5.newTrip()">+ Nuovo</button></div><div class="flex trip-meta"><small>${esc(state.mode)}${state.start?' · '+niceDate(state.start):''}${state.end?' – '+niceDate(state.end):''}</small><button class="text-btn" onclick="ET5.openEditor()">Modifica</button></div>${tripEditor?tripForm():''}<small id="v5-status" role="status"></small>`;
    if(tab==='agenda')document.getElementById('content').innerHTML=newAgenda();
    if(tab==='home') document.getElementById('content').innerHTML=dashboard();
    document.getElementById('heading').textContent=({home:'Il mio viaggio',agenda:'Agenda',map:'Mappe',discover:'Scopri',more:'Strumenti'})[tab];
    document.getElementById('theme').textContent=state.dark?'☀':'☾';
    document.querySelector('meta[name=theme-color]').content=state.dark?'#191a1c':'#f4efe6';
    persist();
  };
  window.ET5={
    switchTrip(value){const i=Number(value);if(!Number.isInteger(i)||i<0||i>=book.trips.length)return;persist();book.active=i;state=clone(book.trips[i]);state.dark=themeDark;editIndex=-1;tripEditor=false;render();},
    newTrip(){persist();const x=cleanTrip({...clone(seed),trip:'Nuovo viaggio',destination:'',budget:0,expenses:[],activities:[],tasks:[],notes:'',memories:[],start:'',end:'',participants:[],dark:state.dark});book.trips.push(x);book.active=book.trips.length-1;state=clone(x);editIndex=-1;tripEditor=true;render();bar.scrollIntoView({block:'start'});},
    openEditor(){tripEditor=true;render();},
    closeEditor(){tripEditor=false;render();},
    saveTrip(e){e.preventDefault();const f=new FormData(e.target);if(f.get('start')&&f.get('end')&&f.get('end')<f.get('start')){alert('Il ritorno deve essere successivo alla partenza.');return;}state.trip=f.get('trip').trim();state.destination=f.get('destination').trim();state.mode=f.get('mode');state.start=f.get('start');state.end=f.get('end');state.participants=f.get('participants').split(',').map(p=>p.trim()).filter(Boolean).slice(0,30);tripEditor=false;render();},
    editActivity(i){editIndex=i;render();document.querySelector('#content form').scrollIntoView({block:'center'});},
    cancelEdit(){editIndex=-1;render();},
    deleteActivity(i){if(confirm('Eliminare questa attività?')){state.activities.splice(i,1);editIndex=-1;render();}},
    saveActivity(e){e.preventDefault();const f=new FormData(e.target);const x={title:f.get('title').trim(),date:f.get('date'),time:f.get('time'),location:f.get('location').trim(),fixed:f.has('fixed')};if(editIndex>=0)state.activities[editIndex]=x;else state.activities.push(x);editIndex=-1;render();}
  };
  setDark=function(v){themeDark=Boolean(v);state.dark=themeDark;try{localStorage.setItem('easytraveler-theme',themeDark?'dark':'light');}catch(e){}render();};
  function connection(){const el=document.getElementById('local-connection');if(el){el.textContent=navigator.onLine?'Online · dati locali':'Offline · dati locali';el.previousElementSibling.classList.toggle('offline',!navigator.onLine);}}window.addEventListener('online',connection);window.addEventListener('offline',connection);
  saveNotes=function(){oldSaveNotes();persist();};
  resetDemo=function(){if(confirm('Ripristinare solo il viaggio selezionato ai dati dimostrativi? Gli altri viaggi restano invariati.')){state=cleanTrip(seed);state.dark=themeDark;editIndex=-1;render();}};
  render();
})();