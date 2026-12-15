import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { summarize } from './brief-ai.mjs';
import { createDraft } from './creative-ai.mjs';

// Legacy callers without a ticket still get a single JSON response.
export async function queuedRequest(queue,action,input,res){
  if(action==='queue'){
    return input.cancel===true?queue.cancel(input.ticket):queue.status(input.ticket);
  }
  const creative=action==='creative';
  const kind=creative?input.task:'brief';
  if(creative&&!['ideas','script','shots'].includes(kind))return {code:400,body:{error:'请检查创意类型。'}};
  const sync=input.ticket===undefined;
  const key=sync?{id:randomUUID(),client:randomUUID()}:input.ticket;
  const run=async signal=>creative?{draft:await createDraft(input,signal)}:{summary:await summarize(input.facts,signal)};
  let result=queue.submit(key,kind,run,sync);
  if(!sync||result.code!==202)return result;
  const stop=()=>queue.cancel(key);
  res.once('close',stop);
  try{
    while(result.code===202&&!res.destroyed){
      await delay(250);
      if(!res.destroyed)result=queue.status(key);
    }
    return result;
  }finally{res.off('close',stop)}
}
