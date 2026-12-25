/* Firebase REST adapter, opt-in operations only. No analytics, no automatic network traffic. */
(function(root){
'use strict';
const cfg={apiKey:'AIzaSyCp6VTi056Ravyvv1LxcNG1A5Z4hOlnHeU',authDomain:'easytraveler-83f58.firebaseapp.com',projectId:'easytraveler-83f58',appId:'1:514584072348:web:5398d3685d47fa34821d59',messagingSenderId:'514584072348'};
const auth='https://identitytoolkit.googleapis.com/v1/accounts:',fire='https://firestore.googleapis.com/v1/projects/'+cfg.projectId+'/databases/(default)/documents/';
const MAX=850000;
function fail(code){const e=new Error(code);e.code=code;throw e}
function make(transport=root.fetch.bind(root),sdk=null){
 let session=null,generation=0;
 async function req(url,method='GET',body,token){
  const headers={};if(body!==undefined)headers['Content-Type']='application/json';if(token)headers.Authorization='Bearer '+token;
  let r;try{r=await transport(url,{method,headers,cache:'no-store',body:body===undefined?undefined:JSON.stringify(body)})}catch(e){fail('NETWORK')}
  let j;try{j=await r.json()}catch(e){fail('NETWORK')}
  if(!r.ok){const official=j.error?.status;const code=['FAILED_PRECONDITION','ALREADY_EXISTS','PERMISSION_DENIED','ABORTED'].includes(official)?official:j.error?.message||official||'FAILED';const er=new Error(code);er.code=code;er.status=r.status;throw er}return j;
 }
 const ap=(action,data,token)=>req(auth+action+'?key='+encodeURIComponent(cfg.apiKey),'POST',data,token);
 function identity(){if(sdk)return sdk.identity();return session?{uid:session.uid,email:session.email,verified:session.verified}:null}
 async function sign(action,email,password){const g=++generation;session=null;const r=await ap(action,{email,password,returnSecureToken:true});if(g!==generation)fail('SESSION_CHANGED');session={uid:r.localId,email:r.email,idToken:r.idToken,refreshToken:r.refreshToken,expires:Date.now()+Number(r.expiresIn)*1000,verified:false};try{await check()}catch(e){if(!session||session.uid!==r.localId)throw e}return identity()}
 async function token(){if(sdk)return sdk.token();
  if(!session)fail('SIGN_IN_REQUIRED');const s=session;
  if(s.expires>Date.now()+60000)return s.idToken;
  // Secure Token accepts application/x-www-form-urlencoded; no refresh token leaves this endpoint.
  let r;try{r=await transport('https://securetoken.googleapis.com/v1/token?key='+encodeURIComponent(cfg.apiKey),{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=refresh_token&refresh_token='+encodeURIComponent(s.refreshToken),cache:'no-store'})}catch(e){fail('NETWORK')}
  const j=await r.json();if(!r.ok)fail(j.error?.message||'SESSION_EXPIRED');if(session!==s||j.user_id!==s.uid)fail('SESSION_CHANGED');s.idToken=j.id_token;s.refreshToken=j.refresh_token;s.expires=Date.now()+Number(j.expires_in)*1000;return s.idToken;
 }
 async function check(){if(sdk)return sdk.check();const s=session,t=await token(),j=await ap('lookup',{idToken:t});if(session!==s||j.users?.[0]?.localId!==s.uid)fail('SESSION_CHANGED');s.verified=j.users[0].emailVerified===true;
 // Force refresh once when verification becomes true; Firestore uses refreshed token claims.
 if(s.verified&&!s.claimVerified){s.expires=0;await token();s.claimVerified=true}return identity()}
 async function verified(){if(sdk){const u=await sdk.check();if(!u?.verified)fail("EMAIL_NOT_VERIFIED");const revision=sdk.scope();const t=await sdk.token(u.uid);if(sdk.scope()!==revision)fail("SESSION_CHANGED");return {s:{uid:u.uid,revision},token:t}}const s=session;await check();if(session!==s)fail('SESSION_CHANGED');if(!s.verified)fail('EMAIL_NOT_VERIFIED');return {s,token:await token()}}
 const still=s=>sdk?sdk.identity()?.uid===s.uid&&sdk.scope()===s.revision:session===s;
 const path=s=>fire+'users/'+encodeURIComponent(s.uid)+'/backups/latest';
 async function read(){const {s,token:t}=await verified();try{const d=await req(path(s),'GET',undefined,t);if(!still(s))fail('SESSION_CHANGED');const f=d.fields;if(!f||typeof f.payload?.stringValue!=='string'||f.schemaVersion?.integerValue!=='2'||!d.updateTime)fail('INVALID_REMOTE');if(new TextEncoder().encode(f.payload.stringValue).length>MAX)fail('REMOTE_TOO_LARGE');return {payload:f.payload.stringValue,version:d.updateTime}}catch(e){if(e.status===404&&still(s))return null;throw e}}
 // Atomic single-document commit with exact server revision; no unconditional overwrite.
 async function write(payload,version){if(typeof payload!=='string'||new TextEncoder().encode(payload).length>MAX)fail('REMOTE_TOO_LARGE');const {s,token:t}=await verified(),name='projects/'+cfg.projectId+'/databases/(default)/documents/users/'+s.uid+'/backups/latest';const currentDocument=version?{updateTime:version}:{exists:false};const endpoint=fire.replace(/\/documents\/$/,'/documents:commit');const d=await req(endpoint,'POST',{writes:[{update:{name,fields:{schemaVersion:{integerValue:'2'},payload:{stringValue:payload}}},currentDocument}]},t);if(!still(s))fail('SESSION_CHANGED');const next=d.writeResults?.[0]?.updateTime;if(typeof next!=='string'||!Number.isFinite(Date.parse(next)))fail('INVALID_REMOTE');return next}

 return {identity,loading:()=>sdk?.loading()||false,collaboration(){if(sdk){const u=sdk.identity(),revision=sdk.scope();if(!u?.verified)fail('EMAIL_NOT_VERIFIED');return ETCollabRest.create({base:'https://firestore.googleapis.com/v1/projects/'+cfg.projectId+'/databases/(default)',allowNonLocal:true,optimisticBatch:true,token:async()=>{if(sdk.scope()!==revision||sdk.identity()?.uid!==u.uid||!sdk.identity()?.verified)fail('SESSION_CHANGED');return sdk.token(u.uid)}})}const s=session;if(!s?.verified)fail('EMAIL_NOT_VERIFIED');return ETCollabRest.create({base:'https://firestore.googleapis.com/v1/projects/'+cfg.projectId+'/databases/(default)',allowNonLocal:true,optimisticBatch:true,token:async()=>{if(session!==s||!s.verified)fail('SESSION_CHANGED');return token()}})},signUp:(e,p,r)=>sdk?sdk.signUp(e,p,r):sign('signUp',e,p),signIn:(e,p,r)=>sdk?sdk.signIn(e,p,r):sign('signInWithPassword',e,p),signOut(){if(sdk)return sdk.signOut();generation++;session=null},check,async reset(email){if(sdk)return sdk.reset(email);await ap('sendOobCode',{requestType:'PASSWORD_RESET',email})},async sendVerification(){if(sdk)return sdk.sendVerification();const s=session,t=await token();await ap('sendOobCode',{requestType:'VERIFY_EMAIL',idToken:t});if(s!==session)fail('SESSION_CHANGED')},read,write};
}
root.ETCloud={create:make,client:make(root.fetch.bind(root),root.ETFirebaseAuth.create(cfg)),MAX};
})(window);
