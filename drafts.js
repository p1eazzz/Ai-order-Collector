// One key per order. A second tab writing a different order cannot replace the list.
export function draftShelf(storage, legacyKey){
  const prefix=legacyKey+'.orders.';
  function read(id){
    const value=storage.getItem(prefix+id);
    if(!value)return null;
    const row=JSON.parse(value);
    if(row?.id!==id||!row.data?.answers||!row.data?.notes)throw Error('无法读取稿件');
    return row;
  }
  function list(){
    const rows=[];
    for(let i=0;i<storage.length;i++){
      const key=storage.key(i);
      if(key?.startsWith(prefix)){
        const row=read(key.slice(prefix.length));
        if(row)rows.push(row);
      }
    }
    return rows.sort((a,b)=>b.updated-a.updated);
  }
  function put(previous,data,name=previous?.name||''){
    const current=previous&&read(previous.id);
    const conflict=!!previous&&current?.revision!==previous.revision;
    const id=previous&&!conflict?previous.id:crypto.randomUUID();
    const row={id,name,updated:Date.now(),revision:crypto.randomUUID(),data};
    storage.setItem(prefix+id,JSON.stringify(row));
    return {row,conflict};
  }
  function remove(row){
    if(read(row.id)?.revision!==row.revision)throw Error('稿件已变化，请重新打开列表。');
    storage.removeItem(prefix+row.id);
  }
  function migrate(source=legacyKey){
    const raw=storage.getItem(source);
    if(!raw)return;
    const data=JSON.parse(raw);
    if(data?.answers&&data.notes&&hasDraftContent(data)){
      if(!list().some(row=>JSON.stringify(row.data)===JSON.stringify(data)))put(null,data);
    }
    if(data?.answers&&data.notes)storage.removeItem(source);
  }
  return {read,list,put,remove,migrate};
}

export function hasDraftContent(data){
  return !!(data.summary||data.plan||data.refs?.length||data.parts?.length||
    Object.values(data.answers).some(a=>a?.length)||Object.values(data.notes).some(x=>x?.trim()));
}
