import {director} from './directors.js';
import {caseManager} from './library.js';
import { icon } from './studio.js';
import { orderText } from './order.mjs';
import { crewArticle } from './crew.js';
const app = document.querySelector('#app');
document.querySelector('[href="/brief"]').prepend(icon('write'));
const [, page, key] = location.pathname.split('/');
const role = page === 'manage' ? 'admin' : page;
const orderPath = '/api/' + role + '/' + (key || '');
let settings;

function h(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (typeof value === 'function') node.addEventListener(key, value);
    else node.setAttribute(key, value);
  }
  node.append(...children.filter(child => child != null));
  return node;
}

function section(title, ...children) {
  return h('section', { class: 'sheet' }, h('h2', {}, title), ...children);
}

function button(label, click, kind = 'secondary') {
  return h('button', { type: 'button', class: kind, click }, label);
}

function link(label, url, kind = '') {
  return h('a', { href: url, class: kind }, label);
}

function message() {
  return h('p', { class: 'message', role: 'status' });
}

function say(target, text, error = false) {
  target.classList.toggle('error', error);
  target.textContent = text;
}

function run(control, status, job, complete) {
  return async () => {
    control.disabled = true;
    say(status, '处理中…');
    try {
      const result = await job();
      say(status, typeof complete === 'function' ? complete(result) : complete);
    } catch (error) {
      say(status, error.message, true);
    } finally {
      control.disabled = false;
    }
  };
}

async function api(path, options = {}) {
  const res = await fetch(path, { cache: 'no-store', ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || '处理失败，请重试。'), { status: res.status });
  return data;
}

const json = (method, data) => ({
  method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
});

function field(label, node) {
  return h('label', { class: 'field' }, h('span', {}, label), node);
}

function textarea(value = '', rows = 3, placeholder = '') {
  const node = h('textarea', { rows, placeholder, maxlength: 30000 });
  node.value = value;
  return node;
}

function editor(values = {}) {
  const inputs = new Map();
  const grid = h('div', { class: 'fields' });
  for (const [name, label] of Object.entries(settings.fields)) {
    const long = ['script', 'content', 'materials', 'notes','reference','screenplay','storyboard'].includes(name);
    const input = textarea(values[name], long ? 3 : 1);
    inputs.set(name, input);
    const row = field(label, input);
    if (long) row.classList.add('full');
    grid.append(row);
  }
  return {
    grid,
    value: () => Object.fromEntries([...inputs].map(([key, input]) => [key, input.value])),
    fill(values) {
      let count = 0;
      for (const [key, input] of inputs) {
        if (!input.value.trim() && values[key]?.trim()) {
          input.value = values[key];
          count++;
        }
      }
      return count;
    },
  };
}

async function copy(text, status) {
  try {
    await navigator.clipboard.writeText(text);
    say(status, '已复制。');
  } catch {
    say(status, '请长按下方内容，选择复制。');
    const fallback = textarea(text, text.length > 150 ? 5 : 2);
    fallback.readOnly = true;
    fallback.setAttribute('aria-label', '可复制内容');
    status.append(fallback);
    fallback.focus();
    fallback.select();
  }
}

function title(name, description) {
  return h('div', { class: 'heading cover' }, h('h1', {}, name), description ? h('p', {}, description) : null, director(page==='cases'?'library':'own'));
}

function date(value) {
  return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

function assetRows(assets, list, selected = null) {
  list.replaceChildren();
  if (!assets.length) list.append(h('p', { class: 'muted' }, '暂无附件。'));
  for (const asset of assets) {
    const item = h('li', { class: 'asset' });
    if (selected) {
      const check = h('input', { type: 'checkbox', 'aria-label': '交给制作：' + asset.name });
      check.checked = selected.has(asset.id);
      check.addEventListener('change', () => check.checked ? selected.add(asset.id) : selected.delete(asset.id));
      item.append(check);
    }
    const size = asset.size < 1048576 ? Math.ceil(asset.size / 1024) + ' KB' : (asset.size / 1048576).toFixed(1) + ' MB';
    item.append(
      h('span', { class: 'asset-name' }, asset.name, h('small', {}, size)),
      link('下载', orderPath + '/assets/' + asset.id),
    );
    list.append(item);
  }
}

function assetPanel(assets, selected, onUpload) {
  const list = h('ul', { class: 'assets' });
  const status = message();
  const input = h('input', { type: 'file', multiple: '', 'aria-label': '选择图片、视频或文档' });
  assetRows(assets, list, selected);
  input.addEventListener('change', async () => {
    const pending = Array.from(input.files);
    if (!pending.length) return;
    input.disabled = true;
    onUpload(true);
    const failures = [];
    for (const [index, file] of pending.entries()) {
      say(status, '正在上传 ' + (index + 1) + '/' + pending.length + '：' + file.name);
      try {
        if (!file.size || file.size > settings.limit) throw new Error('文件必须小于或等于 200 MB，且包含内容。');
        const asset = await api(orderPath + '/assets?name=' + encodeURIComponent(file.name), { method: 'PUT', body: file });
        assets.push(asset);
        selected?.add(asset.id);
        assetRows(assets, list, selected);
      } catch (error) {
        failures.push(file.name + '：' + error.message);
      }
    }
    input.value = '';
    input.disabled = false;
    onUpload(false);
    say(status, failures.length ? '未上传：' + failures.join('；') : '素材已上传。', failures.length > 0);
  });
  const panel = section('素材附件',
    h('p', {}, '添加从微信保存的图片、视频或文档，勾选要打包的文件。单份限 200 MB。'),
    list, input, status);
  return { panel, disable: value => { input.disabled = value; } };
}

function queueMonitor(){
  const label=h('strong',{},'AI 任务队列');
  const running=h('span',{},'正在连接…');
  const waiting=h('span');
  const time=h('small');
  const panel=h('div',{class:'queueMonitor'},icon('spark'),label,running,waiting,time);
  async function refresh(){
    if(!panel.isConnected)return;
    try{
      const q=await api('/api/queue');
      const kind={ideas:'创意',script:'剧本',shots:'分镜',brief:'需求单'}[q.kind]||'';
      running.textContent=q.running?(q.retrying?'正在重试':'正在生成')+kind:'当前空闲';
      waiting.textContent='等待 '+q.waiting+' 个任务';
      time.textContent=q.seconds?'预计还需约 '+q.seconds+' 秒':'本机和微信试填共用';
      panel.classList.toggle('working',!!q.running);
    }catch{
      running.textContent='暂时无法获取队列状态';waiting.textContent='';time.textContent='';
    }
    setTimeout(refresh,2500);
  }
  setTimeout(refresh,0);
  return panel;
}

function dashboard(orders) {
  app.classList.add('dashboard');
  const status = message();
  const name = h('input', { required: '', maxlength: 100, placeholder: '如：春季新品推广视频' });
  const submit = h('button', { type: 'submit', class: 'primary' }, icon('plus'),'创建商单');
  const form = h('form', {}, field('商单名称', name), submit, status);
  const create = run(submit, status, async () => {
    const order = await api('/api/admin/orders', json('POST', { title: name.value }));
    location.assign('/manage/' + order.id);
  }, '商单已创建。');
  form.addEventListener('submit', event => { event.preventDefault(); create(); });
  const list = h('ul', { class: 'order-list' });
  for (const order of orders) {
    const state = order.released ? '已有制作包' : order.has_draft ? '草稿' : '待整理';
    list.append(h('li', {}, icon('file'),link(order.title, '/manage/' + order.id), h('span', { class: 'state '+(order.released?'ready':order.has_draft?'draft':'') }, state),icon('next')));
  }
  const jump=link('填写视频需求单', '/brief','primary');
  jump.append(icon('next'));
  const welcome=h('div',{class:'cover'},h('h1',{},'视频商单工作台'),
    h('p',{},'从甲方需求到制作交付，集中管理文案、参考片和素材。'),jump);
  welcome.append(director('team'));
  const start=section('新建商单', h('p',{class:'muted'},'已收到微信需求？创建商单后即可粘贴原文、添加素材。'),form);
  const empty=h('div',{class:'empty'},icon('folder'),h('strong',{},'还没有商单'),h('p',{},'创建后，商单和制作包会保存在这里。'));
  const history=section('已有商单',orders.length?list:empty);
  start.querySelector('h2').prepend(icon('write'));
  history.querySelector('h2').prepend(icon('folder'));
  history.querySelector('h2').append(h('span',{class:'total'},String(orders.length)));
  app.replaceChildren(welcome,queueMonitor(),h('div',{class:'columns'},start,history));
}

function manage(order) {
  const draft = editor(order.draft?.fields || {});
  const selected = new Set(order.draft?.assetIds || order.assets.map(asset => asset.id));
  const raw = textarea(order.draft?.raw, 5, '粘贴你从微信收到的需求。');
  raw.maxLength = 120000;
  const originalStatus = message();
  const useOriginal = button('归纳到空白字段', () => organize());
  const organize = run(useOriginal, originalStatus, async () => {
    const parsed = await api(orderPath + '/organize', json('POST', { raw: raw.value }));
    return draft.fill(parsed);
  }, count => count ? '已填入 ' + count + ' 项。请核对下方制作要求。' : '没有新内容可填入空白字段。');
  const received = h('dl', { class: 'received' });
  for (const [field, value] of Object.entries(order.source.fields || {})) {
    if (value) received.append(h('dt', {}, settings.fields[field]), h('dd', {}, value));
  }
  const sourcePanel = section('甲方微信需求',
    received.childElementCount ? received : null,
    order.source.raw ? h('details', {}, h('summary', {}, '查看甲方粘贴的原文'), h('p', { class: 'raw' }, order.source.raw)) : null,
    field('微信原文', raw),
    h('p', { class: 'muted' }, '制作包包含「微信原文.txt」。保留〔案例编号〕的已展示本地参考片也会随包交付，去掉编号即可排除。'),
    useOriginal, originalStatus);
  const status = message();
  const state = h('p', { class: 'status-line' });
  const exportPath = '/api' + order.workLink;
  const exports = h('div', { class: 'actions' }, link('打开上次制作单', order.workLink),
    link('下载上次 ZIP', exportPath + '/zip'), link('下载上次 TXT', exportPath + '/text'));
  const showExport = entry => {
    state.textContent = entry ? '上次生成：' + date(entry.at) : '';
    exports.hidden = !entry;
  };
  showExport(order.published);
  const save = button('保存草稿', () => saveDraft());
  const send = button('下载制作包 ZIP', () => publishDraft(), 'primary');
  const attachments = assetPanel(order.assets, selected, value => { save.disabled = send.disabled = value; });
  const change = action => async () => {
    save.disabled = send.disabled = true;
    attachments.disable(true);
    try {
      const saved = await api(orderPath + '/' + action, json('PUT', {
        version: order.draft_version, fields: draft.value(), raw: raw.value,
        assetIds: [...selected], assetCount: order.assets.length,
      }));
      order.draft_version = saved.draft_version;
      if (action === 'publish') {
        showExport(saved.published);
        location.assign(exportPath + '/zip');
      }
    } finally {
      save.disabled = send.disabled = false;
      attachments.disable(false);
    }
  };
  const saveDraft = run(save, status, change('draft'), '草稿已保存。');
  const publishDraft = run(send, status, change('publish'), '制作包已生成，可以把 ZIP 文件发到微信。');
  app.replaceChildren(link('返回商单列表', '/'), title(order.title),
    sourcePanel, section('制作要求', draft.grid), attachments.panel,
    h('div', { class: 'actions' }, save, send), status, state, exports);
}

function work(order) {
  const heading = title(order.title, '制作单预览');
  if (!order.published) {
    app.replaceChildren(heading, section('尚未生成制作包', link('返回商单列表', '/')));
    return;
  }
  const { fields, assets, at } = order.published;
  const sheet=h('div');
  sheet.innerHTML=crewArticle(order.title,fields,assets);
  const summary = Object.entries(settings.fields).map(([key, label]) => '【' + label + '】\n' + (fields[key] || '待确认'));
  const status = message();
  const notes = h('dl', { class: 'brief' });
  for (const [key, label] of Object.entries(settings.fields)) {
    notes.append(h('dt', {}, label), h('dd', {}, fields[key] || '待确认',
      fields[key] ? button('复制', () => copy(fields[key], status), 'compact') : null));
  }
  const list = h('ul', { class: 'assets' });
  assetRows(assets, list);
  app.replaceChildren(link('返回商单列表', '/'), h('div',{class:'actions crew-actions'},
    button('复制完整制作单',()=>copy(orderText(order.title,order.published),status),'primary'),
    button('打印制作单',()=>window.print()),h('small',{},'生成于 '+date(at))),status,sheet,
    h('details',{class:'sheet'},h('summary',{},'展开全部原始字段'),button('复制全部要求', () => copy(summary.join('\n\n'), status)), notes),
    section('素材附件', list,
      h('div', { class: 'actions' }, link('下载制作包 ZIP', orderPath + '/zip', 'primary'),
        link('下载制作单 TXT', orderPath + '/text', 'secondary'))));
}

async function open() {
  try {
    settings ??= await api('/api/settings');
    if(page==='cases')await caseManager({app,h,api,json,button,field,textarea,link,title,section});
    else if (role === 'work') work(await api(orderPath));
    else if (role === 'admin') manage(await api(orderPath));
    else dashboard(await api('/api/admin/orders'));
  } catch (error) {
    app.replaceChildren(title('暂时无法打开'), h('p', { role: 'alert' }, error.message),
      button('重新加载', () => location.reload()));
  }
}

open();
