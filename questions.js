import {creativeRows,planRows,timing} from './creative.js';
export const help='请你们推荐';
export const choices=[
  {id:'goal',name:'宣传目的',q:'这次最想通过视频做什么？',tip:'选最重要的一件事。',opts:['推出新品','宣传优惠活动','吸引顾客到店','介绍产品或服务','让更多人记住品牌','其他目的'],notes:['让大家知道新出了什么','介绍打折、套餐或限时活动','让附近的人愿意来一趟','讲清楚有什么好、怎么用','让大家记住店名或品牌特点','用自己的话补充'],extra:['新品叫什么？有什么特别的？','优惠内容、价格和活动日期是什么？','想推广哪家店？在哪个城市或商圈？','想介绍什么？最值得说的一点是什么？','品牌叫什么？希望大家记住哪一点？','最想达到什么效果？'],hint:['例如，新出的鲜椒牛肉，现点现拌','例如，双人套餐的价格和使用日期','例如，成都示例火锅店，具体分店待定','例如，洗车服务，重点介绍内饰清洁','例如，示例火锅店，记住朋友聚餐的氛围','简单写一句就行']},
  {id:'character',name:'出镜形象',q:'您想让谁出现在视频里？',tip:'可以多选。比如让老板的 AI 形象和一只小猫一起出镜。',multi:true,opts:['老板本人的 AI 形象','店员或顾客','小猫','小狗','品牌吉祥物','其他人物或动物','不需要角色，只拍商品或场景',help],exclusive:[6,7],detail:[5,'想让谁出镜？','例如，一只会说四川话的熊猫']},
  {id:'focus',name:'商品展示方式',q:'您希望商品在画面里有多突出？',tip:'以火锅店为例，看看哪种拍法最接近您的想法。',opts:['商品是主角','商品只作为小细节','先藏在细节里，最后重点展示',help],notes:['镜头对准火锅，拍清翻滚的红汤和刚烫好的牛肉。','镜头跟着小猫走，只在它的围裙上出现火锅图案。','先看到小猫围裙上的图案，最后再给一锅热腾腾的火锅一个特写。','由制作组根据宣传目的和题材来安排。']},
  {id:'type',name:'内容题材',q:'您更想看哪种视频？',tip:'选一个最接近您想法的。',opts:['故事有反转','场景突然变换','轻松搞笑','生活里有共鸣','真人讲解或体验','直接看产品细节','教大家一个方法',help],notes:['先让人好奇，最后才揭晓答案','同一个人或东西，突然换到另一个地方','看人物反应或有趣的小插曲','让人觉得“这事我也遇到过”','有人边用边说，像朋友分享','看外观、制作过程或使用效果','看完学会一招，愿意留着再看','根据宣传目的来选']},
  {id:'when',name:'商品出现时间',q:'什么时候让观众看到商品或店铺的线索？',tip:'衣服上的商品图案、店名或招牌也算线索。',opts:['开头就出现','从头到尾都能看到','先讲一小段，中间再出现','到结尾才出现',help]},
  {id:'look',name:'画面风格',q:'哪一张最接近您想要的感觉？',tip:'点图选择画风。火锅只是对比示例，成片会换成您的商品。',opts:['真实随拍','电影光影','精致产品片','手绘漫画','奇幻大片','跟我发的参考视频相似',help,'黏土动画'],detail:[5,'参考链接和喜欢的地方','例如，只想学转场，人物和场景可以换']},
  {id:'ending',name:'结尾画面',q:'最后想让观众看到什么？',tip:'用实拍需要有照片或视频，稍后可以通过微信补发。',opts:['真实门店或现场','真实产品或使用效果','用 AI 做像实拍一样的画面','先是 AI 场景，再接真实画面','用故事结尾，带出品牌或产品','突出活动价格和日期',help]},
  {id:'length',name:'视频时长',q:'您希望视频大约多长？',tip:'拿不准时可以交给制作组。',opts:['15 秒左右','30 秒左右','1 分钟左右','我有指定时长',help],notes:['突出一个重点','讲一个小故事或演示一次','适合讲清更多细节','填写秒数','根据内容安排'],detail:[3,'希望做多少秒？','例如，25 秒']},
  {id:'pace',name:'剪辑节奏',q:'看起来快一点，还是慢一点？',tip:'选您喜欢的观看感受。',opts:['快一点','自然舒服','慢一点','开头紧张，后面慢下来',help],notes:['画面变化多，干脆利落','跟着人物说话和动作走','留时间看清细节和人物表情','先抓住注意力，再看清产品','由制作组安排']},
  {id:'where',name:'播放平台',q:'这条视频主要放在哪里？',tip:'选择最主要的一个地方，画面尺寸可以由制作组安排。',opts:['抖音','微信视频号','小红书','朋友圈或微信群','门店屏幕','其他平台','还没决定'],detail:[5,'主要放在哪里？','例如，商场电梯屏']},
  {id:'assets',name:'已有资料',q:'手头已经有些什么？',tip:'可以多选。文件之后通过微信发给我们。',multi:true,opts:['产品照片或视频','门店照片或视频','人物照片或视频','品牌标志或包装图','写好的文案或剧本','喜欢的参考视频','价格表或活动海报','暂时没有素材'],exclusive:7}
 ];
export const extras=[
  {id:'writing',q:'文案和故事怎么准备？',opts:['我有现成稿，按稿制作','我有想法，请帮我完善','请你们来写',help]},
  {id:'voice',q:'希望听到什么声音？',opts:['人物说话','画外有人解说','音乐和现场声音','全程静音',help]},
  {id:'format',q:'屏幕或画面有指定形状吗？',opts:['竖着看','横着看','正方形','根据平台决定']},
  {id:'shots',q:'镜头数量和每个画面的时间有要求吗？',opts:['由制作组安排','我有明确要求'],detail:[1,'写下您确定的部分','例如，约 8 个镜头，每个 2–4 秒']}
 ];
export const spot={id:'spot',q:'想把商品特点放在哪里？',opts:['角色的衣服或配饰','道具或包装','背景或招牌',help]};

export const styles = [
  [0,'左上','自然光，像朋友随手记录','保留现场环境和自然光色，跟随真实动作取景，避免刻意摆拍。'],
  [1,'右上','明暗对比强，突出氛围','用明暗层次、轮廓光和背景虚化突出主体，前后镜头保持光线方向一致。'],
  [2,'左中','背景干净，细节清晰','用简洁背景和干净的侧光表现质感，控制反光，保留主体的真实颜色。'],
  [3,'右中','鲜明线条，色块有冲击力','用手绘轮廓和大色块表现动作，前后镜头统一线条粗细、造型和配色。'],
  [4,'左下','超现实场景，夸张尺度','用尺度反差和空间变化营造奇观，确保主体轮廓清楚、运动方向连贯。'],
  [7,'右下','圆润立体，像手作玩偶','保留手作纹理、圆润造型和微缩布景感，统一角色比例和逐帧动作节奏。']
];

export const sample = {
  answers: {goal:[0], character:[2], focus:[2], type:[0], when:[0], look:[3], ending:[3],
    length:[1], pace:[0], where:[0], assets:[0,1,3], writing:[2], voice:[2], format:[0], spot:[0], shots:[1]},
  notes: {client:'成都示例火锅店',goal0:'介绍新品鲜椒牛肉，突出鲜椒香和现点现拌。',shots:'约 10 个镜头，每个 2 至 4 秒',
    story:'希望观众先对小猫的举动感到好奇，最后才发现它和新品的关系。',ending:'实拍鲜椒牛肉现点现拌的过程和成品。',styleNote:'喜欢漫画的动作线，围裙的红色要保持一致。',
    pattern:'小猫的红围裙上印着鸳鸯锅图案', must:'开头不说店名，不出现价格，结尾用实拍菜品。'}
};

export function toggle(answers, q, option) {
  const current = answers[q.id] || [];
  const exclusive = [q.exclusive ?? q.opts.indexOf(help)].flat();
  if (q.multi && current.includes(option)) answers[q.id] = current.filter(i => i !== option);
  else if (q.multi && !exclusive.includes(option)) answers[q.id] = current.filter(i => !exclusive.includes(i)).concat(option);
  else answers[q.id] = [option];
  if (answers.character?.includes(6) && answers.spot?.includes(0)) delete answers.spot;
}

export function factsFor({answers, notes,mode,refs}) {
  const haveRef=mode==='own'&&notes.refUrl?.trim()||mode==='library'&&refs?.length;
  const has = (key, n) => answers[key]?.includes(n);
  const note = key => notes[key]?.trim() || '';
  const rows = [];
  const pending = [];
  if(note('client'))rows.push(['甲方公司／联系人',note('client'),'client']);
  const names = {writing:'文案和故事', voice:'声音', format:'画幅', shots:'镜头要求'};
  for (const q of [...choices, ...extras]) {
    const a = answers[q.id] || [];
    if (!a.length) continue;
    let value = a.map(i => q.opts[i]).join('、');
    if (q.id === 'goal') {
      const detail = note('goal' + a[0]);
      if (detail) value += '。' + detail;
      else pending.push(q.extra[a[0]]);
    }
    if (q.detail && a.includes(q.detail[0])&&!(q.id==='look'&&haveRef)) {
      if (note(q.id)) value += '。' + note(q.id);
      else pending.push(q.detail[1]);
    }
    if (q.id === 'focus') {
      if (a[0] === 0) value += '，直接展示商品特点';
      if (a[0] === 1) value += '，不给商品单独的特写';
      if ([1,2].includes(a[0])) {
        const place = answers.spot?.[0];
        if (place !== undefined) value += place === 3 ? '。细节位置由制作组推荐' : '。细节放在' + spot.opts[place] + '上';
        if (note('pattern')) value += '。' + note('pattern');
      }
    }
    if (q.id === 'assets' && a.includes(5) && !has('look',5) && !haveRef && note('look')) value += '。参考要求为' + note('look');
    if(q.id==='type' && note('story'))value+='。'+note('story');
    if(q.id==='ending' && note('ending'))value+='。'+note('ending');
    if(q.id==='look'){
      const style=styles.find(s=>s[0]===a[0]);
      if(style)value+='（风格参考图·'+style[1]+'）';
      if(note('styleNote'))value+='。'+note('styleNote');
    }
    const indirect = q.id === 'when' && (has('focus',1) || has('focus',2));
    rows.push([indirect ? '商品细节出现时间' : q.name || names[q.id], value, q.id]);
  }
  if (note('must')) rows.push(['特别要求',note('must'),'must']);
  if (note('due')) rows.push(['期望交期',note('due'),'due']);
  const missing = choices.filter(q => (mode!=='team'||['goal','length','assets'].includes(q.id))&&!answers[q.id]?.length).map(q => q.name);
  if (missing.length) pending.push(missing.join('、') + '尚未选择。');
  if (has('character',0) && !has('assets',2)) pending.push('请确认能否提供老板本人的形象参考照片或视频。');
  if (has('assets',7) && [0,1,3].some(i => has('ending',i))) pending.push('结尾需要实拍，请确认能否补充素材。');
  if (has('assets',7) && has('writing',0)) pending.push('请确认能否另发已有文案。');
  if (has('focus',1) && (has('type',5) || has('ending',1))) pending.push('商品只作点缀，是否还需要单独展示商品？');
  if (has('focus',2) && has('when',3)) pending.push('请确认结尾前能否出现商品图案。');
  if (has('character',6) && has('type',4))pending.push('已选不需要角色，同时又希望真人讲解。要改用画外解说，还是安排人物出镜？');
  if (has('ending',0) && !has('assets',1) && !has('assets',7))pending.push('门店实拍画面由谁提供？');
  if (has('ending',1) && !has('assets',0) && !has('assets',7))pending.push('请确认产品实拍画面能否提供，或是否需要补拍。');
  if (has('ending',3) && !note('ending'))pending.push('从 AI 场景切到实拍时，具体接哪段实拍素材？');
  if (has('writing',0) && !has('assets',4) && !has('assets',7))pending.push('请通过微信补充需要照用的文案或剧本。');
  if (!haveRef&&has('assets',5)&&!has('look',5)&&!note('look'))pending.push('请补充参考片链接和希望参考的部分。');
  if (mode!=='team'&&(!answers.format?.length||has('format',3)))pending.push('请在制作前确认画幅和尺寸。');
  const delegated=rows.filter(([,v])=>v.startsWith(help)).map(([name])=>name);
  if(delegated.length)pending.push(delegated.join('、')+'由制作组提出建议，等甲方确认。');
  const text = list => list.map(([k,v]) => '【'+k+'】'+v).join('\n');
  const concept = rows.filter(([,value,id]) => !['client','must','due','voice','writing','assets'].includes(id) && ![help,'还没决定','根据平台决定'].includes(value));
  return { rows, pending, facts:text(rows), prompt:text(concept) };
}

// Keep source answers intact. Suggestions are separate so editing AI text cannot remove a requirement.
export function summaryWarnings({answers}, text){
  const checks=[
    ['where','发布平台',/抖音|快手|微信|小红书|门店屏幕|视频号|朋友圈|哔哩哔哩/,[6]],
    ['format','画幅',/竖屏|横屏|竖版|横版|竖画幅|横画幅|正方形|\d+\s*[:：]\s*\d+/,[3]],
    ['length','视频时长',/\d+\s*(?:秒|分钟)/,[4]],
    ['shots','镜头数量',/\d+\s*(?:个|组|段)?(?:分)?镜头/,[0]]
  ];
  return checks.filter(([id,,pattern,unset])=>
    (!answers[id]?.length||unset.includes(answers[id][0]))&&pattern.test(text)
  ).map(([,name])=>name);
}

export function productionSections(state,summary=''){
  const {rows,pending,facts}=factsFor(state);
  const warnings=summaryWarnings(state,summary);
  if(warnings.length)pending.push('整理稿提到的'+warnings.join('、')+'未在选项中确认，请核对后再制作。');
  const first=id=>state.answers[id]?.[0];
  const has=(id,n)=>state.answers[id]?.includes(n);
  const [focus,when,ending,type,pace]=['focus','when','ending','type','pace'].map(first);
  const style=styles.find(s=>s[0]===first('look'));
  const sections=[];
  function group(title,ids,advice=[]){
    const items=rows.filter(([, ,id])=>ids.includes(id));
    const tips=advice.filter(Boolean);
    if(items.length||tips.length)sections.push({title,items,tips});
  }
  group('甲方公司／联系人',['client']);
  const creative=creativeRows(state);
  const key=JSON.stringify([facts,creative]);
  const plan=planRows(state,key);
  if(creative.length)sections.push({title:'创意与参考',items:creative,tips:[]});
  if(state.mode==='team')pending.push('请制作团队提出创意和剧本，交甲方确认后再制作。');
  if(state.mode==='own'&&!state.notes.refUrl?.trim())pending.push('请在微信补发参考视频。');
  if(state.mode==='library'&&!state.refs?.length)pending.push('尚未选定参考案例。');
  if(state.plan?.idea&&state.mode!=='team'&&!plan.length)pending.push('需求已更新，旧创意未列入，请重新核对。');
  if(plan.length){
    const shots=plan.filter(r=>r[2]==='board');
    sections.push({title:'创意剧本',items:plan.filter(r=>r[2]!=='board'),tips:[]});
    if(shots.length){
      const target=timing(state);
      if(!target.estimated&&target.seconds!==state.plan.seconds)pending.push('分镜时长与所选时长不一致，请确认最终片长。');
      if(target.specified&&target.count!==state.plan.shots.length)pending.push('分镜数量与原要求不一致，请确认镜头数。');
      sections.push({title:'文字分镜',items:shots,tips:[]});
    }
    else if(state.plan.shots?.length)pending.push('剧本已变更，旧分镜未列入。');
    if(!state.plan.confirmed)pending.push('创意为草稿，需甲方确认后再制作。');
  }
  const opening=[
    '首画面先给出反常动作或结果，第一句字幕留下疑问。结尾要让人看懂开头的线索。',
    '开头突出能衔接两地的动作或物件，转场前后对齐位置、大小和运动方向。',
    '第一眼交代有趣的反差，字幕配合动作，在笑点出现前不要提前解释。',
    '用熟悉的生活细节开场，让第一句字幕说出具体处境。',
    '先展示体验或要解决的问题，再配合讲解展示过程。',
    '从最能说明卖点的细节开始，给观众看清前后变化的时间。',
    '先展示要解决的问题或方法的效果，再按步骤说明。'
  ][type];
  const exposureTiming=[
    '开场即可露出',
    '从头到尾保持',
    '前段不出现商品、店名或相关图案。中段首次露出',
    '结尾前不出现商品、店名或相关图案。最后才露出'
  ][when];
  const element=focus===0?'商品主体':focus===1||focus===2?'商品元素':'甲方指定的线索';
  const exposure=[
    '商品出现后，让主体和卖点清楚可见，角色动作服务于展示。',
    '只通过服饰、道具或环境中的指定细节带出商品。镜头跟随故事，不切商品特写。',
    '前段只用选定的细节埋线索。结尾从细节转到商品主体，让观众认出二者的联系。'
  ][focus];
  const close=[
    '保留能辨认门店或现场的真实画面，使用甲方确认的实拍素材。',
    '用实拍画面呈现商品状态或使用效果，不用生成画面代替。',
    '用 AI 生成写实效果，检查透视、光影和接触关系。',
    '选择与实拍素材构图、动作或颜色对应的 AI 画面做衔接，切换后核对主体是否一致。',
    '用剧情结果自然带出品牌或产品，避免插入与故事无关的硬切画面。',
    '价格、适用条件和日期逐字核对甲方资料，留足读完的时间，未确认不填数字。'
  ][ending];
  const clash=(focus===1&&(type===5||ending===1))||(focus===2&&when===3)||(has('character',6)&&type===4);
  const rhythm=[
    '按动作或节拍切换画面，优先删掉动作前后的空等。',
    '跟着说话停顿和动作完成点切镜头，保持连贯。',
    '留出看清表情、动作和细节的时间，避免机械快切。',
    '开头压缩停顿，进入后段后放慢，留出理解结尾的时间。'
  ][pace];
  group('视频内容',['goal','character','type','when','focus','ending'],[
    summary.trim()&&'AI 整理稿（以甲方原文为准）\n'+summary.trim()+'\n',
    !clash&&opening&&'开场画面与首句字幕｜'+opening,
    !clash&&exposureTiming&&'首次露出｜'+exposureTiming+element+(when===1?'可见。':'。'),
    !clash&&exposure&&'商品主次｜'+exposure,
    !clash&&close&&'收尾衔接｜'+close,
    clash&&'所选要求存在冲突，先核对下方待确认项，再安排相关画面。',
    has('character',0)&&'老板 AI 形象｜使用本人同意的参考资料，核对五官、发型、服装和跨镜头一致性。'
  ]);
  group('视频风格',['look','pace'],[
    style&&style[3]+' 示例图只参考画风，不把示例商品、人物或场景带进成片。',
    has('look',5)&&'只参考甲方点明的部分，其他元素按本单要求处理。',
    rhythm,
    first('pace')!==undefined&&pace!==4&&!has('shots',1)&&'普通画面尽量在 4 秒内有动作、景别或信息变化。人物情绪和必要阅读可适当延长。'
  ]);
  group('视频时长',['length','shots'],[has('shots',1)&&'核对镜头总时长，若与目标片长冲突，先确认取舍。']);
  group('视频文案',['writing','voice'],[
    ['沿用甲方定稿，改词前先确认。','根据甲方想法完善文字，保留原有卖点。','由制作组撰写文案，首句与所选题材和首画面一致。'][first('writing')],
    ['画面中说话的人物要与口型、发声时机对应。','解说随画面推进，提到的内容应能在对应镜头看见。','保留必要现场声，音乐不要盖过关键动作声。','关掉声音后，仍要能通过画面和字幕理解关键信息。'][first('voice')]
  ]);
  group('发布平台／画幅',['where','format'],[
    ['主角、关键动作和字幕在竖屏内完整可见，重要文字避开底部和右侧控件。','按横向构图安排主体，检查左右边缘裁切。','按正方形取景，保证主体和文字在画面内。'][first('format')]
  ]);
  group('已有素材',['assets'],[
    has('assets',7)?'暂无可用素材。涉及真人形象、实际门店和商品的部分，先确认来源。':
    first('assets')!==undefined&&'以上是甲方勾选的资料，请对照微信实际收件核对，缺项另行补齐。'
  ]);
  group('补充说明',['must','due'],pending.map(t=>'待确认｜'+t));
  return sections;
}

export function productionText(state,summary){
  return ['【视频制作需求单】',...productionSections(state,summary).map(({title,items,tips})=>{
    const lines=items.map(([name,v,id])=>id==='client'?v:'【'+name+'】'+v);
    const ai=tips.filter(t=>t.startsWith('AI 整理稿'));
    const guidance=tips.filter(t=>!ai.includes(t));
    if(ai.length)lines.unshift(...ai);
    if(guidance.length){
      if(title!=='补充说明')lines.push('〔制作建议，以甲方要求为准〕');
      lines.push(...guidance.map(t=>'· '+t));
    }
    return title+'：\n'+lines.join('\n');
  })].join('\n\n');
}
