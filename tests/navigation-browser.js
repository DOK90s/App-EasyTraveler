const pw=require('playwright');
const assert=require('node:assert/strict');
const type=process.argv[2]||'chromium';
const profile=process.argv[3]||'iPhone 13';
const android=profile!=='iPhone 13';
const key='easytraveler-v5-trips-route-v9';
(async()=>{
 const browser=android?await pw.chromium.launchPersistentContext('',{...pw.devices[profile],locale:'it-IT',executablePath:process.env.CHROMIUM||'/usr/bin/chromium'}):await pw[type].launch(type==='chromium'?{executablePath:process.env.CHROMIUM||'/usr/bin/chromium'}:{});
 try{
  const c=android?browser:await browser.newContext({...pw.devices[profile],locale:'it-IT'});
  const p=await c.newPage(),errors=[],external=[];
  p.setDefaultTimeout(15000);
  p.on('pageerror',e=>errors.push(e.message));
  c.on('request',r=>{if(/maps\.apple\.com|google\.com\/maps/.test(r.url()))external.push(r.url())});
  await p.addInitScript(()=>{
   if(sessionStorage.seed)return;
   sessionStorage.seed='1';
   const trip={id:crypto.randomUUID(),destination:'Edimburgo',trip:'Test',start:'2027-05-29',end:'2027-05-31',activities:['Hotel & Spa','Caffè + tè','Museo'].map((location,i)=>({date:'2027-05-29',time:'1'+(3-i)+':00',title:'Attività '+i,location,fixed:false,notes:'Riservato'}))};
   localStorage.setItem('easytraveler-v5-trips-route-v8',JSON.stringify({active:0,trips:[trip],schemaVersion:8}));
  });
  await p.goto('http://localhost:8111/',{waitUntil:'networkidle'});
  const read=()=>p.evaluate(k=>JSON.parse(localStorage[k]).trips[0],key);
  if(android)await require('./android')(p,key,profile);
  const before=await read();
  const map=()=>p.locator('#nav').getByText('Mappe').tap();
  const dialog=p.locator('#et-navigation'),links=dialog.locator('a');
  const close=()=>dialog.getByText('Chiudi').click();
  const href=async(i=0)=>new URL(await links.nth(i).getAttribute('href'));
  await map();
  await p.locator('.route-overview [data-nav-points]').first().click();
  if(android){
   assert.equal((await href()).hostname,'www.google.com');
   await dialog.locator('[data-provider=apple]').tap();
  }
  assert.equal((await href()).searchParams.get('q'),'Edimburgo');
  assert.equal((await href()).hostname,'maps.apple.com');
  await dialog.locator('select').selectOption('transit');
  assert.equal((await href()).searchParams.get('dirflg'),'r');
  if(android){
   await dialog.locator('select').selectOption('bicycling');
   assert.equal(await links.count(),0);
   await dialog.getByText('Usa Google Maps per la bici').tap();
   assert.equal((await href()).searchParams.get('travelmode'),'bicycling');
  }
  await close();
  await p.getByText('Apri percorso con tutte le tappe',{exact:false}).click();
  if(android)await dialog.locator('[data-provider=apple]').tap();
  assert.equal(await links.count(),2);
  assert.equal((await href()).searchParams.get('saddr'),'Museo, Edimburgo');
  assert.equal((await href(1)).searchParams.get('daddr'),'Hotel & Spa, Edimburgo');
  assert.equal((await href()).searchParams.get('daddr'),(await href(1)).searchParams.get('saddr'));
  assert.ok(!(await href()).href.includes('Riservato'));
  assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  if(process.env.MAP_SCREENSHOT)await p.screenshot({path:process.env.MAP_SCREENSHOT});
  await dialog.locator('[data-provider=google]').click();
  assert.equal((await href()).searchParams.get('waypoints'),'Caffè + tè, Edimburgo');
  await dialog.locator('input').check();
  await close();
  await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await p.reload({waitUntil:'networkidle'});
  await map();
  await p.locator('.route-segment button').first().click();
  assert.equal((await href()).hostname,'www.google.com');
  await dialog.locator('[data-provider=apple]').click();
  await close();
  await c.setOffline(true);
  if(android){
   const session=await c.newCDPSession(p);
   await session.send('Network.enable');
   await session.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
   assert.equal(await p.evaluate(()=>navigator.onLine),false);
  }
  // Playwright WebKit aborts offline reload before dispatching to the service worker.
  if(type==="chromium"){await p.reload({waitUntil:"networkidle"});await map()}
  else console.log("SKIP WebKit offline cold reload, testing open app offline");
  await p.locator('.route-panel [data-nav-points]').first().click();
  assert.equal((await href()).hostname,'maps.apple.com');
  assert.match(await dialog.innerText(),/offline/i);
  assert.deepEqual(await read(),before);
  assert.deepEqual(external,[]);
  assert.deepEqual(errors,[]);
  console.log('PASS',type,profile,'profile, Apple, Google, ordered segments, preference, offline, no external requests');
 }finally{await browser.close()}
})()
