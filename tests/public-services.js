async function checkPublicServices(only=null, progress=()=>{}){
   const center={lat:55.9533,lon:-3.1883,label:'Edinburgh'};
   const airport={lat:55.95,lon:-3.36};
   const weather=ETWeather.create();
   const checks={
    city:async()=> (await weather.search('Edinburgh')).some(p=>Math.abs(p.lat-center.lat)<0.1&&Math.abs(p.lon-center.lon)<0.1),
    weather:async()=> (await weather.forecast(center)).days.length>0,
    places:async()=> (await ETPlaces.create().near(center)).items.length>0,
    restaurants:async()=>{
     const r=await ETSearch.search(center);
     return r.items.some(p=>p.kind==='restaurant')&&r.items.some(p=>p.kind==='airport');
    },
    road:async()=> (await ETSearch.route([airport,center])).line.length>1
   };
   return Promise.all(Object.entries(checks).filter(([name])=>!only||only.includes(name)).map(async([name,fn])=>{
    let status;
    if(!navigator.onLine)status='SKIP · offline';
    else
    try{status=await fn()?'PASS':'FAIL · dati incompleti'}
    catch(e){status='FAIL · '+ETDataChoice.problem(e)}
    progress(name,status,Date.now());
    return [name,status];
   }));
}
