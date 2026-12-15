import { DatabaseSync } from 'node:sqlite';
import { randomUUID,createHash } from 'node:crypto';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const estimates={brief:6,ideas:10,script:10,shots:15};
const hash=value=>createHash('sha256').update(value).digest('hex');
const validKey=k=>[k?.id,k?.client].every(v=>typeof v==='string'&&/^[a-f0-9-]{36}$/i.test(v));
const error=(code,message)=>({code,body:{error:message}});
const missing=()=>error(404,'排队记录已失效，请重新生成。');
const cancelled=()=>error(410,'已取消生成，填写内容已保留。');

// Only scheduling metadata crosses processes. Each server keeps its own inputs and results in memory.
export function openQueue(dir,source,{interval=250,lease=60000,retention=180000}={}){
  const db=new DatabaseSync(join(dir,'queue.sqlite'));
  const worker=randomUUID(),jobs=new Map();
  db.exec(`
    PRAGMA busy_timeout=3000;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS tickets(
      seq INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT UNIQUE NOT NULL, owner TEXT UNIQUE NOT NULL,
      worker TEXT NOT NULL, source TEXT NOT NULL, kind TEXT NOT NULL,
      heartbeat INTEGER NOT NULL, started INTEGER, attempt INTEGER DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS estimates(kind TEXT PRIMARY KEY, seconds REAL NOT NULL);
  `);
  const query=sql=>db.prepare(sql);
  const rows=query('SELECT seq,key,source,kind,started,attempt FROM tickets ORDER BY seq');
  const times=query('SELECT kind,seconds FROM estimates');
  const remove=query('DELETE FROM tickets WHERE key=? AND worker=?');
  const processKey=k=>hash(k.client+':'+k.id);
  const metrics=()=>({...estimates,...Object.fromEntries(times.all().map(t=>[t.kind,t.seconds]))});
  const duration=(row,avg)=>Math.max(1,avg[row.kind]-(row.started?(Date.now()-row.started)/1000:0));
  let closing=false,active=null,lastBeat=0;
  function stats(){
    beat(Date.now());
    const all=rows.all(),avg=metrics(),first=all[0];
    const running=first?.started?1:0;
    return {running,waiting:all.length-running,kind:running?first.kind:null,
      retrying:!!(running&&first.attempt>1),
      seconds:Math.ceil(all.reduce((sum,r)=>sum+duration(r,avg),0))};
  }
  function status(key){
    if(!validKey(key))return missing();
    const id=processKey(key),job=jobs.get(id);
    if(!job)return missing();
    if(job.result)return job.result;
    if(job.controller.signal.aborted)return cancelled();
    job.seen=Date.now();
    const all=rows.all(),i=all.findIndex(r=>r.key===id);
    if(i<0)return missing();
    const avg=metrics(),row=all[i];
    return {code:202,body:{phase:row.started?'running':'waiting',ahead:i,attempt:row.attempt,
      waitSeconds:Math.ceil(all.slice(0,i).reduce((sum,r)=>sum+duration(r,avg),0))}};
  }
  function finish(id,job,result){
    remove.run(id,worker);
    job.result=result;
    job.finished=Date.now();
    job.run=null;
  }
  function cancel(key){
    if(!validKey(key))return missing();
    const id=processKey(key),job=jobs.get(id);
    if(!job)return missing();
    if(!job.result){
      job.controller.abort();
      if(active?.id!==id)finish(id,job,cancelled());
    }
    return {code:200,body:{cancelled:true}};
  }
  async function execute(id,job){
    const {signal}=job.controller;
    let result=cancelled();
    for(let attempt=1;attempt<=2&&!signal.aborted;attempt++){
      const start=Date.now();
      try{
        const body=await job.run(signal);
        if(signal.aborted)break;
        const seconds=(Date.now()-start)/1000;
        if(seconds>=0.5)query(`INSERT INTO estimates(kind,seconds) VALUES(?,?)
          ON CONFLICT(kind) DO UPDATE SET seconds=estimates.seconds*0.6+excluded.seconds*0.4`).run(job.kind,seconds);
        result={code:200,body};
        break;
      }catch(e){
        if(signal.aborted)break;
        if(!e.retryable||attempt===2){
          result=error(503,source==='trial'?'未能生成，请核对填写内容后重试。草稿已保留。':e.message);
          break;
        }
        query('UPDATE tickets SET attempt=2,started=? WHERE key=?').run(Date.now(),id);
        await delay(800,null,{signal}).catch(()=>{});
      }
    }
    finish(id,job,signal.aborted?cancelled():result);
  }
  function beat(now){
    if(now-lastBeat<3000)return;
    query('UPDATE tickets SET heartbeat=? WHERE worker=?').run(now,worker);
    query('DELETE FROM tickets WHERE heartbeat<?').run(now-30000);
    lastBeat=now;
  }
  function tick(){
    if(closing)return;
    const now=Date.now();
    for(const [id,job] of jobs){
      if(job.result){
        if(now-job.finished>retention)jobs.delete(id);
      }else if(!job.keepAlive&&now-job.seen>lease&&!job.controller.signal.aborted)cancel(job.key);
    }
    if(!jobs.size||!Array.from(jobs.values()).some(j=>!j.result))return;
    beat(now);
    if(active)return;
    // SQLite serializes the claim. Only the server owning the oldest ticket can run it.
    const next=query(`UPDATE tickets SET started=? WHERE seq=(SELECT MIN(seq) FROM tickets)
      AND worker=? AND started IS NULL RETURNING key`).get(now,worker);
    if(!next)return;
    const id=next.key,job=jobs.get(id);
    if(!job){remove.run(id,worker);return}
    active={id};
    active.done=execute(id,job).finally(()=>{active=null});
  }
  const timer=setInterval(tick,interval);
  timer.unref();
  function submit(key,kind,run,keepAlive=false){
    if(closing)return cancelled();
    if(!validKey(key)||!Object.hasOwn(estimates,kind))return error(400,'无效的生成请求。');
    const id=processKey(key);
    if(jobs.has(id))return status(key);
    const now=Date.now();
    beat(now);
    if(rows.all().length>=30||jobs.size>=180)return error(429,'排队人数较多，请稍后再试。');
    const owner=hash(key.client);
    if(Array.from(jobs.values()).filter(j=>j.key.client===key.client&&now-j.created<60000).length>=12)
      return error(429,'这一分钟生成次数较多，稍后可继续。');
    const added=query(`INSERT OR IGNORE INTO tickets(key,owner,worker,source,kind,heartbeat)
      VALUES(?,?,?,?,?,?)`).run(id,owner,worker,source,kind,now);
    if(!added.changes)return error(409,'已有生成任务正在处理，请等待完成。');
    jobs.set(id,{key,kind,run,created:now,seen:now,controller:new AbortController(),keepAlive});
    tick();
    return status(key);
  }
  async function close(){
    if(closing)return;
    closing=true;clearInterval(timer);
    for(const job of jobs.values())if(!job.result)cancel(job.key);
    await active?.done;
    query('DELETE FROM tickets WHERE worker=?').run(worker);
    jobs.clear();db.close();
  }
  return {submit,status,cancel,stats,close};
}
