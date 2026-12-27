// Explicit, opt-in browser checks with public Edinburgh coordinates only.
// No interception, stored trips, credentials, API keys or personal data.
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage({serviceWorkers:'block'});
  await page.goto('http://localhost:8111/');
  const results=await page.evaluate(async()=>{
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
   return Promise.all(Object.entries(checks).map(async([name,fn])=>{
    try{return [name,await fn()?'PASS':'FAIL · dati incompleti']}
    catch(e){return [name,'FAIL · '+e.message]}
   }));
  });
  for(const [name,status] of results)console.log(name,status);
  if(results.some(([,status])=>status!=='PASS'))process.exitCode=1;
 }finally{await browser.close()}
})();
