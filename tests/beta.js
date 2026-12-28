// Included only in the isolated beta build. Never replace an existing trip.
(function(){
'use strict';
const key='easytraveler-v5-trips-route-v9';
const sample='easytraveler-beta-seed';
const seed=sessionStorage.getItem(sample);
sessionStorage.removeItem(sample);
if(seed==='yes'){
 const book=JSON.parse(localStorage.getItem(key)||'null');
 if(book&&book.active===-1&&book.trips?.length===0){
  const trip={id:crypto.randomUUID(),trip:'Scozia · prova',destination:'Edimburgo',start:'2027-05-29',end:'2027-06-02',budget:500,bookings:[{id:crypto.randomUUID(),kind:'Alloggio',title:'Hotel Aurora (test)',status:'Confermato',cost:120,notes:'',reference:'',url:'',details:{documentType:'stay',checkInDate:'2027-05-29',checkOutDate:'2027-06-02'}}]};
  localStorage.setItem(key,JSON.stringify({...book,active:0,activeId:trip.id,trips:[trip]}));
 }
}
window.addEventListener('load',()=>{
 const panel=document.createElement('details');
 panel.className='panel';
 panel.style.cssText='max-width:680px;margin:12px auto;padding:14px';
 const empty=JSON.parse(localStorage.getItem(key)||'null')?.trips?.length===0;
 panel.open=empty;
 panel.innerHTML=`<summary><b>EasyTraveler Beta · Prova su iPhone</b></summary>
 <p>Ambiente separato. Usa dati fittizi. Accesso cloud e sincronizzazione esclusi.</p>
 <button id="sample-trip">${empty?'Crea il viaggio di prova a Edimburgo':'Apri il planner'}</button>
 <p>Per provare senza rete, attendi il salvataggio offline, attiva la modalità aereo e riapri la beta. Controlla che l’Agenda conservi le scelte confermate.</p>
 <p id="cache-state"></p>
 <details><summary>Test dei servizi online</summary>
 <p>Circa 0,5 MB indicativi. Invia solo Edimburgo e coordinate pubbliche di prova a Open-Meteo, Wikipedia, Overpass e OSRM. I fornitori vedono l’indirizzo IP. Nessuna prenotazione inviata.</p>
 <button id="live-test">Avvia ora anche con rete mobile</button>
 <p>Per aspettare il Wi-Fi, chiudi questa sezione e riaprila quando vuoi.</p>
 <div role="status" id="checks"></div>
 <small>PASS indica una risposta utilizzabile in questo test. Orari e tariffe dei trasporti restano da verificare. SKIP indica un test saltato.</small></details>`;
 document.getElementById('content').before(panel);
 const state=panel.querySelector('#cache-state');
 state.textContent='Disponibilità offline da verificare.';
 navigator.serviceWorker?.ready.then(()=>{state.textContent='Cache app attiva. Prova la riapertura senza rete.'});
 function planner(){
  panel.open=false;
  if(JSON.parse(localStorage.getItem(key))?.trips?.[0]?.trip==='Scozia · prova')ETPlannerUI.setText('Giorno 29 aeroporto di Edimburgo alle 18:30 con zaini, qualcosa di tranquillo');
  ETSmartUI.open('planner');
 }
 panel.querySelector('#sample-trip').onclick=()=>{
  if(!empty)return planner();
  sessionStorage.setItem(sample,'yes');location.reload();
 };
 if(seed==='yes')planner();
 const button=panel.querySelector('#live-test'),output=panel.querySelector('#checks');
 const labels={city:'Città · Open-Meteo',weather:'Meteo · Open-Meteo',places:'Luoghi · Wikipedia',restaurants:'Locali e aeroporto · Overpass',road:'Auto · OSRM'};
 const results=new Map();
 function show(){
  output.replaceChildren();
  for(const [id,{status,time}] of results){
   const row=document.createElement('p');
   row.textContent=labels[id]+' · '+status+(time?' · '+new Date(time).toLocaleString('it-IT'):'');
   output.append(row);
  }
 }
 button.onclick=async()=>{
  const failed=[...results].filter(([,r])=>!r.status.startsWith('PASS')).map(([id])=>id);
  const ids=failed.length?failed:Object.keys(labels);
  if(!navigator.onLine){
   for(const id of ids)results.set(id,{status:'SKIP · offline',time:Date.now()});
   show();
   return;
  }
  button.disabled=true;
  for(const id of ids)results.set(id,{status:'In corso…'});
  show();
  try{
   await checkPublicServices(ids,(id,status,time)=>{results.set(id,{status,time});show()});
  }finally{
   button.textContent=[...results.values()].every(r=>r.status==='PASS')?'Ripeti tutti i test':'Riprova solo i test non riusciti';
   button.disabled=false;
  }
 };
});
})();
