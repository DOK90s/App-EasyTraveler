/* Normalized, caller-scoped shared-ledger cash adapter. No Firebase, account lookup or mutation. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.ETBudgetCash=api;})(typeof window!=="undefined"?window:globalThis,function(){
"use strict";
const cats=["transportLodging","activityFood","uncategorized","transfers"];
const id=x=>typeof x==="string"&&x.length>0&&x.length<=200;
const cents=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=1e9?Math.round((x+Number.EPSILON)*100):null;
const curr=x=>x==null||x===""?"EUR":typeof x==="string"&&/^[A-Za-z]{3}$/.test(x)?x.toUpperCase():null;
const eur=(a,c,e)=>cents(a)===null?null:curr(c)==="EUR"?cents(a):curr(c)!==null?cents(e):null;
const cat=x=>cats.slice(0,3).includes(x)?x:"uncategorized";
const make=()=>({economicCost:0,advanced:0,settlementOut:0,settlementIn:0,netCash:0,unknownEconomicCost:0,unknownCash:0});
function derivePersonalCash(input){
 if(!input||!id(input.memberId))throw TypeError("Authenticated memberId required; caller must prefilter authorized ledger.");
 const me=input.memberId,buckets=Object.fromEntries(cats.map(c=>[c,make()])),warnings=[],pending=[],expenses=new Map();
 const warning=(code,kind,recordId)=>warnings.push({code,kind,id:recordId??null});
 function unique(rows,kind,sig,relevant){
    const map=new Map(),out=[];
    for(const x of Array.isArray(rows)?rows:[]){
      if(!x||!relevant(x))continue; // unrelated participants never influence outputs or warnings
      if(!id(x.id)){warning("missingStableId",kind,null);pending.push({kind,id:null,reason:"missingStableId"});continue;}
      if(!map.has(x.id))map.set(x.id,[]);
      map.get(x.id).push(x);
    }
    for(const [key,list] of map){
      if(list.length===1){out.push(list[0]);continue;}
      const same=list.every(x=>sig(x)===sig(list[0]));warning(same?"duplicateId":"conflictingDuplicateId",kind,key);
      if(same)out.push(list[0]);else pending.push({kind,id:key,reason:"conflictingDuplicateId"});
    }
    return out;
 }
 const expenseRows=unique(input.expenses,"expense",x=>JSON.stringify([x.payerId,x.memberId,x.personalShare,x.personalShareEurEquivalent,x.amount,x.eurEquivalent,x.currency,x.category,x.status]),x=>x.memberId===me&&x.status==="confirmed");
 for(const x of expenseRows){
   const b=buckets[cat(x.category)],share=eur(x.personalShare,x.currency,x.personalShareEurEquivalent);
   if(share===null){b.unknownEconomicCost++;warning("unknownPersonalShare","expense",x.id);pending.push({kind:"expense",id:x.id,reason:"unknownPersonalShare"});}
   else b.economicCost+=share;
   if(x.payerId===me){const full=eur(x.amount,x.currency,x.eurEquivalent);if(full===null){b.unknownCash++;warning("unresolvedAdvance","expense",x.id);pending.push({kind:"expense",id:x.id,reason:"unresolvedAdvance"});}else b.advanced+=full;}
   expenses.set(x.id,x);
 }
 const settlements=unique(input.settlements,"settlement",x=>JSON.stringify([x.fromMemberId,x.toMemberId,x.status,x.amount,x.currency,x.eurEquivalent,x.expenseId]),x=>x.status==="confirmed"&&(x.fromMemberId===me||x.toMemberId===me));
 for(const x of settlements){
    if(!id(x.fromMemberId)||!id(x.toMemberId)||x.fromMemberId===x.toMemberId){warning("invalidSettlementParty","settlement",x.id);pending.push({kind:"settlement",id:x.id,reason:"invalidSettlementParty"});continue;}
    const source=id(x.expenseId)?expenses.get(x.expenseId):null;
    const match=!!(source&&curr(source.currency)!==null&&curr(source.currency)===curr(x.currency));
    const k=match?cat(source.category):"transfers",b=buckets[k];
    if(x.expenseId!=null&&!match)warning(source?"settlementCurrencyMismatch":"unknownExpenseReference","settlement",x.id);
    // Confirmed money movement is still real even if category can't be inferred. No guessed source or exchange rate.
    const v=eur(x.amount,x.currency,x.eurEquivalent);
    if(v===null){b.unknownCash++;warning("pendingSettlementConversion","settlement",x.id);pending.push({kind:"settlement",id:x.id,reason:"pendingSettlementConversion"});continue;}
    if(x.fromMemberId===me)b.settlementOut+=v;else b.settlementIn+=v;
 }
 const total=make();
 for(const k of cats){const b=buckets[k];b.netCash=b.advanced+b.settlementOut-b.settlementIn;for(const f of Object.keys(total)){total[f]+=b[f];if(!Number.isSafeInteger(total[f]))throw RangeError("Cash total out of safe integer range");}}
 return {version:1,unit:"EUR cents",scope:"authenticated member only, caller-authorized normalized records",memberId:me,buckets,total,warnings,pending,complete:pending.length===0,
    rule:"economicCost is competence share; netCash is advance + confirmed out - confirmed in; never sum economicCost and netCash."};
}
return Object.freeze({derivePersonalCash});
});
