// Real-model test for Windows, with isolated browser profiles and temporary orders.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'brief-concurrency-'));
const server=spawn(process.execPath,['trial.mjs','--local-test','--queue-test'],{env:{...process.env,DATA_DIR:folder},windowsHide:true});
const admin=spawn(process.execPath,['server.mjs'],{env:{...process.env,DATA_DIR:folder,PORT:'0'},windowsHide:true});
const host=new Promise(r=>admin.stdout.once('data',b=>r(b.toString().match(/http:\/\/\S+/)[0])));
admin.stderr.pipe(process.stderr);
process.on('exit',()=>{server.kill();admin.kill()});
server.stderr.on('data',s=>console.error(s.toString().slice(0,160)));
(async()=>{
 const url=await new Promise(r=>server.stdout.once('data',b=>r(b.toString().match(/http:\/\/\S+/)[0])));
 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--no-proxy-server','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
 try{
 const local=await host;
 const monitor=await browser.newPage({viewport:{width:1180,height:780}});
 await monitor.goto(local);await monitor.waitForSelector('.queueMonitor');
 const errors=[];
 const everyone=await Promise.all(Array.from({length:5},async(_,i)=>{
   const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
   page.setDefaultTimeout(12000);
   page.on('pageerror',e=>errors.push(e.message));
   page.on('response',r=>{if(r.request().method()==='POST'&&r.status()>=400)errors.push('HTTP '+r.status())});
   const title='演示店'+(i+1)+'号',product=['鲜椒牛肉','脆毛肚','麻辣鸡翅','手工虾滑','红糖糍粑'][i];
   const response=await page.goto(url);
   assert.equal(response.status(),200);
   await page.locator('.path.library').click();await page.waitForSelector('.reference');
   await page.locator('.reference').first().getByText('转场',{exact:true}).click();
   await page.getByText('开始填写需求',{exact:true}).click();
   await page.locator('.options button').first().click();
   await page.locator('#stage .client').fill(title);
   await page.locator('#stage .field textarea').first().fill('介绍新品'+product);
   for(const [id,choice] of Object.entries({character:2,focus:0,type:0,when:0,look:1,ending:3,length:0,pace:0,where:0,assets:0})){
     await page.locator('#jump').selectOption(id);
     await page.locator('.options button').nth(choice).click();
   }
   await page.locator('#jump').selectOption('more');
   await page.locator('#stage .bottom .primary').click();
   await page.locator('#stage[data-page="ideas"]').waitFor();
   return {page,title,product};
 }));
 console.log('independent clients ready',everyone.length,folder);

 const total=Date.now();
 const click=(p,name)=>p.getByRole('button',{name,exact:true}).first().click();
 async function batch(name,selector,next){
   console.log('start',name);
   const t=Date.now();
   await Promise.all(everyone.map(({page})=>click(page,name)));
   await Promise.all(everyone.map(({page})=>page.waitForSelector('.queueCard')));
   console.log(name,'positions',await Promise.all(everyone.map(c=>c.page.locator('.queueCard strong').first().innerText())));
   const tasks=everyone.map(async c=>{
     await c.page.waitForSelector('.queueCard',{state:'detached',timeout:300000});
     if(!await c.page.locator(selector).count())throw Error(c.title+': '+(await c.page.locator('#stage').innerText()).slice(0,450));
     const sec=Math.round((Date.now()-t)/100)/10;
     console.log(name,c.title,sec+'s');
     await next(c);
     return sec;
   });
   if(name==='AI 推荐三个创意'){
     await monitor.waitForSelector('.queueMonitor.working');
     console.log('dashboard',await monitor.locator('.queueMonitor').innerText());
     await monitor.screenshot({path:path.join(folder,'monitor-five.png')});
     for(const c of everyone)if(await c.page.locator('.queueCard[data-phase=waiting]').count()){
       await c.page.screenshot({path:path.join(folder,'wait-five.png')});break;
     }
   }
   console.log('batch complete',name,await Promise.all(tasks));
 }
 await batch('AI 推荐三个创意','.reference',async c=>{
    assert.equal(await c.page.locator('.reference').count(),3);
    c.idea=await c.page.locator('.reference h3').first().innerText();
    await click(c.page,'选这个创意');
 });
 await batch('AI 生成完整剧本','#stage textarea',async c=>{
    c.opening=await c.page.locator('#stage textarea').first().inputValue();assert(c.opening);
    await click(c.page,'设计文字分镜');
    await c.page.locator('.timing input').last().fill('5');
 });
 await batch('AI 生成文字分镜','.shot',async c=>{
    assert.equal(await c.page.locator('.shot').count(),5);
    c.shot=await c.page.locator('.shot textarea').first().inputValue();assert(c.shot);
    await click(c.page,'确认创意与分镜');
 });
 await batch('AI 生成需求单','#stage[data-page=result]',async c=>{
    await c.page.locator('details.preview > summary').click();
    await c.page.waitForFunction(()=>document.querySelector('.preview pre')?.textContent?.length>0);
    const raw=await c.page.locator('.preview pre').textContent();
    fs.writeFileSync(path.join(folder,c.title+'.txt'),raw);
    for(const s of [c.title,c.product,c.idea,c.opening,c.shot,'12–15 秒','〔案例 wipe〕'])assert(raw.includes(s),c.title+' missing '+s);
    for(const other of everyone)if(other!==c)assert(!raw.includes(other.title),'mixed');
    await click(c.page,'我的稿件');assert.equal(await c.page.locator('.draftRow').count(),1);
    c.raw=raw;
 });
 for(const c of everyone){
   const data=await monitor.evaluate(async({raw,title})=>{
     async function send(path,method,data){
       const res=await fetch('/api/admin/'+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
       if(!res.ok)throw Error('admin '+res.status);
       return res.json();
     }
     const {id}=await send('orders','POST',{title});
     const fields=await send(id+'/organize','POST',{raw});
     const order=await send(id+'/publish','PUT',{fields,raw,assetIds:[],assetCount:0,version:0});
     return {fields:order.published.fields,url:order.workLink};
   },{raw:c.raw,title:c.title});
   assert(data.fields.contact.includes(c.title)&&data.fields.storyboard.includes(c.shot)&&data.fields.screenplay.includes(c.opening));
   const zip=await monitor.request.get(local+'/api'+data.url+'/zip');
   assert.equal(zip.status(),200);
   const buf=await zip.body();
   fs.writeFileSync(path.join(folder,c.title+'.zip'),buf);
   for(const file of ['制作单.html','制作单.txt','微信原文.txt','小猫换工作.mp4'])assert(buf.includes(Buffer.from(file)),file);
   console.log(c.title,'ZIP',buf.length);
 }
 console.log('total seconds',(Date.now()-total)/1000,'errors',errors);
 assert.deepEqual(errors,[]);
 console.log('PASS',folder);
 }finally{await browser.close();server.kill();admin.kill()}
})().catch(e=>{console.error(e);process.exit(1)})
