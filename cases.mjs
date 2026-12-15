import {randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync,mkdirSync,statSync,createReadStream,createWriteStream} from 'node:fs';
import {rm,open} from 'node:fs/promises';
import {join} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {Transform} from 'node:stream';

const demos=['wipe.mp4','reveal.mp4'];
const examples=[
  {id:'wipe',title:'小猫换工作',clip:demos[0],description:'遮挡转场 · 6 秒无声演示，猫爪挡住镜头，移开就换了场景。',visible:true},
  {id:'reveal',title:'只剩最后一个',clip:demos[1],description:'悬念反转 · 7 秒无声演示，先看两只猫的反应，最后才知道在争什么。',visible:true},
  {id:'steel',title:'假如产品这样卖',url:'https://www.douyin.com/video/7717207264058908793',description:'炫酷转场 · 看前后两个场景怎么接起来',visible:true},
  {id:'bread',title:'注意行车安全，注意面包好吃',url:'https://v.douyin.com/Xj9YV45gzVA/',description:'剧情反转 · 看故事怎样在结尾带出面包店',visible:true}
];

export function caseLibrary(data){
  const dir=join(data,'cases');
  const file=join(dir,'list.json');
  mkdirSync(dir,{recursive:true});
  function read(){
    try{return JSON.parse(readFileSync(file,'utf8'))}
    catch(e){if(e.code==='ENOENT')return examples;throw e}
  }
  function save(items){
    writeFileSync(file+'.tmp',JSON.stringify(items,null,2));
    renameSync(file+'.tmp',file);
  }
  function list(admin=false){
    const rows=read();
    return admin?rows.map(r=>({...r,poster:demos.includes(r.clip)})):rows.filter(r=>r.visible).map(({id,title,url,description,clip})=>({id,title,url,description,poster:demos.includes(clip),clip:!!clip}));
  }
  function update(row){
    const items=read();
    let item=items.find(r=>r.id===row.id);
    if(row.id&&!item)throw Error('找不到案例');
    const clean=(s,n)=>typeof s==='string'?s.trim().slice(0,n):'';
    const url=clean(row.url,1000);
    const title=clean(row.title,80);
    if(!title||url&&!/^https?:\/\/[^\s]+$/i.test(url))throw Error('请填写案例名和有效的网页链接');
    if(!item){item={id:randomUUID()};items.unshift(item)}
    Object.assign(item,{title,url,description:clean(row.description,240),internal:clean(row.internal,3000),visible:row.visible===true&&!!(url||item.clip)});
    save(items);
    return item;
  }
  async function upload(req,id){
    const max=200*1024*1024;
    if(!read().some(x=>x.id===id)||Number(req.headers['content-length'])>max||req.headers['content-type']!=='video/mp4')throw Error('请上传 200 MB 内的 MP4');
    const name=randomUUID()+'.mp4',path=join(dir,name);
    let size=0;
    try{
      await pipeline(req,new Transform({transform(chunk,enc,cb){
        size+=chunk.length;
        cb(size>max?Error('文件过大'):null,chunk);
      }}),createWriteStream(path,{flags:'wx'}));
      const f=await open(path);
      const bytes=Buffer.alloc(12);
      try{await f.read(bytes,0,12,0)}finally{await f.close()}
      if(bytes.toString('ascii',4,8)!=='ftyp')throw Error('请使用标准 MP4 文件');
      const items=read(),item=items.find(x=>x.id===id);
      item.clip=name;
      item.visible=false;
      save(items);
    }catch(e){await rm(path,{force:true});throw e}
  }
  function clipPath(clip){
    if(demos.includes(clip))return new URL(clip,import.meta.url);
    if(/^[a-f0-9-]+\.mp4$/.test(clip))return join(dir,clip);
  }
  function selected(text=''){
    return read().filter(item=>item.visible&&item.clip&&text.includes('〔案例 '+item.id+'〕')&&clipPath(item.clip))
      .map(item=>({title:item.title,clip:item.clip}));
  }
  async function media(req,res,id,admin=false){
    const poster=id.endsWith('.png');
    const item=read().find(r=>(poster?r.id+'.png':r.id)===id&&(admin||r.visible));
    if(poster&&demos.includes(item?.clip)){
      res.writeHead(200,{'Content-Type':'image/png'});
      return res.end(readFileSync(new URL(item.clip.replace('.mp4','.png'),import.meta.url)));
    }
    if(!item?.clip||!clipPath(item.clip)){res.writeHead(404);return res.end()}
    const path=clipPath(item.clip);
    const {size}=statSync(path);
    const range=req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
    const start=range?range[1]?Number(range[1]):Math.max(0,size-Number(range[2])):0;
    const end=range?.[1]&&range[2]?Math.min(Number(range[2]),size-1):size-1;
    if(start>end||start>=size){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end()}
    res.writeHead(range?206:200,{'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Length':end-start+1,
      ...(range?{'Content-Range':'bytes '+start+'-'+end+'/'+size}:{})});
    if(req.method==='HEAD')return res.end();
    await pipeline(createReadStream(path,{start,end}),res).catch(()=>res.destroy());
  }
  return {list,update,upload,media,clipPath,selected};
}
