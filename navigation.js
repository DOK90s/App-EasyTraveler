// External links only. No geolocation, account, API key or automatic redirect.
(function(root){
'use strict';
const modes={walking:'A piedi',driving:'Auto',transit:'Mezzi pubblici',bicycling:'Bicicletta'};
const providers={apple:'Mappe di Apple',google:'Google Maps'};
const key='easytraveler-navigation-provider';
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function point(value){
 if(typeof value==='string')return value.trim();
 if(value&&Number.isFinite(value.lat)&&Number.isFinite(value.lon)&&Math.abs(value.lat)<=90&&Math.abs(value.lon)<=180)
  return value.lat+','+value.lon;
 return '';
}
function link(provider,values,mode='place'){
 if(!own(providers,provider)||!Array.isArray(values))return null;
 const points=values.map(point),place=mode==='place',multi=points.length>2;
 if(!points.length||points.some(x=>!x)||points.length>5)return null;
 if(place?points.length!==1:!own(modes,mode))return null;
 if(multi&&(provider==='apple'||mode==='transit'||points.some(x=>x.includes('|'))))return null;
 const from=points.length>1?points[0]:null,to=points[points.length-1];
 let url;
 if(provider==='apple'){
  url=new URL('https://maps.apple.com/');
  if(place)url.searchParams.set('q',to);
  else if(mode==='bicycling'){
   url.pathname='/directions';
   if(from)url.searchParams.set('source',from);
   url.searchParams.set('destination',to);
   url.searchParams.set('mode','cycling');
  }else{
   if(from)url.searchParams.set('saddr',from);
   url.searchParams.set('daddr',to);
   url.searchParams.set('dirflg',{walking:'w',driving:'d',transit:'r'}[mode]);
  }
 }else{
  url=new URL('https://www.google.com/maps/'+(place?'search':'dir')+'/');
  url.searchParams.set('api','1');
  url.searchParams.set(place?'query':'destination',to);
  if(!place){
   if(from)url.searchParams.set('origin',from);
   url.searchParams.set('travelmode',mode);
   if(multi)url.searchParams.set('waypoints',points.slice(1,-1).join('|'));
  }
 }
 return url.href.length<=2048?url.href:null;
}
function preferred(){
 try{const id=localStorage.getItem(key);if(own(providers,id))return id}catch{}
 return /iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1?'apple':'google';
}
function button(values,mode='place',title='Apri in Mappe'){
 const points=values.map(point);
 if(!points.length||points.some(x=>!x))return '';
 const el=document.createElement('button');
 el.type='button';el.className='secondary';
 el.dataset.navPoints=JSON.stringify(points);el.dataset.navMode=mode;el.textContent=title;
 return el.outerHTML;
}
function open(values,mode='place',provider=preferred()){
 const points=values.map(point);
 if(!points.length||points.some(x=>!x)||document.getElementById('et-navigation'))return;
 const initial=preferred();
 if(!own(providers,provider))provider=initial;
 const dialog=document.createElement('dialog');
 dialog.id='et-navigation';
 dialog.setAttribute('aria-labelledby','nav-title');
 dialog.innerHTML=`<h2 id="nav-title">Apri nel navigatore</h2>
 <div class="nav-services"></div>
 <label>Modalità<select aria-label="Modalità navigatore"></select></label>
 <div class="nav-links"></div>
 <p class="service-note">Solo al tocco del link condividi con il servizio i luoghi indicati e la modalità. Verifica il tragitto nel navigatore. Se non si apre, scegli l’altro servizio.</p>
 <label class="backup-choice"><input type="checkbox"> Ricorda il servizio su questo dispositivo</label>
 <small role="status"></small><button type="button" class="secondary">Chiudi</button>`;
 const select=dialog.querySelector('select'),links=dialog.querySelector('.nav-links'),remember=dialog.querySelector('input');
 const status=dialog.querySelector('[role=status]');
 function save(){
  try{
   if(remember.checked)localStorage.setItem(key,provider);
   else localStorage.removeItem(key);
   status.textContent='';
  }catch{status.textContent='Preferenza disponibile solo in questa finestra.'}
 }
 try{remember.checked=localStorage.getItem(key)===provider}catch{}
 remember.onchange=save;
 const available=points.length===1?{place:'Mostra luogo',...modes}:modes;
 for(const [id,title] of Object.entries(available))select.add(new Option(title,id));
 select.value=own(available,mode)?mode:'walking';
 select.onchange=render;
 function add(tag,text){
  const node=document.createElement(tag);node.textContent=text;links.append(node);return node;
 }
 function render(){
  links.replaceChildren();
  for(const node of dialog.querySelectorAll('[data-provider]')){
   node.setAttribute('aria-pressed',String(node.dataset.provider===provider));
   node.className=node.dataset.provider===provider?'':'secondary';
  }
  const m=select.value;
  if(!navigator.onLine)add('p','Sei offline. Le tappe restano qui. Per la navigazione servono mappe già scaricate o una connessione.');
  if(provider==='apple'&&/Android/i.test(navigator.userAgent)){
   add('p','Su Android Mappe di Apple si apre sul web. Se il browser o la modalità non sono supportati, scegli Google Maps.');
   if(m==='bicycling'){
    const fallback=add('button','Usa Google Maps per la bici');
    fallback.type='button';
    fallback.onclick=()=>{dialog.querySelector('[data-provider=google]').click()};
    return;
   }
  }else if(provider==='apple'&&m==='bicycling')add('p','La bici richiede iOS 18.4 o successivo e copertura locale. Verifica la modalità in Mappe.');
  const split=points.length>2&&!link(provider,points,m);
  if(split)add('p','Apri una tratta alla volta, nell’ordine indicato.');
  if(points.length===1&&m!=='place')add('small','La partenza viene scelta nel navigatore.');
  function entry(group,index){
   const url=link(provider,group,m);
   add('div',(split?index+'. ':'')+group.join(' → '));
   if(!url){add('small','Indirizzo troppo lungo. Abbrevia il luogo.');return}
   const a=add('a','Apri in '+providers[provider]);
   a.href=url;a.rel='noopener noreferrer';a.target='_blank';
  }
  if(split)points.slice(1).forEach((to,i)=>entry([points[i],to],i+1));
  else entry(points,1);
 }
 for(const [id,title] of Object.entries(providers)){
  const b=document.createElement('button');
  b.type='button';b.dataset.provider=id;b.textContent=title;
  b.onclick=()=>{provider=id;if(remember.checked)save();render()};
  dialog.querySelector('.nav-services').append(b);
 }
 dialog.querySelector('button:last-child:not([data-provider])').onclick=()=>dialog.close();
 dialog.onclose=()=>dialog.remove();
 document.body.append(dialog);render();dialog.showModal();
}
if(typeof module==='object')module.exports={link,point};
else{
 root.ETNavigation={link,point,button,open};
 document.addEventListener('click',event=>{
  const b=event.target.closest('button[data-nav-points]');
  if(b)open(JSON.parse(b.dataset.navPoints),b.dataset.navMode);
 });
}
})(globalThis);
