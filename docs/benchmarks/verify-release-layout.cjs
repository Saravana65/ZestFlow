const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{const browser=await chromium.launch({channel:"msedge"});try{
for(const [width,height] of [[360,800],[393,851],[430,932],[768,1024],[1280,720],[1366,768],[1440,900],[1920,1080]]){
 const page=await browser.newPage({viewport:{width,height}}); const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 for(const route of ["/home","/food","/restaurant/rest-saffron-kitchen","/search","/cart","/checkout","/showcase/tracking-demo","/orders","/profile"]){
  const reply=await page.goto("http://127.0.0.1:4186"+route,{waitUntil:"domcontentloaded"});
  assert.equal(reply.status(),200);
  await page.getByText(/Demo Mode/).first().waitFor();
  assert((await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))<=1,route+" overflow at "+width);
 }
 assert.deepEqual(errors,[]);console.log(width+"x"+height+": 9 routes passed");await page.close();
}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
