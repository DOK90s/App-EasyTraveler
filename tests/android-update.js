// Run from the repository root with a local server on port 8111.
const {chromium,devices}=require('playwright');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 const dir=fs.mkdtempSync('./android-test-');
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
 try{
  execFileSync('tar',['-x','-C',dir],{input:execFileSync('git',['archive','89c9329876c9f4d2f8bfb1730915d0aaca57292e'],{maxBuffer:100e6})});
  const p=await browser.newPage(devices['Pixel 5']);
  await p.addInitScript(()=>{if(!sessionStorage.seed){sessionStorage.seed='1';localStorage.setItem('easytraveler-v5-trips-route-v8',JSON.stringify({active:0,schemaVersion:8,trips:[{id:crypto.randomUUID(),destination:'Edimburgo',trip:'Test',start:'2027-05-29',end:'2027-05-31'}]}))}});
  await p.goto('http://localhost:8111/'+dir+'/');
  await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await p.waitForFunction(()=>navigator.serviceWorker.controller&&caches.has('easytraveler-v5-17'));
  const key='easytraveler-v5-trips-route-v9';
  const data=await p.evaluate(k=>{
   localStorage.setItem('easytraveler-navigation-provider','apple');
   return localStorage.getItem(k);
  },key);
  assert.equal(JSON.parse(data).trips[0].destination,"Edimburgo");
  for(const file of ['index.html','navigation.js','register.js','sw.js'])fs.copyFileSync(file,dir+'/'+file);
  await p.evaluate(async()=>{
   const changed=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('controllerchange timeout')),60000);
    navigator.serviceWorker.addEventListener('controllerchange',()=>{clearTimeout(timer);resolve()},{once:true});
   });
   await (await navigator.serviceWorker.ready).update();
   await changed;
  });
  for(let n=0;n<100;n++){
   if(await p.evaluate(async()=>navigator.serviceWorker.controller.state==="activated"&&!await caches.has("easytraveler-v5-17")))break;
   await new Promise(resolve=>setTimeout(resolve,300));
  }
  const cachesAfter=await p.evaluate(()=>caches.keys());
  assert.ok(cachesAfter.includes('easytraveler-v5-18')&&!cachesAfter.includes('easytraveler-v5-17'));
  await p.reload({waitUntil:'networkidle'});
  assert.deepEqual(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),JSON.parse(data));
  await p.evaluate(()=>ETNavigation.open(['Edimburgo']));
  assert.match(await p.locator('#et-navigation').innerText(),/Su Android/);
  console.log('PASS Android update v5-17 to v5-18');
 }finally{await browser.close();fs.rmSync(dir,{recursive:true})}
})();
