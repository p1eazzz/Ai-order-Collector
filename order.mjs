export const fields = {
  contact: '甲方公司／联系人',
  reference: '创意与参考',
  screenplay: '创意剧本',
  storyboard: '文字分镜',
  style: '视频风格',
  duration: '视频时长',
  script: '视频文案',
  content: '视频内容',
  platform: '发布平台／画幅',
  materials: '已有素材／网盘链接',
  notes: '补充说明',
};

const aliases = {
  '甲方公司/联系人': 'contact', 甲方公司: 'contact', 公司: 'contact', 联系人: 'contact',
  风格: 'style', 时长: 'duration', 文案: 'script', 内容: 'content',
  '发布平台/画幅': 'platform', 发布平台: 'platform', 平台: 'platform', 画幅: 'platform',
  已有素材: 'materials', 素材: 'materials', 网盘链接: 'materials',
  补充: 'notes', 备注: 'notes', 注: 'notes',
};
const labels = new Map([
  ...Object.entries(fields).map(([key, label]) => [label.normalize('NFKC'), key]),
  ...Object.entries(aliases),
]);

export function organize(raw) {
  const lines = {};
  let current = 'notes';
  for (const line of raw.split(/\r?\n/)) {
    // Normalize the label while preserving the original text and punctuation of its value.
    const [, heading, value] = line.match(/^([^:：]{1,40})[:：](.*)$/) ?? [];
    const label = heading?.normalize('NFKC').trim().replace(/^(?:[-•]\s*|\(?\d+\s*[.、)）]\s*)/, '')
      .replace(/\s+/g, '');
    const key = labels.get(label);
    if (key) current = key;
    else if (/^\s*(?:【视频制作需求单】|视频制作需求单)\s*$/.test(line)) continue;
    (lines[current] ??= []).push(key ? value.trim() : line);
  }
  return Object.fromEntries(Object.entries(lines).map(([key, value]) => [key, value.join('\n').trim()]));
}

export function safeFilename(name) {
  const base = name.split(/[/\\]/).pop().replace(/[<>:"|?*\u0000-\u001f\u007f]/g, '_').trim().replace(/[. ]+$/, '');
  return Array.from(base).slice(0, 120).join('') || '素材';
}

export function assetEntry(asset) {
  return `素材/${asset.id.slice(0, 8)}-${asset.name}`;
}

// Read the latest edited fields, including legacy orders entered directly in the workspace.
export function crewSheet(title, data) {
  const values=new Map(), pending=[];
  for(const [key,label] of Object.entries(fields)){
    let text=(data[key]||'').trim();
    if(!text)continue;
    if(key==='content' && text.startsWith('AI 整理稿')){
      const end=text.search(/\n\s*\n(?=【|〔制作建议)/);
      if(end>=0){
        text=text.slice(end).trim();
      }
    }
    const [source]=text.split('〔制作建议，以甲方要求为准〕');
    let item=label;
    for(const line of source.split(/\r?\n/)){
      if(!line.trim())continue;
      if(line.startsWith('· 待确认｜')){pending.push(line.slice('· 待确认｜'.length));continue}
      const match=line.match(/^【([^】]+)】(.*)$/);
      if(match)item=match[1];
      const value=match?match[2]:line;
      values.set(item,[values.get(item),value].filter(Boolean).join('\n'));
    }
  }
  const take=(...keys)=>keys.map(k=>{const v=values.get(k);values.delete(k);return v}).filter(Boolean).join(' · ');
  const company=take(fields.contact);
  const goal=take('宣传目的').replace(/^(推出新品|宣传优惠活动|吸引顾客到店|介绍产品或服务|让更多人记住品牌|其他目的)。/,'$1 · ');
  const specs=[
    ['平台',take('播放平台',fields.platform)],
    ['画幅',take('画幅').replace(/^竖着看$/,'竖屏').replace(/^横着看$/,'横屏')],
    ['时长',take('视频时长').replace(/^我有指定时长。/,'')],
    ['交期',take('期望交期')]
  ];
  const limits=take('特别要求',fields.notes);
  const visual=data.style||'';
  const sections=['content','reference','screenplay','storyboard','duration','style','script','platform','materials','notes']
    .filter(key=>data[key]?.trim())
    .map(key=>({key,label:fields[key],text:data[key].trim()}));
  return {title:title||company||'视频制作单',company,goal,specs,limits,pending,visual,sections};
}

export function crewText(sheet){
  const {title,company,goal,specs,limits,sections}=sheet;
  return [
    '视频制作单｜'+title,
    company&&company!==title&&'【甲方】'+company,
    specs.map(([k,v])=>k+' '+(v||'待确认')).join('　/　'),
    goal&&'【主任务】'+goal,
    limits&&'【特别要求】'+limits,
    ...sections.map(({label,text})=>'\n【'+label+'】\n'+text)
  ].filter(Boolean).join('\n');
}

export function orderText(title, published) {
  const files=published.assets.map(asset=>'- '+assetEntry(asset)).join('\n')||'暂无附件';
  return crewText(crewSheet(title,published.fields))+'\n\n【素材文件】\n'+files+'\n';
}
