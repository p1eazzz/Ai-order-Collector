const {chromium}=require('playwright'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),fs=require('node:fs');
const folder=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'order-back-'));
const launch=async trial=>{
 const server=spawn(process.execPath,trial?['trial.mjs','--local-test']:['server.mjs'],{env:{...process.env,PORT:'0',DATA_DIR:folder},windowsHide:true});
 process.on('exit',()=>server.kill());server.stderr.on('data',e=>console.error(e.toString()));
 const url=await new Promise((resolve,reject)=>{
   server.once('exit',()=>reject(Error('无法启动测试服务器')));
   server.stdout.once('data',b=>resolve(b.toString().match(/http:\/\/\S+/)[0]));
 });
 return trial?url:url+'/brief';
};
(async()=>{

 const browser=await chromium.launch({channel:'msedge',headless:true,args:['--no-proxy-server']});
 try{
 for(const trial of [false,true]){
 const url=await launch(trial);
 const page=await browser.newPage({viewport:{width:390,height:844},permissions:['clipboard-read','clipboard-write']});
 const errors=[];
 page.on('pageerror',e=>{console.log('ERROR',e.message);errors.push(e.message)});
 page.setDefaultTimeout(5000);
 const click=name=>page.getByRole('button',{name,exact:true}).first().click();
 const jump=id=>page.locator('#jump').selectOption(id);
 const text=()=>page.locator('#stage').innerText();
 await page.goto(url);
const fillOrder=async (name,product)=>{
  await page.locator('.path.team').click();
  assert.equal(await page.locator('#stage textarea').inputValue(),'');
  await click('开始填写需求');
  assert.equal(await page.locator('#stage .client').inputValue(),'');
  await page.locator('.options button').first().click();
  await page.locator('.field textarea').first().fill(product);
  await page.locator('#stage .client').fill(name);
  await click('直接核对');await click('AI 生成需求单');
  await page.waitForSelector('textarea[aria-label="可修改的制作说明"]:visible');
 };
 await fillOrder('甲店','草莓牛乳');

 const resultText='原始制作说明 · 不加辣，画面带字幕';
 const summaryField=page.getByLabel('可修改的制作说明');
 await summaryField.fill(resultText);
 const at=async id=>page.locator('#stage[data-page="'+id+'"]').waitFor();
 const back=async id=>{await page.goBack();await at(id)};
 const forward=async id=>{await page.goForward();await at(id)};
 const original=async()=>{
   await at('goal');
   assert.equal(await page.locator('#stage .client').inputValue(),'甲店');
   assert.equal(await page.locator('.field textarea').first().inputValue(),'草莓牛乳');
   assert.equal(await page.locator('.options button').first().getAttribute('aria-pressed'),'true');
 };
 const checkResult=async()=>{
   await at('result');
   assert.equal(await summaryField.inputValue(),resultText);
   assert((await text()).includes('草莓牛乳'));
   assert((await text()).includes('甲店'));
 };
 await back('review');
 assert.equal(await summaryField.inputValue(),resultText);
 await back('goal');await original();await forward('review');await forward('result');await checkResult();
 await click('查看填写内容');await original();await click('返回需求单');await checkResult();
 await click('修改本单');await at('review');await jump('goal');await original();
 await click('直接核对');assert.equal(await summaryField.inputValue(),resultText);
 await click('返回需求单');await checkResult();
 await page.locator('.line').filter({hasText:'甲方公司'}).click();await original();
 await page.locator('.field textarea').first().fill('蓝莓冰沙');
 await click('返回需求单');await at('review');
 await page.getByText('查看上次生成的需求单',{exact:true}).click();
 const prev=await page.locator('.previousResult pre').innerText();
 assert(prev.includes(resultText)&&prev.includes('草莓牛乳')&&!prev.includes('蓝莓冰沙'));
 await page.locator('.preview:not(.previousResult) summary').click();
 await page.waitForFunction(()=>document.querySelector('.preview:not(.previousResult) pre')?.textContent?.length>0);
 const plain=await page.locator('.preview:not(.previousResult) pre').innerText();
 assert(plain.includes('蓝莓冰沙')&&!plain.includes(resultText));
 await jump('goal');await page.locator('.field textarea').first().fill('草莓牛乳');
 await click('返回需求单');await checkResult();
 await click('再做一单');await at('home');await page.goBack();await at('home');
 await page.locator('.path.team').click();await click('开始填写需求');
 assert.equal(await page.locator('#stage .client').inputValue(),'');
 assert.equal(await page.locator('.options button[aria-pressed=true]').count(),0);
 await click('我的稿件');assert.equal(await page.locator('.draftRow').count(),1);
 await click('查看需求单');await checkResult();await back('review');await forward('result');await checkResult();
 await click('新建');await at('home');assert.equal(await page.getByText('返回需求单',{exact:true}).count(),0);
 await page.reload();await at('home');
 await click('我的稿件');await click('查看需求单');await checkResult();

 await click('新建');
 await page.locator('.path.ai').click();await click('开始填写需求');
 await page.locator('.options button').first().click();await page.locator('.field textarea').first().fill('草莓饮料');
 await jump('ideas');await page.locator('#stage textarea').last().fill('草莓季上新');await click('使用我的创意');await click('自己填写剧本');
 await page.locator('#stage textarea').first().fill('窗台上放着一盒草莓');
 await jump('review');await jump('where');await page.locator('.options button').nth(1).click();
 await jump('review');
 assert((await text()).includes('查看原填写与创意'),'改了平台后，旧创意需要能回看');
 await page.getByText('查看原填写与创意',{exact:true}).click();
 const prior=await page.locator('.previousResult pre').innerText();
 assert(prior.includes('草莓饮料')&&prior.includes('草莓季上新')&&prior.includes('窗台上放着一盒草莓')&&!prior.includes('微信视频号'));
 await click('沿用这份创意');assert((await text()).includes('窗台上放着一盒草莓'));assert((await text()).includes('微信视频号'));
 await click('编辑剧本');assert.equal(await page.locator('#stage textarea').first().inputValue(),'窗台上放着一盒草莓');
 assert.deepEqual(errors,[]);
 console.log(trial?'试填页回看通过':'本地回看通过');
 await page.close();
 }
 }finally{await browser.close()}
})().then(()=>process.exit(0),err=>{console.error(err);process.exit(1)});
