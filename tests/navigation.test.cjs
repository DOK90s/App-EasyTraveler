const test=require('node:test');
const assert=require('node:assert/strict');
const N=require('../navigation');
const R=require('../itinerary-route');
const T=require('../transport-core');
const start="L'Aquila & Città + #5", end='Via Roma, 12?x=y';
test('Official map URLs encode text and preserve directions',()=>{
 for(const [mode,flag] of Object.entries({walking:'w',driving:'d',transit:'r'})){
  const apple=new URL(R.direction([start,end],mode,'apple'));
  assert.equal(apple.origin,'https://maps.apple.com');
  assert.deepEqual(Object.fromEntries(apple.searchParams),{saddr:start,daddr:end,dirflg:flag});
  const google=new URL(R.direction([start,end],mode));
  assert.deepEqual(Object.fromEntries(google.searchParams),{api:'1',origin:start,destination:end,travelmode:mode});
 }
 const route={originLabel:start,destinationLabel:end};
 assert.equal(new URL(T.plannerLink(route,'bus','apple').url).searchParams.get('dirflg'),'r');
 assert.equal(T.plannerLink(route,'flight','apple'),null);
});
test('Place, coordinates and current location do not require GPS or guessed origins',()=>{
 const c={lat:0,lon:-3.2};
 assert.equal(new URL(N.link('apple',[c])).searchParams.get('q'),'0,-3.2');
 assert.equal(new URL(N.link('google',[c])).searchParams.get('query'),'0,-3.2');
 assert.equal(new URL(N.link('apple',[end],'walking')).searchParams.has('saddr'),false);
 assert.equal(new URL(N.link('google',[end],'walking')).searchParams.has('origin'),false);
 const bike=new URL(N.link('apple',[start,end],'bicycling'));
 assert.equal(bike.pathname,'/directions');
 assert.deepEqual(Object.fromEntries(bike.searchParams),{source:start,destination:end,mode:'cycling'});
 assert.equal(R.groups({destination:'Roma',activities:[{location:'41.9,12.5'}]})[0].rows[0].query,'41.9,12.5');
});
test('No silent waypoint loss, provider fallback or invalid targets',()=>{
 const stops=[start,'A','B','C',end];
 assert.equal(N.link('apple',stops,'walking'),null);
 assert.equal(N.link('google',stops,'transit'),null);
 assert.equal(new URL(N.link('google',stops,'driving')).searchParams.get('waypoints'),'A|B|C');
 for(const invalid of ['',null,{lat:99,lon:1},'x'.repeat(2100)])assert.equal(N.link('apple',[invalid]),null);
 assert.equal(N.link('unknown',[end]),null);
 assert.equal(N.link('apple',[end],'flight'),null);
});
