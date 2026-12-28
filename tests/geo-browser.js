// Run against a local static server on port 8111.
const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const key='easytraveler-v5-trips-route-v9';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 const c=await browser.newContext({...devices['iPhone 13'],deviceScaleFactor:1});
 const page=await c.newPage();
 page.setDefaultTimeout(4000);
 page.on('pageerror',console.error);
 page.on('dialog',d=>d.accept());
 await page.goto('http://localhost:8111/');
 await page.addInitScript(()=>{
 if(sessionStorage.seeded)return;sessionStorage.seeded='yes';
 const trip={id:crypto.randomUUID(),trip:'Scozia',destination:'Edimburgo',start:'2027-05-29',end:'2027-06-02',budget:500,bookings:[{id:crypto.randomUUID(),kind:'Alloggio',title:'Hotel Aurora (test)',status:'Confermato',cost:120,notes:'',reference:'',url:'',details:{documentType:'stay',checkInDate:'2027-05-29',checkOutDate:'2027-06-02'}}]};
 localStorage.clear();
 localStorage.setItem('easytraveler-v5-trips-route-v8',JSON.stringify({active:0,trips:[trip],schemaVersion:8}));
 });
 await page.reload();
 const read=()=>page.evaluate(k=>JSON.parse(localStorage[k]).trips[0],key);
 const calls=[];
 await page.route(/^https:\/\/(geocoding-api.open-meteo.com|overpass-api.de|router.project-osrm.org)\//,route=>{
  const url=route.request().url();
  calls.push(url);
  if(calls.length>3&&(url.includes('overpass')||url.includes('osrm')))return route.fulfill({status:503,headers:{'access-control-allow-origin':'*'},body:'Unavailable'});
  const json=url.includes('overpass')?{elements:[
   {type:'node',id:10,tags:{name:'Cena test',amenity:'restaurant',opening_hours:'Mo-Fr 18:00-21:00'},lat:55.952,lon:-3.21},
   {type:'node',id:12,tags:{name:'Aeroporto test',aeroway:'aerodrome'},lat:55.94,lon:-3.36}
  ]}:url.includes('osrm')?{code:'Ok',routes:[{distance:12000,duration:1500,geometry:{coordinates:[[-3.36,55.94],[-3.29,55.93],[-3.19,55.95],[-3.21,55.952],[-3.22,55.96]]}}]}:
    {results:[{name:'Edimburgo',latitude:55.95,longitude:-3.19}]};
  return route.fulfill({json,headers:{'access-control-allow-origin':'*'}});
 });
 await page.waitForLoadState('networkidle');
 const open=async()=>{
  await page.evaluate(()=>{ETPlannerUI.setText('Giorno 29 aeroporto alle 18:30');ETSmartUI.open('planner')});
  await page.locator('#travel-search > summary').click();
 };
 await open();
 const click=text=>page.getByText(text,{exact:true}).click();
 const accept=()=>page.locator('#data-choice [value=now]').click();
 await page.locator('#geo-body [name=city]').fill('Edimburgo');
 await click('Cerca centro città');
 await accept();
 await click('Scarica zona · Edimburgo');
 await accept();
 await click('Per cena');
 await click('Parti da Aeroporto test');
 await page.locator('[name=p4]').fill('55.96, -3.22');
 await click('Disegna offline');
 await page.locator('#geo-chart svg').waitFor();
 assert.equal(calls.length,2);
 await click('Calcola in auto con OSRM');
 await page.locator('#data-choice [value=offline]').click();
 assert.equal(calls.length,2);
 await click('Calcola in auto con OSRM');
 await accept();
 await page.getByText(/12.0 km, 25 min/).waitFor();
 await page.locator('#geo-chart').evaluate(el=>el.prepend('TEST · Coordinate e percorso simulati'));
 await page.locator('#geo-chart').screenshot({path:'/tmp/geo-test.png'});
 assert.equal(calls.length,3);
 assert.ok(calls.every(url=>!url.includes('Aurora')&&!url.includes('Scozia')));
 assert.equal((await read()).activities.length,0);
 await page.locator('[name=p4]').fill('55.959, -3.225');
 assert.equal(await page.locator('#geo-chart svg').count(),0);
 await click('Calcola in auto con OSRM');
 await accept();
 await page.getByText(/OSRM non disponibile.*503/).waitFor();
 assert.match(await page.locator('#geo-chart').innerText(),/Nessun percorso calcolato/);
 await page.waitForTimeout(3100); // Public geocoder cooldown
 await click('Cerca centro città');
 await accept();
 await click('Scarica zona · Edimburgo');
 await accept();
 await page.getByText(/503.*Copia di Edimburgo.*conservata/).waitFor();
 assert.equal(calls.length,6);
 console.log('PASS cambio coordinate, 503 OSRM e Overpass, copia e tratteggio');
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await c.setOffline(true);
 await page.reload({waitUntil:'networkidle'});
 await open();
 await page.getByText('Cena test',{exact:true}).waitFor();
 console.log('PASS ricerca, consenso, coordinate, OSRM simulato e cache offline');
 }finally{await browser.close()}
})()
