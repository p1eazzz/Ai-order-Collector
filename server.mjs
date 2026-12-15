import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { createReadStream, createWriteStream, mkdirSync, readFileSync, statSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import yazl from 'yazl';
import { assetEntry, fields, orderText, organize, safeFilename } from './order.mjs';
import { summarize } from './brief-ai.mjs';
import { offlineSheet } from './crew.js';

import {caseLibrary} from './cases.mjs';
import {createDraft} from './creative-ai.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const data = resolve(process.env.DATA_DIR || join(root, '.data'));
const library=caseLibrary(data);
const files = join(data, 'files');
const host = '127.0.0.1';
const limit = 200 * 1024 * 1024;
const orderLimit = 2 * 1024 * 1024 * 1024;
const fileLimit = 200;
mkdirSync(files, { recursive: true });
const session = randomBytes(32).toString('hex');
const cookieName = 'local_order_session';
const cookieOptions = '; Path=/; HttpOnly; SameSite=Strict';

const db = new DatabaseSync(join(data, 'orders.sqlite'));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, client_token TEXT NOT NULL UNIQUE,
    work_token TEXT NOT NULL UNIQUE, source TEXT NOT NULL DEFAULT '{}',
    source_version INTEGER NOT NULL DEFAULT 0, draft TEXT, draft_version INTEGER NOT NULL DEFAULT 0,
    published TEXT, created TEXT NOT NULL, source_updated TEXT
  );
  CREATE TABLE IF NOT EXISTS assets (
    id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id),
    role TEXT NOT NULL, name TEXT NOT NULL, size INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS asset_order ON assets(order_id);
`);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function bodyJSON(res, value, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
}

async function readJSON(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) {
    throw new HttpError(415, '请发送 JSON 数据。');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 2 * 1024 * 1024) throw new HttpError(413, '文字内容过长。');
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch {}
  throw new HttpError(400, '无法读取提交的数据。');
}

function readText(value, max = 30000) {
  if (typeof value !== 'string') return '';
  if (value.length > max) throw new HttpError(400, '有字段超出长度限制。');
  return value;
}

function cleanFields(value) {
  return Object.fromEntries(Object.keys(fields).map(key => [key, readText(value?.[key]).trim()]));
}

function authorizeLocalPage(req) {
  const expected = Buffer.from(session);
  const cookies = (req.headers.cookie || '').split(';').map(part => part.trim());
  const raw = cookies.find(part => part.startsWith(cookieName + '='));
  const supplied = Buffer.from(raw?.slice(cookieName.length + 1) || '');
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    throw new HttpError(401, '请从本机工作台重新打开商单。');
  }
}

const listAssets = id => db.prepare('SELECT id, role, name, size FROM assets WHERE order_id = ? ORDER BY rowid').all(id);
const uploadReservations = new Map();

function readOrder(role, key) {
  const column = role === 'admin' ? 'id' : 'work_token';
  const order = db.prepare('SELECT * FROM orders WHERE ' + column + ' = ?').get(key);
  if (!order) throw new HttpError(404, '这条商单链接无效。');
  return order;
}

function viewOrder(order, role) {
  const { id, title, draft_version } = order;
  const published = JSON.parse(order.published);
  if (role === 'work') return { title, published };
  return {
    id, title, draft_version, source: JSON.parse(order.source), assets: listAssets(id),
    draft: JSON.parse(order.draft), published,
    workLink: '/work/' + order.work_token,
  };
}

async function upload(req, order, url) {
  const name = safeFilename(readText(url.searchParams.get('name'), 255));
  if (!url.searchParams.get('name')?.trim()) throw new HttpError(400, '请选择素材文件。');
  if (Number(req.headers['content-length']) > limit) throw new HttpError(413, '单个素材不能超过 200 MB。');
  const reservation = req.headers['content-length'] ? Number(req.headers['content-length']) : limit;
  const stored = db.prepare('SELECT COUNT(*) AS count, COALESCE(SUM(size), 0) AS bytes FROM assets WHERE order_id = ?').get(order.id);
  const pending = uploadReservations.get(order.id) || new Map();
  const reservedBytes = [...pending.values()].reduce((total, size) => total + size, 0);
  if (stored.count + pending.size >= fileLimit || stored.bytes + reservedBytes + reservation > orderLimit) {
    throw new HttpError(413, '商单附件总量不能超过 200 份或 2 GB。请使用网盘链接补充。');
  }
  const id = randomUUID();
  const path = join(files, id);
  let size = 0;
  const byteLimit = new Transform({
    transform(chunk, encoding, callback) {
      size += chunk.length;
      if (size > limit) callback(new HttpError(413, '单个素材不能超过 200 MB。'));
      else callback(null, chunk);
    },
  });
  pending.set(id, reservation);
  uploadReservations.set(order.id, pending);
  try {
    await pipeline(req, byteLimit, createWriteStream(path, { flags: 'wx' }));
    if (!size) throw new HttpError(400, '这个文件没有内容。');
    db.prepare('INSERT INTO assets (id, order_id, role, name, size) VALUES (?, ?, ?, ?, ?)').run(id, order.id, 'admin', name, size);
  } catch (error) {
    await rm(path, { force: true });
    throw error;
  } finally {
    pending.delete(id);
    if (!pending.size) uploadReservations.delete(order.id);
  }
  return { id, name, size };
}

function attachment(res, filename, headers = {}) {
  const encoded = encodeURIComponent(filename).replace(/['()*]/g, ch => '%' + ch.charCodeAt(0).toString(16).toUpperCase());
  res.writeHead(200, { 'Content-Disposition': "attachment; filename*=UTF-8''" + encoded, ...headers });
}

async function downloadAsset(res, asset) {
  const path = join(files, asset.id);
  attachment(res, asset.name, { 'Content-Type': 'application/octet-stream', 'Content-Length': statSync(path).size });
  await pipeline(createReadStream(path), res);
}

async function downloadZip(res, order, published) {
  const archive = new yazl.ZipFile();
  const illustration=published.fields.style?.includes('风格参考图·') ? readFileSync(join(root,'style-guide.jpg')).toString('base64') : '';
  archive.addBuffer(Buffer.from(offlineSheet(order.title,published,readFileSync(join(root,'crew.css'),'utf8'),illustration)), '制作单.html');
  archive.addBuffer(Buffer.from('\uFEFF' + orderText(order.title, published)), '制作单.txt');
  if (published.fields.style?.includes('风格参考图·')) {
    archive.addFile(join(root,'style-guide.jpg'), '风格参考图.jpg', { compress:false });
  }
  if (published.raw?.trim()) {
    archive.addBuffer(Buffer.from('\uFEFF' + published.raw), '微信原文.txt');
  }
  for(const [i,ref] of (published.references||[]).entries()){
    const path=library.clipPath(ref.clip);
    if(path)archive.addFile(typeof path==='string'?path:fileURLToPath(path),'参考视频/'+(i+1)+'-'+safeFilename(ref.title)+'.mp4',{compress:false});
  }
  for (const asset of published.assets) archive.addFile(join(files, asset.id), assetEntry(asset), { compress: false });
  attachment(res, '制作包-' + safeFilename(order.title) + '.zip', { 'Content-Type': 'application/zip' });
  const completion = pipeline(archive.outputStream, res);
  archive.on('error', error => archive.outputStream.destroy(error));
  archive.end();
  await completion;
}

async function manage(req, res, url) {
  authorizeLocalPage(req);
  if(url.pathname==='/api/creative'&&req.method==='POST'){
    const input=await readJSON(req);
    const controller=new AbortController();
    res.on('close',()=>controller.abort());
    try{return bodyJSON(res,{draft:await createDraft(input,controller.signal)})}
    catch(e){if(!controller.signal.aborted)throw new HttpError(400,e.message);return}
  }
  if(url.pathname==='/api/cases'&&req.method==='GET')return bodyJSON(res,library.list(true));
  if(url.pathname==='/api/cases'&&req.method==='POST'){
    const item=await readJSON(req);
    try{return bodyJSON(res,library.update(item))}
    catch(e){throw new HttpError(400,e.message)}
  }
  const clip=url.pathname.match(/^\/api\/cases\/([\w-]+(?:\.png)?)$/);
  if(clip&&['GET','HEAD'].includes(req.method))return library.media(req,res,clip[1],true);
  if(clip&&req.method==='PUT'){
    try{await library.upload(req,clip[1]);return bodyJSON(res,{ok:true})}
    catch(e){throw new HttpError(400,e.message)}
  }
  if (url.pathname === '/api/brief' && req.method === 'POST') {
    const facts = readText((await readJSON(req)).facts, 4800).trim();
    if (!facts) throw new HttpError(400, '请先填写需求。');
    const controller = new AbortController();
    res.on('close', () => controller.abort());
    try {
      return bodyJSON(res, { summary: await summarize(facts, controller.signal) });
    } catch (error) {
      if (controller.signal.aborted) return;
      throw new HttpError(503, error.message);
    }
  }
  if (url.pathname === '/api/admin/orders') {
    if (req.method === 'GET') {
      return bodyJSON(res, db.prepare(`
        SELECT id, title, published IS NOT NULL AS released, draft IS NOT NULL AS has_draft
        FROM orders ORDER BY created DESC
      `).all());
    }
    if (req.method === 'POST') {
      const title = readText((await readJSON(req)).title, 100).trim();
      if (!title) throw new HttpError(400, '请填写商单名称。');
      const id = randomUUID();
      db.prepare('INSERT INTO orders (id, title, client_token, work_token, created) VALUES (?, ?, ?, ?, ?)')
        .run(id, title, randomBytes(24).toString('base64url'), randomBytes(24).toString('base64url'), new Date().toISOString());
      return bodyJSON(res, { id }, 201);
    }
  }

  const match = url.pathname.match(/^\/api\/(admin|work)\/([\w-]+)(?:\/([\w-]+)(?:\/([\w-]+))?)?$/);
  if (!match) throw new HttpError(404, '找不到这个页面。');
  const [, role, key, action, assetId] = match;
  const order = readOrder(role, key);
  if (!action && req.method === 'GET') return bodyJSON(res, viewOrder(order, role));
  if (action === 'assets' && !assetId && req.method === 'PUT' && role === 'admin') {
    return bodyJSON(res, await upload(req, order, url), 201);
  }
  if (action === 'assets' && assetId && req.method === 'GET') {
    const asset = listAssets(order.id).find(a => a.id === assetId);
    const allowed = asset && (role === 'admin' || JSON.parse(order.published)?.assets.some(a => a.id === assetId));
    if (!allowed) throw new HttpError(404, '找不到这份素材。');
    return downloadAsset(res, asset);
  }
  if (role === 'admin' && action === 'organize' && req.method === 'POST') {
    const source = JSON.parse(order.source);
    const clientText = organize(source.raw || '');
    const staffText = organize(readText((await readJSON(req)).raw, 120000));
    return bodyJSON(res, Object.fromEntries(Object.keys(fields).map(key => [
      key, [...new Set([source.fields?.[key], clientText[key], staffText[key]].filter(Boolean))].join('\n'),
    ])));
  }
  if (role === 'admin' && ['draft', 'publish'].includes(action) && req.method === 'PUT') {
    const input = await readJSON(req);
    if (action === 'publish' && uploadReservations.has(order.id)) {
      throw new HttpError(409, '这张商单还有素材在导入。请稍后再生成制作包。');
    }
    const assetsById = new Map(listAssets(order.id).map(asset => [asset.id, asset]));
    if (!Array.isArray(input.assetIds) || input.assetIds.some(id => !assetsById.has(id))) {
      throw new HttpError(400, '素材清单有误，请刷新后重新选择。');
    }
    const assetIds = [...new Set(input.assetIds)];
    const draft = { fields: cleanFields(input.fields), assetIds, raw: readText(input.raw, 120000) };
    if (action === 'publish' && !assetIds.length && !draft.raw.trim() && !Object.values(draft.fields).some(Boolean)) {
      throw new HttpError(400, '请粘贴微信原文、填写制作要求或选择素材。');
    }
    const published = action === 'publish' ? JSON.stringify({
      fields: draft.fields, raw: draft.raw, references: library.selected(draft.fields.reference), assets: assetIds.map(id => assetsById.get(id)), at: new Date().toISOString(),
    }) : null;
    const updated = db.prepare(`
      UPDATE orders SET draft = ?, draft_version = draft_version + 1,
      published = COALESCE(?, published)
      WHERE id = ? AND draft_version = ? AND (? IS NULL OR
        (SELECT COUNT(*) FROM assets WHERE order_id = orders.id) = ?
      )
    `).run(JSON.stringify(draft), published, order.id, input.version ?? -1, published, input.assetCount ?? -1);
    if (!updated.changes) throw new HttpError(409, '素材或草稿已在其他窗口更新。请保留当前输入，刷新后重试。');
    return bodyJSON(res, viewOrder(readOrder(role, key), role));
  }
  if (role === 'work' && ['text', 'zip'].includes(action) && req.method === 'GET') {
    const published = JSON.parse(order.published);
    if (!published) throw new HttpError(404, '请先生成制作包。');
    if (action === 'zip') return downloadZip(res, order, published);
    attachment(res, '制作单.txt', { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('\uFEFF' + orderText(order.title, published));
  }
  throw new HttpError(404, '找不到这个功能。');
}

const pages = new Map([
  ...['creative.js','directors.js','library.js','drafts.js'].map(f=>['/'+f,['text/javascript; charset=utf-8',readFileSync(join(root,f))]]),
  ['/order.mjs', ['text/javascript; charset=utf-8', readFileSync(join(root, 'order.mjs'))]],
  ['/crew.js', ['text/javascript; charset=utf-8', readFileSync(join(root, 'crew.js'))]],
  ['/crew.css', ['text/css; charset=utf-8', readFileSync(join(root, 'crew.css'))]],
  ['/studio.css', ['text/css; charset=utf-8', readFileSync(join(root, 'studio.css'))]],
  ['/studio.js', ['text/javascript; charset=utf-8', readFileSync(join(root, 'studio.js'))]],
  ['/camera.jpg', ['image/jpeg', readFileSync(join(root, 'camera.jpg'))]],
  ['/style-guide.jpg', ['image/jpeg', readFileSync(join(root, 'style-guide.jpg'))]],
  ['/questions.js', ['text/javascript; charset=utf-8', readFileSync(join(root, 'questions.js'))]],
  ['/brief.js', ['text/javascript; charset=utf-8', readFileSync(join(root, 'brief.js'))]],
  ['/brief.css', ['text/css; charset=utf-8', readFileSync(join(root, 'brief.css'))]],
  ['/app.js', ['text/javascript; charset=utf-8', readFileSync(join(root, 'app.js'))]],
  ['/style.css', ['text/css; charset=utf-8', readFileSync(join(root, 'style.css'))]],
]);
const html = readFileSync(join(root, 'index.html'));
const briefHtml = readFileSync(join(root, 'brief.html'));
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  try {
    const { port } = server.address();
    if (![host + ':' + port, 'localhost:' + port].includes(req.headers.host)) {
      throw new HttpError(403, '请使用本机工作台地址。');
    }
    const origin = 'http://' + req.headers.host;
    if (req.headers.origin && req.headers.origin !== origin) {
      throw new HttpError(403, '请从本机工作台操作。');
    }
    const url = new URL(req.url, origin);
    if (url.pathname === '/api/settings' && req.method === 'GET') {
      return bodyJSON(res, { mode: 'local', fields, limit });
    }
    if (url.pathname.startsWith('/api/')) return await manage(req, res, url);
    if (pages.has(url.pathname) && req.method === 'GET') {
      const [type, contents] = pages.get(url.pathname);
      res.writeHead(200, { 'Content-Type': type });
      return res.end(contents);
    }
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/cases' || url.pathname === '/brief' || /^\/(?:manage|work)\/[\w-]+$/.test(url.pathname))) {
      res.setHeader('Set-Cookie', cookieName + '=' + session + cookieOptions);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(url.pathname === '/brief' ? briefHtml : html);
    }
    throw new HttpError(404, '找不到这个页面。');
  } catch (error) {
    if (!(error instanceof HttpError) && !res.destroyed) console.error(error);
    if (res.destroyed) return;
    if (res.headersSent) return res.destroy();
    return bodyJSON(res, { error: error.status ? error.message : '处理失败，请重试。' }, error.status || 500);
  }
});

server.requestTimeout = 15 * 60 * 1000;
server.listen(Number(process.env.PORT || 8787), host, () => {
  const url = 'http://' + host + ':' + server.address().port;
  console.log('本地商单工作台 · ' + url);
  if (process.platform === 'win32' && process.argv.includes('--open')) {
    const browser = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url + (process.argv.includes('--brief') ? 'brief' : '')], { stdio: 'ignore' });
    browser.on('error', () => console.log('请在浏览器中手动打开 ' + url));
    browser.unref();
  }
});
