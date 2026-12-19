const {chromium}=require('playwright');
const fs=require('node:fs');
(async()=>{const browser=await chromium.launch({channel:'msedge'});const base='http://127.0.0.1:4186';const out='docs/web-ui-evidence';fs.mkdirSync(out,{recursive:true});try{
for(const width of [360,393,430,768,820,1024,1280,1366,1440,1920]){
 const p=await browser.newPage({viewport:{width,height:900}});const errors=[];p.on('pageerror',e=>errors.push(e.message));const a=[];
 for(const path of ['/home','/food','/search','/restaurant/rest-saffron-kitchen','/cart','/profile','/showcase/live-pulse-demo','/showcase/tracking-demo']){
  await p.goto(base+path,{waitUntil:'domcontentloaded'});await p.locator('body').getByText(/Demo Mode/).first().waitFor();
  const m=await p.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,ms:Math.round(performance.now()),bytes:performance.getEntriesByType('resource').reduce((a,r)=>a+r.transferSize,0)}));
  a.push([path,m.overflow]);if([393,820,1440].includes(width))await p.screenshot({path:out+'/'+width+'-'+path.split('/').filter(Boolean)[0]+(path.includes('tracking')?'-tracking':'')+'.png'});
  if(path==='/home')console.log('home',width,JSON.stringify(m));
 }
 console.log(width,JSON.stringify(a),JSON.stringify(errors));await p.close();
}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
