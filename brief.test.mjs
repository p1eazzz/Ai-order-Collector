import {draftShelf,hasDraftContent} from './drafts.js';
import {creativeRows,shotTimes,timing} from './creative.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { factsFor, productionText, sample, styles, choices, summaryWarnings } from './questions.js';
import { organize } from './order.mjs';
import { summarize } from './brief-ai.mjs';
import { orderText } from './order.mjs';
import { offlineSheet } from './crew.js';
import { composeSummary } from './brief-ai.mjs';

test('详细版保留题材、画风和剪辑要求，不受模型只选前四项影响',()=>{
  const {prompt}=factsFor(sample);
  const draft=composeSummary(prompt,'1 2 3 4');
  for(const item of ['手绘漫画','快一点',sample.notes.story,sample.notes.styleNote,sample.notes.shots]){
    assert.ok(draft.includes(item),item);
  }
});
test('派单预览、打印和 TXT 默认保留全部分项建议及整理稿',()=>{
  const data=organize(productionText(sample,'测试完整说明'));
  const order={fields:data,assets:[]};
  const html=offlineSheet('测试',order,'','');
  const text=orderText('测试',order);
  assert.doesNotMatch(html,/<details[^>]*>/);
  for(const item of ['测试完整说明','首次露出','收尾衔接','手绘轮廓','音乐不要盖过','商品展示方式','商品细节出现时间','视频文案']){
    assert.ok(html.includes(item)&&text.includes(item),item);
  }
});

test('模型返回越界编号、说明文字或重复项时不引入新要求',()=>{
  const facts='【出镜形象】小狗\n【商品展示方式】领巾印有面包图案\n【视频时长】30 秒左右';
  const draft=composeSummary(facts,'1 1 896 抖音 15 秒 小狗微笑');
  assert.doesNotMatch(draft,/抖音|15 秒|微笑/);
  assert.equal(draft.match(/小狗/g).length,1);
  assert.match(draft,/领巾印有面包图案/);
  assert.match(draft,/30 秒左右/);
});
test('交付页面采用工作台最终字段，区分已列资料和实际附件，输入不能变成网页脚本',()=>{
  const fields=organize(productionText(sample,'参考稿'));
  fields.notes='【特别要求】请保留 <script> 字样';
  fields.duration='【视频时长】25 秒';
  const html=offlineSheet('示例',{fields,assets:[]},'','');
  assert.match(html,/25 秒/);
  assert.doesNotMatch(html,/30 秒|<script>/);
  assert.match(html,/&lt;script&gt;/);
  assert.match(html,/甲方列出的素材/);
  assert.match(html,/包内暂无甲方附件/);
  assert.match(html,/frame3/);
});

test('制作人员第一屏能看到规格、禁用项和交期，原始要求排在建议之前',()=>{
  const data=structuredClone(sample);
  data.notes.due='周五 17 点前';
  const fields=organize(productionText(data,'整理稿仅作参考'));
  const text=orderText('火锅店新品',{fields,assets:[]});
  assert.ok(text.slice(0,180).includes('抖音') && text.slice(0,180).includes('30 秒'));
  assert.ok(text.slice(0,260).includes(data.notes.must)&&text.slice(0,260).includes(data.notes.due));
  assert.ok(text.indexOf('小猫的红围裙')<text.indexOf('制作建议'));
});

test('实机生成小狗面包单时不补平台、画幅、时长、镜头或剧情',{
  skip:process.env.BRIEF_MODEL_TEST!=='1'
},async()=>{
  const {prompt}=factsFor({answers:{goal:[0],character:[3],focus:[1],spot:[0]},
    notes:{goal0:'新品奶油面包',pattern:'小狗领巾上的面包图案'}});
  const draft=await summarize(prompt);
  assert.doesNotMatch(draft,/抖音|小红书|微信|横屏|竖屏|分镜|秒|分钟|镜头|微笑|抬头|回头|节奏|结尾|贯穿全程/);
  for(const key of ['奶油面包','小狗','领巾','图案']) assert.ok(draft.includes(key));
});

test('六种风格的位置、原始要求、素材与交期可经微信导入',()=>{
  for (const [idx,position,,guide] of styles) {
    const s=structuredClone(sample);
    s.answers.look=[idx];
    s.notes.due='周五晚上六点前';
    const {rows,prompt}=factsFor(s);
    const text=productionText(s,'测试整理稿');
    for(const [,value] of rows)assert.ok(text.includes(value),value);
    const parsed=organize(text);
    assert.equal(parsed.contact,s.notes.client);
    assert.ok(parsed.style.includes('风格参考图·'+position));
    assert.ok(parsed.style.includes(guide));
    assert.ok(parsed.content.includes('测试整理稿'));
    assert.ok(parsed.content.includes(s.notes.ending));
    assert.ok(parsed.content.includes(s.notes.story));
    assert.ok(parsed.duration.includes(s.notes.shots));
    assert.ok(parsed.script.includes('音乐和现场声音'));
    assert.ok(parsed.notes.includes(s.notes.must)&&parsed.notes.includes(s.notes.due));
    assert.ok(parsed.materials.includes('品牌标志或包装图'));
    assert.ok(parsed.platform.includes('竖着看'));
    assert.ok(prompt.includes(s.notes.shots)&&!prompt.includes(s.notes.must));
  }
});
test('角色配饰和商品特写互斥，切换后无隐藏内容混入',()=>{
  const s=structuredClone(sample);
  s.answers.focus=[1];s.answers.ending=[1];
  assert.ok(factsFor(s).pending.some(t=>t.includes('商品只作点缀')));
  assert.ok(!productionText(s,'').includes('收尾衔接'));
  s.answers.focus=[0];s.answers.look=[5];s.notes.look='https://example.org/film 只参考转场';
  const result=productionText(s,'');
  assert.ok(!result.includes(s.notes.pattern)&&!result.includes('风格参考图·'));
  assert.ok(result.includes(s.notes.look));
});
test('未填写不产生商品、平台、画幅与时长承诺',()=>{
  const s={answers:{character:[3]},notes:{}};
  const text=productionText(s,'');
  assert.ok(!/火锅|抖音|竖屏|30 秒/.test(text));
  assert.ok(text.includes('待确认'));
  assert.equal(choices.length,11);
});
test('未勾选的具体规格在核对页和导出单中提示',()=>{
  const draft={answers:{length:[1]},notes:{}};
  const generated='抖音竖屏短片，30 秒，约 8-10 个镜头';
  assert.deepEqual(summaryWarnings(draft,generated),['发布平台','画幅','镜头数量']);
  assert.ok(productionText(draft,generated).includes('未在选项中确认'));
  assert.deepEqual(summaryWarnings(sample,generated),[]);
  assert.deepEqual(summaryWarnings(draft,'30 秒'),[]);
});

test('微信原文、制作单与离线 HTML 保留选中创意、参考链接及分镜，舍弃旧分镜',()=>{
  const s={...structuredClone(sample),mode:'own',parts:['转场','开头']};
  s.notes.refUrl='https://example.com/video?a=1&b=2';
  s.notes.refNote='只学第二次转场';
  const base=JSON.stringify([factsFor(s).facts,creativeRows(s)]);
  const script={opening:'开头试稿',middle:'故事推进',closing:'实拍结尾',lines:'开场白'};
  s.plan={base,idea:{title:'猫店长',story:'小猫的一天'},script,seconds:30,shotBase:JSON.stringify(script),
    shots:Array.from({length:10},(_,i)=>({visual:'动作'+i,camera:'推近',sound:'门铃'})),confirmed:true};
  const data=organize(productionText(s,'完整整理稿'));
  const html=offlineSheet('测试',{fields:data,assets:[]},'','');
  assert.match(data.reference,/只学第二次转场/);
  assert.match(html,/href="https:\/\/example.com\/video\?a=1&amp;b=2"/);
  assert.match(data.screenplay,/开头试稿/);
  assert.match(data.storyboard,/27–30 秒/);
  assert.ok(html.includes('动作9')&&html.includes('门铃'));
  script.closing='改成门店实拍';
  const changed=productionText(s,'');
  assert.ok(changed.includes('改成门店实拍')&&!changed.includes('动作9'));
  s.notes.refNote='换参考视频';
  assert.ok(!productionText(s,'').includes('猫店长'));
});

test('团队推荐不会混入已填过的自带链接和案例',()=>{
  const s={mode:'team',notes:{delegate:'围绕新品做',refUrl:'隐藏网址'},answers:{goal:[0]},refs:[{title:'隐藏案例'}]};
  const text=productionText(s,'');
  assert.match(text,/围绕新品做/);
  assert.doesNotMatch(text,/隐藏|出镜形象|文字分镜/);
});

test('试排总时长与指定数量相符，分段连续',()=>{
  assert.deepEqual(timing(sample),{seconds:30,count:10,estimated:false,specified:true});
  assert.deepEqual(shotTimes(10,3),['0–3.3 秒','3.3–6.7 秒','6.7–10 秒']);
});

function memoryStorage(){
  const items=new Map();
  return {
    get length(){return items.size},
    key:i=>Array.from(items.keys())[i],
    getItem:key=>items.get(key)??null,
    setItem:(key,value)=>items.set(key,value),
    removeItem:key=>items.delete(key)
  };
}
test('同一个浏览器可保存两单，改名或删除一单不影响另一单',()=>{
  const storage=memoryStorage(),library=draftShelf(storage,'test');
  const a=library.put(null,{answers:{},notes:{client:'甲店'},summary:'一号单'}).row;
  const b=library.put(null,{answers:{},notes:{client:'乙店'},refs:[{title:'另一条参考'}]}).row;
  const renamed=library.put(a,a.data,'三月新品').row;
  assert.equal(library.list().length,2);
  assert.equal(library.read(a.id).name,'三月新品');
  assert.equal(library.read(a.id).data.summary,'一号单');
  library.remove(renamed);
  assert.deepEqual(library.list(),[b]);
  assert.equal(draftShelf(storage,'other').list().length,0);
  assert.equal(hasDraftContent({mode:'ai',notes:{},answers:{}}),false);
});
test('迁移旧稿只执行一次，写入失败时保留原数据',()=>{
  const storage=memoryStorage(),library=draftShelf(storage,'test');
  storage.setItem('test',JSON.stringify(sample));
  const original=storage.setItem;
  storage.setItem=()=>{throw Error('quota')};
  assert.throws(()=>library.migrate(),/quota/);
  assert.equal(storage.getItem('test'),JSON.stringify(sample));
  storage.setItem=original;
  library.migrate();library.migrate();
  assert.equal(library.list().length,1);
  assert.deepEqual(library.list()[0].data,sample);
});
test('另一个窗口编辑同一单时保留两个版本',()=>{
  const library=draftShelf(memoryStorage(),'test');
  const first=library.put(null,sample).row;
  const next=library.put(first,sample,'新版').row;
  const copy=library.put(first,sample,'并行稿');
  assert.equal(copy.conflict,true);
  assert.equal(library.read(next.id).name,'新版');
  assert.equal(library.list().length,2);
});
