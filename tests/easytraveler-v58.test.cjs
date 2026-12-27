const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
const OCR = require('../ocr-parser.js');
require('../multileg-core.js');
const Legs = global.ETLegs;
const Party = require('../party-core.js');
const Budget = require('../budget-core.js');
const Route = require('../itinerary-route.js');

test('OCR parser extracts explicit booking, time, passenger and amount fields with evidence', () => {
  const out = OCR.parse([{page:1,source:'pdf-text',text:'PNR: AB12CD\nPartenza: 2026-06-03 09:45\nPasseggeri: Ada Rossi, Luca Bianchi\nTerminal: 2\nTotale pagato: EUR 123,45'}]);
  assert.equal(out.fields.bookingCode[0].value, 'AB12CD');
  assert.equal(out.fields.departureDate[0].value, '2026-06-03');
  assert.equal(out.fields.departureTime[0].value, '09:45');
  assert.equal(out.fields.passengers[0].value, 'Ada Rossi, Luca Bianchi');
  assert.equal(out.fields.terminal[0].value, '2');
  assert.equal(out.fields.price[0].value, 123.45);
  assert.equal(out.fields.price[0].evidence[0].page, 1);
});

test('document subtype details validate and survive the existing booking schema', () => {
  const b = Legs.booking({id:'550e8400-e29b-41d4-a716-446655440000',kind:'Biglietto',title:'Volo',status:'Confermato',cost:120,currency:'EUR',reference:'',url:'',notes:'',costKnown:true,details:{documentType:'flight',serviceNumber:'AZ123',terminal:'2',passengers:'Ada Rossi'}});
  assert.equal(b.details.documentType, 'flight');
  assert.equal(b.details.passengers, 'Ada Rossi');
  assert.throws(() => Legs.booking({...b,details:{...b.details,documentType:'unknown'}}), /Tipo documento/);
});

test('party equal split allocates all cents for indivisible amounts', () => {
  assert.deepEqual(Party.equal(100, ['a','b','c']), [{id:'a',cents:34},{id:'b',cents:33},{id:'c',cents:33}]);
});

test('budget derives expense and refund in integer cents without counting cash transfers as costs', () => {
  const d = Budget.derive({id:'t',budget:10,expenses:[{id:'550e8400-e29b-41d4-a716-446655440001',title:'Pranzo',amount:3.33,currency:'EUR',payer:'Ada',category:'activityFood',kind:'expense'},{id:'550e8400-e29b-41d4-a716-446655440002',title:'Rimborso',amount:1,currency:'EUR',payer:'Ada',category:'activityFood',kind:'refund'}],legs:[]});
  assert.equal(d.buckets.activityFood.paid, 233);
  assert.equal(d.total.remaining, 767);
  assert.equal(d.total.paid, 233);
});

test('route order and directions preserve all selected stops', () => {
  const groups = Route.groups({destination:'Roma',activities:[{title:'Museo',location:'Museo A',date:'2026-06-03',time:'09:00'},{title:'Piazza',location:'Piazza B',date:'2026-06-03',time:'12:00'}]});
  assert.deepEqual(groups[0].rows.map(x=>x.title), ['Museo','Piazza']);
  const url = new URL(Route.direction(groups[0].rows.map(x=>x.query), 'walking'));
  assert.equal(url.searchParams.get('origin'), 'Museo A, Roma');
  assert.equal(url.searchParams.get('destination'), 'Piazza B, Roma');
});

test('group reimbursements settle balances without increasing expense totals', () => {
  const a = '550e8400-e29b-41d4-a716-446655440010';
  const b = '550e8400-e29b-41d4-a716-446655440011';
  const ledger = Party.validate({management:'managed',count:2,people:[{id:a,label:'Ada'},{id:b,label:'Luca'}],events:[
    {id:'550e8400-e29b-41d4-a716-446655440012',type:'expense',title:'Taxi',amount:100,payer:a,category:'transportLodging',shares:[{id:a,cents:50},{id:b,cents:50}]},
    {id:'550e8400-e29b-41d4-a716-446655440013',type:'settlement',amount:50,from:b,to:a}
  ]});
  const totals = Party.replay(ledger);
  assert.equal(totals.spent, 100);
  assert.deepEqual(totals.suggestions, []);
});
