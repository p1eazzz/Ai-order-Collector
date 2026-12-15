// Run explicitly on Windows x64. No downloads take place on server startup.
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, rename, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const data=fileURLToPath(new URL('./.data/',import.meta.url));
const ai=join(data,'brief-ai');
const runtime=join(ai,'runtime');
const exe='llama-completion.exe';
const engineHash='5750969b086164cf113b770de580ace1e41d00f07c3477bf87ffa93b40752da4';
const check=process.argv.includes('--check');

async function sha256(file){
  const hash=createHash('sha256');
  for await(const chunk of createReadStream(file))hash.update(chunk);
  return hash.digest('hex');
}

function run(command,args){
  const result=spawnSync(command,args,{stdio:'inherit',windowsHide:true});
  if(result.error)throw result.error;
  if(result.status!==0)throw Error(command+' 运行失败，请检查工具与网络后重试。');
}

async function get(name,file,url,expected){
  if(existsSync(file)){
    if(await sha256(file)!==expected)throw Error(name+' 与固定版本不符。已保留原文件，请先备份后再更换。');
  }else{
    if(check)throw Error('尚未安装'+name+'。');
    console.log('正在下载'+name);
    const partial=file+'.partial';
    run('curl.exe',['--fail','--location','--retry','3','--progress-bar','--proto','=https','--output',partial,url]);
    if(await sha256(partial)!==expected)throw Error(name+' 下载校验失败，请重试。');
    await rename(partial,file);
  }
  console.log(name+' 校验通过');
}

async function setupAI(){
  await mkdir(ai,{recursive:true});
  if(!existsSync(runtime)&&!check){
    const archive=join(ai,'llama-b13171.zip');
    await get('llama.cpp',archive,
      'https://github.com/ggml-org/llama.cpp/releases/download/b13171/llama-b13171-bin-win-vulkan-x64.zip',
      '71436f810fce3195ce5f90603184cc14da31f5401c60d1624ef8c723ff74a0cd');
    const staging=join(ai,'runtime-'+randomUUID());
    await mkdir(staging);
    run('tar.exe',['-xf',archive,'-C',staging]);
    const entry=(await readdir(staging,{recursive:true})).find(name=>name.split(/[\\/]/).at(-1)===exe);
    if(!entry||await sha256(join(staging,entry))!==engineHash)throw Error('压缩包中的运行程序校验失败。');
    const folder=join(staging,entry,'..');
    await rename(folder,runtime);
    await rm(archive);
  }
  if(!existsSync(join(runtime,exe))||await sha256(join(runtime,exe))!==engineHash)throw Error('请检查 .data/brief-ai/runtime 目录，已保留现有文件。');
  console.log('本地 AI 引擎校验通过');
  await get('Qwen3 4B',join(ai,'qwen.gguf'),
    'https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/a06e946bb6b655725eafa393f4a9745d460374c9/Qwen3-4B-Instruct-2507-Q4_K_M.gguf',
    '3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597');
}

try{
  if(process.platform!=='win32'||process.arch!=='x64')throw Error('可选的 AI 与试用工具安装脚本适用于 Windows x64。');
  const targets=process.argv.slice(2).filter(t=>t!=='--check');
  if(targets.some(t=>!['ai','trial'].includes(t)))throw Error('用法为 node setup.mjs [ai] [trial] [--check]');
  await mkdir(data,{recursive:true});
  if(!targets.length||targets.includes('ai'))await setupAI();
  if(!targets.length||targets.includes('trial'))await get('cloudflared',join(data,'cloudflared.exe'),
    'https://github.com/cloudflare/cloudflared/releases/download/2026.12.0/cloudflared-windows-amd64.exe',
    'd0e5ea55d46d0d28e5b55029f5a960b08751594634eb75e43652aeeb0082bcba');
}catch(error){
  console.error(error.message);
  process.exitCode=1;
}
