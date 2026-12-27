(function(){
'use strict';
const P=ETEvening;
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
let plan,previous=[],base,ctx,message='',pending='';
const snapshot=t=>JSON.stringify([t.id,t.destination,t.start,t.end,t.legs,t.activities,t.bookings,t.expenses,t.budget,t.budgetAllocation,t.party]);
function preview(t){
 const rows=P.build(plan);
 const conflicts=P.conflicts(rows,[...t.activities,...plan.fixed]);
 const remaining=ETBudget.derive(ETPartyUI.budgetTrip(t)).total.remaining;
 const euro=c=>c===null?'ignoto':(c/100).toFixed(2)+' €';
 const cost=plan.cost===''?null:Math.round(Number(plan.cost)*100);
 const old=previous.map(a=>a.time+' '+a.title+' · '+a.duration+' min · '+a.location);
 const stay=plan.hotels[plan.hotel];
 return `<div id="evening-preview">
 <div class="service-label">Anteprima Agenda · ${esc(plan.date)}</div>
 <h2>${esc(plan.city)} · ${P.clock(plan.arrival)}</h2>
 <p>${plan.bags?'Con bagagli · ':''}${plan.quiet?'Ritmo tranquillo · ':''}${plan.indoor?'Al coperto · ':''}Margine ${plan.margin} min</p>
 <p>Fonte locale · ${stay?esc(stay.title)+' · prenotazione confermata, aggiornamento ignoto. Verifica le condizioni di check-in.':'Seleziona un alloggio confermato per completare il piano.'}</p>
 <div class="row">${['A · Mezzi e pausa','B · Taxi diretto in centro, senza pausa'].map((s,i)=>`<button class="${plan.mode===i?'':'secondary'}" type="button" onclick="ETEveningUI.option(${i})">${s}</button>`).join('')}</div>
 <p class="notice">Fasce stimate e modificabili, inclusi gli spostamenti. Nessun orario di servizio, apertura, disponibilità o prezzo verificato. Prevedi anche l’attesa nei tempi scelti.</p>
 ${old.length?'<details open><summary>Prima della modifica</summary>'+old.map(esc).join('<br>')+'</details><h3>Nuova proposta</h3>':''}
 ${rows.map((r,i)=>`<article class="item"><b>${r.time} – ${P.clock(P.minutes(r.time)+r.duration)} · ${r.duration} min</b><br><small>${r.kind}</small><h3>${esc(r.title)}</h3>${esc(r.location)}<br><small>${esc(r.notes)}</small></article>`).join('')}
 <p>${plan.fixed.length?'Vincoli registrati · '+plan.fixed.map(r=>esc(r.title)).join(', '):''}</p>
 <p role="alert">${conflicts.length?'Conflitti · '+conflicts.map(esc).join('<br>'):'Nessuna sovrapposizione rilevata. Per impegni senza durata si controlla solo l’ora di inizio.'}</p>
 ${ETGeo.card(t,plan,rows)}
 <section id="evening-map" class="item"><div class="service-label">Mappa schematica · ${esc(plan.city)}</div>
 <p>Ordine delle tappe, senza scala né percorsi calcolati. Luoghi indicativi se non specificati.</p>
 ${rows.map((r,i)=>`<div style="display:flex;gap:14px;align-items:start"><div style="text-align:center"><strong style="display:block;border-radius:50%;background:#16574f;color:white;width:30px;line-height:30px">${i+1}</strong>${i<rows.length-1?'↓':''}</div><div style="padding-bottom:18px;overflow-wrap:anywhere"><b>${r.time} · ${esc(r.title)}</b><br>${esc(r.location)}</div></div>`).join('')}</section>
 <h3>Budget · simulazione</h3>
 <p>Residuo contabile ${euro(remaining)}. Stima extra inserita · ${euro(cost)}. Residuo ipotetico ${remaining===null||cost===null?'ignoto':euro(remaining-cost)}. Prezzi mancanti esclusi. Nessun addebito. Conferma separatamente eventuali nuove spese in Budget.</p>
 <button type="button" onclick="ETEveningUI.apply()" ${!stay||conflicts.length?'disabled':''}>Conferma sequenza in Agenda</button></div>`;
}
function change(q){
 P.build(q);
 if(plan)previous=P.build(plan);
 plan=q;
 message='';
 ctx.render();
}
window.ETEveningUI={
 seed(w){pending=/aeroport|\bEDI\b/i.test(w)?w:''},
 card(context){
  ctx=context;
  const t=ctx.trip();
  if(base!==snapshot(t)){plan=null;previous=[];message='';base=snapshot(t)}
  if(pending){
   try{const q=P.resolve(t,pending);P.build(q);plan=q;previous=[];message=''}catch(e){message=e.message;plan=null}
   pending='';
  }
  const saved=plan&&ctx.caches?.[plan.legId?t.id+':'+plan.legId:t.id];
  const options=saved&&ETPlanner.matchesCity(plan.city,saved.label)&&saved.items?.length?
   `<small>Idee da Wikipedia · copia del ${esc(ETDataChoice.stamp(saved.fetchedAt))}. Verifica distanza, accesso e orari. I dati possono essere superati.</small>
   <select aria-label="Alternative salvate" onchange="this.form.elements.place.value=this.value"><option value="">Scegli una sosta salvata</option>${saved.items.map(x=>`<option>${esc(x.title)}</option>`).join('')}</select>`:'';
  return `<section class="panel planner-panel" id="evening" style="overflow-wrap:anywhere;scroll-margin-top:90px"><div class="service-label">Assistente locale · regole offline</div>
  <h2>Serata dall’aeroporto</h2>
  <form class="v5-form" oninput="ETEveningUI.dirty()" onsubmit="ETEveningUI.submit(event)">
  <label>${plan?'Modifica la proposta':'Descrivi l’arrivo'}<textarea rows="2" name="wish" maxlength="700" placeholder="${plan?'Ritardo 20 min, pioggia, cena 45 min':'Giorno 29 aeroporto alle 18:30 con zaini'}"></textarea></label>
  ${plan?`<small>Prova “margine 30 min”, “tragitto 55 min”, “ultimo tratto 20 min”, “taxi”, “tram”, “senza cena” o “alle 19:00”.</small>
  <label>Alloggio<select name="hotel"><option value="-1">Scegli</option>${plan.hotels.map((b,i)=>`<option value="${i}" ${plan.hotel===i?'selected':''}>${esc(b.title)}</option>`).join('')}</select></label>
  ${options}<label>Sosta scelta<input name="place" maxlength="150" value="${esc(plan.place)}"></label>
  <label>Ristorante scelto<input name="food" maxlength="150" value="${esc(plan.food)}"></label>
  <label>Solo extra non registrati (€), escluse prenotazioni e spese<input name="cost" type="number" step=".01" min="0" max="1000000" value="${esc(plan.cost)}"></label>`:''}
  <button>${plan?'Aggiorna anteprima':'Proponi una serata'}</button>
  ${plan?'<button type="button" class="secondary" onclick="ETEveningUI.clear()">Scarta bozza</button>':''}</form>
  <p role="status">${esc(message)}</p>${plan?preview(t):''}</section>`;
 },
 dirty(){
  document.querySelectorAll('#evening-preview button').forEach(button=>button.disabled=true);
 },
 submit(e){
  e.preventDefault();
  const f=new FormData(e.target),w=f.get('wish').trim();
  try{
   if(!plan)return change(P.resolve(ctx.trip(),w));
   const q=w?P.revise(plan,w):{...plan};
   for(const k of ['place','food','cost'])q[k]=f.get(k).trim();
   q.hotel=Number(f.get('hotel'));
   change(q);
  }catch(err){document.querySelector('#evening [role=status]').textContent=err.message}
 },
 option(mode){try{change({...plan,mode})}catch(e){alert(e.message)}},
 clear(){plan=null;previous=[];message='';ctx.render()},
 apply(){
  if(!plan||!plan.hotels[plan.hotel])return;
  const t=ctx.trip(),rows=P.build(plan);
  if(snapshot(t)!==base||P.conflicts(rows,[...t.activities,...plan.fixed]).length)return ctx.render();
  if(t.activities.length+rows.length>1000)return alert('Limite attività raggiunto.');
  if(!confirm('Aggiungere le '+rows.length+' voci dell’anteprima? Nessuna spesa sarà registrata.'))return;
  try{ctx.commit({kind:'evening',rows});plan=null;previous=[];base=snapshot(ctx.trip());message='Sequenza aggiunta in Agenda.';ctx.render()}catch(e){alert(e.message)}
 }
};
})();
