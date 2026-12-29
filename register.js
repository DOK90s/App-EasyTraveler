(function(){
'use strict';var el=document.getElementById('offline-state'),registration=null,checking=false,lastCheck=0,updateReady=false,initialController=navigator.serviceWorker?.controller||null,currentController=initialController;
function update(){if(el)el.textContent=navigator.onLine?' · Online':' · Offline';}
function notice(text,ready){if(ready)updateReady=true;if(updateReady&&!ready)return;let b=document.getElementById('update-banner');if(!b){b=document.createElement('section');b.id='update-banner';b.className='notice';b.setAttribute('role','status');document.querySelector('main.app').prepend(b)}b.replaceChildren(document.createTextNode(text+' '));if(ready){const button=document.createElement('button');button.type='button';button.textContent='Salva le modifiche e riapri';button.onclick=()=>{if(confirm('Riaprire l’app aggiornata? Prima salva eventuali moduli non ancora confermati. I viaggi già salvati restano sul dispositivo.'))location.reload()};b.append(button)}}
async function check(manual=false){if(!registration||!navigator.onLine||checking)return;const now=Date.now();if(!manual&&now-lastCheck<5*60*1000)return;checking=true;lastCheck=now;try{await registration.update();if(manual&&!registration.installing&&!registration.waiting)notice('Controllo aggiornamento eseguito. Se compare una nuova versione, salva e riapri l’app.',false)}catch(err){if(manual)notice('Aggiornamento non verificabile ora. I dati offline restano disponibili.',false);console.warn('Update check',err)}finally{checking=false}}
window.ETUpdate={check(){check(true)}};
window.addEventListener('online',()=>{update();check(false)});window.addEventListener('offline',update);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')check(false)});update();
if('serviceWorker' in navigator&&window.isSecureContext){
 navigator.serviceWorker.addEventListener('controllerchange',()=>{const next=navigator.serviceWorker.controller;if(currentController&&next&&next!==currentController){
  const ready=()=>{
   if(next.state==='activated'&&navigator.serviceWorker.controller===next)notice('Aggiornamento EasyTraveler pronto.',true);
   if(next.state==='activated'||next.state==='redundant')next.removeEventListener('statechange',ready);
  };
  next.addEventListener('statechange',ready);
  ready();
 }
 currentController=next});
 window.addEventListener('load',async()=>{try{registration=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});registration.addEventListener('updatefound',()=>{const w=registration.installing;if(w)w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)notice('Attivazione aggiornamento in corso.',false)})});if(registration.waiting)notice('Attivazione aggiornamento in corso.',false);check(false)}catch(e){console.warn('Offline cache non attiva',e)}})
}
})();
