/* V5.4: deterministic local assistant and conservative route planner. No external calls. */
(function(root,factory){if(typeof module==='object')module.exports=factory();else root.ETSmartCore=factory()})(this,function(){
'use strict';
const clone=x=>JSON.parse(JSON.stringify(x));
const budgetData=t=>(typeof module==='object'?require('./budget-core.js'):globalThis.ETBudget).derive(typeof globalThis.ETPartyUI==='object'?globalThis.ETPartyUI.budgetTrip(t):t);
const day=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const mins=s=>/^([01]\d|2[0-3]):[0-5]\d$/.test(s||'')?Number(s.slice(0,2))*60+Number(s.slice(3)):-1;
const dateOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fingerprint=a=>JSON.stringify([a.title,a.date||'',a.time,a.location||'',!!a.fixed]);
const key=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(16)};
const defaults={enabled:true,quiet:true,quietStart:'22:00',quietEnd:'07:00',morning:'08:00',evening:'19:00',remindMinutes:60,summary:true};
function quiet(p,now){if(!p.quiet)return false;const a=mins(p.quietStart),b=mins(p.quietEnd),n=now.getHours()*60+now.getMinutes();return a>=0&&b>=0&&a!==b&&(a<b?n>=a&&n<b:n>=a||n<b)}
function weatherFresh(w,now){return !!(w&&typeof w.fetchedAt==='number'&&w.fetchedAt<=now.getTime()+60000&&now.getTime()-w.fetchedAt<=6*3600000&&Array.isArray(w.days))}
function alerts(trip,prefs={},now=new Date(),weather=null){const p={...defaults,...prefs},out=[],today=day(now),minute=now.getHours()*60+now.getMinutes(),muted=quiet(p,now),flag=n=>trip.alerts?.[n]!==false;
 if(!p.enabled)return {active:[],suppressed:0,quiet:muted};
 const add=(id,priority,title,detail,action)=>out.push({id:trip.id+'|'+id,priority,title,detail,action});
 const items=trip.activities||[],todayItems=items.filter(a=>a.date===today).sort((a,b)=>mins(a.time)-mins(b.time)),remain=todayItems.filter(a=>mins(a.time)>=minute),due=trip.tasks?.filter(x=>!x.done)||[],spent=budgetData(trip).total.knownTotal/100,budget=Number(trip.budget||0);
 if(flag('Prenotazioni'))for(const a of remain.filter(x=>x.fixed)){const d=mins(a.time)-minute;if(d>=0&&d<=p.remindMinutes)add('appointment-'+today+'-'+key(fingerprint(a)),d<=30?'urgent':'important','Appuntamento alle '+a.time,a.title+' · '+d+' min. Orario salvato nel tuo programma, non stato live.','agenda')}
 if(flag('Trasporti'))for(const a of remain){const d=mins(a.time)-minute;if(d>=0&&d<=180&&/(treno|volo|aereo|bus|traghetto|metro|stazione|aeroporto|train|flight)/i.test(a.title))add('transport-'+today+'-'+key(fingerprint(a)),d<=30?'urgent':'important','Controlla il trasporto',a.title+' alle '+a.time+'. Verifica eventuali ritardi presso l’operatore.','transport')}
 if(flag('Budget')&&budget>0&&spent/budget>=.8)add('budget-'+today+'-'+(spent>budget?'over':'near'),spent>budget?'urgent':'important',spent>budget?'Budget superato':'Budget quasi esaurito','Importi noti pagati o impegnati: '+spent.toFixed(2)+' € su '+budget.toFixed(2)+' €.','budget');
 if(due.length&&dateOK(trip.start)){const delta=Math.round((Date.parse(trip.start+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000);if(delta>=0&&delta<=2)add('checklist-'+today,'important','Preparativi da completare',due.length+' compiti ancora aperti.','tasks')}
 if(flag('Meteo')&&weatherFresh(weather,now)){const w=weather.days.find(x=>x.date===today);if(w&&(w.rain>=60||w.wind>=45)){add('weather-'+today+'-'+key(weather.label||''),'important','Valuta un piano alternativo','Previsione '+(w.rain>=60?'pioggia '+Math.round(w.rain)+'%':'vento fino a '+Math.round(w.wind)+' km/h')+'. Non è un’allerta ufficiale.','weather')}}
 if(p.summary){const m=mins(p.morning),e=mins(p.evening);if(m>=0&&minute>=m&&minute<Math.min(e>=0?e:1140,m+300)){add('morning-'+today,'summary','Riepilogo del mattino',todayItems.length+' tappe oggi · '+due.length+' preparativi ancora aperti · '+(budget>0?(budget-spent).toFixed(2)+' € residui noti':'budget da definire')+'.','agenda')}
 if(e>=0&&minute>=e){const tomorrow=day(new Date(now.getFullYear(),now.getMonth(),now.getDate()+1));add('evening-'+today,'summary','Riepilogo della sera',items.filter(a=>a.date===tomorrow).length+' tappe domani · '+spent.toFixed(2)+' € pagati/impegnati noti.','agenda')}}
 const rank={urgent:0,important:1,summary:2};out.sort((a,b)=>rank[a.priority]-rank[b.priority]||a.title.localeCompare(b.title));
 const visible=out.filter(a=>!muted||a.priority==='urgent');return {active:visible,suppressed:out.length-visible.length,quiet:muted};
}
function suggestions(trip,now=new Date(),weather=null){const today=day(now),out=[],budget=Number(trip.budget||0),spent=budgetData(trip).total.knownTotal/100,due=(trip.tasks||[]).filter(x=>!x.done);
 const add=(id,title,reason,kind,draft)=>out.push({id,title,reason,kind,draft});
 const date=trip.start&&trip.start>today?trip.start:today;
 if(budget&&spent/budget>=.8)add('budget','Cerca alternative economiche','Il budget si sta esaurendo: valuta attività gratuite e controlla i prezzi prima di prenotare.','task',{title:'Verificare attività gratuite e budget restante',who:'Io',done:false});
 if(due.length)add('prep','Completa i preparativi','Hai ancora '+due.length+' compiti aperti. Verifica prima di partire.','task',{title:'Ricontrollare preparativi essenziali',who:'Io',done:false});
 const rain=weatherFresh(weather,now)&&weather.days.find(x=>x.date===date&&(x.rain>=60||x.wind>=45));
 if(rain)add('rain','Piano B al coperto','Previsione recente: valuta un museo, una libreria o una visita al coperto. Nessun luogo o apertura verificati.','activity',{title:'Piano B al coperto (da scegliere)',date,time:'15:00',location:'',fixed:false});
 if((trip.activities||[]).some(a=>/(treno|volo|aereo|bus|traghetto|train|flight)/i.test(a.title)))add('transport','Prepara un’alternativa al trasporto','Se l’operatore segnala ritardi, confronta un collegamento alternativo e il costo prima di decidere.','task',{title:'Controllare alternativa al trasporto e condizioni',who:'Io',done:false});
 const romantic=trip.mode==='Coppia';add('experience',romantic?'Momento romantico':'Una scoperta fuori itinerario',romantic?'Idea da verificare: passeggiata panoramica al tramonto o caffè tranquillo.':'Idea da verificare: mercato di quartiere o visita a una libreria indipendente.','activity',{title:romantic?'Passeggiata panoramica (da scegliere)':'Esplorare un quartiere meno turistico',date,time:'17:00',location:'',fixed:false});
 add('hidden','Piccola scoperta locale','Idea generica, non un luogo raccomandato: cerca un cortile storico, un piccolo giardino o un museo di quartiere tramite fonti locali.','activity',{title:'Scoprire un luogo nascosto (da verificare)',date,time:'11:00',location:'',fixed:false});
 return out;
}
const normalize=s=>String(s||'').trim().toLocaleLowerCase('it-IT').replace(/\s+/g,' ');
function validCoord(c){return c&&typeof c.lat==='number'&&typeof c.lon==='number'&&Number.isFinite(c.lat)&&Number.isFinite(c.lon)&&Math.abs(c.lat)<=90&&Math.abs(c.lon)<=180}
function dist(a,b){const r=Math.PI/180,d1=(b.lat-a.lat)*r,d2=(b.lon-a.lon)*r,z=Math.sin(d1/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(d2/2)**2;return 6371*2*Math.atan2(Math.sqrt(Math.max(0,z)),Math.sqrt(Math.max(0,1-z)))}
function routeCost(order,coord,left,right){const a=[...(left?[left]:[]),...order.map(x=>coord(x)),...(right?[right]:[])];return a.slice(1).reduce((s,c,i)=>s+dist(a[i],c),0)}
function transitions(a){return a.slice(1).reduce((s,x,i)=>s+(x!==a[i]?1:0),0)}
function optimize(trip,date,coords={}){if(!dateOK(date))return null;const arr=(trip.activities||[]).map((a,i)=>({a,i})).filter(x=>x.a.date===date&&mins(x.a.time)>=0).sort((a,b)=>mins(a.a.time)-mins(b.a.time)||a.i-b.i);if(arr.length<3||new Set(arr.map(x=>x.a.time)).size!==arr.length)return null;
 const result=clone(trip.activities),changes=[],coord=x=>coords[fingerprint(x.a)];let totalKmBefore=0,totalKmAfter=0,grouped=0;
 for(let i=0;i<arr.length;){if(arr[i].a.fixed){i++;continue}let j=i;while(j<arr.length&&!arr[j].a.fixed)j++;const segment=arr.slice(i,j);if(segment.length<2){i=j;continue}
 let order=segment.slice(),metric=null;
 if(segment.length<=15&&segment.every(x=>validCoord(coord(x)))){const l=i>0&&validCoord(coord(arr[i-1]))?coord(arr[i-1]):null,r=j<arr.length&&validCoord(coord(arr[j]))?coord(arr[j]):null,orig=routeCost(segment,coord,l,r);let best=orig;
 for(const start of segment){let q=[start],left=segment.filter(x=>x!==start);while(left.length){const last=coord(q[q.length-1]);left.sort((a,b)=>dist(last,coord(a))-dist(last,coord(b)));q.push(left.shift())}const cost=routeCost(q,coord,l,r);if(cost+0.05<best){best=cost;order=q}}
 if(best+0.05<orig){totalKmBefore+=orig;totalKmAfter+=best;metric='distance'}
 }else if(segment.length>=3&&segment.every(x=>normalize(x.a.location))){const loc=segment.map(x=>normalize(x.a.location)),groups=[...new Set(loc)],q=groups.flatMap(l=>segment.filter(x=>normalize(x.a.location)===l));const before=transitions(loc),after=transitions(q.map(x=>normalize(x.a.location)));if(after<before){grouped+=before-after;order=q;metric='location'}}
 if(metric){for(let k=0;k<segment.length;k++){const slot=segment[k],next=order[k];result[slot.i]={...clone(next.a),time:slot.a.time,date:slot.a.date};if(next.i!==slot.i)changes.push({time:slot.a.time,before:slot.a.title,after:next.a.title})}}i=j;
 }
 if(!changes.length)return null;return {kind:'route',date,base:clone(trip.activities),activities:result,changes,metric:totalKmBefore?{mode:'distance',before:totalKmBefore,after:totalKmAfter,grouped}:{mode:'location',grouped}};
}
function apply(trip,proposal){if(!proposal||proposal.tripId!==trip.id)throw Error('Viaggio cambiato: rivedi la proposta.');let next=clone(trip);
 if(proposal.kind==='route'){if(!same(trip.activities,proposal.base))throw Error('Agenda cambiata: ricalcola il percorso.');if(!Array.isArray(proposal.activities)||proposal.activities.length!==trip.activities.length)throw Error('Percorso non valido.');next.activities=clone(proposal.activities)}
 else if(proposal.kind==='activity'){if(!same(trip.activities,proposal.base))throw Error('Agenda cambiata: rivedi la proposta.');const x=proposal.draft;if(typeof x.title!=='string'||!x.title.trim()||x.title.length>160||!dateOK(x.date)||mins(x.time)<0||typeof x.location!=='string'||x.location.length>180)throw Error('Controlla attività, data e ora.');if(next.activities.some(a=>a.date===x.date&&a.time===x.time))throw Error('Orario già occupato: scegli un altro orario.');next.activities.push({title:x.title.trim(),date:x.date,time:x.time,location:x.location.trim(),fixed:false})}
 else if(proposal.kind==='task'){if(!same(trip.tasks,proposal.base))throw Error('Checklist cambiata: rivedi la proposta.');const x=proposal.draft;if(typeof x.title!=='string'||!x.title.trim()||x.title.length>160||typeof x.who!=='string'||!x.who.trim()||x.who.length>80)throw Error('Compito non valido.');if(next.tasks.some(t=>normalize(t.title)===normalize(x.title)))throw Error('Compito già presente.');next.tasks.push({title:x.title.trim(),who:x.who.trim(),done:false})}
 else throw Error('Proposta non riconosciuta.');return next}
return {defaults,day,mins,dateOK,fingerprint,validCoord,weatherFresh,alerts,suggestions,optimize,apply,dist};
});
