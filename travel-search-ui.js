(function(){
'use strict';
const S=ETSearch,geo=ETWeather.create();
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
let state;
const key=id=>'et-public-map:'+id;
function card(t,p,rows){
 const id=t.id+':'+(p.legId||'')+':'+p.city;
 if(state?.id!==id){
  state={id,cities:[],pack:null,focus:'',status:'',route:null};
  try{state.pack=JSON.parse(localStorage.getItem(key(id)))}catch{}
 }
 state.rows=rows;
 state.cityName=p.city;
 state.transit=(t.transportComparisons||[]).filter(x=>x.departureAt.slice(0,10)===p.date);
 return '<details id="travel-search"><summary>Ristoranti, mappa e percorsi</summary><div id="geo-body">'+body(state)+'</div></details>';
}
function transport(s){
 const records=s.transit.map(x=>`<article class="item"><b>${esc(x.originLabel)} → ${esc(x.destinationLabel)}</b>
 <p>Partenza di confronto · ${esc(x.departureAt)}</p>
 ${x.options.map(o=>{
  const price=o.prices.slice().sort((a,b)=>Date.parse(b.checkedAt)-Date.parse(a.checkedAt))[0];
  const source=/^https:\/\//i.test(o.source.url)?`<a href="${esc(o.source.url)}" target="_blank" rel="noopener noreferrer">${esc(o.source.label)}</a>`:esc(o.source.label);
  return `<p>${esc(o.title)} · ${esc(o.fare)} · ${o.durationMinutes===null?'durata ignota':o.durationMinutes+' min'}<br>
  ${price?'Totale manuale per '+x.partySize+' · '+esc(price.amount+' '+price.currency+' · '+ETDataChoice.stamp(price.checkedAt)):'Costo ignoto'}
  <br>Fonte dichiarata · ${source} · ${esc(ETDataChoice.stamp(o.checkedAt))}</p>`;
 }).join('')}</article>`).join('');
 return `<h3>Orari e tariffe</h3><p>Verifica le corse prima di partire. I confronti del giorno sono inseriti a mano e possono riguardare altre tratte.</p>
 ${/edimburgo|edinburgh/i.test(s.cityName)?'<p>Fonti ufficiali da consultare online. Nessun prezzo verificato automaticamente.<br> <a target="_blank" rel="noreferrer" href="https://edinburghtrams.com/tickets">Edinburgh Trams · biglietti</a> · <a target="_blank" rel="noreferrer" href="https://www.lothianbuses.com/airport/">Lothian Buses · aeroporto</a></p>':''}
 ${records||'Nessun confronto salvato. Orari e costi ignoti.'}
 <button class="secondary" onclick="ETSmartUI.view('transport')">Inserisci o confronta tariffe</button>`;
}
function body(s){
 const pack=s.pack;
 const list=pack?.items||[];
 const kinds={restaurant:'Ristorante',cafe:'Caffè',fast_food:'Pasto veloce'};
 const ranked=list.map((v,i)=>({...v,i})).filter(v=>Object.hasOwn(kinds,v.kind)).sort((a,b)=>Number(b.kind===s.focus)-Number(a.kind===s.focus));
 const rows=s.rows;
 return `<p>Ricerca facoltativa. Il classificatore locale Naive Bayes ordina per tipo di locale. Nessuna verifica di prezzi o disponibilità.</p>
 ${ETDataChoice.notice(s.id,['city','osm','road'])}
 <form class="v5-form" onsubmit="ETGeo.find(event)">
 <label>Città pubblica<input required name="city" maxlength="65" value="${esc(s.city||'')}" placeholder="Edimburgo"></label>
 <button>Cerca centro città</button></form>
 ${s.cities.map((c,i)=>`<button type="button" onclick="ETGeo.load(${i})">Scarica zona · ${esc(c.label)}</button>`).join('')}
 <p role="status">${esc(s.status)}</p>
 ${pack?`<p><b>${esc(pack.label)}</b> · copia del ${esc(ETDataChoice.stamp(pack.time))}<br>Base OSM · ${esc(pack.sourceTime||'data ignota')}. Dati potenzialmente superati.</p>
 <form class="v5-form" onsubmit="ETGeo.rank(event)"><label>Preferenza locale<input name="preference" maxlength="120" placeholder="Cena tipica, caffè o panino veloce"></label><button>Ordina offline</button>
 <details><summary>AI locale facoltativa · circa 408 MB</summary>
 <p>Qwen3 suggerisce un locale fra i primi nove risultati usando nome, tipo e cucina. Può sbagliare. Richiede memoria e può essere lento sul telefono. Le preferenze restano qui.</p>
 ${ETDataChoice.notice('device',['model'])}
 <label>File locale facoltativo · Qwen3-0.6B-Q4_K_M.gguf di Unsloth<input name="modelFile" type="file" accept=".gguf"></label>
 <button type="button" onclick="ETGeo.recommend(this)">Suggerisci con Qwen3</button>
 <button type="button" class="secondary" onclick="ETGuide.cancel()">Interrompi</button>
 <button type="button" class="secondary" onclick="ETGeo.removeModel(this)">Rimuovi modello</button>
 <p role="status" data-ai></p>
 </details></form>
 <small>${s.focus?'Prima · '+kinds[s.focus]:'Ordine della fonte'} · entro 900 m dal centro. Orari originali da verificare.</small>
 <div style="max-height:300px;overflow:auto">${ranked.slice(0,20).map(v=>`<article class="item"><b>${esc(v.name)}</b> · ${kinds[v.kind]} ${esc(v.cuisine)}<br>Orari · ${esc(v.hours||'ignoti')}<br><a href="https://www.openstreetmap.org/${esc(v.ref)}" target="_blank" rel="noreferrer">Fonte OSM</a>
 ${ETNavigation.button([v])}<button type="button" onclick="ETGeo.pick(${v.i},'food')">Per cena</button>
 <button type="button" onclick="ETGeo.pick(${v.i},'place')">Per la sosta</button></article>`).join('')||'Nessun locale'}</div>
 <button class="secondary" onclick="ETGeo.remove()">Elimina copia locale</button>`:''}
 <p>Per la mappa controlla le coordinate (latitudine, longitudine). Lascia vuoti i punti ignoti. Per l’hotel puoi indicare un incrocio vicino.</p>
 <form class="v5-form" onsubmit="ETGeo.draw(event)">
 ${rows.map((r,i)=>{
  const point=i===1?pack?.center:s.selected?.[r.location];
  return `<label>${i+1} · ${esc(r.location)}<input name="p${i}" placeholder="lat, lon" value="${esc(s.inputs?.[i]?.name===r.location?s.inputs[i].value:point?point.lat+', '+point.lon:'')}"></label>`;
 }).join('')}
 ${list.filter(x=>x.kind==='airport').map(v=>`<button type="button" class="secondary" onclick="this.form.elements.p0.value='${Number(v.lat)}, ${Number(v.lon)}';this.form.dispatchEvent(new Event('input'))">Parti da ${esc(v.name)}</button>`).join('')}
 <button>Disegna offline</button><button name="external" value="yes">Apri punti nel navigatore</button><button name="road" value="yes">Calcola in auto con OSRM</button></form>
 <div id="geo-chart"></div>
 ${transport(s)}
 <small>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors · ODbL</a> · Overpass, OSRM. Centro città da Open-Meteo / GeoNames.</small>`;
}
function refresh(s){
 const el=document.getElementById('geo-body');
 if(s===state&&el)el.innerHTML=body(s);
}
async function run(kind,label,task){
 const s=state;
 if(s.busy)return;
 s.busy=true;
 try{
  if(!await ETDataChoice.ask(kind,s.id,label,kind==='osm'?s.pack?.time:undefined)||state!==s)return;
  s.status='Ricerca in corso…';
  refresh(s);
  await task(s);
 }catch(e){s.status=ETDataChoice.fallback(e,s.pack)}
 finally{s.busy=false;refresh(s)}
}
window.ETGeo={card,
 find(e){
  e.preventDefault();
  const city=e.target.elements.city.value.trim();
  if(!ETWeather.validCity(city))return alert('Inserisci solo il nome della città.');
  state.city=city;state.cities=[];
  run('city',city,async s=>{s.cities=await geo.search(city);s.status=s.cities.length?'Scegli il centro corretto.':'Nessun risultato.'});
 },
 load(i){
  const c=state.cities[i];
  run('osm',c.label,async s=>{
   const pack=await S.search(c);
   if(s!==state)return;
   localStorage.setItem(key(s.id),JSON.stringify(pack));
   Object.assign(s,{pack,cities:[],selected:Object.create(null),inputs:[],status:'Copia salvata.'});
  });
 },
 async recommend(button){
  const form=button.form,output=form.querySelector('[data-ai]');
  const text=form.elements.preference.value.trim();
  if(!navigator.serviceWorker?.controller){output.textContent='Ricarica la pagina dopo l’installazione offline per usare il modello.';return}
  if(!text){output.textContent='Scrivi prima una preferenza.';return}
  const items=state.pack.items.filter(x=>['cafe','restaurant','fast_food'].includes(x.kind))
   .sort((a,b)=>Number(b.kind===state.focus)-Number(a.kind===state.focus));
  if(!items.length){output.textContent='Non ci sono locali da confrontare.';return}
  button.disabled=true;
  try{
   const match=await ETGuide.select(items,text,msg=>output.textContent=msg,form.elements.modelFile.files[0]);
   output.textContent=match?'Consiglio AI · '+match.name+' · verifica orari e prezzi nella scheda.':'Nessuna scelta. Puoi usare Ordina offline.';
  }catch{output.textContent='AI non disponibile. Verifica spazio, memoria e connessione. Puoi usare Ordina offline.'}
  finally{button.disabled=false}
 },
 async removeModel(button){
  button.form.querySelector('[data-ai]').textContent=await ETGuide.remove()?'Modello rimosso.':'Attendi la fine dell’operazione.';
 },
 rank(e){e.preventDefault();state.focus=S.classify(e.target.elements.preference.value);refresh(state)},
 pick(i,k){
  const v=state.pack.items[i],form=document.querySelector('#evening > form');
  state.selected??=Object.create(null);
  state.selected[v.name]=v;
  state.inputs=[];
  form.elements[k].value=v.name;
  form.elements.wish.value='';
  form.requestSubmit();
  document.getElementById('travel-search').open=true;
 },
 remove(){localStorage.removeItem(key(state.id));state.pack=null;state.selected=null;state.inputs=[];state.status='Copia rimossa.';refresh(state)},
 async draw(e){
  e.preventDefault();
  const s=state,form=e.target,out=document.getElementById('geo-chart'),points=[];
  form.oninput=()=>{s.inputs=null;out.textContent='Coordinate cambiate. Ridisegna la mappa.'};
  out.textContent='';
  s.inputs=s.rows.map((r,i)=>({name:r.location,value:form.elements['p'+i].value.trim()}));
  for(const [i,x] of s.inputs.entries()){
   if(!x.value)continue;
   const point=S.coord(x.value);
   if(!point){out.textContent='Coordinate non valide alla tappa '+(i+1);return}
   points.push({...point,n:i+1});
  }
  if(e.submitter?.name==='external'&&points.length){
   if(points.length<s.rows.length&&!confirm('Mancano coordinate. Aprire solo le tappe '+points.map(p=>p.n).join(', ')+'?'))return;
   ETNavigation.open(points,points.length===1?'place':'driving');return;
  }
  if(points.length<2){out.textContent='Servono almeno due punti.';return}
  out.innerHTML=S.chart(points)+'Tratteggio in linea d’aria. Solo tappe con coordinate. Nessun percorso calcolato.';
  if(e.submitter?.name!=='road')return;
  const label=points.map(p=>p.n+' · '+p.lat.toFixed(5)+', '+p.lon.toFixed(5)).join(' / ');
  if(!await ETDataChoice.ask('road',s.id,label)||!out.isConnected){
   out.insertAdjacentHTML('beforeend',ETDataChoice.notice(s.id,['road']));return
  }
  const button=form.querySelector('[name=road]');
  button.disabled=true;
  const token=s.inputs;
  try{
   const r=await S.route(points);
   if(s.inputs===token)out.innerHTML=S.chart(points,r.line)+`OSRM · ${esc(ETDataChoice.stamp(r.time))} · ${r.km} km, ${r.minutes} min stimati in auto tra i punti indicati, senza traffico live. Agenda invariata.`;
  }catch(e){if(s.inputs===token)out.append(' OSRM non disponibile. '+ETDataChoice.problem(e))}
  finally{button.disabled=false}
 }
};
})();
