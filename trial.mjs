import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {randomBytes,createHash} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {safeForm,createDraft} from './creative-ai.mjs';
import {caseLibrary} from './cases.mjs';
import {factsFor} from './questions.js';
import {summarize} from './brief-ai.mjs';

const root=fileURLToPath(new URL('.',import.meta.url));
const library=caseLibrary(process.env.DATA_DIR||join(root,'.data'));
const local=process.argv.includes('--local-test');
const token=randomBytes(18).toString('base64url');
const route='/'+token;
const stopFile=join(root,'.data','stop-trial');
const note=join(root,'微信试用邀请.txt');
const read=file=>readFileSync(join(root,file),'utf8').replaceAll('\r\n','\n');
const script=[read('studio.js'),read('drafts.js'),read('creative.js'),read('directors.js'),read('questions.js'),read('order.mjs'),read('crew.js'),read('brief.js')].join('\n')
  .replace(/^export /gm,'').replace(/^import .*$/gm,'');
const hash=createHash('sha256').update(script).digest('base64');
const image=readFileSync(join(root,'style-guide.jpg'));
const page=read('brief.html')
  .replace('<body>','<body data-trial>')
  .replace('<link rel="stylesheet" href="/studio.css">',()=>'<style>'+read('studio.css')+'</style>')
  .replace('<link rel="stylesheet" href="/brief.css">',()=>'<style>'+read('brief.css')+'</style>')
  .replace('<link rel="stylesheet" href="/crew.css">',()=>'<style>'+read('crew.css')+'</style>')
  .replaceAll('/style-guide.jpg',route+'/styles.jpg')
  .replace('<script type="module" src="/brief.js"></script>','')
  .replace('</body>',()=>'<script>'+script+'</script></body>')
  .replace('<body data-trial>','<body data-trial data-image="'+route+'/styles.jpg">')
  .replace('href="/" aria-label="返回视频商单工作台"','aria-label="视频需求试填"')
  .replace('视频商单</a>','需求试填</a>')
  .replace('本机试填','临时试用')
  .replace('仅在这台电脑上填写和生成，内容不会自动发给制作人员。','草稿保存在本设备。确认后请复制回微信，素材另发。');

function getPrompt(input){
  const {prompt}=factsFor(safeForm(input));
  if(!prompt||prompt.length>4800)throw Error();
  return prompt;
}

let expiry=0, active, attempts=[], tunnel, stopping=false;
const server=createServer({requestTimeout:20000,headersTimeout:10000},async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  res.setHeader('Content-Security-Policy',"default-src 'none'; img-src 'self'; media-src 'self'; style-src 'unsafe-inline'; script-src 'sha256-"+hash+"'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  const send=(code,data)=>{
    if(res.destroyed)return;
    res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});
    res.end(JSON.stringify(data));
  };
  if(stopping || Date.now()>=expiry)return send(410,{error:'试用已结束，请先复制明细。'});
  const path=req.url.split('?')[0];
  if(path===route+'/styles.jpg'&&['GET','HEAD'].includes(req.method)){
    res.writeHead(200,{'Content-Type':'image/jpeg'});
    return res.end(image);
  }
  if((path===route||path===route+'/')&&['GET','HEAD'].includes(req.method)){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
    return res.end(page);
  }
  if(path===route+'/cases'&&req.method==='GET')return send(200,library.list());
  if(path.startsWith(route+'/cases/')&&['GET','HEAD'].includes(req.method)){
    try{return await library.media(req,res,path.slice(route.length+7))}
    catch{if(!res.headersSent)send(404,{error:'视频暂不可用'});else res.destroy();return}
  }
  const creative=path===route+'/creative';
  if((!creative&&path!==route+'/generate')||req.method!=='POST')return send(404,{error:'链接无效'});
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return send(415,{error:'请求格式错误'});
  if(req.headers['sec-fetch-site']==='cross-site')return send(403,{error:'请在原页面试填'});
  let prompt;
  try{
    const chunks=[];let size=0;
    for await(const chunk of req.iterator({destroyOnReturn:false})){
      size+=chunk.length;
      if(size>32000)return send(413,{error:'填写内容过长'});
      chunks.push(chunk);
    }
    const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    prompt=creative?data:getPrompt(data);
  }catch{return send(400,{error:'请先选好具体要求后重试。'})}
  attempts=attempts.filter(t=>Date.now()-t<60000);
  if(active||attempts.length>=8)return send(429,{error:'有人正在试填，请稍等几秒再点生成。'});
  if(stopping||Date.now()>=expiry)return send(410,{error:'试用已结束'});
  attempts.push(Date.now());
  const controller=new AbortController();
  active=controller;
  res.on('close',()=>controller.abort());
  try{send(200,creative?{draft:await createDraft(prompt,controller.signal)}:{summary:await summarize(prompt,controller.signal)})}
  catch{send(503,{error:'生成暂时不可用，请重试或把填写明细复制发回微信。'})}
  finally{active=null}
});
server.maxConnections=40;
function stop(code=0){
  if(stopping)return;
  stopping=true;
  active?.abort();
  server.close();server.closeAllConnections();
  if(tunnel&&!tunnel.killed)tunnel.kill();
  if(!local&&existsSync(note)&&readFileSync(note,'utf8').includes(token))rmSync(note);
  clearInterval(timer);
  process.exitCode=code;
}
const timer=setInterval(()=>{
  if((expiry&&Date.now()>=expiry)||(!local&&existsSync(stopFile)))stop();
},1000);
process.on('SIGINT',()=>stop());
process.on('SIGTERM',()=>stop());
process.on('exit',()=>{if(tunnel&&!tunnel.killed)tunnel.kill()});
function time(){return new Date(expiry).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})}
function publish(origin){
  if(expiry||stopping)return;
  expiry=Date.now()+ (local?120000:7200000);
  const link=origin+route;
  console.log(link,time());
  if(!local)writeFileSync(note,'请帮忙试填一下视频需求单，用模拟资料就好，不填隐私或商业秘密。\r\n'+link+
    '\r\n先选创意方式，再填写需求。剧本和分镜可以修改或跳过。最后点「复制到微信」，回到这里粘贴发我。打不开请告诉我，素材不用上传。\r\n请勿转发。链接有效至北京时间 '+time()+'。');
}
const trialPort=local?18789:process.argv.includes('--new-link')?0:18788;
server.listen(trialPort,'127.0.0.1',()=>{
  const url='http://127.0.0.1:'+server.address().port;
  if(local)return publish(url);
  rmSync(stopFile,{force:true});
  const command=join(root,'.data','cloudflared.exe');
  const args=['tunnel','--no-autoupdate','--protocol','http2','--url',url];
  tunnel=spawn(command,args,{windowsHide:true,stdio:['ignore','pipe','pipe']});
  let buffer='';
  const log=data=>{
    buffer=(buffer+data).slice(-4000);
    const origin=buffer.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i)?.[0];
    if(origin)publish(origin);
    if(/ERR|registered tunnel connection/i.test(data.toString()))console.log(data.toString().slice(-450));
  };
  tunnel.stderr.on('data',log);tunnel.stdout.on('data',log);
  tunnel.on('error',()=>{console.error('通道工具无法启动。');stop(1)});
  tunnel.on('exit',()=>{if(!stopping){console.error('通道已关闭。',buffer.slice(-400));stop(1)}});
  setTimeout(()=>{if(!expiry)stop(1)},90000).unref();
});
