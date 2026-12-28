const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 const c=await browser.newContext({...devices['iPhone 13'],serviceWorkers:'block'});
 const p=await c.newPage();
 p.setDefaultTimeout(10000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('http://localhost:8111/',async route=>{
  const response=await route.fetch();
  const body=(await response.text()).replace('</title>','</title><script src="./tests/public-services.js"></script><script src="./tests/beta.js"></script>');
  await route.fulfill({response,body});
 });
 let calls=[];
 await p.route(/^https:\/\//,r=>{
 const h=new URL(r.request().url()).hostname;
 calls.push(h);
 const ok=h==='geocoding-api.open-meteo.com';
 return r.fulfill({status:ok?200:503,headers:{'access-control-allow-origin':'*'},json:ok?{results:[{name:'Edinburgh',latitude:55.9533,longitude:-3.1883}]}:{}});
 });
 await p.goto('http://localhost:8111/',{waitUntil:'networkidle'});
 await p.getByText('Test dei servizi online',{exact:true}).click();
 await p.locator('#live-test').click();
 await p.getByText('Riprova solo i test non riusciti').waitFor();
console.log(errors,await p.locator("#checks").innerText(),calls)
 assert.equal(calls.length,5);
 assert.equal(await p.locator('#checks p').count(),5);
 await p.locator('#live-test').click();
 await p.waitForFunction(()=>!document.querySelector('#live-test').disabled);
 assert.equal(calls.length,9);
 assert.equal(calls.filter(h=>h==='geocoding-api.open-meteo.com').length,1);
 await p.locator('#sample-trip').click();
 await p.locator('#evening-preview').waitFor();
 assert.match(await p.locator('#evening-preview').innerText(),/Hotel Aurora/);
 assert.deepEqual(errors,[]);
 console.log('PASS beta panel simulated 1 success, 4 errors, retry 4, synthetic arrival and hotel');
 }finally{await browser.close()}
})()
