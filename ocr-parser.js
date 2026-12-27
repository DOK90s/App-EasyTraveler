/* Conservative document parser: labelled evidence only, never automatic itinerary mutations. */
(function(root,factory){if(typeof module==='object')module.exports=factory();else root.ETOCRParser=factory()})(typeof window==='object'?window:globalThis,function(){
'use strict';
const fields=['bookingCode','ticketNumber','serviceNumber','carrier','transport','route','date','time','origin','destination','departureDate','departureTime','arrivalDate','arrivalTime','accommodation','address','checkInDate','checkInTime','checkOutDate','checkOutTime','price','currency','passengers','terminal','platform','carriage','seat','cabin','rooms','activity'];
const collapse=x=>String(x||'').normalize('NFKC').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').trim();
const names={
 bookingCode:/^(?:codice\s+(?:di\s+)?prenotazione|riferimento\s+prenotazione|booking\s+(?:reference|code|number)|reservation\s+(?:reference|code|number)|confirmation\s+(?:code|number)|PNR)\s*[:#-]?\s*(.+)$/i,
 ticketNumber:/^(?:numero\s+(?:di\s+)?biglietto|ticket\s+(?:number|no\.?))\s*[:#-]?\s*(.+)$/i,
 serviceNumber:/^(?:numero\s+(?:volo|treno)|flight\s+(?:number|no\.?)|train\s+(?:number|no\.?))\s*[:#-]?\s*(.+)$/i,
 carrier:/^(?:compagnia\s+(?:aerea|ferroviaria|di navigazione)|vettore|operatore|carrier|airline|operator)\s*[:#-]?\s*(.+)$/i,
 transport:/^(?:mezzo(?:\s+di trasporto)?|transport(?:\s+mode)?|mode of transport)\s*[:#-]?\s*(.+)$/i,
 origin:/^(?:da|from|origine|departure station|departure airport|stazione di partenza|aeroporto di partenza)\s*[:#-]\s*(.+)$/i,
 destination:/^(?:a|to|destinazione|arrival station|arrival airport|stazione di arrivo|aeroporto di arrivo)\s*[:#-]\s*(.+)$/i,
 accommodation:/^(?:struttura|nome\s+alloggio|alloggio|nome\s+hotel|hotel|accommodation|property)\s*[:#-]\s*(.+)$/i,
 address:/^(?:indirizzo|address|hotel address|indirizzo hotel)\s*[:#-]\s*(.+)$/i,
 passengers:/^(?:passeggeri|ospiti|passengers|guests|travellers|travelers)\s*[:#-]?\s*(.+)$/i,
 terminal:/^(?:terminal)\s*[:#-]?\s*(.+)$/i, platform:/^(?:binario|banchina|platform|gate)\s*[:#-]?\s*(.+)$/i,
 carriage:/^(?:carrozza|coach|carriage|wagon)\s*[:#-]?\s*(.+)$/i, seat:/^(?:posto|posti|seat|seats)\s*[:#-]?\s*(.+)$/i,
 cabin:/^(?:cabina|cabin|room)\s*[:#-]?\s*(.+)$/i, rooms:/^(?:camere|rooms)\s*[:#-]?\s*(.+)$/i,
 activity:/^(?:attività|attivita|activity|tour)\s*[:#-]?\s*(.+)$/i
};
const scheduling=[
 ['departure',/^(?:partenza|departure|depart|data\s+partenza|departure date|ora\s+partenza|departure time)\s*[:#-]\s*(.+)$/i],
 ['arrival',/^(?:arrivo|arrival|arrive|data\s+arrivo|arrival date|ora\s+arrivo|arrival time)\s*[:#-]\s*(.+)$/i],
 ['checkIn',/^(?:check[ -]?in|arrivo\s+in\s+hotel)\s*[:#-]\s*(.+)$/i],
 ['checkOut',/^(?:check[ -]?out|partenza\s+dall.hotel)\s*[:#-]\s*(.+)$/i]
];
const mon={gen:1,jan:1,feb:2,mar:3,apr:4,mag:5,may:5,giu:6,jun:6,lug:7,jul:7,ago:8,aug:8,set:9,sep:9,ott:10,oct:10,nov:11,dic:12,dec:12};
const iso=(y,m,d)=>{if(y<2000||y>2100||m<1||m>12||d<1||d>31)return null;const t=new Date(Date.UTC(y,m-1,d));return t.getUTCMonth()===m-1&&t.getUTCDate()===d?t.toISOString().slice(0,10):null};
function dates(v){let found=[];let re=/\b(20\d{2}|2100)-(\d{1,2})-(\d{1,2})\b/g,m;while(m=re.exec(v)){const value=iso(+m[1],+m[2],+m[3]);if(value)found.push({value,uncertain:false})}
 re=/\b(\d{1,2})[/.](\d{1,2})[/.](20\d{2}|2100)\b/g;while(m=re.exec(v)){const a=+m[1],b=+m[2],y=+m[3];const dmy=iso(y,b,a),mdy=iso(y,a,b);if(dmy)found.push({value:dmy,uncertain:Boolean(mdy&&mdy!==dmy)});if(mdy&&mdy!==dmy)found.push({value:mdy,uncertain:Boolean(dmy)})}
 re=/\b(\d{1,2})\s+([A-Za-zÀ-ÿ]{3,12})\.?\s+(20\d{2}|2100)\b/gi;while(m=re.exec(v)){let value=iso(+m[3],mon[m[2].toLowerCase().slice(0,3)]||0,+m[1]);if(value)found.push({value,uncertain:false})}
 re=/\b([A-Za-zÀ-ÿ]{3,12})\.?\s+(\d{1,2}),?\s+(20\d{2}|2100)\b/gi;while(m=re.exec(v)){let value=iso(+m[3],mon[m[1].toLowerCase().slice(0,3)]||0,+m[2]);if(value)found.push({value,uncertain:false})}return found}
function times(v){const out=[];let m,re=/\b(\d{1,2}):(\d{2})\s*(AM|PM)?\b/gi;while(m=re.exec(v)){let h=+m[1],n=+m[2];if(n>59)continue;if(m[3]){if(h<1||h>12)continue;h=h%12+(m[3].toUpperCase()==='PM'?12:0)}if(h>23)continue;out.push({value:String(h).padStart(2,'0')+':'+String(n).padStart(2,'0'),uncertain:false})}return out}
function amount(v){const m=v.trim().match(/^(?:(?:\b(EUR|USD|GBP|CHF|JPY|CAD|AUD)\b|([€$£¥]))\s*([0-9][0-9., ]{0,18})|([0-9][0-9., ]{0,18})\s*(?:\b(EUR|USD|GBP|CHF|JPY|CAD|AUD)\b|([€$£¥])))$/i);if(!m)return null;let code=(m[1]||m[5]||'').toUpperCase();const symbol=m[2]||m[6],raw=(m[3]||m[4]).trim().replace(/ /g,'');if(!code&&symbol==='€')code='EUR';if(!code&&symbol==='£')code='GBP';let uncertain=!code;let clean=raw;const sep=raw.match(/[.,]/g)||[];if(sep.length){const last=Math.max(raw.lastIndexOf('.'),raw.lastIndexOf(',')),digits=raw.length-last-1;if(digits===2||digits===1){clean=raw.slice(0,last).replace(/[.,]/g,'')+'.'+raw.slice(last+1)}else if(digits===3){uncertain=true;return {currency:code||symbol,raw,uncertain,price:null}}else return null}
 const price=Number(clean);if(!Number.isFinite(price)||price<0||price>1e8)return null;return {price,currency:code||symbol,uncertain,raw}}
const modeMap={treno:'Treno',train:'Treno',aereo:'Aereo',flight:'Aereo',plane:'Aereo',bus:'Bus',coach:'Bus',auto:'Auto',car:'Auto',ferry:'Traghetto',traghetto:'Traghetto',walking:'A piedi','a piedi':'A piedi'};
function parse(pages){
 if(!Array.isArray(pages)||pages.length>8)throw Error('Document page limit');let result=Object.fromEntries(fields.map(x=>[x,[]])),warnings=[];
 function add(key,value,page,line,ambiguous=false){if(value===null||value===undefined||value==='')return;if(String(value).length>180)return;const confidence=page.source==='ocr'?Number(page.confidence):null;let uncertainty=ambiguous?'ambiguous':page.source==='ocr'?'ocr-review':'explicit-label';const old=result[key].find(x=>x.value===value);const evidence={page:page.page,line:line.slice(0,240),source:page.source};if(old){old.evidence.push(evidence);if(old.uncertainty!=='ambiguous'&&ambiguous)old.uncertainty='ambiguous';return}result[key].push({value,uncertainty,confidence:confidence!==null&&Number.isFinite(confidence)?Math.max(0,Math.min(100,confidence)):null,evidence:[evidence],requiresReview:true})}
 for(const p of pages){if(!p||typeof p.text!=='string'||p.text.length>200000)throw Error('Text limit');for(const line of collapse(p.text).split(/\r?\n/).flatMap(x=>x.split(/\s+\|\s+/)).map(x=>x.trim()).filter(Boolean)){
  if(line.length>300)continue;
  for(const [k,re] of Object.entries(names)){const f=line.match(re);if(!f)continue;let v=f[1].trim();if(k==='bookingCode'||k==='ticketNumber'||k==='serviceNumber'){if(!/^[A-Z0-9][A-Z0-9-]{3,24}$/i.test(v))continue;v=v.toUpperCase()}else if(k==='transport'){v=modeMap[v.toLowerCase()]||null;if(!v)continue}add(k,v,p,line)}
  const generic=line.match(/^(?:data|date|ora|time)\s*[:#-]\s*(.+)$/i);if(generic){for(const x of dates(generic[1]))add('date',x.value,p,line,x.uncertain);for(const x of times(generic[1]))add('time',x.value,p,line,x.uncertain)}
  const route=line.match(/^(?:tratta|route|itineraire|itinerario)\s*[:#-]\s*(.{2,80})\s*(?:→|->|\s+to\s+)\s*(.{2,80})$/i);if(route){add('route',route[1].trim()+' → '+route[2].trim(),p,line);add('origin',route[1].trim(),p,line);add('destination',route[2].trim(),p,line)}
    for(const [prefix,re] of scheduling){const m=line.match(re);if(!m)continue;for(const x of dates(m[1]))add(prefix+'Date',x.value,p,line,x.uncertain);for(const x of times(m[1]))add(prefix+'Time',x.value,p,line,x.uncertain)}
  const m=line.match(/^(?:totale(?:\s+pagato)?|prezzo(?:\s+totale)?|importo\s+totale|total(?:\s+paid|\s+price|\s+amount)?|price)\s*[:#-]\s*(.+)$/i);
  if(m){const v=amount(m[1]);if(v){add('currency',v.currency,p,line,v.uncertain);add('price',v.price,p,line,v.uncertain);if(v.price===null)warnings.push('Importo con separatori ambigui: conferma dal documento.')}}}
 }
 for(const k of fields){if(result[k].length>1){for(const x of result[k])x.uncertainty='ambiguous';warnings.push('Più valori per '+k+': seleziona quello corretto.')}if(result[k].some(x=>x.uncertainty==='ambiguous'))warnings.push('Controlla il formato o valore di '+k+'.')}
 if(!fields.some(k=>result[k].length))warnings.push('Nessun campo esplicitamente riconosciuto; inserisci manualmente.');
 return {fields:result,warnings:[...new Set(warnings)],requiresReview:true};
}
return {parse,fields,dates,times,amount};
});
