/* Private local route planning. Google Maps receives places only after explicit user action. */
(function(root,factory){if(typeof module==='object')module.exports=factory();else root.ETRoute=factory()})(typeof window==='object'?window:globalThis,function(){
'use strict';
const modes={walking:'A piedi',transit:'Mezzi pubblici',driving:'Auto',bicycling:'Bicicletta'};
const mins=s=>/^([01]\d|2[0-3]):[0-5]\d$/.test(s||'')?Number(s.slice(0,2))*60+Number(s.slice(3)):-1;
const clock=n=>Number.isInteger(n)&&n>=0&&n<1440?String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'):null;
const clean=v=>String(v||'').trim();
function groups(trip,legId){const grouped=new Map;const city=clean(trip.legs?.find(x=>x.id===legId)?.city||trip.destination);for(const [i,a] of (trip.activities||[]).entries()){if(legId&&a.legId!==legId)continue;const date=clean(a.date)||'';if(!grouped.has(date))grouped.set(date,[]);const location=clean(a.location);grouped.get(date).push({i,title:clean(a.title),location,query:location?[location,city].filter(Boolean).join(', '):'',time:clean(a.time),minute:mins(a.time),fixed:!!a.fixed,legId:a.legId||''})}return [...grouped].sort(([a],[b])=>(a||'9999').localeCompare(b||'9999')).map(([date,rows])=>({date,rows:rows.sort((a,b)=>(a.minute<0?1440:a.minute)-(b.minute<0?1440:b.minute)||a.i-b.i)}))}
function direction(points,mode){if(!Object.hasOwn(modes,mode)||!Array.isArray(points)||points.length<2||points.length>5||points.some(x=>typeof x!=='string'||!x.trim()))return null;if(mode==='transit'&&points.length>2)return null;const p=new URLSearchParams({api:'1',origin:points[0],destination:points.at(-1),travelmode:mode});if(points.length>2)p.set('waypoints',points.slice(1,-1).join('|'));return 'https://www.google.com/maps/dir/?'+p.toString()}
function timings(from,to,duration,visit=0){const f=mins(from),t=mins(to);if(f<0||t<0||t<f||!Number.isInteger(duration)||duration<0||duration>1440||!Number.isInteger(visit)||visit<0||visit>1440)return null;const gap=t-f,required=duration+visit;return {gap,required,slack:gap-required,depart:clock(t-duration),possible:required<=gap}}
function meal(rows){const occupied=new Set(rows.map(r=>r.time));for(let n=750;n<=840;n+=15)if(!occupied.has(clock(n)))return clock(n);for(let n=735;n>=690;n-=15)if(!occupied.has(clock(n)))return clock(n);return null}
return {modes,groups,direction,timings,meal,mins,clock}
});
