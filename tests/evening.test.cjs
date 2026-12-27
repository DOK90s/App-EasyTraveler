const test=require('node:test');
const assert=require('node:assert/strict');
const P=require('../evening');
const hotel={kind:'Alloggio',title:'Hotel test',status:'Confermato',details:{checkInDate:'2027-05-29',checkOutDate:'2027-06-02'}};
const trip={destination:'Edimburgo',start:'2027-05-29',end:'2027-06-02',bookings:[hotel,{...hotel,status:'Annullato'}]};
const wish='Giorno 29 aeroporto di Edimburgo alle 18:30 con zaini, qualcosa di tranquillo';
test('Edinburgh date, luggage, stay and contiguous evening',()=>{
 const p=P.resolve(trip,wish);
 assert.ok(p.quiet&&p.bags);
 assert.deepEqual(p.hotels,[hotel]);
 const a=P.build(p);
 assert.equal(a[4].location,hotel.title);
 assert.equal(a[1].kind,'Trasferimento');
 assert.equal(a[0].duration,45);
 assert.equal(a[0].date,trip.start);
 for(let i=1;i<a.length;i++)assert.equal(P.minutes(a[i].time),P.minutes(a[i-1].time)+a[i-1].duration);
 assert.equal(P.build(P.revise(p,'taxi')).length,4);
});
test('Changes preserve original and flag partial overlaps',()=>{
 const p=P.resolve(trip,wish);
 const a=P.build(P.revise(p,'ritardo 15 min, maltempo, cena 35 min'));
 assert.equal(a[0].time,'18:45');
 assert.equal(a[3].duration,35);
 assert.equal(P.build(p)[0].time,'18:30');
 const fixed={title:'Treno',date:trip.start,time:'18:20',duration:30,fixed:true};
 assert.equal(P.conflicts(a,[fixed]).length,1);
 assert.equal(P.conflicts(a,[{...fixed,duration:25}]).length,0);
 assert.throws(()=>P.build(P.revise(p,'alle 23:00')));
 assert.throws(()=>P.revise(p,'test'));
});
test('Ambiguity, expired stays, multi-leg isolation',()=>{
 assert.throws(()=>P.resolve({...trip,end:'2027-06-30'},wish));
 assert.equal(P.resolve({...trip,bookings:[hotel,hotel]},wish).hotel,-1);
 assert.equal(P.resolve({...trip,bookings:[{...hotel,details:{checkOutDate:trip.start}}]},wish).hotel,-1);
 const legs=[{...trip,id:'a',city:'Glasgow'},{...trip,id:'b',city:'Edinburgh'}];
 const p=P.resolve({legs},wish);
 assert.equal(P.build(p)[0].legId,'b');
});
