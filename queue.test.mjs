import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {setTimeout as pause} from 'node:timers/promises';
import {openQueue} from './ai-queue.mjs';

function setup(t,opts={}){
  const dir=mkdtempSync(join(tmpdir(),'order-queue-'));
  const queues=['local','trial'].map(side=>openQueue(dir,side,{interval:10,...opts}));
  t.after(()=>Promise.all(queues.map(q=>q.close())));
  return queues;
}
function ticket(){return {id:randomUUID(),client:randomUUID()}}
async function wait(q,key){
  for(let i=0;i<300;i++){
    const result=q.status(key);
    if(result.code!==202)return result;
    await pause(10);
  }
  throw Error('queue did not drain');
}
test('工作台和试填共用一条先到先做的队列，五份结果各自隔离',async t=>{
  const queues=setup(t),log=[],ids=Array.from({length:5},ticket);
  let running=0,peak=0;
  ids.forEach((key,i)=>{
    const r=queues[i%2].submit(key,'ideas',async()=>{
      peak=Math.max(peak,++running);log.push(i);await pause(25);running--;return {draft:'稿件'+i};
    });
    assert.equal(r.code,202);
    assert.equal(r.body.ahead,i);
    if(i)assert.ok(r.body.waitSeconds>0);
  });
  const stats=queues[0].stats();
  assert.equal(stats.waiting+stats.running,5);
  assert.ok(!JSON.stringify(stats).includes(ids[0].id));
  assert.equal(queues[0].status({...ids[0],client:randomUUID()}).code,404);
  const results=await Promise.all(ids.map((id,i)=>wait(queues[i%2],id)));
  assert.equal(peak,1);assert.deepEqual(log,[0,1,2,3,4]);
  results.forEach((result,i)=>assert.equal(result.body.draft,'稿件'+i));
  assert.equal(queues[0].stats().waiting,0);
});
test('同一请求只执行一次，网络重发可拿回原结果，重复点击不会抢位置',async t=>{
  const [q]=setup(t);
  const key=ticket();let calls=0;
  const work=async()=>({summary:String(++calls)});
  q.submit(key,'brief',work);q.submit(key,'brief',work);
  assert.equal(q.submit({...key,id:randomUUID()},'brief',work).code,409);
  await wait(q,key);
  assert.equal(q.submit(key,'brief',work).body.summary,'1');
  assert.equal(calls,1);
});
test('取消等待和执行中的任务后继续，临时失败自动重试一次',async t=>{
  const [q]=setup(t);
  const a=ticket(),b=ticket(),c=ticket();let attempts=0,skipped=true;
  q.submit(a,'script',signal=>pause(3000,null,{signal}));
  q.submit(b,'brief',async()=>{skipped=false});
  q.submit(c,'shots',async()=>{
    if(!attempts++)throw Object.assign(Error('busy'),{retryable:true});
    return {draft:'done'};
  });
  await pause(30);
  q.cancel(b);q.cancel(a);
  assert.equal((await wait(q,c)).body.draft,'done');
  assert.equal(attempts,2);assert.equal(skipped,true);
  assert.equal(q.status(a).code,410);
});
test('永久失败不阻塞后续请求，终止试填会释放队列',async t=>{
  const [q,trial]=setup(t);
  const a=ticket(),b=ticket(),c=ticket();
  q.submit(a,'brief',async()=>{throw Error('无效要求')});
  trial.submit(b,'script',s=>pause(3000,null,{signal:s}));
  q.submit(c,'brief',async()=>({summary:'OK'}));
  assert.equal((await wait(q,a)).code,503);
  await trial.close();
  assert.equal((await wait(q,c)).body.summary,'OK');
});
test('掉线释放位置后，另一份单可继续生成',async t=>{
  const [q]=setup(t,{lease:80});
  const lost=ticket(),next=ticket();
  q.submit(lost,'script',s=>pause(3000,null,{signal:s}));
  q.submit(next,'brief',async()=>({summary:'通过'}));
  assert.equal((await wait(q,next)).body.summary,'通过');
  assert.equal(q.status(lost).code,410);
});
test('五个浏览器连续四轮共二十次申请不会受原来每分钟八次的限制',async t=>{
  const [q]=setup(t);
  const people=Array.from({length:5},ticket);
  for(const kind of ['ideas','script','shots','brief']){
    const batch=people.map(({client})=>({client,id:randomUUID()}));
    for(const key of batch)assert.equal(q.submit(key,kind,async()=>({ok:true})).code,202);
    const results=await Promise.all(batch.map(k=>wait(q,k)));
    assert.ok(results.every(r=>r.code===200));
  }
});
