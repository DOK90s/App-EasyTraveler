// Explicit, opt-in browser checks with public Edinburgh coordinates only.
// No interception, stored trips, credentials, API keys or personal data.
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const page=await browser.newPage({serviceWorkers:'block'});
  await page.goto('http://localhost:8111/');
  await page.addScriptTag({path:require.resolve('./public-services.js')});
  const results=await page.evaluate(()=>checkPublicServices());
  for(const [name,status] of results)console.log(name,status);
  if(results.some(([,status])=>status!=='PASS'))process.exitCode=1;
 }finally{await browser.close()}
})();
