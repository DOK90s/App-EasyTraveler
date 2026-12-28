// QWEN_FILE is the pinned GGUF. Only its network delivery is replaced.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launchPersistentContext('',{executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 const page=await browser.newPage();
 page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,200))});
 await page.goto('http://localhost:8111/');
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await page.reload({waitUntil:'networkidle'});
 await page.evaluate(()=>{
  const input=document.createElement('input');input.type='file';input.id='weights';document.body.append(input);
 });
 await page.locator('#weights').setInputFiles(process.env.QWEN_FILE);
 await page.evaluate(()=>{
  const file=document.querySelector('#weights').files[0],original=window.fetch;
  window.count=0;
  window.fetch=(url,...args)=>{
   if(String(url).startsWith('https://huggingface.co/')){count++;return Promise.resolve(new Response(file))}
   return original(url,...args)
  };
  window.run=()=>ETGuide.select([{name:'Cafe',kind:'cafe',cuisine:'coffee'},{name:'Pizza',kind:'restaurant',cuisine:'pizza'}],'Vorrei una pizza',console.log);
 });
 const first=page.evaluate(()=>run());
 await page.locator('#data-choice [value=now]').click();
 const result=await first;
 console.log(result);
 assert.equal(result.name,'Pizza');
 await page.context().setOffline(true);
 assert.equal((await page.evaluate(()=>run())).name,'Pizza');
 assert.equal(await page.evaluate(()=>count),1);
 await page.evaluate(()=>ETGuide.remove());
 console.log('PASS Qwen online fixture and offline inference');
 }finally{await browser.close()}
})()
