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
 await page.route(/^https:\/\/(geocoding-api.open-meteo.com|it.wikipedia.org|api.open-meteo.com)\//,route=>{
  const url=route.request().url();
  calls.push(url);
  const json=url.includes('/forecast')?{daily:{time:['2027-05-29'],weather_code:[1],temperature_2m_max:[15],temperature_2m_min:[10],precipitation_probability_max:[30],wind_speed_10m_max:[12]}}:url.includes('wikipedia')?{query:{geosearch:[{title:'Museo test',pageid:123,dist:12}]}}:
    {results:[{name:'Edimburgo',latitude:55.95,longitude:-3.19}]};
  return route.fulfill({json,headers:{'access-control-allow-origin':'*'}});
 });
 const open=()=>page.evaluate(()=>ETSmartUI.open('places'));
 const search=()=>page.getByText('Cerca città online',{exact:true}).click();
 const choose=value=>page.locator('#data-choice [value='+value+']').click();
 await page.waitForLoadState('networkidle');
 await open();
 await search();
 await choose('wifi');
 await page.getByText(/In attesa del Wi-Fi/).waitFor();
 await page.reload();
 await page.waitForLoadState('networkidle');
 await open();
 await page.getByText(/In attesa del Wi-Fi/).waitFor();
 await search();
 await choose('offline');
 await page.locator('#data-choice').waitFor({state:'detached'});
 assert.equal(calls.length,0);
 await search();
 await choose('now');
 const near=page.getByText('Cerca luoghi vicino',{exact:true});
 await near.click();
 assert.equal(calls.length,1);
 await choose('now');
 await page.getByText('Museo test',{exact:true}).waitFor();
 assert.equal(calls.length,2);
 assert.ok(calls.every(url=>!url.includes('Aurora')&&!url.includes('Scozia')));
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await page.evaluate(()=>ETSmartUI.view('weather'));
 await page.locator('[onchange*="weatherConsent"]').check();
 await page.getByText('Cerca città',{exact:true}).click();
 await choose('now');
 await page.getByText('Scegli',{exact:true}).click();
 await choose('offline');
 await page.locator('#data-choice').waitFor({state:'detached'});
 assert.equal(calls.length,3);
 await page.getByText('Scegli',{exact:true}).click();
 await choose('now');
 await page.locator('.smart-weather-days').waitFor();
 assert.equal(calls.length,4);
 await page.evaluate(()=>{window.choice=ETDataChoice.ocr({offlineStatus:async()=>({ready:false})},true)});
 await page.getByText(/16,5 MB per il pacchetto/).waitFor();
 await choose('wifi');
 assert.equal(await page.evaluate(()=>window.choice),false);
 await c.setOffline(true);
 await page.reload();
 await page.waitForLoadState('networkidle');
 await page.evaluate(()=>ETSmartUI.open('weather'));
 await page.locator('.smart-weather-days').waitFor();
 await open();
 await page.getByText('Museo test',{exact:true}).waitFor();
 await page.evaluate(()=>{ETPlannerUI.setText('Giorno 29 aeroporto alle 18:30');ETSmartUI.open('planner')});
 await page.getByLabel('Alternative salvate').selectOption({label:'Museo test'});
 assert.equal(await page.locator('#evening input[name=place]').inputValue(),'Museo test');
 console.log('PASS · Wi-Fi, offline, consenso e copia locale con risposte simulate');
 }finally{await browser.close()}
})()
