import { crewSheet, assetEntry } from './order.mjs';

const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const picturePositions=['左上','右上','左中','右中','左下','右下'];

function linkText(value){
  return value.split(/(https?:\/\/[^\s，。！、）【】<>"]+)/ig).map((part,i)=>i%2?
    '<a href="'+escape(part)+'" target="_blank" rel="noopener noreferrer">'+escape(part)+'</a>':escape(part)).join('');
}
function detailBody(text){
  const divider='〔制作建议，以甲方要求为准〕';
  const [requirements,...tips]=text.split(divider);
  const body=requirements.split('\n').map(line=>{
    const m=line.match(/^【([^】]+)】(.*)$/);
    if(m)return '<div class="crew-row"><dt>'+escape(m[1])+'</dt><dd>'+linkText(m[2])+'</dd></div>';
    if(!line.trim())return '';
    return '<div class="crew-line">'+linkText(line)+'</div>';
  }).join('');
  const advice=tips.map(tip=>'<div class="crew-advice"><strong>制作建议 · 以甲方要求为准</strong>'+
    tip.trim().split('\n').map(t=>'<p>'+escape(t)+'</p>').join('')+'</div>').join('');
  return '<div class="crew-group">'+body+'</div>'+advice;
}

export function crewArticle(title,fields,assets=null,src='/style-guide.jpg'){
  const s=crewSheet(title,fields);
  const picture=picturePositions.findIndex(pos=>s.visual.includes('风格参考图·'+pos));
  const heading=t=>'<h3>'+escape(t)+'</h3>';
  const list=values=>'<ul>'+values.map(v=>'<li>'+escape(v)+'</li>').join('')+'</ul>';
  const frame=picture<0?'':'<figure><div class="crew-frame frame'+picture+'"><img src="'+escape(src)+'" alt="甲方选中的画风示例"></div><figcaption>只参考画风，商品以本单为准</figcaption></figure>';
  const meta=s.specs.map(([name,value])=>'<div><span>'+escape(name)+'</span><b>'+escape(value||'待确认')+'</b></div>').join('');
  const highlight=(name,value)=>value?'<div class="crew-callout"><b>'+name+'</b><div>'+value+'</div></div>':'';
  const client=s.company&&s.company!==s.title?'<small>'+escape(s.company)+'</small>':'';
  const sections=s.sections.map(({key,label,text})=>'<section>'+
    heading(key==='materials'?'已有素材 · 甲方列出的素材':label)+
    (key==='style'?frame:'')+detailBody(text)+'</section>').join('');
  const files=assets===null?'':'<section>'+heading('随包文件 · '+assets.length+' 份')+
    (assets.length?list(assets.map(assetEntry)):'<p>包内暂无甲方附件。请核对微信收件，另行补齐所需素材。</p>')+'</section>';
  return '<article class="crew">'+
    '<div class="crew-top"><span>视频制作单</span>'+client+'</div>'+
    '<h2>'+escape(s.title)+'</h2>'+
    (s.goal?'<p class="crew-goal">'+escape(s.goal)+'</p>':'')+
    '<div class="crew-spec">'+meta+'</div>'+
    highlight('特别要求',escape(s.limits))+
    highlight('开工前确认',s.pending.length?list(s.pending):'')+
    sections+files+'</article>';
}

export function offlineSheet(title,published,css,photo){
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
    '<title>'+escape(title)+' · 视频制作单</title><style>body{margin:0;padding:20px 10px;background:#f2f2f2}'+css+'</style></head><body>'+
    crewArticle(title,published.fields,published.assets,'data:image/jpeg;base64,'+photo)+'</body></html>';
}
