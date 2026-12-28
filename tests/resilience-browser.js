// Run from the repository root with a local static server on port 8111.
const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const c=await browser.newContext({...devices['iPhone 13'],serviceWorkers:'block'});
  const page=await c.newPage(),errors=[],requests=[];
  page.setDefaultTimeout(5000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(/^https:\/\//,r=>{
   requests.push(new URL(r.request().url()).hostname);
   return r.fulfill({status:429,headers:{'access-control-allow-origin':'*'},body:'rate limit'});
  });
  await page.addInitScript(()=>{
   if(sessionStorage.seed)return;
   sessionStorage.seed='1';
   const trip={id:crypto.randomUUID(),trip:'Scozia',destination:'Edimburgo',start:'2027-05-29',end:'2027-06-02',budget:500};
   localStorage.setItem('easytraveler-v5-trips-route-v8',JSON.stringify({active:0,trips:[trip],schemaVersion:8}));
  });
  await page.goto('http://localhost:8111/',{waitUntil:'networkidle'});
  await page.addScriptTag({path:'tests/public-services.js'});
  const diagnostic=await page.evaluate(()=>checkPublicServices());
  assert.equal(diagnostic.length,5);
  for(const [,status] of diagnostic)assert.match(status,/HTTP 429/);
  const count=requests.length;
  await page.evaluate(()=>checkPublicServices(['city']));
  assert.equal(requests.length,count+1);
  await c.setOffline(true);
  assert.ok((await page.evaluate(()=>checkPublicServices())).every(([,s])=>s.includes('SKIP')));
  assert.equal(requests.length,count+1);
  console.log('PASS five simulated 429 responses, selective retry, offline skip');
  const open=async()=>{
   await page.evaluate(()=>{ETPlannerUI.setText('Giorno 29 aeroporto alle 18:30');ETSmartUI.open('planner')});
   await page.locator('#travel-search > summary').click();
  };
  await open();
  const geo=page.locator('#geo-body');
  assert.match(await geo.innerText(),/Orari e costi ignoti/);
  await geo.getByText('Inserisci o confronta tariffe').click();
  await page.getByText('+ Nuovo confronto',{exact:true}).click();
  async function submit(form,data){
   for(const [key,value] of Object.entries(data))await form.locator('[name='+key+']').fill(value);
   await form.evaluate(f=>{if(!f.checkValidity())throw Error('invalid '+f.querySelector(':invalid').name);f.requestSubmit()});
  }
  await submit(page.locator('#transport-route-form'),{origin:'EDI',time:'19:15',offset:'+01:00',currency:'GBP'});
  const option=page.locator('form[onsubmit*="addOption"]');
  const details={title:'Tram test',fare:'Solo prova',source:'Fonte simulata',url:'https://example.org/test',price:'12.34'};
  await submit(option,{...details,observed:'2099-01-01T10:00'});
  assert.match(await page.locator('#transport-status').innerText(),/già effettuato/);
  await submit(option,{...details,observed:'2025-01-01T10:00'});
  await open();
  assert.match(await geo.innerText(),/12.34 GBP.*2025/);
  assert.equal(await geo.getByText('Fonte simulata').getAttribute('href'),details.url);
  const t=await page.evaluate(()=>JSON.parse(localStorage['easytraveler-v5-trips-route-v9']).trips[0]);
  assert.equal(t.expenses.length,0);
  assert.equal(t.budget,500);
  assert.equal(t.activities.length,0);
  assert.deepEqual(errors,[]);
  console.log('PASS unknown fare, manual price, HTTPS source, timestamp, future rejected, unchanged budget and agenda');
 }finally{await browser.close()}
})()
