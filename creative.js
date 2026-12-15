export const routes={
  library:['从优秀案例中挑选','看参考片，选出喜欢的部分','精选案例'],
  own:['我有自己的参考视频','贴链接，告诉我们想借鉴哪里','我的参考'],
  ai:['让 AI 帮我推荐创意','说说产品，看看三种拍法','AI 创意'],
  team:['请制作团队推荐创意','只填关键信息，创意交给我们','团队推荐']
};
export const aspects=['整体创意','开头','转场','画面风格','商品植入','结尾反转'];
export const scriptLabels={opening:'开场画面与第一句字幕',middle:'故事发展与动作衔接',closing:'结尾与商品呈现',lines:'台词、字幕与声音'};
export const shotLabels={visual:'画面与动作',camera:'景别、运镜与转场',sound:'声音与字幕'};

export function creativeRows(s){
  const mode=s.mode;
  if(!Object.hasOwn(routes,mode))return [];
  const rows=[['创意方式',routes[mode][0],'source']];
  const note=(key,label)=>{if(s.notes[key]?.trim())rows.push([label,s.notes[key].trim(),'source'])};
  if(mode==='library'){
    for(const ref of s.refs||[]){
      rows.push(['参考案例',[ref.title,ref.url,ref.clip&&'〔案例 '+ref.id+'〕',ref.parts.join('、'),ref.description].filter(Boolean).join(' ｜ '),'source']);
    }
    note('caseNote','参考补充');
  }else if(mode==='own'){
    note('refUrl','自带参考');
    if(s.parts?.length)rows.push(['借鉴部分',s.parts.join('、'),'source']);
    note('refNote','参考说明');
  }else if(mode==='ai')note('seed','创意想法');
  else note('delegate','团队策划要求');
  return rows;
}

export function timing(s){
  const length=s.answers.length?.[0];
  const custom=s.notes.length?.trim().match(/^(\d+(?:\.\d+)?)\s*(分(?:钟)?|秒|s)?$/i);
  const seconds=[15,30,60][length]||(length===3&&custom?Math.round(Number(custom[1])*(custom[2]?.startsWith('分')?60:1)):0);
  const counts=s.answers.shots?.includes(1)?s.notes.shots?.match(/(\d+)\s*(?:个)?(?:分镜头?|镜头|镜)/):null;
  const duration=seconds||30;
  const count=Number(counts?.[1])||Math.ceil(duration/([2.5,3,4,3][s.answers.pace?.[0]]||3));
  return {seconds:duration,count,estimated:!seconds,specified:!!counts};
}

export function shotTimes(seconds,count){
  const offset=i=>Math.round(seconds*10*i/count)/10;
  return Array.from({length:count},(_,i)=>offset(i)+'–'+offset(i+1)+' 秒');
}

function shotRows(p,estimated){
  const times=shotTimes(p.seconds,p.shots.length);
  const rows=[['分镜安排',p.seconds+' 秒，共 '+times.length+' 镜。'+(estimated?'时长暂拟，待确认。':''),'board']];
  p.shots.forEach((shot,i)=>rows.push(['镜头 '+(i+1)+' · '+times[i],Object.entries(shotLabels).map(([k,name])=>name+'／'+(shot[k]||'待补充')).join('\n'),'board']));
  return rows;
}

export function planRows(s,facts){
  const p=s.plan;
  if(!p||s.mode==='team'||p.base!==facts||!p.idea)return [];
  const rows=[['创意状态',p.confirmed?'甲方已核对所列创意内容':'草稿，待甲方确认','ideas'],['选定创意',p.idea.title+' ｜ '+p.idea.story,'ideas']];
  if(p.script){
    for(const [key,title] of Object.entries(scriptLabels))rows.push([title,p.script[key]||'待补充','scriptPage']);
  }
  if(p.shots?.length && p.shotBase===JSON.stringify(p.script)){
    rows.push(...shotRows(p,timing(s).estimated));
  }
  return rows;
}
// Older drafts saved the original answers in the plan key, not as a separate text file.
export function previousPlanText(s){
  const p=s.plan;
  if(!p?.idea)return '';
  let facts='',refs=[];
  try{
    const base=JSON.parse(p.base);
    if(typeof base?.[0]==='string')facts=base[0];
    if(Array.isArray(base?.[1]))refs=base[1].filter(Array.isArray);
  }catch{}
  const format=rows=>rows.map(([name,value])=>'【'+name+'】'+value).join('\n');
  const blocks=[facts,format(refs)];
  if(facts&&s.generatedFor===facts&&s.summary)blocks.push(s.summary);
  const rows=planRows({...s,mode:'ai'},p.base);
  blocks.push(format(rows.filter(r=>r[2]!=='board')));
  if(p.shots?.length){
    if(p.shotBase!==JSON.stringify(p.script))blocks.push('下列分镜对应修改剧本之前的版本。');
    blocks.push(format(shotRows(p,false)));
  }
  return blocks.filter(Boolean).join('\n\n');
}
