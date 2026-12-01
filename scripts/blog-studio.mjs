#!/usr/bin/env node
/**
 * Bluesquare Local Blog Studio — Zero-dependency self-service Hugo writer & publisher.
 * Usage: double-click `写博客.bat` or run `node scripts/blog-studio.mjs`
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { spawn, exec } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const POSTS_DIR = path.join(ROOT_DIR, 'content', 'posts');
const STUDIO_PORT = 4321;
const HUGO_PORT = 13140;

let hugoProc = null;

function isPortOpen(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    socket.setTimeout(600);
    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
  });
}

async function ensureHugoServer() {
  const alreadyUp = await isPortOpen(HUGO_PORT);
  if (alreadyUp) return true;
  if (hugoProc && !hugoProc.killed) return true;

  try {
    hugoProc = spawn(
      'hugo',
      ['server', '-p', String(HUGO_PORT), '--disableFastRender', '--minify', '--renderToMemory'],
      { cwd: ROOT_DIR, stdio: 'ignore', windowsHide: true }
    );
    hugoProc.on('exit', () => {
      hugoProc = null;
    });
    return true;
  } catch {
    return false;
  }
}

function safeId(raw) {
  const cleaned = String(raw || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned || null;
}

function safeFilename(raw) {
  const base = path.basename(String(raw || 'image.png')).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base || 'image.png';
}

function parsePostFile(folder) {
  const mdPath = path.join(POSTS_DIR, folder, 'index.md');
  if (!fs.existsSync(mdPath)) return null;
  const raw = fs.readFileSync(mdPath, 'utf8').replace(/\r\n/g, '\n');

  let title = folder;
  let date = new Date().toISOString().slice(0, 10);
  let url = `/posts/${folder}/`;
  let draft = false;
  let body = raw;

  const fmMatch = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (fmMatch) {
    const fm = fmMatch[1];
    body = fmMatch[2].trim();
    const getVal = (key) => {
      const m = fm.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'));
      if (!m) return null;
      return m[1].trim().replace(/^["']|["']$/g, '');
    };
    title = getVal('title') || title;
    date = getVal('date') || date;
    url = getVal('url') || url;
    draft = getVal('draft') === 'true';
  }

  let caption = '';
  const capMatch = body.match(/\n*<p\s+align=["']center["'][^>]*style=["'][^"']*color:\s*gray[^"']*["'][^>]*>([\s\S]*?)<\/p>\s*$/i);
  if (capMatch) {
    caption = capMatch[1].trim();
    body = body.slice(0, capMatch.index).trim();
  }

  // List attached images in folder
  const dirEntries = fs.readdirSync(path.join(POSTS_DIR, folder), { withFileTypes: true });
  const assets = dirEntries
    .filter((d) => d.isFile() && /\.(png|jpe?g|webp|gif|svg)$/i.test(d.name))
    .map((d) => d.name);

  return { folder, title, date, url, draft, body, caption, assets };
}

function listAllPosts() {
  if (!fs.existsSync(POSTS_DIR)) fs.mkdirSync(POSTS_DIR, { recursive: true });
  const dirs = fs.readdirSync(POSTS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory());
  const posts = dirs
    .map((d) => parsePostFile(d.name))
    .filter(Boolean)
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return Number(b.folder) - Number(a.folder);
    });

  const numericIds = dirs.map((d) => Number(d.name)).filter((n) => Number.isInteger(n) && n > 0);
  const nextId = String((numericIds.length ? Math.max(...numericIds) : 0) + 1);
  return { posts, nextId };
}

function escapeYamlStr(str) {
  return String(str || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function savePost(payload) {
  const folder = safeId(payload.folder);
  if (!folder) throw new Error('文章编号/目录名不合法，仅支持字母、数字、下划线与短横线');

  const title = String(payload.title || '').trim();
  if (!title) throw new Error('请填写文章标题');

  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(payload.date || '').trim())
    ? String(payload.date).trim()
    : new Date().toISOString().slice(0, 10);

  const url = String(payload.url || `/posts/${folder}/`).trim() || `/posts/${folder}/`;
  const draft = Boolean(payload.draft);
  const bodyText = String(payload.body || '').replace(/\r\n/g, '\n').trim();
  const caption = String(payload.caption || '').trim();

  const postDir = path.join(POSTS_DIR, folder);
  fs.mkdirSync(postDir, { recursive: true });

  let md = `---\ntitle: "${escapeYamlStr(title)}"\ndate: ${date}\ntype: "post"\nurl: "${escapeYamlStr(url)}"\ndraft: ${draft}\n---\n\n`;
  if (bodyText) {
    md += `${bodyText}\n`;
  }
  if (caption) {
    md += `\n<p align="center" style="color: gray; font-size: 0.8em; margin-top: 24px;">${escapeHtml(caption)}</p>\n`;
  }

  fs.writeFileSync(path.join(postDir, 'index.md'), md, 'utf8');
  return parsePostFile(folder);
}

function runShell(cmd) {
  return new Promise((resolve) => {
    exec(cmd, { cwd: ROOT_DIR, windowsHide: true }, (error, stdout, stderr) => {
      resolve({
        ok: !error,
        code: error ? error.code || 1 : 0,
        output: [stdout, stderr].filter(Boolean).join('\n').trim()
      });
    });
  });
}

function readJsonBody(req, limitBytes = 20 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(new Error('请求体过大'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('JSON 格式无效'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

const STUDIO_HTML = `<!DOCTYPE html>
<html lang="zh-cn">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Bluesquare 写作台</title>
<style>
  :root {
    --bg: #0a0b10;
    --panel: #11141e;
    --panel-2: #171b28;
    --border: rgba(255, 255, 255, 0.09);
    --text: #e5eaf4;
    --muted: #8a94a8;
    --blue: #4a9eda;
    --blue-strong: #60b4f5;
    --danger: #ef4444;
    --ok: #22c55e;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0; height: 100%; background: var(--bg); color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
  }
  .app { display: grid; grid-template-columns: 270px 1fr; height: 100vh; }
  .sidebar {
    background: var(--panel); border-right: 1px solid var(--border);
    display: flex; flex-direction: column; min-height: 0;
  }
  .brand {
    padding: 18px 16px; border-bottom: 1px solid var(--border);
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
  }
  .brand-title { font-size: 14px; font-weight: 700; letter-spacing: 0.14em; color: var(--blue-strong); }
  .btn {
    border: 1px solid var(--border); background: var(--panel-2); color: var(--text);
    border-radius: 8px; padding: 7px 12px; font-size: 13px; cursor: pointer;
    transition: all 0.16s ease; display: inline-flex; align-items: center; gap: 6px;
    text-decoration: none;
  }
  .btn:hover { border-color: rgba(74, 158, 218, 0.55); color: #fff; }
  .btn.primary { background: var(--blue); border-color: var(--blue); color: #06121f; font-weight: 600; }
  .btn.primary:hover { background: var(--blue-strong); }
  .btn.danger { color: #fca5a5; }
  .btn.danger:hover { border-color: var(--danger); background: rgba(239, 68, 68, 0.16); color: #fff; }
  .btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .post-list { flex: 1; overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 6px; }
  .post-card {
    padding: 10px 12px; border-radius: 9px; border: 1px solid transparent; cursor: pointer;
    transition: all 0.15s ease; background: rgba(255, 255, 255, 0.02);
  }
  .post-card:hover { background: rgba(74, 158, 218, 0.08); border-color: rgba(74, 158, 218, 0.25); }
  .post-card.active { background: rgba(74, 158, 218, 0.16); border-color: var(--blue); }
  .post-card-title { font-size: 14px; font-weight: 600; margin-bottom: 4px; display: flex; justify-content: space-between; gap: 6px; }
  .post-card-meta { font-size: 11px; color: var(--muted); display: flex; justify-content: space-between; }
  .badge { font-size: 10px; padding: 1px 6px; border-radius: 99px; background: rgba(255,255,255,0.1); color: var(--muted); }
  .main { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
  .topbar {
    padding: 12px 22px; border-bottom: 1px solid var(--border); background: var(--panel);
    display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
  }
  .topbar-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .workspace {
    flex: 1; overflow-y: auto; padding: 24px; max-width: 900px; width: 100%; margin: 0 auto;
    display: flex; flex-direction: column; gap: 16px;
  }
  .row { display: grid; grid-template-columns: 1fr 150px 110px; gap: 12px; }
  label { display: flex; flex-direction: column; gap: 6px; font-size: 12px; color: var(--muted); }
  input[type="text"], input[type="date"], textarea {
    width: 100%; background: var(--panel); border: 1px solid var(--border); border-radius: 9px;
    color: var(--text); padding: 10px 12px; font-size: 14px; outline: none; font-family: inherit;
    transition: border-color 0.16s ease;
  }
  input:focus, textarea:focus { border-color: var(--blue); }
  .toolbar {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    flex-wrap: wrap; padding: 8px 10px; background: var(--panel);
    border: 1px solid var(--border); border-radius: 9px;
  }
  .toolbar-left { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
  .editor-wrap { display: flex; flex-direction: column; gap: 12px; flex: 1; min-height: 320px; }
  textarea#body {
    flex: 1; min-height: 320px; line-height: 1.8; resize: vertical;
    font-family: "JetBrains Mono", "PingFang SC", monospace;
  }
  .preview-box {
    flex: 1; min-height: 320px; padding: 22px; border-radius: 9px;
    background: var(--panel); border: 1px solid var(--border); line-height: 1.85; overflow-y: auto;
  }
  .preview-box.hidden, textarea#body.hidden { display: none; }
  .assets-strip { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; font-size: 12px; color: var(--muted); }
  .asset-chip {
    padding: 4px 9px; border-radius: 6px; background: var(--panel-2); border: 1px solid var(--border);
    cursor: pointer; color: var(--text); font-size: 12px;
  }
  .asset-chip:hover { border-color: var(--blue); color: var(--blue-strong); }
  .toast {
    position: fixed; right: 20px; bottom: 20px; padding: 10px 16px; border-radius: 10px;
    background: var(--panel-2); border: 1px solid var(--blue); color: #fff; font-size: 13px;
    box-shadow: 0 12px 32px rgba(0,0,0,0.45); opacity: 0; transform: translateY(10px);
    transition: all 0.22s ease; pointer-events: none; max-width: 420px; white-space: pre-wrap;
  }
  .toast.show { opacity: 1; transform: translateY(0); }
  .toast.err { border-color: var(--danger); }
  .switch-row { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); cursor: pointer; }
  @media (max-width: 820px) {
    .app { grid-template-columns: 1fr; grid-template-rows: 200px 1fr; }
    .row { grid-template-columns: 1fr 1fr; }
  }
</style>
</head>
<body>
<div class="app">
  <aside class="sidebar">
    <div class="brand">
      <span class="brand-title">BLUESQUARE 写作台</span>
      <button class="btn primary" id="newBtn" type="button">+ 新文章</button>
    </div>
    <div class="post-list" id="postList"></div>
  </aside>

  <main class="main">
    <div class="topbar">
      <div class="topbar-actions">
        <button class="btn primary" id="saveBtn" type="button">保存文章 (Ctrl+S)</button>
        <a class="btn" id="previewSiteLink" href="http://localhost:${HUGO_PORT}/" target="_blank" rel="noopener">预览当前页 ↗</a>
        <button class="btn" id="publishBtn" type="button">构建并推送上线</button>
      </div>
      <div class="topbar-actions">
        <label class="switch-row">
          <input type="checkbox" id="draftInput"> 存为草稿
        </label>
        <button class="btn danger" id="deleteBtn" type="button">删除</button>
      </div>
    </div>

    <div class="workspace">
      <div class="row">
        <label>文章标题
          <input type="text" id="titleInput" placeholder="例如：最后一个月">
        </label>
        <label>发布日期
          <input type="date" id="dateInput">
        </label>
        <label>路径编号 (/posts/编号/)
          <input type="text" id="folderInput" placeholder="8">
        </label>
      </div>

      <div class="toolbar">
        <div class="toolbar-left">
          <button class="btn" type="button" id="insertBrBtn">插入换行 &lt;br&gt;</button>
          <button class="btn" type="button" id="insertBoldBtn">加粗</button>
          <button class="btn" type="button" id="uploadImgBtn">插入配图</button>
          <input type="file" id="imgFileInput" accept="image/*" hidden>
        </div>
        <button class="btn" type="button" id="toggleViewBtn">预览排版</button>
      </div>

      <div class="editor-wrap">
        <textarea id="body" placeholder="在这里写下今天想记录的话……支持普通文字与 Markdown。"></textarea>
        <div class="preview-box hidden" id="previewBox"></div>
      </div>

      <div class="assets-strip" id="assetsStrip"></div>

      <label>底部落款（可选，将自动居中浅灰显示）
        <input type="text" id="captionInput" placeholder="例如：《独青》 2026 或 26年末日">
      </label>
    </div>
  </main>
</div>
<div class="toast" id="toast"></div>

<script>
const HUGO_URL = 'http://localhost:${HUGO_PORT}';
let state = { posts: [], nextId: '1', activeFolder: null, isPreview: false };

const els = {
  postList: document.getElementById('postList'),
  title: document.getElementById('titleInput'),
  date: document.getElementById('dateInput'),
  folder: document.getElementById('folderInput'),
  draft: document.getElementById('draftInput'),
  body: document.getElementById('body'),
  caption: document.getElementById('captionInput'),
  assetsStrip: document.getElementById('assetsStrip'),
  previewBox: document.getElementById('previewBox'),
  previewLink: document.getElementById('previewSiteLink'),
  deleteBtn: document.getElementById('deleteBtn'),
  toggleViewBtn: document.getElementById('toggleViewBtn'),
  toast: document.getElementById('toast')
};

let toastTimer = null;
function showToast(msg, isErr = false) {
  els.toast.textContent = msg;
  els.toast.classList.toggle('err', isErr);
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), 3600);
}

async function api(url, opts = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...opts
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '请求失败');
  return data;
}

function renderList() {
  els.postList.innerHTML = '';
  state.posts.forEach((p) => {
    const div = document.createElement('div');
    div.className = 'post-card' + (p.folder === state.activeFolder ? ' active' : '');
    div.innerHTML =
      '<div class="post-card-title"><span></span>' + (p.draft ? '<span class="badge">草稿</span>' : '') + '</div>' +
      '<div class="post-card-meta"><span>' + p.date + '</span><span>/posts/' + p.folder + '/</span></div>';
    div.querySelector('.post-card-title span').textContent = p.title;
    div.addEventListener('click', () => loadPostIntoEditor(p));
    els.postList.appendChild(div);
  });
}

function renderAssets(assets) {
  if (!assets || !assets.length) {
    els.assetsStrip.textContent = '当前文章暂无配图，可直接点击上方「插入配图」选择本地图片。';
    return;
  }
  els.assetsStrip.innerHTML = '<span>已上传配图（点击插入）：</span>';
  assets.forEach((name) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'asset-chip';
    chip.textContent = name;
    chip.addEventListener('click', () => insertAtCursor('![' + name + '](' + name + ')\\n'));
    els.assetsStrip.appendChild(chip);
  });
}

function loadPostIntoEditor(p) {
  state.activeFolder = p.folder;
  els.title.value = p.title;
  els.date.value = p.date;
  els.folder.value = p.folder;
  els.draft.checked = Boolean(p.draft);
  els.body.value = p.body;
  els.caption.value = p.caption || '';
  els.previewLink.href = HUGO_URL + p.url;
  els.deleteBtn.disabled = false;
  renderAssets(p.assets);
  renderList();
  if (state.isPreview) updatePreview();
}

function newBlankPost() {
  state.activeFolder = null;
  els.title.value = '';
  els.date.value = new Date().toISOString().slice(0, 10);
  els.folder.value = state.nextId;
  els.draft.checked = false;
  els.body.value = '';
  els.caption.value = '';
  els.previewLink.href = HUGO_URL + '/posts/' + state.nextId + '/';
  els.deleteBtn.disabled = true;
  renderAssets([]);
  renderList();
  els.title.focus();
}

function insertAtCursor(snippet) {
  const ta = els.body;
  const start = ta.selectionStart || 0;
  const end = ta.selectionEnd || 0;
  ta.value = ta.value.slice(0, start) + snippet + ta.value.slice(end);
  ta.selectionStart = ta.selectionEnd = start + snippet.length;
  ta.focus();
  if (state.isPreview) updatePreview();
}

function updatePreview() {
  const escaped = els.body.value
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/&lt;br\\s*\\/?&gt;/gi, '<br>')
    .replace(/\\*\\*(.+?)\\*\\*/g, '<strong>$1</strong>')
    .replace(/\\n/g, '<br>');
  const cap = els.caption.value.trim();
  const capHtml = cap ? '<p style="text-align:center;color:#8a94a8;font-size:12px;margin-top:24px;">' +
    cap.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</p>' : '';
  els.previewBox.innerHTML = '<h2 style="color:#4a9eda;text-align:center;margin-top:0;">' +
    (els.title.value || '未命名文章').replace(/</g, '&lt;') + '</h2>' +
    '<div style="text-align:center;color:#8a94a8;font-size:12px;margin-bottom:20px;">' + els.date.value + '</div>' +
    '<div>' + escaped + '</div>' + capHtml;
}

async function refreshList(selectFolder) {
  const data = await api('/api/posts');
  state.posts = data.posts;
  state.nextId = data.nextId;
  if (selectFolder) {
    const found = state.posts.find((p) => p.folder === selectFolder);
    if (found) { loadPostIntoEditor(found); return; }
  }
  if (state.posts.length && !state.activeFolder) {
    loadPostIntoEditor(state.posts[0]);
  } else {
    renderList();
  }
}

async function handleSave() {
  const folder = els.folder.value.trim() || state.nextId;
  const saved = await api('/api/posts', {
    method: 'POST',
    body: JSON.stringify({
      folder,
      title: els.title.value,
      date: els.date.value,
      url: '/posts/' + folder + '/',
      draft: els.draft.checked,
      body: els.body.value,
      caption: els.caption.value
    })
  });
  await refreshList(saved.post.folder);
  showToast('已保存：/posts/' + saved.post.folder + '/（本地预览已同步更新）');
}

document.getElementById('newBtn').addEventListener('click', newBlankPost);
document.getElementById('saveBtn').addEventListener('click', () => handleSave().catch((e) => showToast(e.message, true)));
document.getElementById('insertBrBtn').addEventListener('click', () => insertAtCursor('<br>\\n'));
document.getElementById('insertBoldBtn').addEventListener('click', () => insertAtCursor('**加粗文字**'));
document.getElementById('uploadImgBtn').addEventListener('click', () => document.getElementById('imgFileInput').click());

document.getElementById('imgFileInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const folder = els.folder.value.trim() || state.nextId;
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const base64 = String(reader.result).split(',')[1];
      const res = await api('/api/upload', {
        method: 'POST',
        body: JSON.stringify({ folder, filename: file.name, base64 })
      });
      insertAtCursor('![' + file.name + '](' + res.filename + ')\\n');
      showToast('配图已保存到 content/posts/' + folder + '/' + res.filename);
      await refreshList(folder);
    } catch (err) {
      showToast(err.message, true);
    }
  };
  reader.readAsDataURL(file);
  e.target.value = '';
});

els.toggleViewBtn.addEventListener('click', () => {
  state.isPreview = !state.isPreview;
  els.body.classList.toggle('hidden', state.isPreview);
  els.previewBox.classList.toggle('hidden', !state.isPreview);
  els.toggleViewBtn.textContent = state.isPreview ? '返回编辑' : '预览排版';
  if (state.isPreview) updatePreview();
});

document.getElementById('deleteBtn').addEventListener('click', async () => {
  if (!state.activeFolder) return;
  if (!confirm('确认删除文章 /posts/' + state.activeFolder + '/ ？此操作不可恢复。')) return;
  try {
    await api('/api/posts/' + encodeURIComponent(state.activeFolder), { method: 'DELETE' });
    state.activeFolder = null;
    await refreshList();
    if (!state.posts.length) newBlankPost();
    showToast('文章已删除');
  } catch (err) {
    showToast(err.message, true);
  }
});

document.getElementById('publishBtn').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  btn.disabled = true;
  btn.textContent = '构建推送中...';
  try {
    await handleSave();
    const res = await api('/api/publish', { method: 'POST', body: JSON.stringify({ title: els.title.value }) });
    showToast(res.message, !res.ok);
  } catch (err) {
    showToast(err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = '构建并推送上线';
  }
});

window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    handleSave().catch((err) => showToast(err.message, true));
  }
});

refreshList().catch((err) => showToast(err.message, true));
</script>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://127.0.0.1:${STUDIO_PORT}`);
  const pathname = urlObj.pathname;

  try {
    if (req.method === 'GET' && pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(STUDIO_HTML);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/posts') {
      return sendJson(res, 200, listAllPosts());
    }

    if (req.method === 'POST' && pathname === '/api/posts') {
      const data = await readJsonBody(req);
      const post = savePost(data);
      return sendJson(res, 200, { post });
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/posts/')) {
      const folder = safeId(decodeURIComponent(pathname.slice('/api/posts/'.length)));
      if (!folder) return sendJson(res, 400, { error: '非法文章编号' });
      const targetDir = path.join(POSTS_DIR, folder);
      if (fs.existsSync(targetDir)) {
        fs.rmSync(targetDir, { recursive: true, force: true });
      }
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'POST' && pathname === '/api/upload') {
      const data = await readJsonBody(req);
      const folder = safeId(data.folder);
      if (!folder || !data.base64) return sendJson(res, 400, { error: '参数不完整' });
      const filename = safeFilename(data.filename);
      const postDir = path.join(POSTS_DIR, folder);
      fs.mkdirSync(postDir, { recursive: true });
      fs.writeFileSync(path.join(postDir, filename), Buffer.from(data.base64, 'base64'));
      return sendJson(res, 200, { filename });
    }

    if (req.method === 'POST' && pathname === '/api/publish') {
      const data = await readJsonBody(req);
      const build = await runShell('hugo --cleanDestinationDir --minify');
      if (!build.ok) {
        return sendJson(res, 200, { ok: false, message: 'Hugo 构建失败：\n' + build.output });
      }
      const msg = `post: ${String(data.title || 'update blog').replace(/["`$\r\n]/g, '')}`;
      const status = await runShell('git status --porcelain');
      if (!status.output) {
        return sendJson(res, 200, { ok: true, message: 'Hugo 构建通过，工作区暂无需要提交的新改动。' });
      }
      const addRes = await runShell('git add .');
      const commitRes = await runShell(`git commit -m "${msg}"`);
      const pushRes = await runShell('git push');
      if (addRes.ok && commitRes.ok && pushRes.ok) {
        return sendJson(res, 200, { ok: true, message: '构建并推送 GitHub 成功！Vercel 将自动部署上线。' });
      }
      return sendJson(res, 200, {
        ok: false,
        message: 'Hugo 构建成功，但 Git 推送需检查：\n' + (pushRes.output || commitRes.output || addRes.output)
      });
    }

    sendJson(res, 404, { error: 'Not Found' });
  } catch (err) {
    sendJson(res, 500, { error: err.message || '服务器内部错误' });
  }
});

async function startStudio() {
  const studioAlreadyUp = await isPortOpen(STUDIO_PORT);
  if (studioAlreadyUp) {
    console.log(`Bluesquare 写作台已在运行: http://127.0.0.1:${STUDIO_PORT}/`);
    if (process.argv.includes('--open')) {
      exec(`start "" "http://127.0.0.1:${STUDIO_PORT}/"`);
    }
    return;
  }

  await ensureHugoServer().catch(() => {});

  server.on('error', (err) => {
    if (err && err.code === 'EADDRINUSE') {
      console.log(`Bluesquare 写作台已在运行: http://127.0.0.1:${STUDIO_PORT}/`);
      if (process.argv.includes('--open')) {
        exec(`start "" "http://127.0.0.1:${STUDIO_PORT}/"`);
      }
      return;
    }
    console.error(err);
    process.exit(1);
  });

  server.listen(STUDIO_PORT, '127.0.0.1', () => {
    console.log(`Bluesquare 写作台已启动: http://127.0.0.1:${STUDIO_PORT}/`);
    console.log(`博客实时预览地址:       http://localhost:${HUGO_PORT}/`);
    if (process.argv.includes('--open')) {
      exec(`start "" "http://127.0.0.1:${STUDIO_PORT}/"`);
    }
  });
}

startStudio();

process.on('SIGINT', () => {
  if (hugoProc && !hugoProc.killed) hugoProc.kill();
  process.exit(0);
});
