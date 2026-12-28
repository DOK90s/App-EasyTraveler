// Run against a local static server on port 8111.
const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const key='easytraveler-v5-trips-route-v9';
const wish='Giorno 29 arriviamo all’aeroporto di Edimburgo alle 18:30, salvo eventuali ritardi. Vorremmo raggiungere il centro, fare qualcosa di tranquillo perché abbiamo ancora gli zaini, mangiare qualcosa e poi andare nell’albergo già salvato nelle prenotazioni. Organizzami spostamenti, mezzi, orari e attività. Proponimi alternative, poi inserirò quelle confermate nella tabella di marcia.';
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
 assert.equal((await read()).bookings.length,1);
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await c.setOffline(true);
 await page.reload({waitUntil:'networkidle'});
 await page.locator('textarea[name=wish]').first().fill(wish);
 await page.getByText('Organizza la giornata',{exact:true}).click();
 const preview=page.locator('#evening-preview');
 await preview.waitFor();
 const form=page.locator('#evening form');
 assert.match(await preview.innerText(),/18:30/);
 await preview.getByText(/^B ·/).click();
 assert.equal(await preview.locator('article').count(),4);
 await preview.getByText(/^A ·/).click();
 await form.locator('[name=food]').fill('Bistrot Luna (test)');
 await form.locator('[name=cost]').fill('35');
 await form.locator('textarea').fill('ritardo 15 min, pioggia');
 await form.locator('button').first().click();
 assert.match(await preview.innerText(),/18:45/);
 await preview.getByText('Prima della modifica',{exact:true}).click();
 assert.match(await preview.innerText(),/345.00 €/);
 assert.match(await preview.innerText(),/Pausa al coperto/);
 assert.equal(await page.locator('#evening-map strong').count(),5);
 await page.addStyleTag({content:'nav{position:static!important}'});
 await preview.screenshot({path:'/tmp/agenda.png'});
 await page.locator('#evening-map').screenshot({path:'/tmp/mappa.png'});
 assert.equal((await read()).activities.length,0);
 await preview.getByText('Conferma sequenza in Agenda').click();
 await page.reload();
 const t=await read();
 assert.equal(t.activities.length,5);
 assert.equal(t.activities[4].location,'Hotel Aurora (test)');
 assert.equal(t.expenses.length,0);
 assert.equal(t.bookings[0].cost,120);
 const restored=await page.evaluate(k=>ETBackup.decode(ETBackup.encode(JSON.parse(localStorage[k]))),key);
 assert.deepEqual(restored.trips[0].activities,t.activities);
 await page.locator('#nav').getByText('Agenda').click();
 await page.getByText(/Pausa al coperto/).first().waitFor();
 console.log('PASS');
 }finally{await browser.close()}
})()
