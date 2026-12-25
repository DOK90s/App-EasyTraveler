/* Deterministic local IT/EN intent extraction and optional ranking. No network, persistence, price/availability inference. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ETIntent=api;})(typeof window!=="undefined"?window:globalThis,function(){
"use strict";
const terms={
 arte:"arte|art|museo|musei|museum|museums|galleria|gallerie|gallery|galleries|mostra|exhibition|paintings",
 natura:"natura|nature|parco|parchi|parks?|giardini?|gardens?|montagna|mountains?|bosco|forest|laghi?|lakes?",
 storia:"storia|storico|storici|history|historic(?:al)?|castelli?|castles?|rovine|ruins|monumenti?|monuments?|archeologia",
 gastronomia:"gastronomia|cibo|food|cucina|cuisine|ristoranti?|restaurants?|street food|degustazione|tasting|mercati?|markets?",
 romantico:"romantico|romantica|romantiche|romantic|coppia|couple|tramonto|sunset",
 passeggiate:"passeggiate?|camminare|camminata|walking|walks?|strolls?|hiking|trekking",
 relax:"relax|rilassarsi|rilassante|relaxing|spa|terme|riposo|rest|chill"
};
const norm=x=>String(x??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g," ").trim();
const currencies={eur:"EUR",euro:"EUR","€":"EUR",usd:"USD","us$":"USD",dollars:"USD",dollar:"USD",dollari:"USD",gbp:"GBP","£":"GBP",sterline:"GBP",pounds:"GBP",chf:"CHF",jpy:"JPY","¥":"JPY",cad:"CAD","c$":"CAD",aud:"AUD","a$":"AUD",nzd:"NZD",sek:"SEK",nok:"NOK",dkk:"DKK",pln:"PLN",czk:"CZK",huf:"HUF",ron:"RON",try:"TRY",inr:"INR",cny:"CNY",krw:"KRW",brl:"BRL",mxn:"MXN",aed:"AED",sgd:"SGD",hkd:"HKD",thb:"THB",idr:"IDR",vnd:"VND",zar:"ZAR"};
const code=x=>typeof x==="string"&&/^[A-Za-z]{3}$/.test(x)?x.toUpperCase():null;
const money=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=1e9?Math.round((x+Number.EPSILON)*100):null;
function parse(text,opts={}){
 if(typeof text!=="string")throw TypeError("Intent text required");
 const t=norm(text.slice(0,2000)),locale=opts.locale||"it-IT",defaultCurrency=code(opts.defaultCurrency||"EUR")||"EUR";
 const warnings=[],constraints=[],interests=[]; const warn=c=>{if(!warnings.includes(c))warnings.push(c);},constraint=c=>{if(!constraints.includes(c))constraints.push(c);};
 if(text.length>2000)warn("INPUT_TRUNCATED");
 // Scope negation within clause; conjunctions that introduce a new preference terminate negation.
 const clauses=t.split(/[,;.!?]|\b(?:ma|pero|bensi|invece|but|however|instead|rather than)\b/);
 const negated=(s,index)=>{
   const left=s.slice(0,index);
   const m=[...left.matchAll(/\b(?:no|non|senza|evita(?:re)?|niente|not|without|avoid|exclude|skip|don't|do not)\b/g)].at(-1);
   if(!m)return false;
   const after=left.slice(m.index+m[0].length);
   const continuation=/\b(?:e|and|poi|then)\s+(?:io\s+|i\s+)?(?:vorrei|voglio|preferisco|prefer|want|like|include|with|con)\b/.test(after); return after.trim().split(/\s+/).length<=7&&!continuation&&!/^\s*(?:solo|only)\b/.test(after);
 };
 for(const [k,p] of Object.entries(terms)){
   let yes=false,no=false;
   for(const c of clauses){for(const m of c.matchAll(new RegExp("\\b(?:"+p+")\\b","g"))){if(negated(c,m.index))no=true;else yes=true;}}
   if(no){constraint("exclude:"+k);if(yes)warn("CONFLICTING_INTEREST:"+k);}
   else if(yes)interests.push(k);
 }
 const paceMatches=[];
 for(const [k,p] of Object.entries({tranquillo:"tranquill[oa]|lent[oa]|slow|easy pace|leisurely|non di corsa|senza fretta|relaxing pace",medio:"ritmo medio|moderato|balanced|moderate|medium pace",intenso:"intens[oa]|fitto|veloce|fast paced|packed|busy day|intensive"})){
   for(const c of clauses)if([...c.matchAll(new RegExp("\\b(?:"+p+")\\b","g"))].some(m=>!negated(c,m.index)))paceMatches.push(k);
 }
 let pace=paceMatches.length===1?paceMatches[0]:null;if(paceMatches.length>1)warn("CONFLICTING_PACE");
 for(const [c,p] of Object.entries({freeOnly:"solo gratuit[ei]|solo gratis|free only|only free|free activities|attivita gratuite",avoidCrowds:"evita(?:re)? la folla|senza folla|avoid crowds|not crowded",accessible:"accessibil[ei]|wheelchair accessible|accessibilita",avoidStairs:"senza scale|no stairs|avoid stairs",outdoors:"all'aperto|outdoor|outside",indoors:"al chiuso|indoor|inside",noReservation:"senza prenotazione|no booking|no reservation",withChildren:"con bambini|with kids|with children"}))if(new RegExp("\\b(?:"+p+")\\b").test(t))constraint(c);
 const timeWindow={start:null,end:null};
 function hh(s){
   const m=s.trim().match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/);if(!m)return null;
   let h=Number(m[1]),min=Number(m[2]||0);
   if(m[3]){if(h<1||h>12)return null;h=(h%12)+(m[3]==="pm"?12:0);}
   return h>=0&&h<=23&&min>=0&&min<=59?String(h).padStart(2,"0")+":"+String(min).padStart(2,"0"):null;
 }
 const ts="(\\d{1,2}(?:[:.]\\d{2})?\\s*(?:am|pm)?)";
 const reRange=new RegExp("\\b(?:dalle?|da|from|between|tra)\\s+"+ts+"\\s*(?:alle?|a|to|until|and|e|[-–])\\s*"+ts+"\\b","g");
 const ranges=[...t.matchAll(reRange)].filter(m=>!/^\s*(?:euro|eur|usd|gbp|dollari|dollars?|€|\$|£|giorni|days|km|persone|people)\b/.test(t.slice(m.index+m[0].length)));
 if(!ranges.length){const explicit=new RegExp("\\b"+ts+"\\s*[-–]\\s*"+ts+"\\b","g");ranges.push(...[...t.matchAll(explicit)].filter(m=>/:|\b(?:am|pm)\b/.test(m[0])));}
 if(ranges.length===1){const a=hh(ranges[0][1]),b=hh(ranges[0][2]);if(a&&b&&a<b){timeWindow.start=a;timeWindow.end=b;}else warn("AMBIGUOUS_TIME_RANGE");}
 else if(ranges.length>1)warn("MULTIPLE_TIME_RANGES");
 else{
   const starts=[...t.matchAll(new RegExp("\\b(?:dalle|dopo le|after|from)\\s+"+ts+"\\b","g"))],ends=[...t.matchAll(new RegExp("\\b(?:fino alle|entro le|prima delle|before|until)\\s+"+ts+"\\b","g"))];
   if(starts.length===1){timeWindow.start=hh(starts[0][1]);if(!timeWindow.start)warn("INVALID_START_TIME");}else if(starts.length>1)warn("MULTIPLE_START_TIMES");
   if(ends.length===1){timeWindow.end=hh(ends[0][1]);if(!timeWindow.end)warn("INVALID_END_TIME");}else if(ends.length>1)warn("MULTIPLE_END_TIMES");
   if(timeWindow.start&&timeWindow.end&&timeWindow.start>=timeWindow.end){timeWindow.start=timeWindow.end=null;warn("AMBIGUOUS_TIME_RANGE");}
 }
 if(/\b(?:mattina|morning)\b/.test(t)){constraint("preferMorning");if(!timeWindow.start&&!timeWindow.end)warn("EXACT_TIME_UNSPECIFIED");}
 if(/\b(?:pomeriggio|afternoon)\b/.test(t)){constraint("preferAfternoon");if(!timeWindow.start&&!timeWindow.end)warn("EXACT_TIME_UNSPECIFIED");}
 if(/\b(?:sera|evening)\b/.test(t)){constraint("preferEvening");if(!timeWindow.start&&!timeWindow.end)warn("EXACT_TIME_UNSPECIFIED");}
 // Explicit money expressions only, no naked dates/times/numbers. Locale-specific separators are accepted only in unambiguous groups.
 const num="(\\d{1,9}(?:[.,]\\d{2,3})*(?:[.,]\\d{1,2})?)";
 const cur="(us\\$|c\\$|a\\$|€|£|¥|\\$|eur|euro|usd|dollars?|dollari|gbp|sterline|pounds|chf|jpy|cad|aud|nzd|sek|nok|dkk|pln|czk|huf|ron|try|inr|cny|krw|brl|mxn|aed|sgd|hkd|thb|idr|vnd|zar)";
 const hits=[],spans=[];
 function record(m,value,curText,where){
   if(spans.some(z=>where<z.end&&where+m[0].length>z.start))return; spans.push({start:where,end:where+m[0].length});
   const localized=locale.toLowerCase().startsWith("it");
   let s=value,amount=null;
   const dec=localized?",":".",group=localized?".":",";
   if(s.includes(dec)&&s.includes(group)){
      const parts=s.split(dec);if(parts.length===2&&new RegExp("^\\d{1,3}(?:"+ (group==="."?"\\.":",")+"\\d{3})+$").test(parts[0])&&/^\d{1,2}$/.test(parts[1]))amount=Number(parts[0].split(group).join("")+"."+parts[1]);
   }else if(s.includes(dec)){const parts=s.split(dec);if(parts.length===2&&/^\d{1,2}$/.test(parts[1]))amount=Number(parts[0]+"."+parts[1]);else if(parts.length===2&&parts[1].length===3)warn("AMBIGUOUS_NUMBER_FORMAT");}
   else if(s.includes(group)){const parts=s.split(group);if(parts.length>1&&parts[0].length<=3&&parts.slice(1).every(p=>p.length===3))amount=Number(parts.join(""));else if(parts.length===2&&parts[1].length<=2){amount=Number(parts.join("."));warn("NON_LOCALE_DECIMAL_FORMAT");}}
   else amount=Number(s);
   if(money(amount)===null){warn("AMBIGUOUS_BUDGET_AMOUNT");return;}
   if(/[-–]\s*$/.test(t.slice(Math.max(0,where-3),where))||/^\s*[-–]\s*\d/.test(t.slice(where+m[0].length))){warn("NEGATIVE_OR_RANGE_BUDGET");return;}
   let currency=curText==="$"?null:curText?currencies[curText]||code(curText):defaultCurrency;
   if(curText==="$"){warn("AMBIGUOUS_DOLLAR_CURRENCY");return;}
   if(!curText){if(/^\s*(?:[$€£¥]|[a-z]{3}\b(?!\s*(?:giorno|day|trip)))/.test(t.slice(where+m[0].length))&&!/^\s*(?:per|tot|for|max)\b/.test(t.slice(where+m[0].length))){warn("AMBIGUOUS_BUDGET_CURRENCY");return;}warn("DEFAULT_CURRENCY_ASSUMED");}
   if(!currency){warn("AMBIGUOUS_BUDGET_CURRENCY");return;}
   hits.push({amount,currency,start:where,end:where+m[0].length});
 }
 for(const m of t.matchAll(new RegExp(cur+"\\s*"+num+"(?![\\d.,])","g")))record(m,m[2],m[1],m.index);
 for(const m of t.matchAll(new RegExp("(?<![\\d.,:])"+num+"\\s*"+cur+"(?![a-z])","g")))record(m,m[1],m[2],m.index);
 // Bare amount accepted only following explicit budget/cap vocabulary.
 for(const m of t.matchAll(new RegExp("\\b(?:budget(?: di| of)?|massimo|max|under|up to|non oltre|fino a|spendere|spend|spesa)\\s*[:=]?\\s*"+num+"(?![\\d.,:])","g")))record(m,m[1],null,m.index);
 let budget=null;
 if(hits.length){
   const unique=new Set(hits.map(x=>[x.amount,x.currency].join(":")));
   if(unique.size>1)warn("MULTIPLE_BUDGET_AMOUNTS");
   else {
    const day=/\b(?:al giorno|a giornata|giornalier[oa]|ogni giorno|per day|daily|a day)\b/.test(t);
    const trip=/\b(?:per il viaggio|intero viaggio|tutto il viaggio|per tutto il viaggio|per trip|whole trip|entire trip)\b/.test(t);
    const person=/\b(?:a persona|per persona|ciascun[oa]|a testa|per person|each|per head)\b/.test(t);
    const total=/\b(?:in totale|complessiv[oa]|per tutti|totale|total|for everyone|for all)\b/.test(t);
    const basis=day===trip?"unspecified":day?"day":"trip",scope=person===total?"unspecified":person?"person":"total";
    if(basis==="unspecified")warn(day?"CONFLICTING_BUDGET_BASIS":"BUDGET_BASIS_UNSPECIFIED");
    if(scope==="unspecified")warn(person?"CONFLICTING_BUDGET_SCOPE":"BUDGET_SCOPE_UNSPECIFIED");
    budget={amount:hits[0].amount,currency:hits[0].currency,basis,scope};
   }
 }else if(/\b(?:budget|spendere|spesa|spend|economico|cheap|affordable)\b/.test(t))warn("BUDGET_AMOUNT_UNSPECIFIED");
 // Never save or return raw user text. The normalized fields are editable hints only.
 return {interests,pace,timeWindow,budget,constraints,unrecognized:!interests.length&&!pace&&!timeWindow.start&&!timeWindow.end&&!budget&&!constraints.length,warnings};
}
function rank(rows,intent,knownCostsByPageId={},availableActivityFoodEUR=null){
 if(!Array.isArray(rows)||!intent||typeof intent!=="object")throw TypeError("Rows and parsed intent required");
 const warnings=[],warn=c=>{if(!warnings.includes(c))warnings.push(c);},seen=new Set,candidates=[];
 const budget=intent.budget||null;const budgetCents=budget?money(budget.amount):null;
 const available=availableActivityFoodEUR==null?null:money(availableActivityFoodEUR);
 if(availableActivityFoodEUR!=null&&available===null)warn("INVALID_ACTIVITY_FOOD_BUDGET");
 if(budget&&budget.basis==="unspecified")warn("BUDGET_BASIS_UNSPECIFIED");
 if(budget&&budget.scope==="unspecified")warn("BUDGET_SCOPE_UNSPECIFIED");
 if(intent.interests?.length>4)warn("PLANNER_INTEREST_LIMIT_FOUR_MANUAL_SELECTION");
 const sourceDate=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+"T00:00:00Z"))&&new Date(x+"T00:00:00Z").toISOString().slice(0,10)===x;
 for(const r of rows){
   if(!r||!Number.isSafeInteger(r.pageid)||r.pageid<1||typeof r.title!=="string"||typeof r.stopId!=="string"){warn("INVALID_PLANNER_ROW");continue;}
   if(seen.has(r.pageid)){warn("DUPLICATE_PAGE_ID");continue;}seen.add(r.pageid);
   const raw=knownCostsByPageId instanceof Map?knownCostsByPageId.get(r.pageid):knownCostsByPageId[r.pageid];
   const valid=raw&&typeof raw==="object"&&money(raw.amount)!==null&&code(raw.currency)&&sourceDate(raw.asOf||raw.date)&&typeof raw.source==="string"&&raw.source.trim().length>0;
   let known=null,status="unknown",reason="NO_EXPLICIT_DATED_COST";
   if(valid){known={amount:raw.amount,cents:money(raw.amount),currency:code(raw.currency),scope:["person","total"].includes(raw.scope)?raw.scope:"unspecified",source:raw.source,asOf:raw.asOf||raw.date};status="known";reason=null;}
   else if(raw!==undefined)warn("INVALID_OR_UNDATED_COST");
   const title=norm(r.title),matches=(intent.interests||[]).filter(k=>terms[k]&&new RegExp("\\b(?:"+terms[k]+")\\b").test(title));
   const excluded=(intent.constraints||[]).some(c=>c.startsWith("exclude:")&&terms[c.slice(8)]&&new RegExp("\\b(?:"+terms[c.slice(8)]+")\\b").test(title));
   if(excluded)warn("EXCLUDED_INTEREST_MATCH");
   // Dates/slots from planner preserved verbatim; time window remains user-editable not inferred from slot.
   candidates.push({row:{...r},matches,excluded,costStatus:status,cost:known,unknownReason:reason,budgetComparable:false,budgetFit:null});
 }
 const prices=candidates.filter(c=>!c.excluded&&c.costStatus==="known");
 const knownSubtotalByCurrency={};for(const c of prices){const x=c.cost.currency;knownSubtotalByCurrency[x]=(knownSubtotalByCurrency[x]||0)+c.cost.cents;}
 const unknownCount=candidates.filter(c=>!c.excluded&&c.costStatus==="unknown").length;
 const usableBudget=!!(budget&&budgetCents!==null&&budget.basis!=="unspecified"&&budget.scope!=="unspecified");
 const byDate={};
 for(const c of candidates){
   if(c.excluded||!c.cost)continue;
   if(budget&&c.cost.currency!==budget.currency)warn("CURRENCY_MISMATCH");
   if(budget&&c.cost.scope!==budget.scope)warn("COST_SCOPE_MISMATCH_OR_UNSPECIFIED");
   if((intent.constraints||[]).includes("freeOnly")&&c.cost.cents>0){c.budgetFit=false;continue;}
   const comparable=usableBudget&&c.cost.currency===budget.currency&&c.cost.scope===budget.scope&&(budget.basis!=="day"||sourceDate(c.row.date));
   c.budgetComparable=comparable;
   if(comparable){
      c.budgetFit=c.cost.cents<=budgetCents;
      const key=budget.basis==="day"?c.row.date:"trip";byDate[key]=(byDate[key]||0)+c.cost.cents;
      if(!c.budgetFit)warn("INSUFFICIENT_BUDGET");
   }else if(usableBudget&&budget.basis==="day"&&!sourceDate(c.row.date))warn("DATE_REQUIRED_FOR_DAILY_BUDGET");
 }
 for(const x of Object.values(byDate))if(x>budgetCents)warn("KNOWN_SUBTOTAL_EXCEEDS_BUDGET");
 const eurMixedScope=prices.some(c=>c.cost.currency==="EUR"&&c.cost.scope!=="total");
 const knownEURTotal=prices.filter(c=>c.cost.currency==="EUR"&&c.cost.scope==="total").reduce((n,c)=>n+c.cost.cents,0);
 if(available!==null){if(eurMixedScope)warn("ACTIVITY_FOOD_COST_SCOPE_UNSPECIFIED_OR_PERSON");if(knownEURTotal>available)warn("ACTIVITY_FOOD_BUDGET_EXCEEDED");if(prices.some(c=>c.cost.currency!=="EUR"))warn("ACTIVITY_FOOD_CURRENCY_MISMATCH");}
 if(unknownCount)warn("UNKNOWN_COSTS_NOT_COUNTED_AS_ZERO");
 const comparableCount=candidates.filter(c=>c.budgetComparable).length;
 candidates.sort((a,b)=>Number(a.excluded)-Number(b.excluded)||Number(b.budgetFit===true)-Number(a.budgetFit===true)||Number(a.budgetFit===false)-Number(b.budgetFit===false)||b.matches.length-a.matches.length||(Number.isFinite(a.row.dist)?a.row.dist:Infinity)-(Number.isFinite(b.row.dist)?b.row.dist:Infinity)||a.row.pageid-b.row.pageid);
 return {candidates,knownSubtotalByCurrency,knownEURTotal,unknownCount,budgetComparableCount:comparableCount,knownComparableSubtotalByDate:byDate,availableActivityFoodEURCents:available,knownActivityFoodRemainingCents:available===null?null:available-knownEURTotal,allCostsKnown:unknownCount===0&&prices.every(c=>c.cost.currency==="EUR"&&c.cost.scope==="total"),warnings,disclaimer:"Known subtotals only; missing costs, exact opening times, transfers and availability require confirmation. No writes."};
}
return Object.freeze({parse,rank});
});


