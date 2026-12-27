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
