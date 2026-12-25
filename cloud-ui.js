/* Local-first account and explicit cloud backup UI. */
(function(root){
  'use strict';
  let mode='login',status='',busy=false,prepared=null,known=null,bound=null;
  const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const c=()=>ETCloud.client;
  const cloudTimeKey=u=>'easytraveler-cloud-last-backup:'+u;
  function recordCloud(version){try{const u=c().identity()?.uid;if(u&&typeof version==='string'&&Number.isFinite(Date.parse(version)))localStorage.setItem(cloudTimeKey(u),version)}catch{}}
  function lastCloud(u){try{const t=localStorage.getItem(cloudTimeKey(u));if(t&&Number.isFinite(Date.parse(t)))return new Date(t).toLocaleString('it-IT')}catch{}return ''}
  const online=()=>navigator.onLine;
  const err=e=>{
    const code=String(e.code||e.message||'');
    if(code==='PERSISTENCE_UNAVAILABLE')return 'Questo browser non permette di conservare la sessione. Riprova lasciando Resta connessa/o disattivato.';
    if(code==='SESSION_ALREADY_ACTIVE')return 'Esci prima di accedere con un altro account.';
    if(code==='NETWORK')return 'Connessione non disponibile. I viaggi locali restano accessibili.';
    if(code==='EMAIL_NOT_VERIFIED')return 'Verifica prima il tuo indirizzo email.';
    if(/Formato o versione del backup non supportati|Versione archivio non supportata/.test(code))return 'Il backup richiede una versione più recente di EasyTraveler. Aggiorna prima di riscriverlo.';
    if(code==='REMOTE_TOO_LARGE')return 'Il backup supera il limite cloud. Puoi comunque scaricare il file locale.';
    if(code.includes('ALREADY_EXISTS')||code.includes('FAILED_PRECONDITION')||e.status===409||e.status===412)return 'Il backup remoto è cambiato: aggiornalo, rivedi i dati e riprova.';
    if(code.includes('INVALID_LOGIN')||code.includes('INVALID_PASSWORD')||code.includes('EMAIL_NOT_FOUND'))return 'Email o password non valide.';
    if(code.includes('WEAK_PASSWORD'))return 'Scegli una password di almeno 8 caratteri.';
    if(code.includes('EMAIL_EXISTS'))return 'Impossibile creare l’account. Prova ad accedere o recuperare la password.';
    if(code.includes('TOO_MANY_ATTEMPTS'))return 'Troppi tentativi. Riprova più tardi.';
    if(code==='SESSION_CHANGED'||code==='SIGN_IN_REQUIRED'||code==='SESSION_EXPIRED')return 'Sessione terminata. Accedi di nuovo.';
    if(e.status===403||code.includes('PERMISSION_DENIED'))return 'Servizio cloud non disponibile o accesso non autorizzato.';
    return 'Operazione non riuscita. Nessun dato locale eliminato.';
  };
  function redraw(){if(bound)bound.render()}
  function button(label,fn,secondary=false,disabled=false){return '<button type="button" class="'+(secondary?'secondary':'')+'" onclick="ETAccount.'+fn+'()" '+(disabled?'disabled':'')+'>'+label+'</button>'}
  function html(ctx){
    bound=ctx;const user=c().identity(),disable=busy||!online();
    if(c().loading?.())return '<h2>Controllo account</h2><p>Puoi consultare i viaggi locali mentre carichiamo il profilo.</p>';
    const common='<div class="service-label">Backup online · account riservato</div><h2 style="margin-top:5px">Backup online privato</h2><p class="service-note">Viaggi sempre disponibili offline. Nessun viaggio viene caricato senza la tua conferma. Il backup include i campi delle prenotazioni confermati, ma non PDF, foto o il testo OCR non confermato. Scarica i file singolarmente. Se scegli Resta connessa/o, Firebase conserva la sessione su questo dispositivo senza salvare la password. Su dispositivi condivisi lascia disattivata questa opzione.</p>';
    let body='';
    if(!user){
      body='<div class="notice"><b>Non connesso</b><br>Accedi con il tuo account per salvare o ripristinare il backup online. Il backup su File funziona anche senza account.</div><div class="backup-account-actions">'+button('Accesso','login',mode!=='login',busy)+button('Registrazione','signup',mode!=='signup',busy)+button('Password dimenticata','resetMode',mode!=='reset',busy)+'</div><form class="v5-form" onsubmit="ETAccount.submit(event)"><label>Email<input id="account-email" type="email" autocomplete="email" required maxlength="254"></label>'+(mode==='reset'?'':'<label>Password<input id="account-password" type="password" autocomplete="'+(mode==='signup'?'new-password':'current-password')+'" required '+(mode==='signup'?'minlength="8"':'')+'></label>')+(mode==='reset'?'':'<label class="backup-choice"><input id="account-remember" type="checkbox"><span>Resta connessa/o su questo dispositivo personale</span></label>')+'<button '+(disable?'disabled':'')+'>'+({login:'Accedi',signup:'Crea account',reset:'Invia richiesta di recupero'})[mode]+'</button></form><p class="service-note">Il recupero password non cancella viaggi, backup o impostazioni locali.</p>';
    }else{
      body='<div class="notice"><b>'+esc(user.email)+'</b><br>'+(user.verified?'Email verificata · account connesso':'Email da verificare · backup online non ancora disponibile')+'</div>';
      if(!user.verified){body+='<div class="backup-account-actions">'+button('Invia email di verifica','sendVerification',false,disable)+button('Ho verificato l’email','verify',true,disable)+'</div>'}
      else{
        body+='<p class="service-note">'+(lastCloud(user.uid)?'Ultimo backup online verificato: '+esc(lastCloud(user.uid)):'Nessuna data di backup online verificata su questo dispositivo.')+'</p><div class="backup-account-actions">'+button('Salva online','prepare',false,disable||ctx.canUpload?.()===false)+button('Ripristina backup online','download',true,disable)+'</div>';
        if(prepared)body+='<div class="backup-conflict"><h3>Conferma caricamento</h3><p>Il backup contiene '+prepared.count+' viaggi e le impostazioni. '+(prepared.version?'Sostituirà esclusivamente la versione cloud che hai appena controllato.':'Crea il tuo primo backup privato.')+'</p><div class="backup-account-actions">'+button('Conferma e salva online','upload',false,disable)+button('Annulla','cancel',true,busy)+'</div></div>';
        body+='<p class="service-note">Il cloud è legato al tuo account, non condiviso. Limite 850 KB; per archivi più grandi usa il file JSON. Il recupero cloud conserva gli altri viaggi locali e chiede conferma per ogni conflitto.</p>';
      }
      body+=button('Esci','logout',true,busy);
    }
    return common+(!online()?'<div class="notice">Offline: il backup online non è disponibile. Il backup su File resta disponibile.</div>':'')+body+'<div role="status" id="cloud-result">'+esc(busy?'Operazione in corso…':status)+'</div>';
  }
  async function run(fn){if(busy)return;if(!online()){status='Sei offline.';redraw();return}busy=true;redraw();try{await fn()}catch(e){prepared=null;status=err(e)}finally{busy=false;redraw()}}
  async function remote(){return c().read()}
  root.ETAccount={html,login(){mode='login';status='';redraw()},signup(){mode='signup';status='';redraw()},resetMode(){mode='reset';status='';redraw()},
    submit(e){e.preventDefault();const email=document.getElementById('account-email').value.trim(),password=document.getElementById('account-password')?.value,remember=document.getElementById('account-remember')?.checked===true;run(async()=>{if(mode==='reset'){try{await c().reset(email)}catch(e){if(!String(e.code).includes('EMAIL_NOT_FOUND'))throw e}status='Se esiste un account per questa email, riceverai le istruzioni per recuperare la password.';return}const u=mode==='signup'?await c().signUp(email,password,remember):await c().signIn(email,password,remember);known=null;prepared=null;status=u.verified?'Account connesso.':'Account connesso: verifica l’email per accedere al cloud.'})},
    async logout(){if(busy)return;if(window.ETCollabLive?.isBusy()){status='Attendi la conclusione della operazione condivisa prima di uscire.';redraw();return}const uid=c().identity()?.uid;if(!uid)return;const pending=window.ETCollabLive?.pendingFor(uid)||0;if(pending&&!confirm('Ci sono '+pending+' modifiche condivise non risolte. Uscendo verranno eliminate solo da questo dispositivo. Vuoi uscire comunque?'))return;busy=true;redraw();try{await c().signOut();window.ETCollabLive?.clearAccount(uid);try{localStorage.removeItem(cloudTimeKey(uid))}catch{}known=null;prepared=null;bound?.cancelCloud();status='Disconnesso. Tutti i viaggi personali e i backup su File restano sul dispositivo.'}catch(e){status=err(e)}finally{busy=false;redraw()}},
    sendVerification(){run(async()=>{await c().sendVerification();status='Email di verifica richiesta. Controlla la casella e lo spam.'})},
    verify(){run(async()=>{const u=await c().check();status=u.verified?'Email verificata. Il cloud è disponibile.':'Email non ancora verificata.'})},
    download(){run(async()=>{prepared=null;const r=await remote();if(!r){known=null;status='Nessun backup trovato. Puoi crearne uno con Prepara backup cloud.';return}recordCloud(r.version);const incoming=ETBackup.decode(r.payload);known={version:r.version,uid:c().identity().uid};bound.reviewCloud(incoming,r.version);status='Backup remoto ricevuto. Rivedi e conferma l’importazione.'})},
    prepare(){if(bound?.canUpload?.()===false){status='Archivio non leggibile. Ripristina prima di salvare online.';redraw();return}run(async()=>{prepared=null;const r=await remote(),local=bound.book(),payload=ETBackup.encode(local);if(new TextEncoder().encode(payload).length>ETCloud.MAX)throw Error('REMOTE_TOO_LARGE');const uid=c().identity().uid;
      if(r){recordCloud(r.version);const incoming=ETBackup.decode(r.payload);const same=JSON.stringify(incoming)===JSON.stringify(local);
        if(!same&&!(known&&known.uid===uid&&known.version===r.version&&known.reviewed)){known={uid,version:r.version,reviewed:false};bound.reviewCloud(incoming,r.version);status='Il backup cloud è diverso. Rivedi le differenze e applica le scelte prima di preparare il caricamento.';return}}
      prepared={uid,version:r?.version||null,payload,snapshot:JSON.stringify(local),count:local.trips.length};status='Controlla riepilogo e conferma separatamente.'})},
    reviewed(version){if(known&&known.version===version)known.reviewed=true},
    upload(){const p=prepared;if(!p)return;run(async()=>{if(c().identity()?.uid!==p.uid||JSON.stringify(bound.book())!==p.snapshot){prepared=null;status='I dati locali sono cambiati. Prepara nuovamente il backup.';return}const version=await c().write(p.payload,p.version);recordCloud(version);prepared=null;known=null;status='Backup cloud aggiornato.'})},
    cancel(){prepared=null;status='Caricamento annullato.';redraw()}
  };
  let lastUid=null;function authState(){const u=c().identity()?.uid||null;if(lastUid&&lastUid!==u){prepared=null;known=null;bound?.cancelCloud();window.ETCollabLive?.authChanged(lastUid,u)}lastUid=u;if(!busy){if(typeof window.render==='function')window.render();else redraw()}}
  window.addEventListener('easytraveler-auth-state',authState);window.addEventListener('easytraveler-auth-ready',authState);
})(window);
