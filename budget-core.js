/* EasyTraveler: pure, read-only EUR budget derivation. All returned amounts are integer cents or null. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ETBudget=api;})(typeof window!=="undefined"?window:globalThis,function(){
"use strict";
const categories=Object.freeze(["transportLodging","activityFood","uncategorized"]);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const money=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=1e9?Math.round((x+Number.EPSILON)*100):null;
const validId=x=>typeof x==="string"&&x.trim().length>0&&x.length<=200;
const category=x=>categories.includes(x)?x:"uncategorized";
const sum=(a,b)=>{if(!Number.isSafeInteger(a+b))throw RangeError("Budget total exceeds safe integer");return a+b;};
const make=allocated=>({allocated,paid:0,committed:0,knownTotal:0,remaining:null,unknownCurrency:0,unknownPrice:0,estimates:0,unknownEstimateCurrency:0,unknownEstimatePrice:0,ambiguousLinks:0,duplicateRecords:0});
function derive(trip){
 if(!trip||typeof trip!=="object"||Array.isArray(trip))throw TypeError("Trip required");
 const warnings=[],pendingConversions=[],pendingPrices=[],removedDuplicates=[];
 const warn=(code,kind,id,detail)=>warnings.push({code,kind,id:id??null,detail});
 const budget=money(trip.budget);
 if(budget===null)warn("invalidBudget","trip",trip.id,"Budget missing or invalid; remaining is unknown.");
 const alloc=trip.budgetAllocation&&typeof trip.budgetAllocation==="object"?trip.budgetAllocation:{};
 const allocation=k=>{if(alloc[k]==null)return null;const v=money(alloc[k]);if(v===null)warn("invalidAllocation","trip",trip.id,k);return v;};
 const buckets={transportLodging:make(allocation("transportLodging")),activityFood:make(allocation("activityFood")),uncategorized:make(null)};
 const allocatedSum=categories.reduce((n,k)=>sum(n,buckets[k].allocated??0),0);
 if(budget!==null&&allocatedSum>budget)warn("allocationExceedsBudget","trip",trip.id,"Allocated budget exceeds total.");
 const residualUnallocated=budget===null?null:budget-allocatedSum;
 const activeLegs=Array.isArray(trip.legs)?trip.legs:[];
 const bookingRaw=activeLegs.flatMap((leg,li)=>Array.isArray(leg?.bookings)?leg.bookings.filter(b=>b&&typeof b==="object").map((b,bi)=>({b,leg,li,bi})):[]);
 const expRaw=Array.isArray(trip.expenses)?trip.expenses.filter(e=>e&&typeof e==="object").map((e,i)=>({e,i})):[]; 
 const cancelled=b=>b.status==="Annullato"||b.status==="cancelled"||b.status==="canceled";
 const confirmed=b=>b.status==="Confermato"||b.status==="confirmed";
 const bookingCat=(b,leg)=>{
   if(categories.includes(b.category))return b.category;
   // Legacy explicit lodging and ticket linked to a confirmed transport leg only.
   if(b.kind==="Alloggio")return "transportLodging";
   if(b.kind==="Biglietto"&&["Treno","Aereo","Bus","Auto","Traghetto"].includes(leg?.transport))return "transportLodging";
   return "uncategorized";
 };
 const currency=x=>x===undefined||x===null||x===""?"EUR":typeof x==="string"&&/^[A-Za-z]{3}$/.test(x)?x.toUpperCase():null;
 function amount(o,field,kind,id,cat,estimate=false){
   const b=buckets[cat],c=currency(o.currency),n=money(o[field]);
   let value=null,reason=null;
   if(kind==="booking"&&(o.costKnown===false||o.costKnown!==true&&n===0))reason="price";
   else if(n===null)reason="price";
   else if(c==="EUR")value=n;
   else if(c!==null&&money(o.eurEquivalent)!==null)value=money(o.eurEquivalent);
   else reason="currency";
   if(kind==="booking"&&o.costBasis==="perPerson"){
      if(!Number.isSafeInteger(o.travelerCount)||o.travelerCount<1||o.travelerCount>10000){
       reason="price";value=null;warn("missingTravelerCount",kind,id,"Per-person price requires explicit travelerCount.");
      }else if(value!==null){value*=o.travelerCount;if(!Number.isSafeInteger(value)){reason="price";value=null;}}
   }else if(kind==="booking"&&o.costBasis!=null&&o.costBasis!=="total"){
      reason="price";value=null;warn("invalidCostBasis",kind,id,"Unknown cost basis.");
   }
   if(reason){
      const metric=reason==="currency"?(estimate?"unknownEstimateCurrency":"unknownCurrency"):(estimate?"unknownEstimatePrice":"unknownPrice");
      b[metric]++;
      const item={kind,id:id??null,category:cat,estimate,currency:c,amount:typeof o[field]==="number"?o[field]:null};
      (reason==="currency"?pendingConversions:pendingPrices).push(item);
      warn(reason==="currency"?"pendingConversion":"unknownPrice",kind,id,estimate?"Estimate unresolved":"Confirmed expense/booking amount unresolved");
   }
   return value;
 }
 // Duplicate IDs are fail-closed. Identical financial records count once. Conflicting IDs are withheld with an explicit warning; legacy id-less expenses stay distinct.
 function dedupe(items,get,signature,kind,getCat){
   const map=new Map(),output=[];
   for(const item of items){
     const x=get(item);
     if(!validId(x.id)){
       warn("missingStableId",kind,null,"Legacy record retained separately; migrate to a stable ID on explicit save.");
       output.push(item);continue;
     }
     if(!map.has(x.id))map.set(x.id,[]);
     map.get(x.id).push(item);
   }
   for(const [id,list] of map){
      if(list.length===1){output.push(list[0]);continue;}
      const cat=getCat(list[0]);buckets[cat].duplicateRecords+=list.length-1;
      const same=list.every(x=>signature(x)===signature(list[0]));
      removedDuplicates.push({kind,id,count:list.length,conflict:!same});
      warn(same?"duplicateId":"conflictingDuplicateId",kind,id,same?"Identical financial record counted once.":"Conflicting financial records withheld; resolve before treating total as complete.");
      if(same)output.push(list[0]);else {buckets[cat].unknownPrice++;pendingPrices.push({kind,id,category:cat,estimate:false,reason:"conflictingDuplicateId"});}
   }
   return output;
 }
 const bookingSig=i=>JSON.stringify([i.b.status,i.b.kind,i.b.category,bookingCat(i.b,i.leg),i.b.cost,i.b.costKnown,i.b.currency,i.b.eurEquivalent,i.b.paymentStatus,i.b.costBasis,i.b.travelerCount]);
 const expenseSig=i=>JSON.stringify([i.e.category,i.e.amount,i.e.currency,i.e.eurEquivalent,i.e.bookingId,i.e.kind]);
 const bookings=dedupe(bookingRaw,i=>i.b,bookingSig,"booking",i=>bookingCat(i.b,i.leg));
 const expenses=dedupe(expRaw,i=>i.e,expenseSig,"expense",i=>category(i.e.category));
 const byId=new Map(),linked=new Map();
 for(const i of bookings){const b=i.b;if(validId(b.id))byId.set(b.id,i);}
 function add(bucket,key,n){bucket[key]=sum(bucket[key],n);}
 for(const i of expenses){
   const e=i.e,id=validId(e.id)?e.id:null;
   const bk=validId(e.bookingId)?byId.get(e.bookingId):null;
   const goodLink=!!(bk&&confirmed(bk.b)&&!cancelled(bk.b));
   const bCat=goodLink?bookingCat(bk.b,bk.leg):"uncategorized";
   let cat=category(e.category);
   if(goodLink&&cat==="uncategorized")cat=bCat;
   if(goodLink&&cat!==bCat&&bCat!=="uncategorized"){
      warn("ambiguousLinkedCategory","expense",id,"Expense category differs from booking; actual expense retains its category.");
      buckets[cat].ambiguousLinks++;
   }
   if(e.bookingId!=null&&!goodLink){
      warn("unresolvedBookingLink","expense",id,"Actual expense retained; missing, cancelled, estimate or conflicting booking link.");
      buckets[cat].ambiguousLinks++;
   }
   const v=amount(e,"amount","expense",id,cat);
   if(e.kind!==undefined&&e.kind!=="expense"&&e.kind!=="refund"){
      warn("invalidExpenseKind","expense",id,"Invalid expense kind; must be expense or refund.");
      if(v!==null){buckets[cat].unknownPrice++;pendingPrices.push({kind:"expense",id,category:cat,reason:"invalidExpenseKind"});}
      continue;
   }
   const refund=e.kind==="refund";
   if(v!==null)add(buckets[cat],"paid",refund?-v:v);
   if(goodLink){
      const list=linked.get(e.bookingId)||[];
      list.push({id,value:v,refund,category:cat});linked.set(e.bookingId,list);
   }
 }
 for(const i of bookings){
   const b=i.b,id=validId(b.id)?b.id:null;
   if(cancelled(b))continue;
   const isConfirmed=confirmed(b),cat=bookingCat(b,i.leg),bucket=buckets[cat];
   if(!isConfirmed&&b.status!=="Da prenotare"&&b.status!=="estimate"&&b.status!=="unconfirmed")warn("unknownBookingStatus","booking",id,"Unconfirmed/unknown status shown only as estimate.");
   const price=amount(b,"cost","booking",id,cat,!isConfirmed);
   if(!isConfirmed){if(price!==null)add(bucket,"estimates",price);continue;}
   const links=id?linked.get(id)||[]:[];
   const charges=links.filter(x=>!x.refund),refunds=links.filter(x=>x.refund);
   const knownCharges=charges.filter(x=>x.value!==null).reduce((n,x)=>sum(n,x.value),0);
   const unknownCharges=charges.some(x=>x.value===null);
   if(charges.length>1){warn("multipleLinkedExpenses","booking",id,"Unique linked actual payments counted; booking remainder estimated from known paid amounts.");bucket.ambiguousLinks++;}
   if(refunds.length&&!charges.length&&b.paymentStatus!=="paid"){warn("refundWithoutLinkedPayment","booking",id,"Refund retained as actual; cannot infer previous payment.");bucket.ambiguousLinks++;}
   if(price===null)continue; // actual payments still counted; unresolved booking amount remains visible.
   if(unknownCharges){
     warn("ambiguousLinkedAmount","booking",id,"Booking not added again while linked paid amount is unknown; unresolved balance requires review.");
     bucket.ambiguousLinks++;
     // Do not silently add an amount that might double-count a pending conversion. Retain known booking price as unresolved balance metadata.
     pendingPrices.push({kind:"booking",id,category:cat,reason:"linkedPaymentUnresolved",knownBookingPrice:price,knownLinkedPaid:knownCharges});
     bucket.unknownPrice++;
     continue;
   }
   if(b.paymentStatus==="paid"){
      if(!charges.length)add(bucket,"paid",price);
      else if(knownCharges!==price){warn("paidBookingAmountMismatch","booking",id,"Linked explicit actual payment overrides booked paid price; confirm difference.");bucket.ambiguousLinks++;}
   }else{
      if(b.paymentStatus!=="committed"){warn("paymentStatusUnknown","booking",id,"Confirmed known booking treated as committed, not paid.");}
      add(bucket,"committed",Math.max(0,price-knownCharges));
      if(knownCharges>price){warn("linkedPaymentExceedsBooking","booking",id,"Linked actual payments exceed booking price.");bucket.ambiguousLinks++;}
   }
 }
 const total=make(budget);
 for(const k of categories){
   const b=buckets[k]; b.knownTotal=sum(b.paid,b.committed); b.remaining=b.allocated===null?null:b.allocated-b.knownTotal;
   b.complete=b.unknownPrice===0&&b.unknownCurrency===0&&b.ambiguousLinks===0;
   for(const n of ["paid","committed","unknownCurrency","unknownPrice","estimates","unknownEstimateCurrency","unknownEstimatePrice","ambiguousLinks","duplicateRecords"])add(total,n,b[n]);
 }
 total.knownTotal=sum(total.paid,total.committed);total.remaining=budget===null?null:budget-total.knownTotal;total.complete=total.unknownCurrency===0&&total.unknownPrice===0&&total.ambiguousLinks===0;
 return {version:1,unit:"EUR cents",budget,allocatedSum,unallocatedBudget:residualUnallocated,buckets,total,pendingConversions,pendingPrices,warnings,duplicates:removedDuplicates,
   hasHistoricalUnallocated:!own(trip,"budgetAllocation")||(alloc.transportLodging==null&&alloc.activityFood==null),
   scope:"trip supplied by caller; no account or sharing access",knownRemainingOnly:!total.complete};
}
return Object.freeze({derive,categories});
});
