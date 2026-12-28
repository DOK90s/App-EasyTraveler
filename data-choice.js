// A deferred download is a reminder only. Never infer Wi-Fi from effectiveType.
(function(){
'use strict';
const prefix='et-wifi-reminder:';
const names={model:'AI facoltativa',osm:'Zona offline',road:'Percorso auto',city:'Ricerca città',places:'Luoghi',weather:'Meteo',ocr:'Lettura documenti'};
const details={
 model:'Modello da Hugging Face e motore da questo sito. Nessun testo o dato di viaggio inviato. Richiede molta memoria. Consigliato Wi-Fi.',
 osm:'Invio del centro pubblico a Overpass per locali e aeroporti. Nessun dato di prenotazione.',
 road:'Invio a OSRM delle coordinate elencate, che potrebbero rivelare il tuo alloggio. Nessun nome o testo.',
 city:'Fino a 5 risultati da Open-Meteo / GeoNames. Invio del nome della città.',
 places:'Fino a 15 luoghi da Wikipedia. Invio delle coordinate del centro città.',
 weather:'Previsioni fino a 7 giorni da Open-Meteo. Invio delle coordinate del centro città.',
 ocr:'Lettore PDF e modelli di testo italiano e inglese. I documenti restano sul dispositivo.'
};
const stamp=time=>time?new Date(time).toLocaleString('it-IT'):'nessuna copia';
function reminder(kind,id){
 try{return localStorage.getItem(prefix+kind+':'+id)==='1'}catch{return false}
}
function notice(id,kinds){
 const waiting=kinds.filter(k=>reminder(k,id)).map(k=>names[k]);
 return waiting.length?'<p class="notice">In attesa del Wi-Fi · '+waiting.join(', ')+'. Controlla la rete e ripeti la richiesta per scaricare.</p>':'';
}
function ask(kind,id,label='',last=null){
 if(document.getElementById('data-choice'))return Promise.resolve(false);
 const key=prefix+kind+':'+id;
 const dialog=document.createElement('dialog');
 dialog.id='data-choice';
 dialog.setAttribute('aria-labelledby','download-title');
 dialog.innerHTML=`<form method="dialog" class="v5-form">
 <h2 id="download-title">Scaricare adesso?</h2><strong></strong><div></div>
 <small></small><p>Verifica la rete sul telefono. In roaming potresti consumare i giga disponibili.</p>
 <button value="now">Scarica ora anche con rete mobile</button>
 <button value="wifi" class="secondary">Aspetta il Wi-Fi</button>
 <button value="offline" class="secondary" autofocus>Continua offline</button>
 <small>Se aspetti, dovrai riavviare tu il download.</small></form>`;
 dialog.querySelector('strong').textContent=names[kind]+(label?' · '+label:'');
 dialog.querySelector('div').textContent=details[kind];
 const size=kind==='model'?'fino a circa 408 MB':kind==='osm'?'0,3 MB indicativi, variabili con i risultati':kind==='road'?'0,1 MB indicativi, variabili con la distanza':kind==='ocr'?'16,5 MB per il pacchetto completo':'0,01 MB indicativi per i dati testuali, escluso traffico di connessione';
 dialog.querySelector('small').textContent='Stima · '+size+'. '+(kind==='model'?'Versione fissa, riutilizzabile offline.':['city','road'].includes(kind)?'Ricerca temporanea, non salvata.':'Ultimo download · '+stamp(last));
 dialog.querySelector('[value=now]').disabled=!navigator.onLine;
 return new Promise(resolve=>{
  dialog.onclose=()=>{
   const action=dialog.returnValue;
   dialog.remove();
   try{
    if(action==='wifi')localStorage.setItem(key,'1');
    if(action==='offline'||action==='now')localStorage.removeItem(key);
   }catch{if(action==='wifi')alert('Promemoria non salvato. Nessun download avviato.')}
   resolve(action==='now'&&navigator.onLine);
  };
  document.body.append(dialog);
  dialog.showModal();
 });
}
async function ocr(module,prepare){
 const status=await module.offlineStatus();
 if(status.ready&&(prepare||navigator.serviceWorker?.controller))return true;
 if(!navigator.onLine)return false;
 let last;
 try{last=Number(localStorage.getItem('et-ocr-date'))}catch{}
 return ask('ocr','device','',last);
}
function problem(e){
 if(!navigator.onLine)return 'Sei offline.';
 if(e.name==='AbortError')return 'Tempo di attesa esaurito.';
 if(e.status===429)return 'HTTP 429 · troppe richieste. Riprova più tardi.';
 if(e.status)return 'Risposta HTTP '+e.status+'.';
 if(e.name==='QuotaExceededError'||e.name==='SecurityError')return 'Salvataggio locale non disponibile.';
 if(e.name==='TypeError')return 'Connessione non riuscita. Possibili restrizioni di rete o del browser.';
 return 'Risposta incompleta o non valida.';
}
function fallback(e,record){
 return problem(e)+' '+(record?'Copia di '+record.label+' del '+stamp(record.time||record.fetchedAt)+' conservata. Potrebbe essere superata.':'Nessuna copia disponibile. Puoi continuare con il piano manuale.');
}
window.ETDataChoice={ask,notice,ocr,stamp,problem,fallback};
})();
