/* Deterministic private bookkeeping replay, strictly local calculation. No external payments. */
(function(root,factory){if(typeof module==='object')module.exports=factory(require('./collab-protocol'));else root.ETLedger=factory(root.ETSecureCollab)})(this,function(P){
'use strict';
const check=(x,m)=>{if(!x)throw Error(m)},amount=n=>Number.isSafeInteger(n)&&n>0&&n<=100000000;
function replay(snapshot,extra=null){
 const proposals=new Map(snapshot.proposals.map(x=>[x.id,x.data])),decisions=snapshot.decisions.filter(x=>x.data.accepted===true&&x.data.ledgerRevision!==null).map(x=>({id:x.id,...x.data}));if(extra)decisions.push(extra);
 decisions.sort((a,b)=>a.ledgerRevision-b.ledgerRevision);
 const rows=Object.fromEntries(snapshot.members.map(x=>[x.id,{uid:x.id,paid:0,share:0,sent:0,received:0,balance:0}]));
 let revision=0,budget=0,spent=0;const applied=new Set();
 const update=()=>{for(const r of Object.values(rows))r.balance=r.paid-r.share+r.sent-r.received;check(Object.values(rows).reduce((a,r)=>a+r.balance,0)===0,'LEDGER_UNBALANCED')};
 for(const d of decisions){check(d.ledgerRevision===revision+1&&!applied.has(d.id),'LEDGER_REVISION_INVALID');const p=proposals.get(d.id);check(p,'MISSING_PROPOSAL');const x=p.payload;check(amount(x.amount),'INVALID_AMOUNT');
  if(p.type==='expense'){check(rows[x.payer],'UNKNOWN_PAYER');const shares=P.split(x.amount,x.participants);for(const [uid,v] of Object.entries(shares)){check(rows[uid],'UNKNOWN_PARTICIPANT');rows[uid].share+=v}rows[x.payer].paid+=x.amount;spent+=x.amount}
  else if(p.type==='budget'){check(x.baseRevision===revision,'STALE_BUDGET');budget=x.amount}
  else if(p.type==='settlement'){check(x.baseRevision===revision&&x.from!==x.to&&rows[x.from]&&rows[x.to],'STALE_SETTLEMENT');update();check(rows[x.from].balance<0&&rows[x.to].balance>0&&x.amount<=-rows[x.from].balance&&x.amount<=rows[x.to].balance,'SETTLEMENT_EXCEEDS_BALANCE');rows[x.from].sent+=x.amount;rows[x.to].received+=x.amount}
  else throw Error('UNKNOWN_PROPOSAL');revision++;applied.add(d.id);update();
 }
 check(revision===snapshot.ledger.revision+(extra?1:0),'LEDGER_SNAPSHOT_MISMATCH');
 const debtor=Object.values(rows).filter(r=>r.balance<0).map(r=>({uid:r.uid,n:-r.balance})),creditor=Object.values(rows).filter(r=>r.balance>0).map(r=>({uid:r.uid,n:r.balance})),suggestions=[];let i=0,j=0;
 while(i<debtor.length&&j<creditor.length){let n=Math.min(debtor[i].n,creditor[j].n);suggestions.push({from:debtor[i].uid,to:creditor[j].uid,amount:n});debtor[i].n-=n;creditor[j].n-=n;if(!debtor[i].n)i++;if(!creditor[j].n)j++}
 return {revision,budget,spent,rows:Object.values(rows),suggestions};
}
function preview(snapshot,pid){check(snapshot.proposals.some(x=>x.id===pid)&&!snapshot.decisions.some(x=>x.id===pid),'PROPOSAL_ALREADY_DECIDED');return replay(snapshot,{id:pid,accepted:true,ledgerRevision:snapshot.ledger.revision+1})}
return {replay,preview};
});
