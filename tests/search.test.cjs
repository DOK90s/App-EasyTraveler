const test=require('node:test');
const assert=require('node:assert/strict');
const S=require('../travel-search');
test('Local restaurant classification abstains on unknown words',()=>{
 assert.equal(S.classify('voglio una cena tipica'),'restaurant');
 assert.equal(S.classify('un panino veloce'),'fast_food');
 assert.equal(S.classify('caffè e torta'),'cafe');
 assert.equal(S.classify('natura'),'');
});
test('Reject invalid coordinates and distinguish geographic lines from routes',()=>{
 for(const bad of ['','91, 2','55, -190','x,1','1, 2, 3'])assert.equal(S.coord(bad),null);
 const points=[{...S.coord('55.94, -3.36'),n:1},{...S.coord('55.95, -3.19'),n:3}];
 assert.match(S.chart(points),/stroke-dasharray="5 5"/);
 assert.match(S.chart(points,[[-3.36,55.94],[-3.19,55.95]]),/stroke-dasharray="none"/);
 assert.equal(S.chart([]),'');
});
test('Overpass reserves separate results for airports and preserves cache on airport-only responses',async t=>{
 const center={lat:55.95,lon:-3.19,label:'Edimburgo'};
 const airport={type:'way',id:10,center,tags:{name:'Test airport',aeroway:'aerodrome'}};
 const cafe={type:'node',id:11,...center,tags:{name:'Cafe test',amenity:'cafe'}};
 const elements=[cafe,airport];
 const original=global.ETWeather;
 global.ETWeather=require('../weather');
 t.after(()=>{global.ETWeather=original});
 t.mock.method(global,'fetch',async url=>{
  const q=new URL(url).searchParams.get('data');
  assert.match(q,/out center 285;nwr.*aerodrome.*out center 15;/);
  return {ok:true,json:async()=>({elements})};
 });
 assert.deepEqual((await S.search(center)).items.map(x=>x.kind),['cafe','airport']);
 elements.shift();
 await assert.rejects(S.search(center),/Nessun risultato/);
});
