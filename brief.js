import {draftShelf,hasDraftContent} from './drafts.js';
import {routes,aspects,creativeRows,timing,shotTimes,scriptLabels,shotLabels,planRows,previousPlanText} from './creative.js';
import {director} from './directors.js';
import { choices, extras, spot, sample, toggle, factsFor, styles, productionSections, productionText, summaryWarnings } from './questions.js';
import { icon } from './studio.js';
import { organize } from './order.mjs';
import { crewArticle } from './crew.js';

const $ = s => document.querySelector(s);
const stage = $('#stage');
const guest = document.body.hasAttribute('data-trial');
const storageKey = guest ? 'video-brief.trial.'+location.pathname.replace(/\/$/,'') : 'video-brief.local.v1';
const empty = () => ({answers:{},notes:{},page:'home'});
let pages=[];
function steps(){
  const path=state.mode==='team'?choices.filter(q=>['goal','length','assets'].includes(q.id)):choices;
  pages=[{id:'home',name:'选择创意方式'},{id:'source',name:routes[state.mode]?.[2]||'创意方向'},...path,
    {id:'more',name:'补充要求'},...state.mode==='team'?[]:[{id:'ideas',name:'挑选创意'},{id:'scriptPage',name:'完整剧本'},{id:'board',name:'文字分镜'}],
    {id:'review',name:'核对需求单'}];
}
let state=empty(),record=null,request,shelf;
let session=crypto.randomUUID();
let unsaved=false;
const savedNote=$('#saved');
const myShelf=$('#myShelf');
const shelfMessage=$('#shelfMessage');

function storageWarning(){
  $('#storageNotice').hidden=false;
  $('#storageNotice').textContent='浏览器没有保存成功。请先复制或下载需求单，暂时不要关闭页面。';
  savedNote.textContent='尚未保存';
}
try{
  shelf=draftShelf(localStorage,storageKey);
  shelf.migrate();
  if(guest)shelf.migrate(storageKey+'/');
}catch{storageWarning()}

function save(){
  if(!record&&!hasDraftContent(state))return true;
  try{
    const result=shelf.put(record,state);
    record=result.row;
    unsaved=false;
    $('#storageNotice').hidden=!result.conflict;
    if(result.conflict)$('#storageNotice').textContent='这份稿件在另一个页面有变化，当前内容已另存为一份新稿。';
    savedNote.textContent='已存入我的稿件';
    return true;
  }catch{
    unsaved=true;
    storageWarning();
    return false;
  }
}
function generated(data){
  return typeof data.generatedFor==='string'&&data.generatedFor===factsFor(data).facts;
}
function rememberResult(){
  if(generated(state))state.lastResultText=productionText(state,(state.summary||'').trim());
}
function draftTitle(row){
  const {notes,answers,plan}=row.data;
  const sourceNote={ai:'seed',team:'delegate',library:'caseNote',own:'refNote'}[row.data.mode];
  const info=notes['goal'+answers.goal?.[0]]||notes[sourceNote]||notes.ownIdea;
  return row.name||[notes.client?.trim(),info?.trim().split(/[。！？\n]/)[0]?.slice(0,24)||plan?.idea?.title||choices[0].opts[answers.goal?.[0]]].filter(Boolean).join(' · ')||'未命名需求单';
}
function openOrder(row=null,initial=null){
  if(unsaved&&!save()&&!window.confirm('当前稿件未能保存。切换后未保存的内容会丢失。确定要离开吗？'))return;
  unsaved=false;
  $('#storageNotice').hidden=true;
  request?.abort();request=null;
  myShelf.close();
  record=row;
  state=row?.data||initial||empty();
  if(row){
    if(!Object.hasOwn(routes,state.mode))state.mode='ai';
    steps();
    if(generated(state)){
      state.page='result';
      if(!state.lastResultText)rememberResult();
    }
    else if(!pages.some(q=>q.id===state.page))state.page='review';
    else if(state.page==='home')state.page=pages.some(q=>q.id===state.resume)?state.resume:'source';
  }
  if(initial)save();
  else savedNote.textContent=row?'已打开稿件':guest?'临时试用':'本机试填';
  session=crypto.randomUUID();
  // A saved result needs a review entry underneath it, just like a newly generated one.
  history.replaceState({step:state.page==='result'?'review':state.page,session},'');
  if(state.page==='result')history.pushState({step:'result',session},'');
  renderPage();
}
function askOrder(title,message,action,name){
  const dialog=$('#confirm'),input=dialog.querySelector('input');
  dialog.querySelector('h2').textContent=title;
  dialog.querySelector('p').textContent=message;
  input.hidden=name===undefined;
  input.value=name?.slice(0,48)||'';
  dialog.querySelector('[value=yes]').textContent=input.hidden?'确认删除':'保存名称';
  dialog.returnValue='no';
  dialog.onclose=()=>{
    if(dialog.returnValue!=='yes')return;
    try{action(input.value.trim());showOrders()}
    catch{shelfMessage.textContent='操作未完成，请重新打开「我的稿件」后再试。'}
  };
  dialog.showModal();
  if(!input.hidden){input.focus();input.select()}
}
function showOrders(){
  const list=$('#draftList');
  list.replaceChildren();
  shelfMessage.textContent='';
  $('#draftTotal').textContent='';
  if(!myShelf.open)myShelf.showModal();
  let rows;
  try{rows=shelf.list()}
  catch{shelfMessage.textContent='当前浏览器无法读取稿件，请检查存储空间和浏览器设置。';return}
  $('#draftTotal').textContent='共 '+rows.length+' 份';
  if(!rows.length){
    list.append(el('div','emptyShelf',director('library'),el('strong','','还没有稿件'),el('p','','填写后会自动保存，随时可以回来继续。')));
  }
  for(const row of rows){
    const name=draftTitle(row),ready=generated(row.data);
    const title=el('h3','',name);
    const badge=el('span',ready?'draftBadge ready':'draftBadge',ready?'已生成':'草稿');
    const timestamp=new Date(row.updated).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
    const meta=el('div','draftMeta',badge,el('span','',timestamp));
    if(row.id===record?.id)meta.append(el('b','','当前'));
    const actions=el('div','actions');
    const open=button(ready?'查看需求单':'继续填写',()=>{
      try{
        const latest=shelf.read(row.id);
        if(!latest)return showOrders();
        openOrder(latest);
      }catch{shelfMessage.textContent='暂时打不开这份稿件。'}
    },'primary');
    const rename=button('改名',()=>askOrder('修改稿件名称','这里只改列表里的名称，需求单内容保持原样。',value=>{
      if(shelf.read(row.id)?.revision!==row.revision)throw Error();
      const saved=shelf.put(row,row.data,value);
      if(record?.id===row.id){
        record=saved.row;
        if(state.page==='result')stage.querySelector('h2').textContent=draftTitle(record);
      }
    },name));
    const remove=button('删除',()=>askOrder('删除这份稿件？','「'+name+'」将从本机移除，删除后无法恢复。',()=>{
      shelf.remove(row);
      if(record?.id===row.id){
        unsaved=false;
        openOrder();
      }
    }),'removeOrder');
    actions.append(open,rename,remove);
    list.append(el('article','draftRow',meta,title,actions));
  }
}
function el(tag, cls, ...children) {
  const node=document.createElement(tag);
  if (cls) node.className=cls;
  node.append(...children);
  return node;
}
function button(label,action,cls='') {
  const b=el('button',cls,label);
  b.type='button';
  b.onclick=action;
  return b;
}
function has(key,n){return state.answers[key]?.includes(n)}
function go(id,back=false) {
  if(id==='result'&&!generated(state))id='review';
  if(!back&&state.page!==id)history.pushState({step:id,session},'');
  request?.abort();
  request=null;
  if(id==='home'&&state.page!=='home')state.resume=state.page;
  state.page=id;
  save();
  renderPage();
}
function renderPage(){
  draw();
  if (window.scrollY>0) window.scrollTo(0,0);
  stage.querySelector('h2')?.focus({preventScroll:true});
}
$('#sample').prepend(icon('sample'));
$('#sample').onclick=()=>openOrder(null,{...JSON.parse(JSON.stringify(sample)),mode:'ai',page:'review'});
$('#newOrder').prepend(icon('plus'));
$('#newOrder').onclick=()=>openOrder();
$('#myOrders').prepend(icon('folder'));
$('#myOrders').onclick=showOrders;
$('#closeShelf').onclick=()=>myShelf.close();
$('#fresh').prepend(icon('plus'));
$('#fresh').onclick=()=>openOrder();
$('#jump').onchange=e=>go(e.target.value);

function navigation() {
  const nav=$('nav'), jump=$('#jump');
  nav.replaceChildren();jump.replaceChildren();
  const basic=pages.filter(q=>q.opts);
  const completed=basic.filter(q=>state.answers[q.id]?.length).length;
  $('progress').max=basic.length;
  $('#count').textContent=completed+' / '+basic.length;
  $('progress').value=completed;
  pages.forEach((q,i)=>{
    const done=state.answers[q.id]?.length;
    const b=button(q.name,()=>go(q.id),done?'done':'');
    const index=q.opts?String(i-1).padStart(2,'0'):q.id==='home'?'‹':q.id==='source'?'★':'＋';
    const mark={home:'back',source:'spark',more:'plus',review:'file',ideas:'launch',scriptPage:'write',board:'sample'}[q.id];
    b.prepend(el('span','number',done?icon('check'):mark?icon(mark):index));
    if(q.id===state.page)b.setAttribute('aria-current','step');
    nav.append(b);
    jump.add(new Option((q.opts?index+'　':'')+q.name+(done?'　✓':''),q.id));
  });
  jump.value=state.page;
}
function field(host,key,label,hint,max=160) {
  const input=el('textarea');
  input.rows=key==='client'?1:max>200?3:2;
  if(key==='client')input.className='client';
  input.maxLength=max;
  input.placeholder=hint;
  input.value=state.notes[key] || '';
  input.oninput=()=>{state.notes[key]=input.value;save()};
  host.append(el('label','field',label,input));
}
function referenceSelected(){return state.mode==='own'&&state.notes.refUrl?.trim()||state.mode==='library'&&state.refs?.length}
function noteFor(q,i) {
  const text=q.notes?.[i];
  if(q.id!=='focus' || ![1,2].includes(i))return text;
  if(has('character',6))return i===1?'墙上的挂画里有火锅图案，不单独拍火锅。':'先看到墙上的火锅挂画，结尾再拍一锅沸腾的红汤。';
  const role=['老板','店员','小猫','小狗','吉祥物','角色'][state.answers.character?.[0]] || '小猫';
  return text.replace('小猫',role);
}
function options(host,q,mini=false) {
  const group=el('div',mini?'mini':'options');
  const gallery=q.id==='look';
  if(gallery)group.classList.add('gallery');
  group.setAttribute('role','group');
  group.setAttribute('aria-label',q.q);
  const more=el('div');
  if(mini)host.append(el('h3','',q.q));
  host.append(group,more);
  const items=[];
  const order=gallery?[...styles.map(s=>s[0]),5,6]:q.opts.map((_,i)=>i);
  order.forEach(i=>{
    const name=q.opts[i];
    const picture=gallery?styles.findIndex(s=>s[0]===i):-1;
    if(q.id==='spot' && i===0 && has('character',6))return;
    const text=el('span','optionText',name);
    const note=picture>=0?styles[picture][2]:noteFor(q,i);
    if(note)text.append(el('small','',note));
    const b=button(text,()=>{
      if(mini && has(q.id,i))delete state.answers[q.id];
      else toggle(state.answers,q,i);
      update();navigation();save();
    },q.multi?'multi':'');
    if(!mini)b.append(el('span','mark',icon('check')));
    if(q.id==='goal')b.prepend(el('span','symbol',icon(['launch','tag','shop','box','brand','dots'][i])));
    if(picture>=0){
      b.classList.add('picture');
      const thumb=el('span','still still'+picture);
      thumb.setAttribute('aria-hidden','true');
      b.prepend(thumb);
    }
    group.append(b);items.push([i,b]);
  });
  function update(){
    for(const [i,b] of items)b.setAttribute('aria-pressed',String(!!has(q.id,i)));
    more.replaceChildren();
    const a=state.answers[q.id] || [];
    if(q.extra && a.length)field(more,'goal'+a[0],q.extra[a[0]]+'（可稍后补）',q.hint[a[0]],300);
    if(q.id==='type'&&a.length)field(more,'story','有没有想拍的内容或想保留的创意？（选填）','例如，想先拍小猫的故事，最后才看出和新品有关',300);
    if(q.id==='ending'&&a.length)field(more,'ending','最后要给观众看什么？（选填）','例如，实拍拌牛肉的过程，最后出现店名');
    if(gallery&&a.length)field(more,'styleNote','最喜欢哪一点？有什么想改的？（选填）','例如，喜欢漫画动作线，颜色不要太艳');
    if(q.detail && a.includes(q.detail[0])&&!(q.id==='look'&&referenceSelected()))field(more,q.id,q.detail[1],q.detail[2],q.id==='look'?500:160);
    if(q.id==='focus' && [1,2].includes(a[0])){
      options(more,spot,true);
      field(more,'pattern','想保留什么特点？（选填）',has('character',6)?'例如，墙上挂一幅鸳鸯锅的画':'例如，红围裙上印着店里的招牌鸳鸯锅');
    }
    if(q.id==='where' && a.includes(4))options(more,extras[2],true);
    if(q.id==='assets' && a.includes(5) && !has('look',5)&&!referenceSelected())field(more,'look','您喜欢参考片里的哪一点？','粘贴链接，或写下想参考的地方',500);
    if(q.id==='character' && a.includes(0))more.append(el('p','hint','制作前请准备老板本人同意使用的清晰照片或视频。'));
  }
  update();
}
function heading(name,tip) {
  const title=el('h2','',name);
  title.tabIndex=-1;
  stage.append(title,el('p','',tip));
}
function draw() {
  steps();
  const home=state.page==='home',receipt=state.page==='result';
  $('#sampleBox').hidden=!home;
  document.body.classList.toggle('receipt',receipt);
  document.body.classList.toggle('entry',home);
  const intro=$('.intro');
  intro.hidden=home;
  intro.querySelector('.returnResult')?.remove();
  if(!home){
    const mode=state.mode||'ai';
    document.body.dataset.mode=mode;
    intro.querySelector('.drawing')?.remove();
    intro.append(director(mode));
    if(!receipt&&(state.generatedFor!==undefined||state.plan?.idea)&&(state.page!=='review'||generated(state))){
      const back=button('返回需求单',()=>go('result'),'returnResult');
      back.prepend(icon('file'));
      intro.append(back);
    }
    intro.querySelector('h1').textContent=({
      source:routes[mode][2],ideas:'创意提案',scriptPage:'剧本设计',board:'分镜设计',review:'视频制作需求单',result:'需求单已生成'
    })[state.page]||'视频制作需求单';
    intro.querySelector('p').textContent=receipt?(unsaved?'暂未保存，请先复制或下载。':'已存入「我的稿件」，可以随时回来查看。'):guest?'请用模拟资料试填，生成时需求会发到制作方电脑。':
      state.page==='source'?'先确定创意方向，再填写视频需求。':
      state.page==='review'?'核对后复制到微信，素材可以另发。':
      ['ideas','scriptPage','board'].includes(state.page)?'草稿会自动保存，随时可以回来修改。':
      '拿不准的题可以跳过，生成后还能修改。';
  }
  $('aside').hidden=home||receipt||state.page==='source';
  $('.paper').classList.toggle('wide',$('aside').hidden);
  navigation();
  stage.classList.remove('show-dispatch');
  stage.replaceChildren();
  stage.dataset.page=state.page;
  if(home)return homePage();
  if(state.page==='source')return sourcePage();
  if(state.page==='ideas')return ideaPage();
  if(state.page==='scriptPage')return scriptPage();
  if(state.page==='board')return boardPage();
  if(state.page==='review'||receipt)return review(receipt);
  const i=pages.findIndex(q=>q.id===state.page), q=pages[i];
  if(q.id==='more'){
    heading('还有什么要交代的？',state.mode==='team'?'两项都可以跳过。':'以下都是选填项。再次点击已选的答案可以取消。');
    field(stage,'must','必须出现或一定要避开的内容','例如，店名要写全，不要出现顾客正脸',350);
    field(stage,'due','最晚什么时候需要成片？','例如，开业前一天，日期待确认');
    if(state.mode!=='team')extras.forEach(item=>{if(item.id!=='format'||!has('where',4))options(stage,item,true)});
  }else{
    stage.append(el('div','eyebrow',el('span','stepId',String(i-1).padStart(2,'0')),q.name,el('span','kind',q.multi?'可多选':'单选')));
    heading(q.q,q.tip);
    options(stage,q);
    if(q.id==='goal')field(stage,'client','品牌或店铺名称（选填）','例如，某某火锅店');
  }
  const actions=el('div','bottom');
  if(i>0){const prev=button('上一步',()=>go(pages[i-1].id));prev.prepend(icon('back'));actions.append(prev)}
  if(q.id!=='more'||state.mode!=='team')actions.append(button('直接核对',()=>go('review'),'link'));
  const next=button(q.id==='more'?(state.mode==='team'?'核对需求单':'挑选创意'):q.id==='assets'?'补充要求':'下一步',()=>go(pages[i+1].id),'primary');
  next.append(icon('next'));actions.append(next);
  stage.append(actions);
}
function review(receipt=false) {
  const {rows,facts,prompt}=factsFor(state);
  const pending=productionSections(state).find(x=>x.title==='补充说明')?.tips.map(t=>t.replace(/^待确认｜/,''))||[];
  if(receipt){
    heading(record?draftTitle(record):'视频制作需求单','可直接修改制作说明，核对后复制到微信。新单会从空白开始。');
    stage.append(el('div','actions resultActions',button('查看填写内容',()=>go('goal'),'primary'),button('修改本单',()=>go('review')),button('再做一单',()=>openOrder())));
  }else heading('核对需求单',guest?'点生成后，制作方电脑会根据填写内容整理制作说明。核对后点「复制到微信」，回到聊天窗口粘贴发送。':'点击生成后可直接改文字。下方逐项保留原始要求，制作建议可供制作人员参考。');
  const oldPlan=state.plan?.idea&&!activePlan();
  const oldResult=state.lastResultText||[state.generatedFor,state.summary].filter(Boolean).join('\n\n');
  function showPrevious(label,description,value,reuse=false){
    const previous=el('details','preview previousResult',el('summary','',label));
    previous.append(el('p','',description),el('pre','',value));
    if(reuse&&state.mode!=='team'){
      previous.append(button('沿用这份创意',()=>{
        reusePlan();
        stage.querySelector('.chooseActions')?.scrollIntoView({block:'center'});
      },'primary'));
    }
    stage.append(previous);
  }
  if(oldResult&&!generated(state)){
    showPrevious('查看上次生成的需求单','本次修改尚未重新生成，下方保留上一版。',oldResult);
  }
  if(oldPlan){
    showPrevious('查看原填写与创意','这份创意对应之前的答案。可以先查看原稿，确认后再沿用。',previousPlanText(state),true);
  }
  if(!facts&&creativeRows(state).length<=1&&!activePlan()?.idea){
    stage.append(el('p','hint','还没有填写内容。可以先选一道题，或试用火锅店示例。'),button('开始填写',()=>go('goal'),'primary'));
    return;
  }
  const current=state.generatedFor===facts;
  if(!receipt&&state.mode!=='team'){
    const plan=activePlan();
    stage.append(el('div','actions chooseActions',button(plan?.idea?'修改创意':'挑选 AI 创意',()=>go('ideas')),button('编辑剧本',()=>go('scriptPage')),button('编辑分镜',()=>go('board'))));
  }
  const status=el('p','status');
  status.setAttribute('role','status');
  const input=el('textarea','summary');
  input.setAttribute('aria-label','可修改的制作说明');
  input.rows=receipt?Math.min(10,Math.max(5,Math.ceil((state.summary||'').length/25)+2)):12;
  input.maxLength=6000;
  input.value=current?state.summary:'';
  input.hidden=!current;
  const alert=el('div','summaryAlert');
  alert.setAttribute('role','status');
  function checkSummary(){
    const unconfirmed=summaryWarnings(state,input.value);
    alert.hidden=!unconfirmed.length;
    alert.textContent=unconfirmed.length?'整理稿提到的'+unconfirmed.join('、')+'还没在选项中确认。请核对文字，或返回补选。':'';
  }
  input.addEventListener('input',checkSummary);
  checkSummary();
  input.oninput=()=>{state.summary=input.value;rememberResult();manual.hidden=true;save()};
  if(!current && state.generatedFor)status.textContent='答案已修改，请重新生成制作说明。';
  const output=()=>productionText(state,input.value.trim());
  const pane=el('div','dispatch');
  const handoff=button('预览制作单',()=>{
    pane.hidden=!pane.hidden;
    handoff.textContent=pane.hidden?'预览制作单':'返回核对';
    handoff.setAttribute('aria-expanded',String(!pane.hidden));
    stage.classList.toggle('show-dispatch',!pane.hidden);
    if(!pane.hidden){
      const latest=organize(output());
      const view=el('div');
      view.innerHTML=crewArticle('',latest,null,document.body.dataset.image);
      const plain=output();
      const fullCopy=button('复制完整需求单',async()=>{
        try{await navigator.clipboard.writeText(plain);fullCopy.textContent='已复制完整需求单'}
        catch{backup.hidden=false;backup.value=plain;backup.select()}
      },'primary');
      const backup=el('textarea','summary');
      backup.hidden=true;backup.readOnly=true;backup.rows=9;
      backup.setAttribute('aria-label','手动复制完整需求单');
      const tools=el('div','actions',fullCopy,button('打印制作单',()=>window.print()));
      if(receipt)tools.append(button('再做一单',()=>openOrder()));
      pane.replaceChildren(tools,backup,view);
    }
  },'handoff');
  pane.hidden=true;
  handoff.setAttribute('aria-expanded','false');
  stage.append(handoff,pane);
  const plan=activePlan();
  let confirmedContent;
  if(plan?.idea){
    const confirmation=el('div','special');
    const ok=button('确认以上创意内容',()=>{plan.confirmed=true;save();draw();stage.querySelector('.reviewActions')?.scrollIntoView({block:'center'})});
    const rows=planRows(state,planKey()).slice(1);
    confirmation.append(el('strong','',plan.confirmed?'已确认创意内容':'甲方确认 · 创意草稿'));
    for(const [name,value] of rows)confirmation.append(el('p','',el('b','',name+'　'),value));
    if(!plan.confirmed)confirmation.append(ok);
    confirmedContent=confirmation;
  }
  const manual=el('textarea','summary');
  manual.hidden=true;manual.readOnly=true;manual.rows=9;
  manual.setAttribute('aria-label','长按全选并复制需求单');
  const copy=button('复制到微信',async()=>{
    try{await navigator.clipboard.writeText(output());manual.hidden=true;status.textContent='已复制，回到微信聊天窗口粘贴发送即可。'}
    catch{
      manual.value=output();manual.hidden=false;manual.focus();manual.select();
      status.textContent='请长按下方文字，全选复制后发到微信。';
    }
  });
  const download=button('下载文本',()=>{
    const url=URL.createObjectURL(new Blob(['\uFEFF',output()],{type:'text/plain;charset=utf-8'}));
    const a=el('a');a.href=url;a.download=(record?draftTitle(record).slice(0,50).replace(/[\\/:*?"<>|]/g,'_')+'-':'')+'视频制作需求单.txt';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),3000);
  });
  const generate=button(current?'重新生成':'AI 生成需求单',async()=>{
    if(request)return;
    const task=new AbortController();
    request=task;
    generate.disabled=true;input.readOnly=true;manual.hidden=true;copy.disabled=true;download.disabled=true;handoff.disabled=true;
    generate.setAttribute('aria-busy','true');
    status.textContent=guest?'正在整理需求，请保持页面打开…':'正在本机加载模型并整理答案，请稍候…';
    try{
      const data=await queueAI(guest?'generate':'brief',guest?trialAnswers():{facts:prompt},task,status);
      if(!data.summary)throw Error('整理稿为空，请重试。');
      if(request!==task)return;
      input.value=state.summary=data.summary;
      checkSummary();
      state.generatedFor=facts;
      rememberResult();
      request=null;
      go('result');
    }catch(err){
      if(!task.signal.aborted)status.textContent=err instanceof TypeError?(guest?'连接中断，请重试或复制填写明细发到微信。':'连接不到本机工作台，请重新启动需求单。'):err.message;
    }finally{
      if(request===task)request=null;
      generate.removeAttribute('aria-busy');
      generate.disabled=false;input.readOnly=false;copy.disabled=false;download.disabled=false;handoff.disabled=false;
    }
  },'primary');
  if(!prompt) {
    generate.disabled=true;
    status.textContent='请先选一个具体的宣传目的、角色或画面要求，再生成概述。';
  }
  generate.prepend(icon('spark'));copy.prepend(icon('copy'));download.prepend(icon('down'));
  stage.append(el('h3','','AI 制作说明'),input,alert,el('div','actions reviewActions',generate,copy,download),status,manual);
  if(confirmedContent)stage.append(confirmedContent);
  const locked=rows.filter(([, ,id])=>['must','due','writing','voice','assets'].includes(id));
  if(locked.length){
    const box=el('div','special',el('strong','','制作分工与限制 · 保留甲方原话'));
    for(const [name,value] of locked)box.append(el('p','',name+'　'+value));
    stage.append(box);
  }
  const preview=el('details','preview',el('summary','','查看完整派单文本'));
  const content=el('pre');
  preview.ontoggle=()=>{if(preview.open)content.textContent=output()};
  input.addEventListener('input',()=>{if(preview.open)content.textContent=output()});
  generate.addEventListener('click',()=>{preview.open=false});
  preview.append(content);stage.append(preview);
  if(pending.length){
    const list=el('ul');pending.forEach(t=>list.append(el('li','',t)));
    stage.append(el('div','pending',el('strong','','待确认'),list));
  }
  for(const {title,items,tips} of productionSections(state)){
    if(!items.length||['创意剧本','文字分镜'].includes(title))continue;
    stage.append(el('h3','sectionName',title));
    for(const [name,value,id] of items){
      const target=id==='client'?'goal':pages.some(q=>q.id===id)?id:id==='format'&&has('where',4)?'where':'more';
      const row=button(el('span','',name),()=>go(target),'line');
      const detail=el('span','',value);
      const pic=styles.findIndex(s=>has('look',s[0]));
      if(id==='look'&&pic>=0)detail.prepend(el('span','still chosen still'+pic));
      row.append(detail,el('span','edit','修改'));
      stage.append(row);
    }
    if(tips.length&&title!=='补充说明'){
      const guide=el('div','special',el('strong','','制作建议'));
      for(const t of tips)guide.append(el('p','',t));
      stage.append(guide);
    }
  }
  if(receipt)stage.append(el('div','bottom',button('修改本单',()=>go('review')),button('再做一单',()=>openOrder(),'primary')));
  else stage.append(el('div','bottom',button('补充要求',()=>go('more')),button('更换创意方式',()=>go('home'))));
}
function trialAnswers() {
  const answers={},notes={};
  for(const q of [...choices,...extras,spot]){
    if(['assets','writing','voice'].includes(q.id))continue;
    if(q.id==='spot'&&!has('focus',1)&&!has('focus',2))continue;
    if(state.answers[q.id]?.length)answers[q.id]=state.answers[q.id];
    if(q.detail&&has(q.id,q.detail[0])&&!(q.id==='look'&&referenceSelected()))notes[q.id]=state.notes[q.id];
  }
  if(answers.goal){const key='goal'+answers.goal[0];notes[key]=state.notes[key]}
  if(has('focus',1)||has('focus',2))notes.pattern=state.notes.pattern;
  if(answers.type)notes.story=state.notes.story;
  if(answers.look)notes.styleNote=state.notes.styleNote;
  if(answers.ending)notes.ending=state.notes.ending;
  return {answers,notes};
}
function homePage(){
  heading('您希望如何确定视频创意？','选一种喜欢的方式开始，之后也可以换。');
  const grid=el('div','paths');
  for(const [mode,[label,tip]] of Object.entries(routes)){
    const card=button(director(mode),()=>{
      if(state.mode!==mode){
        if(state.mode==='team'||mode==='team'){
          const shared=['goal','length','assets'];
          if(mode==='team'){
            state.fullAnswers=state.answers;
            state.answers=Object.fromEntries(shared.filter(k=>state.answers[k]).map(k=>[k,state.answers[k]]));
          }else state.answers={...state.fullAnswers,...state.answers};
        }
        state.mode=mode;
      }
      go('source');
    },'path '+mode);
    card.append(el('span','pathCopy',el('strong','',label),el('small','',tip)),el('span','enter',icon('next')));
    grid.append(card);
  }
  stage.append(grid);
  if(state.generatedFor!==undefined||state.plan?.idea)stage.append(button('返回需求单',()=>go('result'),'resume primary'));
  else if(state.mode)stage.append(button('继续当前稿件 · '+routes[state.mode][2],()=>go(state.resume&&pages.some(q=>q.id===state.resume)?state.resume:'source'),'resume'));
  else if(factsFor(state).facts)stage.append(button('查看以前的草稿',()=>{state.mode='ai';go('review')},'resume'));
  if(guest)stage.append(el('p','hint','请用模拟资料试填，生成时需求会发到制作方电脑。'));
}
const apiRoot=guest?location.pathname.replace(/\/$/,''):'/api';
function linkFor(url){
  const href=url?.match(/https?:\/\/[^\s，。！]+/i)?.[0];
  if(!href)return;
  const a=el('a','secondary','打开原视频');
  a.href=href;a.target='_blank';a.rel='noopener noreferrer';
  return a;
}
function chips(value,change){
  const box=el('div','mini parts');
  for(const name of aspects){
    const b=button(name,()=>{
      value=value.includes(name)?value.filter(v=>v!==name):[...value,name];
      b.setAttribute('aria-pressed',String(value.includes(name)));
      change(value);save();
    });
    b.setAttribute('aria-pressed',String(value.includes(name)));
    box.append(b);
  }
  return box;
}
// A random device key and a fresh request key keep retries tied to this job.
const queueClient=(()=>{
  const key=storageKey+'.queue-client';
  const fallback=crypto.randomUUID();
  try{
    const saved=localStorage.getItem(key);
    if(saved&&/^[a-f0-9-]{36}$/.test(saved))return saved;
    localStorage.setItem(key,fallback);
  }catch{}
  return fallback;
})();
function queuePause(ms,signal){
  return new Promise((resolve,reject)=>{
    signal.throwIfAborted();
    const cancel=()=>{clearTimeout(timer);reject(signal.reason)};
    const timer=setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve()},ms);
    signal.addEventListener('abort',cancel,{once:true});
  });
}
async function queueAI(action,payload,controller,status){
  const ticket={id:crypto.randomUUID(),client:queueClient};
  const signal=controller.signal;
  const {task,start,size}=payload;
  const item=task==='shots'?'第 '+(start+1)+(size>1?'–'+(start+size):'')+' 镜':task==='ideas'?'创意':task==='script'?'剧本':'需求单';
  const title=el('strong','','正在提交'+item);
  const detail=el('small','','请保持页面打开，轮到您时会自动生成。');
  const cancel=button('取消',()=>{controller.abort();status.textContent='已取消生成，填写内容已保留。'});
  cancel.setAttribute('aria-label','取消本次生成');
  const view=el('div','queueCard',director('ai'),el('div','queueInfo',title,detail),cancel);
  view.setAttribute('role','status');view.setAttribute('aria-live','polite');
  status.textContent='';status.before(view);
  if(view.getBoundingClientRect().bottom>innerHeight)view.scrollIntoView({block:'center'});
  const abandon=()=>{void fetch(apiRoot+'/queue',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({ticket,cancel:true}),keepalive:true}).catch(()=>{})};
  signal.addEventListener('abort',abandon,{once:true});
  let phase=action,failures=0;
  try{
    for(;;){
      signal.throwIfAborted();
      const timeout=new AbortController();
      const stop=()=>timeout.abort();
      signal.addEventListener('abort',stop,{once:true});
      const timer=setTimeout(stop,12000);
      let response,data;
      try{
        response=await fetch(apiRoot+'/'+phase,{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify(phase==='queue'?{ticket}:{...payload,ticket}),signal:timeout.signal});
        if([502,504,520,522,524].includes(response.status))throw Error();
        data=await response.json();
        failures=0;
      }catch{
        signal.throwIfAborted();
        if(++failures>4){
          abandon();
          throw Error('连接中断，未能取回结果。请检查网络或试用链接后重试，原稿已保留。');
        }
        title.textContent='连接中断，正在自动重连';
        detail.textContent='第 '+failures+' 次重试，不用重复提交。';
        await queuePause(failures*1000,signal);
        continue;
      }finally{
        clearTimeout(timer);signal.removeEventListener('abort',stop);
      }
      signal.throwIfAborted();
      if(!response.ok)throw Error(data.error||'生成失败，原稿已保留。');
      if(response.status!==202)return data;
      const running=data.phase==='running';
      const seconds=data.waitSeconds;
      const wait=seconds>=90?'约 '+Math.ceil(seconds/60)+' 分钟':'约 '+seconds+' 秒';
      view.dataset.phase=data.phase;
      title.textContent=running?(data.attempt>1?'正在自动重试 · ':'AI 正在生成')+item:
        data.ahead?'前面还有 '+data.ahead+' 个任务':'马上轮到您了';
      detail.textContent=running?'请保持页面打开，完成后会自动显示。':
        (data.ahead?'预计等待'+wait+'。':'')+'轮到您时自动生成'+item+'。';
      phase='queue';
      await queuePause(1100,signal);
    }
  }finally{
    signal.removeEventListener('abort',abandon);
    view.remove();
  }
}
window.addEventListener('pagehide',()=>request?.abort());

async function casePicker(host){
  host.textContent='正在打开案例库…';
  try{
    const res=await fetch(apiRoot+'/cases');
    if(!res.ok)throw Error();
    const list=(await res.json()).filter(r=>r.visible!==false);
    if(!host.isConnected)return;
    host.replaceChildren();
    if(!list.length)host.append(el('p','hint','还没有展示中的案例。可以先填写需求。'));
    state.refs??=[];
    for(const r of list){
      const card=el('article','reference',el('h3','',r.title),el('p','',r.description));
      const media=el('div','actions');
      if(r.clip){
        const player=el('video');
        player.controls=true;player.playsInline=true;player.preload='metadata';
        if(r.poster)player.poster=apiRoot+'/cases/'+r.id+'.png';
        player.src=apiRoot+'/cases/'+r.id;
        player.onplay=()=>host.querySelectorAll('video').forEach(other=>{if(other!==player)other.pause()});
        player.onerror=()=>player.after(el('p','hint','暂时无法播放，请联系制作方。'));
        card.append(player);
      }
      const a=linkFor(r.url);
      if(a)media.append(a,button('复制链接',async e=>{
        const ctrl=e.currentTarget;
        try{await navigator.clipboard.writeText(r.url);ctrl.textContent='已复制'}
        catch{const field=el('textarea');field.value=r.url;media.after(field);field.select()}
      }));
      const selected=state.refs.find(x=>x.id===r.id);
      const tag=el('small','',selected?'已选此片':'点选想借鉴的部分');
      card.append(media,tag,chips(selected?.parts||[],parts=>{
        state.refs=state.refs.filter(x=>x.id!==r.id);
        if(parts.length)state.refs.push({id:r.id,title:r.title,url:r.url,clip:!!r.clip,description:r.description,parts});
        tag.textContent=parts.length?'已选此片':'点选想借鉴的部分';
      }));
      host.append(card);
    }
    for(const r of state.refs.filter(r=>!list.some(x=>x.id===r.id))){
      host.append(button('移除已下架案例 · '+r.title,()=>{
        state.refs=state.refs.filter(x=>x.id!==r.id);save();casePicker(host);
      }));
    }
  }catch{host.replaceChildren(button('案例加载失败，点此重试',()=>casePicker(host)))}
}
function sourcePage(){
  const mode=state.mode;
  stage.append(button('换一种方式',()=>go('home'),'backHome'));
  if(mode==='library'){
    heading('哪一段让您眼前一亮？','可以组合多条案例的优点。外部视频若打不开，可复制链接到抖音。');
    const grid=el('div','cases');stage.append(grid);casePicker(grid);
    field(stage,'caseNote','还有什么想借鉴的？（选填）','例如，喜欢第一条转场，结尾想要第二条的反转。',400);
  }
  if(mode==='own'){
    heading('给我们看看您的参考片','可以贴多条分享链接。手机里的视频直接发微信就好。');
    field(stage,'refUrl','参考链接或分享文字','粘贴抖音、视频号等分享内容',1800);
    stage.append(el('h3','','喜欢哪些地方？（多选）'),chips(state.parts||[],v=>state.parts=v));
    field(stage,'refNote','想保留或换掉什么？','例如，参考第 8 秒的转场，把人物换成小狗。请写下画面内容，AI 不会读取视频。',500);
  }
  if(mode==='ai'){
    heading('一起想三种有趣的拍法','填好需求后，AI 会给出三个不同的创意。选中一个，就能展开成剧本和分镜。');
    field(stage,'seed','想拍什么？（没有想法也可跳过）','例如，想拍一只小猫第一天上班，最后才让人知道是火锅店。',500);
  }
  if(mode==='team'){
    heading('把创意交给制作团队','告诉我们要推广什么、大概的时长和已有素材。最后把需求单发回微信，团队会再跟您确认创意。');
    field(stage,'delegate','想提前交代什么？（选填）','例如，门店开业，想要轻松一点，希望团队推荐故事和画风。',500);
  }
  stage.append(el('div','bottom',button('开始填写需求',()=>go('goal'),'primary')));
}
function planKey(){return JSON.stringify([factsFor(state).facts,creativeRows(state)])}
function activePlan(){return state.plan?.base===planKey()?state.plan:null}
function editable(host,label,value,update,max=800,rows=3){
  const t=el('textarea');t.value=value||'';t.maxLength=max;t.rows=rows;
  t.oninput=()=>{update(t.value);save()};
  host.append(el('label','field',label,t));
  return t;
}
function nextSteps(prev,next,label){
  const bar=el('div','bottom',button('上一步',()=>go(prev)));
  if(next!=='review')bar.append(button('直接核对',()=>go('review'),'link'));
  if(next)bar.append(button(label,()=>go(next),'primary'));
  stage.append(bar);
}
function aiButton(host,label,job){
  const status=el('p','status');status.setAttribute('role','status');
  const start=button(label,async()=>{
    if(request)return;
    const controller=new AbortController();
    request=controller;
    const inputs=Array.from(stage.querySelectorAll('textarea,input,button:not(.bottom button)')).filter(b=>!b.disabled);
    for(const b of inputs)b.disabled=true;
    status.textContent='正在用本地 AI 生成，请保持页面打开…';
    const ask=async(payload)=>{
      const {answers,notes}=trialAnswers();
      for(const key of ['writing','voice'])answers[key]=state.answers[key];
      notes.must=state.notes.must;
      if(state.mode==='own')notes.refNote=state.notes.refNote;
      if(state.mode==='library')notes.caseNote=state.notes.caseNote;
      if(state.mode==='ai')notes.seed=state.notes.seed;
      const refs=state.mode==='library'?state.refs?.map(({title,description,parts})=>({title,description,parts})):undefined;
      const result=await queueAI('creative',{mode:state.mode,answers,notes,refs,
        parts:state.mode==='own'?state.parts:undefined,...payload},controller,status);
      if(!result.draft)throw Error('未收到创意内容，请重试。');
      if(controller.signal.aborted)throw Error();
      return result.draft;
    };
    try{
      await job(ask,status);
      if(!controller.signal.aborted){save();draw()}
    }catch(e){if(!controller.signal.aborted)status.textContent=e.message}
    finally{if(request===controller)request=null;for(const b of inputs)b.disabled=false}
  },'primary');
  start.prepend(icon('spark'));host.append(start,status);
}
function reusePlan(){
  state.plan.base=planKey();
  state.plan.confirmed=false;
  save();draw();
}
function ideaPage(){
  heading('选一个想拍的故事','看看三种开头和结尾，选中一个再写完整剧本。也可以直接写自己的创意。');
  const p=activePlan();
  if(!p&&state.plan?.idea){
    stage.append(el('p','hint','您改过需求或参考片。旧方案不会自动放进新单子。'),
      button('沿用旧稿，重新核对',reusePlan));
  }
  if(!factsFor(state).facts&&creativeRows(state).length<=1){
    stage.append(el('p','hint','请先告诉我们要拍什么。'),button('填写宣传目的',()=>go('goal')));
  }else{
    if(p?.ideas?.length)field(stage,'ideaChange','想换个方向？','例如，多一点幽默感，少一点旁白',400);
    aiButton(stage,p?.ideas?.length?'再换三个创意':'AI 推荐三个创意',async ask=>{
      const ideas=await ask({task:'ideas',avoid:p?.ideas?.map(i=>i.title).join('、').slice(0,500),change:state.notes.ideaChange});
      state.plan={...p,base:planKey(),ideas};delete state.notes.ideaChange;
    });
  }
  function select(idea){
    if(JSON.stringify(p?.idea)!==JSON.stringify(idea)){
      if(p?.script&&!confirm('改选会替换当前剧本和分镜，继续吗？'))return;
      state.plan={base:planKey(),ideas:p?.ideas,idea:{...idea}};
    }
    go('scriptPage');
  }
  if(p?.idea)stage.append(button('继续编辑《'+p.idea.title+'》',()=>go('scriptPage'),'resume'));
  for(const idea of p?.ideas||[]){
    stage.append(el('article','reference',el('h3','',idea.title),el('p','',idea.story),button('选这个创意',()=>select(idea))));
  }
  field(stage,'ownIdea','自己写一个创意（选填）','已有故事或文案，可以在这里粘贴。',800);
  stage.append(button('使用我的创意',()=>{
    if(state.notes.ownIdea?.trim())select({title:'我的创意',story:state.notes.ownIdea.trim()});
    else Array.from(stage.querySelectorAll('textarea')).at(-1).focus();
  }));
  nextSteps('more');
}
function scriptPage(){
  heading('把故事写完整','AI 草稿可直接改，也可以写一句修改意见让 AI 重写。请核对商品、人物和实拍要求。');
  const p=activePlan();
  if(!p?.idea){stage.append(button('先选一个创意',()=>go('ideas'),'primary'));return}
  stage.append(el('div','special',el('strong','',p.idea.title),el('p','',p.idea.story)));
  if(p.script){
    for(const [key,label] of Object.entries(scriptLabels)){
      editable(stage,label,p.script[key],v=>{p.script[key]=v;p.confirmed=false});
    }
    field(stage,'scriptChange','希望 AI 怎么改？（选填）','例如，开头保持不变，结尾换成老板出镜。',400);
  }
  aiButton(stage,p.script?'重新生成剧本':'AI 生成完整剧本',async ask=>{
    const script=await ask({task:'script',idea:p.idea,previous:p.script,change:state.notes.scriptChange});
    p.script=script;p.confirmed=false;delete state.notes.scriptChange;
  });
  if(!p.script)stage.append(button('自己填写剧本',()=>{p.script={};save();draw()}));
  nextSteps('ideas',p.script?'board':null,'设计文字分镜');
}
function boardPage(){
  const p=activePlan();
  heading('按时间看看每个镜头','可以直接改画面、运镜和声音。只想改一镜，也可以单独让 AI 重写。');
  if(!p?.script||!Object.values(p.script).some(v=>v.trim())){
    stage.append(button('先完成剧本',()=>go('scriptPage'),'primary'));return;
  }
  const suggested=timing(state);
  const base=JSON.stringify(p.script);
  const valid=p.shots?.length&&p.shotBase===base;
  const settings=el('div','timing');
  function numberField(label,value,max){
    const node=el('input');node.type='number';node.min=1;node.max=max;node.value=value;
    settings.append(el('label','field',label,node));return node;
  }
  const duration=numberField('总时长（秒）',valid?p.seconds:suggested.seconds,600);
  const amount=numberField('镜头数',valid?p.shots.length:suggested.count,60);
  stage.append(settings);
  const hint=el('p','hint');
  function advice(){
    const avg=duration.value/amount.value;
    hint.textContent=(suggested.estimated?'未指定时长，以下为试排。':'')+
      (suggested.specified?'原要求为「'+state.notes.shots+'」。':'')+
      (isFinite(avg)?'平均每镜 '+Number(avg.toFixed(1))+' 秒。':'')+(avg>4?'建议增加镜头，或在镜内安排动作变化。':'')+
      (valid&&(Number(duration.value)!==p.seconds||Number(amount.value)!==p.shots.length)?'重新生成后新时长和数量才会生效。':'');
  }
  duration.oninput=amount.oninput=advice;advice();stage.append(hint);
  if(p.shots?.length&&!valid)stage.append(el('p','hint','剧本已修改，请重新生成分镜。原分镜不会进入制作单。'));
  const shotRequest=(start,size,seconds,count)=>({task:'shots',idea:p.idea,script:p.script,start,size,seconds,count});
  aiButton(stage,valid?'重新生成全部分镜':'AI 生成文字分镜',async(ask,status)=>{
    const seconds=Number(duration.value),count=Number(amount.value);
    if(!Number.isInteger(count)||!Number.isInteger(seconds)||seconds<1||seconds>600||count<1||count>60||seconds*10<count)throw Error('请填写 1 到 600 秒、1 到 60 个镜头，每镜至少 0.1 秒。');
    const shots=[];
    for(let start=0;start<count;start+=10){
      const size=Math.min(10,count-start);
      status.textContent='正在设计第 '+(start+1)+' 到 '+(start+size)+' 镜，共 '+count+' 镜…';
      const batch=await ask({...shotRequest(start,size,seconds,count),context:shots.at(-1)?.visual});
      shots.push(...batch);
    }
    Object.assign(p,{shots,seconds,shotBase:base,confirmed:false});
  });
  if(valid){
    const times=shotTimes(p.seconds,p.shots.length);
    p.shots.forEach((shot,i)=>{
      const box=el('details','preview shot',el('summary','','第 '+(i+1)+' 镜　'+times[i]+'　'+shot.visual));
      box.open=i===0||p.editing===i;
      for(const [key,label] of Object.entries(shotLabels)){
        editable(box,label,shot[key],v=>{
          shot[key]=v;p.confirmed=false;
          box.querySelector('summary').textContent='第 '+(i+1)+' 镜　'+times[i]+'　'+shot.visual;
        },800,2);
      }
      const change=editable(box,'这一镜想怎么改？','',()=>{},320,1);
      aiButton(box,'只重写这一镜',async ask=>{
        const [item]=await ask({...shotRequest(i,1,p.seconds,p.shots.length),change:change.value,
          context:('前镜 '+(p.shots[i-1]?.visual||'无')+'。本镜 '+shot.visual+'。后镜 '+(p.shots[i+1]?.visual||'无')).slice(0,850)});
        p.shots[i]=item;p.confirmed=false;p.editing=i;
      });
      stage.append(box);
    });
    stage.append(el('p','hint','请检查剧情、字幕和商品露出。确认后仍可返回修改。'));
    stage.append(el('div','bottom',button('修改剧本',()=>go('scriptPage')),button('确认创意与分镜',()=>{p.confirmed=true;go('review')},'primary')));
  }else nextSteps('scriptPage','review','跳过分镜，去核对');
}
history.replaceState({step:'home',session},'');
window.addEventListener('popstate',event=>{
  if(event.state?.session!==session){
    history.replaceState({step:state.page,session},'');
    return;
  }
  const id=event.state?.step;
  go(state.mode&&(id==='result'||pages.some(q=>q.id===id))?id:'home',true);
});
window.addEventListener('storage',e=>{
  if(myShelf.open&&(!e.key||e.key.startsWith(storageKey+'.orders.')))showOrders();
});
draw();
