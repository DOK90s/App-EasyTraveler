const assert=require('node:assert/strict');
module.exports=async function android(p,key,profile){
 const session=await p.context().newCDPSession(p);
 const manifest=await session.send('Page.getAppManifest');
 assert.deepEqual(manifest.errors,[]);
 assert.equal(JSON.parse(manifest.data).display,'standalone');
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 const {installabilityErrors}=await session.send('Page.getInstallabilityErrors');
 console.log(profile,installabilityErrors);
 assert.deepEqual(installabilityErrors,[]);
 assert.equal(await p.evaluate(()=>document.documentElement.lang),'it');
 assert.ok(await p.evaluate(()=>navigator.maxTouchPoints>0&&document.documentElement.scrollWidth<=innerWidth));
 await p.evaluate(k=>{
  const book=JSON.parse(localStorage[k]);
  const restored=ETBackup.decode(ETBackup.encode(book));
  if(restored.trips[0].destination!=='Edimburgo')throw Error('backup');
  ET5.openEditor();
 },key);
 const size=p.viewportSize();
 await p.setViewportSize({...size,height:380});
 const input=p.locator('[name=destination]:visible').first();
 await input.tap();
 await input.fill('Forlì');
 await p.keyboard.press('End');
 assert.equal(await input.inputValue(),'Forlì');
 const date=p.locator('input[name=start]:visible').first();
 await date.fill('2027-05-30');
 assert.equal(await date.inputValue(),'2027-05-30');
 await p.setViewportSize(size);
 await p.reload({waitUntil:'networkidle'});
 if(profile==='Pixel 5'){
  const result=await p.evaluate(async()=>{
   const canvas=document.createElement('canvas');
   canvas.width=900;canvas.height=220;
   const ctx=canvas.getContext('2d');
   ctx.fillStyle='white';ctx.fillRect(0,0,900,220);
   ctx.fillStyle='black';ctx.font='56px sans-serif';ctx.fillText('HOTEL EDINBURGH',40,120);
   const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg'));
   const store=ETAttachments.create({identity:()=>null});
   const ids={tripId:crypto.randomUUID(),bookingId:crypto.randomUUID()};
   await store.put({...ids,blob,name:'test.jpg'});
   const [record]=await store.list(ids);
   const photo=await store.get(record.id,ids);
   const {extract}=await import('./ocr-extract.mjs');
   const res=await extract(new File([photo],'test.jpg',{type:photo.type}));
   return res.pages[0].text;
  });
  assert.match(result,/HOTEL/i);
  console.log('PASS JPEG, IndexedDB, OCR',result);
 }
}
