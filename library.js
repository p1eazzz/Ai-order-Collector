export async function caseManager({app,h,api,json,button,field,textarea,link,title,section}){
  const items=await api('/api/cases');
  const editor=h('div');
  const list=h('div',{class:'sheet'});
  function openCase(row={}){
    const name=h('input',{maxlength:80,value:row.title||'',placeholder:'例如，面包店的剧情反转'});
    const url=h('input',{maxlength:1000,value:row.url||'',placeholder:'粘贴完整 https 链接'});
    const description=textarea(row.description,2,'简单说说看点，供甲方挑选');
    description.maxLength=240;
    const internal=textarea(row.internal,5,'前 3 秒看点、观看动力、点赞评论转发收藏的理由、商品植入、制作难度、适合行业…');
    internal.maxLength=3000;
    const upload=h('input',{type:'file',accept:'video/mp4,.mp4'});
    const visible=h('input',{type:'checkbox'});
    visible.checked=!!row.visible;
    const status=h('p',{role:'status'});
    let id=row.id;
    const submit=button('保存案例',async()=>{
      submit.disabled=true;
      status.textContent='正在保存…';
      try{
        const file=upload.files[0];
        if(file&&file.size>200*1024*1024)throw Error('单条视频最多 200 MB。');
        if(!url.value.trim()&&!row.clip&&!file)throw Error('请添加链接或选择视频。');
        const payload={id,title:name.value,url:url.value,description:description.value,internal:internal.value,visible:visible.checked};
        const saved=await api('/api/cases',json('POST',{...payload,visible:!file&&payload.visible}));
        id=saved.id;
        if(file){
          await api('/api/cases/'+id,{method:'PUT',headers:{'Content-Type':'video/mp4'},body:file});
          if(payload.visible)await api('/api/cases',json('POST',{...payload,id}));
        }
        await caseManager({app,h,api,json,button,field,textarea,link,title,section});
      }catch(e){status.textContent=e.message;submit.disabled=false}
    },'primary');
    const panel=section(row.id?'编辑案例':'添加案例',
      field('案例名称',name),field('原视频链接',url),field('案例简介',description),
      field(row.clip?'替换视频（选填）':'本地视频（选填）',upload),
      h('p',{},'建议使用 H.264 编码的 MP4，单条最多 200 MB。'),
      row.clip?h('video',{controls:'',playsinline:'',preload:'metadata',width:'100%',src:'/api/cases/'+row.id}):null,
      field('内部分析 · 仅工作台可见',internal),
      h('label',{class:'field'},visible,' 允许甲方在案例页和临时链接查看此视频与简介'),
      h('p',{},'只勾选有权展示的内容。已开启的试用通道也会读取最新列表。'),submit,status);
    editor.replaceChildren(panel);
  }
  list.append(h('h2',{},'已收录的案例'));
  for(const row of items){
    list.append(h('div',{class:'asset'},h('div',{class:'asset-name'},row.title,h('small',{},(row.visible?'甲方可见':'仅内部')+' · '+(row.clip?'本地视频':'外部链接'))),
      button('编辑',()=>{openCase(row);editor.scrollIntoView()})));
  }
  list.append(button('添加新案例',()=>{openCase();editor.scrollIntoView()}));
  app.replaceChildren(link('返回商单列表','/'),title('参考视频库','在这里维护甲方能选择的参考片。'),list,editor);
  openCase();
}
