// Local, rule-based arrival planner. Durations are editable time boxes.
(function(root){
'use strict';
const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3));
const clock=n=>[Math.floor(n/60),n%60].map(x=>String(x).padStart(2,'0')).join(':');
const fail=s=>{throw Error(s)};
const matches=(a,b)=>a.date===b.date && a.time && b.time &&
 minutes(a.time)<minutes(b.time)+(b.duration||1) && minutes(b.time)<minutes(a.time)+(a.duration||1);

function resolve(t,w){
 const iso=w.match(/\b\d{4}-\d\d-\d\d\b/)?.[0];
 const day=w.match(/(?:giorno|il)\s+(\d{1,2})\b/i)?.[1];
 const time=w.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/);
 if(!time||(!day&&!iso))fail('Indica giorno e ora, per esempio “giorno 29 alle 18:30”.');
 const options=[];
 for(const leg of t.legs||[{city:t.destination,start:t.start,end:t.end}]){
  if(/edimburgo|edinburgh|\bEDI\b/i.test(w)&&!/edimburgo|edinburgh/i.test(leg.city))continue;
  const start=leg.start||iso,end=leg.end||iso||start;
  if(!start||start>end)continue;
  if(iso){
   if(start<=iso&&iso<=end&&Number.isFinite(Date.parse(iso))&&new Date(iso).toISOString().slice(0,10)===iso)options.push({leg,date:iso});
   continue;
  }
  for(let n=Date.parse(start),i=0;n<=Date.parse(end)&&i<=370;n+=86400000,i++){
   const date=new Date(n).toISOString().slice(0,10);
   if(Number(date.slice(-2))===Number(day))options.push({leg,date});
  }
 }
 if(options.length!==1)fail('Data o tappa ambigua. Controlla il viaggio e indica la data AAAA-MM-GG.');
 const {leg,date}=options[0];
 const bookings=[...(t.bookings||[]),...(leg.bookings||[])].filter(b=>b.status==='Confermato');
 const hotels=bookings.filter(b=>{
  const d=b.details||{};
  return (b.kind==='Alloggio'||d.documentType==='stay')&&(!d.checkInDate||d.checkInDate<=date)&&(!d.checkOutDate||date<d.checkOutDate);
 });
 const fixed=[];
 const arrival=Number(time[1])*60+Number(time[2]);
 for(const b of bookings){
  const d=b.details||{};
  for(const k of ['','departure','arrival','checkIn','checkOut']){
   const time=d[k?k+'Time':'time'];
   // The booked arrival itself anchors the plan.
   if(k==='arrival'&&time&&minutes(time)===arrival&&d.documentType==='flight')continue;
   if(time&&d[k?k+'Date':'date']===date)fixed.push({date,time,title:b.title+' · '+time});
  }
 }
 return {date,city:leg.city,legId:leg.id,hotels,fixed,arrival,
  bags:/zain|bagagl|valigi/i.test(w)&&!/senza (?:zaini|bagagli)/i.test(w),
  quiet:/tranquill|relax|ripos/i.test(w),margin:45,meal:60,ride:50,last:30,
  indoor:/pioggia|maltempo/i.test(w),skip:/senza (?:cena|pasto)/i.test(w),
  place:'',food:'',mode:0,hotel:hotels.length===1?0:-1,cost:''};
}
function revise(p,w){
 const q={...p};
 const delay=w.match(/(?:ritardo|posticipa|sposta|imprevisto)\D{0,12}(\d+)\s*min/i);
 const time=w.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
 if(delay)q.arrival+=Number(delay[1]);
 else if(time)q.arrival=Number(time[1])*60+Number(time[2]);
 if(/maltempo|pioggia|coperto/i.test(w))q.indoor=true;
 if(/aperto|sole/i.test(w))q.indoor=false;
 if(/senza cena|salta (?:la )?cena/i.test(w))q.skip=true;
 if(/aggiungi cena/i.test(w))q.skip=false;
 if(/taxi/i.test(w))q.mode=1;
 if(/tram|bus/i.test(w))q.mode=0;
 for(const [key,name] of Object.entries({meal:'cena',margin:'margine',ride:'tragitto',last:'ultimo tratto'})){
  const m=w.match(new RegExp(name+'[^0-9]{0,8}([0-9]+) *min','i'));
  if(m)q[key]=Number(m[1]);
 }
 if(JSON.stringify(q)===JSON.stringify(p))fail('Modifica non riconosciuta. Usa uno degli esempi.');
 return q;
}
function build(p){
 const b=p.hotels[p.hotel],hotel=b?[b.details?.accommodation||b.title,b.details?.address].filter(Boolean).join(' · '):'Alloggio da scegliere';
 const airport='Aeroporto · '+p.city,center='Centro · '+p.city;
 const rows=[];
 let n=p.arrival;
 function add(title,duration,location,notes,kind='Attività'){
  if(!Number.isInteger(duration)||duration<1||n+duration>=1440)fail('Controlla le durate. Per ora il piano deve finire prima di mezzanotte.');
  rows.push({title,duration,location,notes,kind,date:p.date,time:clock(n),fixed:false,...(p.legId?{legId:p.legId}:{})});
  n+=duration;
 }
 add('Arrivo e margine',p.margin,airport,p.bags?'Uscita con zaini e tempo per ritardi':'Uscita e tempo per ritardi');
 add(p.mode?'Taxi verso il centro':'Mezzi pubblici verso il centro',p.ride,center,p.mode?'Verifica disponibilità e preventivo':'Verifica bus o tram, fermata e ultima corsa','Trasferimento');
 if(!p.mode)add(p.indoor?'Pausa al coperto':p.bags||p.quiet?'Pausa tranquilla':'Breve passeggiata',25,p.place||center,p.bags?'Cerca posti a sedere e verifica accesso con zaini':'Scegli una sosta vicino alla fermata');
 if(!p.skip)add('Cena',p.meal,p.food||center,'Verifica apertura, disponibilità e distanza dalla sosta');
 add('Verso l’alloggio',p.last,hotel,'Taxi da verificare · arrivo previsto '+clock(n+p.last),'Trasferimento');
 return rows;
}
function conflicts(rows,other){
 return rows.flatMap(r=>other.filter(a=>matches(r,a)).map(a=>r.time+' · '+r.title+' ↔ '+a.title));
}
const api={resolve,revise,build,conflicts,clock,minutes};
if(typeof module==='object')module.exports=api;
else root.ETEvening=api;
})(globalThis);
