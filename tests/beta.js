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
 <pre style="white-space:pre-wrap" role="status"></pre></details>`;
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
 panel.querySelector('#live-test').onclick=async e=>{
  const button=e.currentTarget,output=panel.querySelector('pre');
  button.disabled=true;
  output.textContent='Controllo in corso…';
  try{
   const result=await checkPublicServices();
   output.textContent=new Date().toLocaleString('it-IT')+'\n'+result.map(([name,status])=>name+' · '+status).join('\n');
  }finally{button.disabled=false}
 };
});
})();
