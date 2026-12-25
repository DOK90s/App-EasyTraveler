/* Durable local preview outbox. Each synthetic account has its own persistent cache/queue. */
(function(root,factory){if(typeof module==='object')module.exports=factory(require('./collab-protocol'));else root.ETOutbox=factory(root.ETSecureCollab)})(this,function(P){
'use strict';
const check=(x,m)=>{if(!x)throw Error(m)},copy=x=>JSON.parse(JSON.stringify(x));
function create({storage,uid,api,online=()=>true,prefix='easytraveler-secure-demo-outbox-v1:'}){
 const key=prefix+uid;let state={memberships:[],snapshots:{},operations:[]};
 try{const x=JSON.parse(storage.getItem(key));if(x&&Array.isArray(x.memberships)&&x.snapshots&&Array.isArray(x.operations))state=x}catch{}
 const save=()=>storage.setItem(key,JSON.stringify(state));
 function canSnapshot(t){const m=state.memberships.find(x=>x.tripId===t);return m?.active===true}
 async function discover(){check(online(),'OFFLINE');state.memberships=await api.discover();for(const m of state.memberships)if(!m.active){delete state.snapshots[m.tripId];for(const o of state.operations.filter(x=>x.tripId===m.tripId&&['queued','awaiting-review','failed'].includes(x.status)))o.status='access-revoked'}save();return copy(state.memberships)}
 async function refresh(t){check(online(),'OFFLINE');check(canSnapshot(t),'ACCESS_REVOKED');const s=await api.snapshot(t);state.snapshots[t]=s;
  for(const o of state.operations.filter(x=>x.tripId===t&&x.status==='awaiting-review')){const d=s.decisions.find(x=>x.id===o.proposalId);if(d){o.status=d.data.accepted?'resolved-local':'resolved-remote';o.resolvedAt=new Date().toISOString()}}
  save();return copy(s)}
 function queue(t,tid,desired){const s=state.snapshots[t],task=s?.tasks.find(x=>x.id===tid),member=s?.members.find(x=>x.id===uid);check(canSnapshot(t)&&task&&member?.data.active,'ACCESS_REVOKED');check(member.data.role!=='participant'||task.data.assignee===uid,'TASK_NOT_ASSIGNED');check(typeof desired==='boolean','INVALID_VALUE');check(!state.operations.some(o=>o.tripId===t&&o.taskId===tid&&o.status==='awaiting-review'),'CONFLICT_PENDING');let existing=state.operations.find(o=>o.tripId===t&&o.taskId===tid&&o.status==='queued');
 if(existing){existing.desired=desired}else{existing={id:P.ident(),tripId:t,taskId:tid,baseRevision:task.data.revision,desired,status:'queued',createdAt:new Date().toISOString(),attempts:0};state.operations.push(existing)}save();return copy(existing)}
 async function flush(t){check(online(),'OFFLINE');await discover();check(canSnapshot(t),'ACCESS_REVOKED');const ops=state.operations.filter(o=>o.tripId===t&&o.status==='queued');for(const o of ops){
  o.attempts++;save();try{const result=await api.toggleTask(t,o.taskId,o.desired,o.baseRevision,o.id);
  if(result.status==='conflict'){if(result.remote.done===o.desired){o.status='resolved-same'}else{const payload={taskId:o.taskId,baseRevision:o.baseRevision,remoteRevision:result.remote.revision,desiredDone:o.desired};o.remote=copy(result.remote);o.proposalId=await api.proposal(t,'checklistConflict',payload,o.id);o.status='awaiting-review'}}else o.status='applied';o.lastError=null;
  }catch(e){o.lastError=e.message;o.status='failed';}save()}
  await refresh(t);return copy(ops)}
 function retry(op){const o=state.operations.find(x=>x.id===op);check(o?.status==='failed','RETRY_NOT_ALLOWED');o.status='queued';save()}
 function cancel(op){const o=state.operations.find(x=>x.id===op);check(o&&['queued','failed'].includes(o.status),'CANNOT_CANCEL');o.status='cancelled';save()}
 return {discover,refresh,queue,flush,retry,cancel,state:()=>copy(state)};
}
return {create};
});
