// =====================================================================================
// 谷雨 桌面版 —— Electron 主进程
//
// 跟以前那个「启动谷雨(桌面模式).bat」相比，这里解决了三件事：
//   1. 不再依赖用户电脑上装没装 Chrome/Edge —— 浏览器内核跟着 exe 一起走
//   2. 存档不再放在 %TEMP%（清理临时文件就没了），改成放在 exe 旁边的「谷雨数据」文件夹
//   3. localforage / mammoth 这两个库改成本地打包，断网也能启动
// =====================================================================================

const { app, BrowserWindow, Menu, shell, dialog, ipcMain, screen } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

// ------------------------------------------------------------------
// 启动日志 —— exe 闪一下就没了的时候，唯一能查的东西
//
// 这类问题在用户机器上没有控制台可看，什么线索都留不下。所以从进程一起来就往
// 文件里记里程碑，任何一步炸了都能从日志看出卡在哪，而不是干瞪眼猜。
// ------------------------------------------------------------------
// 打包后：日志写在 exe 旁边，用户一眼能找到。
// 试跑（先试跑一下.bat / npm start）：app.getPath('exe') 指向 node_modules 里的 electron.exe，
// 日志写到那儿根本没人找得到——所以改成写在 桌面版\ 目录下，跟 main.js 放一起。
const bootDir = app.isPackaged
  ? (process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(app.getPath('exe')))
  : __dirname;
let logPath = path.join(bootDir, '启动日志.txt');

function logBoot(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\r\n`;
  try {
    fs.appendFileSync(logPath, line);
  } catch (e) {
    // exe 旁边写不了（只读目录/权限）就退到系统临时目录，别让记日志本身把程序搞崩
    try {
      logPath = path.join(os.tmpdir(), 'guyu-启动日志.txt');
      fs.appendFileSync(logPath, line);
    } catch (e2) { /* 实在写不了就算了 */ }
  }
}

// 每次启动重置日志，只保留最近一次，免得越滚越大也免得看到旧记录误判
try { fs.writeFileSync(path.join(bootDir, '启动日志.txt'), ''); } catch (e) { /* 忽略 */ }

logBoot('=== 谷雨启动 ===');
logBoot(`Electron ${process.versions.electron} / Chromium ${process.versions.chrome} / Node ${process.versions.node}`);
logBoot(`exe 目录: ${bootDir}`);
logBoot(`便携模式: ${process.env.PORTABLE_EXECUTABLE_DIR ? '是' : '否'}`);

// 主进程任何没接住的异常，都写日志 + 弹框，而不是让进程无声无息地消失
function fatal(where, err) {
  const detail = (err && err.stack) || String(err);
  logBoot(`!!! 崩溃于 ${where}\r\n${detail}`);
  try {
    dialog.showErrorBox('谷雨启动失败',
      `出错位置：${where}\n\n${detail}\n\n详细日志：\n${logPath}`);
  } catch (e) { /* 界面还没起来就弹不了框，日志已经写了 */ }
}
process.on('uncaughtException', err => { fatal('uncaughtException', err); app.exit(1); });
process.on('unhandledRejection', err => { logBoot(`未处理的 Promise 拒绝: ${(err && err.stack) || err}`); });

// ------------------------------------------------------------------
// 存档位置：优先放在 exe 旁边，真正做到"拷走整个文件夹＝拷走存档"
// ------------------------------------------------------------------
function resolveDataDir() {
  // 免安装 exe 运行时，electron-builder 会把 exe 所在目录塞进这个环境变量
  const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;
  const base = portableDir || path.dirname(app.getPath('exe'));
  // ⚠️ 目录名必须是纯 ASCII。实测中文目录名会让 Chromium 的 IndexedDB 首次打开报
  // "Internal error opening backing store"，表现就是第一次保存弹"硬盘空间可能已满"。
  // 目录里放个说明文件告诉用户这是干嘛的，比给目录起中文名靠谱。
  const target = path.join(base, 'GuyuData');
  try {
    fs.mkdirSync(target, { recursive: true });
    // 真写一次再删掉，确认这个位置可写。装在 Program Files 之类只读目录时会失败，
    // 那就老实退回系统默认的 AppData，别让用户开着开着发现存档一直没保存。
    const probe = path.join(target, '.writetest');
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    // 放个说明，免得用户看到一个英文文件夹不知道能不能删
    try {
      fs.writeFileSync(path.join(target, '这是谷雨的存档文件夹_请勿删除.txt'),
        '这个文件夹里是谷雨的全部数据：角色、聊天记录、推文、续写、世界书、预设等。\r\n' +
        '删掉它 = 存档全没了。\r\n\r\n' +
        '换电脑 / 备份：把整个「谷雨」文件夹（含 exe 和本文件夹）一起拷走即可。\r\n' +
        '也可以在应用里「设置 → 导出数据」导出一个 json 单独存着。\r\n\r\n' +
        '（文件夹名用英文是有原因的：中文路径会让浏览器内核的数据库偶发打不开。）\r\n', 'utf-8');
    } catch (e) { /* 写不了说明文件不影响主流程 */ }
    return target;
  } catch (e) {
    console.warn('[谷雨] exe 旁边不可写，存档改用系统默认位置：', e.message);
    return null;
  }
}

let dataDir = null;
try {
  dataDir = resolveDataDir();
  if (dataDir) {
    app.setPath('userData', dataDir);
    logBoot(`存档目录: ${dataDir}`);
  } else {
    logBoot(`存档目录: 退回系统默认 ${app.getPath('userData')}（exe 旁边不可写）`);
  }
} catch (e) {
  // 存档目录设不了不该是致命的——退回系统默认位置继续跑，总比闪退强
  logBoot(`设置存档目录失败，改用系统默认: ${(e && e.message) || e}`);
}

// ------------------------------------------------------------------
// 窗口尺寸/位置记忆
// ------------------------------------------------------------------
const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');

function loadWindowState() {
  try {
    const s = JSON.parse(fs.readFileSync(stateFile(), 'utf-8'));
    if (typeof s.width === 'number' && typeof s.height === 'number') return s;
  } catch (e) { /* 第一次运行没有这个文件，正常 */ }
  return { width: 1280, height: 900 };
}

function saveWindowState(win) {
  if (!win || win.isDestroyed()) return;
  try {
    const bounds = win.isMaximized() ? (win.__restoreBounds || win.getBounds()) : win.getBounds();
    fs.writeFileSync(stateFile(), JSON.stringify({
      width: bounds.width, height: bounds.height,
      x: bounds.x, y: bounds.y,
      maximized: win.isMaximized(),
    }));
  } catch (e) { console.warn('[谷雨] 保存窗口状态失败：', e.message); }
}

// ------------------------------------------------------------------
// 主窗口
// ------------------------------------------------------------------
let mainWindow = null;

// ------------------------------------------------------------------
// 🧸 桌面上的 TA（配合插件「桌面上的 TA」）
// 页面里通过 window.gyDesk 控制一个透明、置顶、无边框的小窗口，小 TA 就待在电脑桌面上。
// 小 TA 开着的时候，点主窗口的 × 只是把窗口藏起来（程序还在跑，TA 还能冒泡），
// 要真的退出：右键小 TA →「退出」。
// preload 不单独放文件（打包清单不用改）：启动时写到用户数据目录里。
// ------------------------------------------------------------------
let petWin = null, petOpts = null, quitting = false;
const MAIN_PRELOAD = `const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('gyDesk', {
  isDesk: true,
  petShow: o => ipcRenderer.send('gy-pet', 'show', o),
  petHide: () => ipcRenderer.send('gy-pet', 'hide'),
  petSay: t => ipcRenderer.send('gy-pet', 'say', String(t || '')),
  petDo: (k, v) => ipcRenderer.send('gy-pet', 'do', [k, v]),
  onPet: cb => ipcRenderer.on('gy-pet-ev', (e, ev) => { try { cb(ev); } catch (er) {} }),
  showMain: () => ipcRenderer.send('gy-pet', 'main'),
  oauthLoopback: o => ipcRenderer.invoke('gy-oauth', o),
  mcp: (op, a) => ipcRenderer.invoke('gy-mcp', op, a),
  hot: (op, a) => ipcRenderer.invoke('gy-hot', op, a),
  self: (op, a) => ipcRenderer.invoke('gy-self', op, a),
  onSelf: cb => ipcRenderer.on('gy-self-prog', (e, p) => { try { cb(p); } catch (er) {} })
});`;
const PET_PRELOAD = `const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pet', {
  moveBy: (dx, dy) => ipcRenderer.send('gy-pet-in', 'move', { dx, dy }),
  done: () => ipcRenderer.send('gy-pet-in', 'moved'),
  click: () => ipcRenderer.send('gy-pet-in', 'click'),
  dbl: () => ipcRenderer.send('gy-pet-in', 'dbl'),
  menu: () => ipcRenderer.send('gy-pet-in', 'menu'),
  hover: on => ipcRenderer.send('gy-pet-in', 'hover', !!on),
  on: cb => ipcRenderer.on('gy-pet-do', (e, a, v) => cb(a, v))
});`;
function writePreloads() {
  const dir = app.getPath('userData');
  const a = path.join(dir, 'gy-preload.js'), b = path.join(dir, 'gy-pet-preload.js');
  try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(a, MAIN_PRELOAD); fs.writeFileSync(b, PET_PRELOAD); } catch (e) { logBoot('写 preload 失败: ' + e.message); }
  return { main: a, pet: b };
}
let PRELOADS = null;
const PET_HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;background:transparent;overflow:hidden;user-select:none;font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif}
#w{position:absolute;right:10px;bottom:10px;display:flex;flex-direction:column;align-items:flex-end}
#b{max-width:230px;padding:8px 12px;margin-bottom:8px;border-radius:16px 16px 4px 16px;background:rgba(255,255,255,.95);color:#1d1d1f;font-size:13px;line-height:1.5;box-shadow:0 8px 24px rgba(0,0,0,.18);opacity:0;transform:translateY(6px) scale(.9);transform-origin:bottom right;transition:all .35s cubic-bezier(.2,1.2,.3,1)}
#b.on{opacity:1;transform:none}
#a{width:var(--s,64px);height:var(--s,64px);border-radius:50%;overflow:hidden;background:#fff center/cover no-repeat;box-shadow:0 8px 20px rgba(0,0,0,.25),0 0 0 3px #fff;cursor:grab;display:flex;align-items:center;justify-content:center;font-size:26px;color:#555;animation:bob 3.2s ease-in-out infinite}
#a.free{border-radius:0;box-shadow:none;background-color:transparent;background-size:contain;filter:drop-shadow(0 6px 10px rgba(0,0,0,.25))}
@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
</style></head><body><div id="w"><div id="b"></div><div id="a"></div></div><script>
const a=document.getElementById('a'),b=document.getElementById('b');let d=null,mv=false,ht=null;
a.addEventListener('mouseenter',()=>pet.hover(true));document.getElementById('w').addEventListener('mouseleave',()=>{if(!d)pet.hover(false)});
a.addEventListener('pointerdown',e=>{if(e.button===2)return;d={x:e.screenX,y:e.screenY};mv=false;a.setPointerCapture(e.pointerId)});
a.addEventListener('pointermove',e=>{if(!d)return;const dx=e.screenX-d.x,dy=e.screenY-d.y;if(!mv&&Math.abs(dx)+Math.abs(dy)<4)return;mv=true;d={x:e.screenX,y:e.screenY};pet.moveBy(dx,dy)});
a.addEventListener('pointerup',()=>{if(!d)return;d=null;if(mv)pet.done();else pet.click()});
a.addEventListener('contextmenu',e=>{e.preventDefault();pet.menu()});a.addEventListener('dblclick',()=>pet.dbl());
pet.on((k,v)=>{if(k==='set'){document.body.style.setProperty('--s',(v.size||64)+'px');a.className=v.shape==='free'?'free':'';if(v.img){a.style.backgroundImage='url("'+v.img.replace(/"/g,'%22')+'")';a.textContent=''}else{a.style.backgroundImage='';a.textContent=v.letter||'T'}}
if(k==='say'){b.textContent=v;b.classList.add('on');clearTimeout(ht);ht=setTimeout(()=>b.classList.remove('on'),Math.max(4000,v.length*280))}});
</script></body></html>`;
function petSize(o) { const s = Math.max(36, Math.min(420, +(o && o.size) || 64)); return o && o.mode === '3d' ? { w: Math.max(260, s + 40), h: Math.round(s * 1.25) + 90 } : { w: Math.max(260, s + 40), h: s + 120 }; }
// 🧊 3D 小 TA：窗口加载 app/js/vendor/gy3d-pet.html（three.js 画的会动的小人）；模型数据从主窗口传过来，单独记着，换窗口时再给一次
let petModel = null, petMode = '';
function petShow(o) {
  o = Object.assign({}, o || {});
  if (o.model) { petModel = o.model; delete o.model; var newModel = true; }
  const mode = o.mode === '3d' ? '3d' : '2d';
  if (petWin && !petWin.isDestroyed() && petMode !== mode) { petWin.close(); petWin = null; }
  petMode = mode;
  petOpts = o;
  const sz = petSize(petOpts);
  if (!petWin || petWin.isDestroyed()) {
    const wa = screen.getPrimaryDisplay().workArea;
    const x = Number.isFinite(petOpts.x) ? petOpts.x : wa.x + wa.width - sz.w - 20, y = Number.isFinite(petOpts.y) ? petOpts.y : wa.y + wa.height - sz.h - 20;
    petWin = new BrowserWindow({ title: 'TA', width: sz.w, height: sz.h, x, y, transparent: true, frame: false, resizable: false, alwaysOnTop: true, skipTaskbar: true, hasShadow: false, focusable: true, show: false, backgroundColor: '#00000000',
      webPreferences: { preload: PRELOADS.pet, contextIsolation: true, nodeIntegration: false } });
    petWin.setAlwaysOnTop(true, 'floating');
    petWin.setIgnoreMouseEvents(true, { forward: true });
    if (mode === '3d') petWin.loadFile(path.join(__dirname, 'app', 'js', 'vendor', 'gy3d-pet.html'));
    else petWin.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(PET_HTML));
    petWin.webContents.on('did-finish-load', () => { petWin.webContents.send('gy-pet-do', 'set', mode === '3d' ? Object.assign({}, petOpts, { model: petModel }) : petOpts); petWin.showInactive(); });
    const thisWin = petWin; petWin.on('closed', () => { if (petWin === thisWin) petWin = null; });
  } else { petWin.setSize(sz.w, sz.h); petWin.webContents.send('gy-pet-do', 'set', newModel ? Object.assign({}, petOpts, { model: petModel }) : petOpts); petWin.showInactive(); }
}
function toMain(ev) { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('gy-pet-ev', ev); }
function showMain() { if (!mainWindow || mainWindow.isDestroyed()) return; if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.show(); mainWindow.focus(); }
// ------------------------------------------------------------------
// 🎫 248：一键登录（ChatGPT 会员 / OpenRouter）要一个本机回调：在 127.0.0.1 上临时开个口子，
//    打开系统浏览器去登录，等浏览器跳回来，把地址里的参数交给页面，然后马上关掉。
// ------------------------------------------------------------------
const gyHttp = require('http');
ipcMain.handle('gy-oauth', (e, o) => new Promise((resolve) => {
  o = o || {};
  const port = Number(o.port) || 1455, want = o.path || '/callback';
  const hosts = o.both ? ['127.0.0.1', '::1'] : ['127.0.0.1'];
  const servers = []; let done = false, listening = 0, failed = 0;
  const finish = (r) => { if (done) return; done = true; clearTimeout(timer); servers.forEach(sv => { try { sv.close(); } catch (er) {} }); resolve(r); };
  const timer = setTimeout(() => finish({ ok: false, err: '等了太久，没等到登录完成（5 分钟）' }), Number(o.timeoutMs) || 300000);
  const handler = (req, res) => {
    let u; try { u = new URL(req.url, 'http://127.0.0.1:' + port); } catch (er) { res.writeHead(400); return res.end(); }
    if (u.pathname !== want) { res.writeHead(404); return res.end(); }
    const q = {}; u.searchParams.forEach((v, k) => { q[k] = v; });
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(o.okHtml || '<p>好了，可以回谷雨了。</p>');
    try { if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.show(); mainWindow.focus(); } } catch (er) {}
    finish({ ok: true, query: q });
  };
  hosts.forEach(h => {
    const sv = gyHttp.createServer(handler);
    sv.on('error', (er) => { failed++; if (failed === hosts.length || (h === '127.0.0.1' && !o.both)) finish({ ok: false, err: er && er.code === 'EADDRINUSE' ? `电脑上 ${port} 端口被别的程序占着（比如正在登录的 Codex），关掉再试` : '开不了本机回调：' + (er && er.message) }); });
    sv.listen(port, h, () => { listening++; if (listening === 1) { shell.openExternal(o.authUrl).catch(() => finish({ ok: false, err: '打不开浏览器' })); } });
    servers.push(sv);
  });
}));

// ------------------------------------------------------------------
// 🧰 248：本地 MCP（stdio）。页面通过 gyDesk.mcp('start'|'rpc'|'stop') 用；一行一条 JSON-RPC。
// ------------------------------------------------------------------
const { spawn: gySpawn } = require('child_process');
const GY_MCP = {};
function gyMcpStop(key) { const m = GY_MCP[key]; if (!m) return; delete GY_MCP[key]; try { m.proc.kill(); } catch (er) {} m.pending.forEach(p => p({ ok: false, err: 'MCP 进程停了' })); }
ipcMain.handle('gy-mcp', async (e, op, a) => {
  a = a || {};
  if (op === 'stop') { gyMcpStop(a.key); return { ok: true }; }
  if (op === 'start') {
    const old = GY_MCP[a.key]; if (old && old.proc.exitCode == null && !old.proc.killed) return { ok: true, again: true };
    if (!a.command) return { ok: false, err: '没填命令' };
    const win = process.platform === 'win32';
    const args = (a.args || []).map(x => (win && /[\s"]/.test(x)) ? '"' + String(x).replace(/"/g, '\\"') + '"' : String(x));
    let proc;
    try { proc = gySpawn(a.command, args, { cwd: a.cwd || undefined, env: Object.assign({}, process.env, a.env || {}), shell: win, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }); }
    catch (er) { return { ok: false, err: '起不来：' + er.message }; }
    const m = { proc, buf: '', err: '', pending: new Map() };
    GY_MCP[a.key] = m;
    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', d => {
      m.buf += d; let i;
      while ((i = m.buf.indexOf('\n')) >= 0) {
        const line = m.buf.slice(0, i).trim(); m.buf = m.buf.slice(i + 1);
        if (!line) continue;
        let j; try { j = JSON.parse(line); } catch (er) { continue; }
        if (j && j.id != null && m.pending.has(j.id)) { const p = m.pending.get(j.id); m.pending.delete(j.id); p({ ok: true, msg: j }); }
      }
    });
    proc.stderr.on('data', d => { m.err = (m.err + d).slice(-2000); });
    const early = await new Promise(r => {
      proc.on('error', er => r('起不来：' + (er.code === 'ENOENT' ? '电脑上找不到「' + a.command + '」这个命令（' + er.code + '）' : er.message)));
      proc.on('exit', code => { r('进程一启动就退出了（' + code + '）' + (m.err ? '：' + m.err.slice(-300) : '')); });
      setTimeout(() => r(null), 600);
    });
    proc.on('exit', () => { if (GY_MCP[a.key] === m) gyMcpStop(a.key); });
    if (early) { gyMcpStop(a.key); return { ok: false, err: early }; }
    return { ok: true };
  }
  if (op === 'rpc') {
    const m = GY_MCP[a.key]; if (!m) return { ok: false, err: 'MCP 还没启动' };
    try { m.proc.stdin.write(JSON.stringify(a.msg) + '\n'); } catch (er) { return { ok: false, err: '写不进去：' + er.message }; }
    if (a.noWait || a.msg.id == null) return { ok: true };
    return await new Promise(r => {
      m.pending.set(a.msg.id, r);
      setTimeout(() => { if (m.pending.has(a.msg.id)) { m.pending.delete(a.msg.id); r({ ok: false, err: '等了 60 秒没回' + (m.err ? '（' + m.err.slice(-200) + '）' : '') }); } }, 60000);
    });
  }
  return { ok: false, err: '不认识的操作' };
});
app.on('will-quit', () => { Object.keys(GY_MCP).forEach(gyMcpStop); });

ipcMain.on('gy-pet', (e, what, v) => {
  if (what === 'show') petShow(v);
  if (what === 'main') showMain();
  if (what === 'hide') { if (petWin && !petWin.isDestroyed()) petWin.close(); petWin = null; }
  if (what === 'say' && petWin && !petWin.isDestroyed()) petWin.webContents.send('gy-pet-do', 'say', v);
  if (what === 'do' && petWin && !petWin.isDestroyed() && Array.isArray(v)) petWin.webContents.send('gy-pet-do', v[0], v[1]);
});
ipcMain.on('gy-pet-in', (e, what, v) => {
  if (!petWin || petWin.isDestroyed()) return;
  if (what === 'hover') petWin.setIgnoreMouseEvents(!v, { forward: true });
  if (what === 'move') { const [x, y] = petWin.getPosition(); petWin.setPosition(Math.round(x + v.dx), Math.round(y + v.dy)); }
  if (what === 'moved') { const [x, y] = petWin.getPosition(); toMain({ type: 'moved', x, y }); }
  // 点一下＝理 TA：不跳主窗口，TA 在桌面上当场回你（主窗口在后台算好那句话发回来）
  if (what === 'click') toMain({ type: 'poke' });
  if (what === 'dbl') { showMain(); toMain({ type: 'chat' }); }
  if (what === 'menu') {
    Menu.buildFromTemplate([
      { label: '理 TA 一下', click: () => toMain({ type: 'poke' }) },
      { label: '去和 TA 聊天', click: () => { showMain(); toMain({ type: 'chat' }); } },
      { label: '返回谷雨（打开主窗口）', click: () => showMain() },
      { label: '立绘和设置', click: () => { showMain(); toMain({ type: 'menu' }); } },
      { label: '先收起小 TA', click: () => { if (petWin) petWin.close(); } },
      { type: 'separator' },
      { label: '退出谷雨', click: () => { quitting = true; app.quit(); } }
    ]).popup({ window: petWin });
  }
});
app.on('before-quit', () => { quitting = true; });

// ⬆️ 292 热更新：网页那边（js/92c）发现 guyu.pw 上有新版本 → 这里按 latest.json 的清单只下载变了的文件，
//    放进存档目录的 hot-www；下次启动时如果 hot-www 的版本比 exe 自带的新，就拦下 file:// 请求，app/ 里的文件优先读 hot-www 的。
//    页面地址不变（还是 app/index.html），所以 localStorage / 存档都还是原来那份。exe 重新打包成更新的版本后，自动用回自带的。
const { protocol: gyProtocol, net: gyNet } = require('electron');
const { pathToFileURL: gyToUrl, fileURLToPath: gyFromUrl } = require('url');
const gyCrypto = require('crypto');
const GY_APP_DIR = path.join(__dirname, 'app');
const gyHotDir = () => path.join(app.getPath('userData'), 'hot-www');
const gyVerOf = f => { try { const m = fs.readFileSync(f, 'utf8').match(/GY_VERSION\s*=\s*(\d+)/); return m ? +m[1] : 0; } catch (e) { return 0; } };
const GY_HOT = { done: 0, total: 0, busy: false };
function gyMissingWebFiles(dir) {
  try {
    const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
    const refs=[...html.matchAll(/["'](?:\.\/)?([^"'\s<>?]+\.(?:css|js))(?:\?[^"']*)?["']/g)].map(m=>m[1]).filter(p=>!p.includes(':')&&!p.startsWith('/'));
    return [...new Set(refs)].filter(p=>!fs.existsSync(path.join(dir,p)));
  } catch(e) { return ['index.html']; }
}
function gyHotInstall() {
  const hv = gyVerOf(path.join(gyHotDir(), 'index.html')), bv = gyVerOf(path.join(GY_APP_DIR, 'index.html'));
  logBoot(`热更新：exe 自带 v${bv}，下载的 v${hv || '无'}`);
  if (!hv || hv <= bv) return;
  const missing=gyMissingWebFiles(gyHotDir());
  if(missing.length){logBoot('热更新资源不完整，使用安装包自带页面：'+missing.join(', '));return;}
  const base = path.normalize(GY_APP_DIR).toLowerCase() + path.sep;
  gyProtocol.handle('file', req => {
    try {
      const n = path.normalize(gyFromUrl(req.url));
      if (n.toLowerCase().startsWith(base)) {
        const h = path.join(gyHotDir(), n.slice(base.length));
        if (fs.existsSync(h)) return gyNet.fetch(gyToUrl(h).toString(), { bypassCustomProtocolHandlers: true });
      }
    } catch (e) {}
    return gyNet.fetch(req, { bypassCustomProtocolHandlers: true });
  });
  logBoot('热更新：用 hot-www 里的 v' + hv);
}
// ------------------------------------------------------------------
// 📦 308：电脑版自己换成新的 exe（大更新：main.js 这类网页更新换不到的东西）
//   页面里 gyDesk.self('ver') 拿版本号；gyDesk.self('update', 'https://guyu.pw/dl/pc') 下载新 exe 到旧 exe 旁边（.new），
//   然后起一个隐藏的 PowerShell：等谷雨关掉 → 把新的盖到旧的上面 → 重新打开。存档在 exe 旁边的文件夹里，不动。
//   只有便携版（PORTABLE_EXECUTABLE_FILE 有值）能换；直接跑 electron . 的开发模式不换。
// ------------------------------------------------------------------
ipcMain.handle('gy-self', async (e, op, a) => {
  const exe = process.env.PORTABLE_EXECUTABLE_FILE || '';
  if (op === 'ver') return { v: app.getVersion(), canSwap: !!exe };
  if (op !== 'update') throw new Error('不认识的操作');
  if (!exe) throw new Error('不是便携版，没法自己换');
  const tmp = exe + '.new';
  const send = p => { try { e.sender.send('gy-self-prog', p); } catch (er) {} };
  let lastErr = null;
  for (let t = 0; t < 3; t++) {
    try {
      const r = await gyNet.fetch(String(a || 'https://guyu.pw/dl/pc'), { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const total = +r.headers.get('content-length') || 0;
      const out = fs.createWriteStream(tmp);
      const rd = r.body.getReader(); let got = 0, last = 0;
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        got += value.length;
        if (!out.write(Buffer.from(value))) await new Promise(ok => out.once('drain', ok));
        if (Date.now() - last > 300) { last = Date.now(); send({ got, total }); }
      }
      await new Promise((ok, no) => out.end(er => er ? no(er) : ok()));
      const sz = fs.statSync(tmp).size;
      if (sz < 5 * 1048576 || (total && sz !== total)) throw new Error('下下来的文件不完整（' + sz + '）');
      const head = Buffer.alloc(2); const fd = fs.openSync(tmp, 'r'); fs.readSync(fd, head, 0, 2, 0); fs.closeSync(fd);
      if (head.toString() !== 'MZ') throw new Error('下下来的不是 exe');
      send({ got: sz, total: sz, done: true });
      lastErr = null; break;
    } catch (er) { lastErr = er; try { fs.unlinkSync(tmp); } catch (x) {} }
  }
  if (lastErr) throw lastErr;
  // 换 exe 的小脚本：PowerShell 用 -EncodedCommand（UTF-16），中文路径不会乱码
  const q = s => "'" + String(s).replace(/'/g, "''") + "'";
  const ps = `$new=${q(tmp)};$exe=${q(exe)};$ok=$false;` +
    `for($i=0;$i -lt 120;$i++){Start-Sleep -Milliseconds 500;try{Move-Item -LiteralPath $new -Destination $exe -Force -ErrorAction Stop;$ok=$true;break}catch{}};` +
    `Start-Process -FilePath $exe`;
  const enc = Buffer.from(ps, 'utf16le').toString('base64');
  gySpawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-EncodedCommand', enc], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  logBoot('大更新：新 exe 下好了，退出后换上');
  setTimeout(() => { quitting = true; app.quit(); }, 600);
  return { ok: true };
});
ipcMain.handle('gy-hot', async (e, op, a) => {
  if (op === 'progress') return { done: GY_HOT.done, total: GY_HOT.total };
  if (op === 'restart') { app.relaunch(); app.exit(0); return true; }
  if (op === 'latest') { const r = await gyNet.fetch(String(a)); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  if (op !== 'apply') return null;
  if (GY_HOT.busy) return { ok: false, err: '已经在更新了' };
  GY_HOT.busy = true;
  const tmp = gyHotDir() + '-new';
  try {
    const baseUrl = String((a && a.base) || 'https://guyu.pw/').replace(/\/?$/, '/');
    const L = await (await gyNet.fetch(baseUrl + 'update/latest.json?fresh=' + Date.now())).json();
    const files = L.files || {}, keys = Object.keys(files);
    if (!keys.length) throw new Error('更新清单是空的');
    fs.rmSync(tmp, { recursive: true, force: true });
    GY_HOT.total = keys.length; GY_HOT.done = 0;
    const sha = b => gyCrypto.createHash('sha1').update(b).digest('hex');
    let n = 0;
    // 297：以前一个一个排队下，文件多的时候很慢；现在 6 个一起下。校验对不上（刚部署完偶尔拿到旧文件）自动重下，最多 3 次。
    const getOne = async k => {
      const want = files[k][0], dst = path.join(tmp, k);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      let got = null;
      for (const src of [path.join(gyHotDir(), k), path.join(GY_APP_DIR, k)]) { try { const b = fs.readFileSync(src); if (sha(b) === want) { got = b; break; } } catch (er) {} }
      if (!got) {
        let lastErr = null;
        for (let i = 0; i < 3 && !got; i++) {
          try {
            const r = await gyNet.fetch(baseUrl + k.split('/').map(encodeURIComponent).join('/') + '?v=' + L.ver + (i ? '&r=' + Date.now() : ''), i ? { cache: 'no-store' } : undefined);
            if (!r.ok) throw new Error(k + ' 下载失败（HTTP ' + r.status + '）');
            const b = Buffer.from(await r.arrayBuffer());
            if (sha(b) !== want) throw new Error(k + ' 校验没对上');
            got = b;
          } catch (er) { lastErr = er; await new Promise(res => setTimeout(res, 600 * (i + 1))); }
        }
        if (!got) throw lastErr || new Error(k + ' 没下下来');
        n++;
      }
      fs.writeFileSync(dst, got); GY_HOT.done++;
    };
    let qi = 0, failed = null;
    const worker = async () => { while (qi < keys.length && !failed) { const k = keys[qi++]; try { await getOne(k); } catch (er) { failed = er; } } };
    await Promise.all(Array.from({ length: 6 }, worker));
    if (failed) throw failed;
    const missing=gyMissingWebFiles(tmp);
    if(missing.length)throw new Error('更新包缺少页面资源，已保留原版本：'+missing.join(', '));
    fs.rmSync(gyHotDir(), { recursive: true, force: true });
    fs.renameSync(tmp, gyHotDir());
    logBoot(`热更新：下好了 v${L.ver}（新下载 ${n} 个文件）`);
    return { ok: true, n, ver: L.ver };
  } catch (err) {
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (er) {}
    logBoot('热更新失败：' + ((err && err.message) || err));
    return { ok: false, err: (err && err.message) || String(err) };
  } finally { GY_HOT.busy = false; }
});

function createWindow() {
  const state = loadWindowState();

  mainWindow = new BrowserWindow({
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: 380,
    minHeight: 560,
    title: '谷雨',
    icon: path.join(__dirname, 'build', 'icon.ico'),
    backgroundColor: '#ffffff',
    show: false,
    webPreferences: {
      // ⚠️ 关掉同源策略。原因：谷雨要直接 fetch 各家 AI 接口（含各种中转），
      // 页面本身是 file:// 起源，开着同源策略这些请求会被浏览器拦掉——
      // 以前那个 bat 用 --disable-web-security 也是同一个道理，这里只是把它挪进了程序内部。
      //
      // 代价：页面里的脚本能读本机文件。所以「设置 → 允许执行注入脚本」这个开关
      // 保持默认关闭，别一边开着它一边导入来路不明的角色卡。
      webSecurity: false,
      // 渲染进程不给 Node 能力，角色卡脚本就算跑起来也碰不到文件系统 API
      nodeIntegration: false,
      contextIsolation: true,
      spellcheck: false,
      // 🎧「一起听 · 一起看」要在应用里开网易云 / QQ 音乐 / B 站的官方网页（js/75）
      webviewTag: true,
      // 🧸 给页面一个 window.gyDesk（只有控制桌面小 TA 的几个方法）
      preload: (PRELOADS = PRELOADS || writePreloads()).main,
    },
  });

  // 🎧 开进来的官方网页：按普通网页的安全规矩来（开同源策略、没有 Node），登录状态存在 persist:gymedia 里一直留着
  mainWindow.webContents.on('will-attach-webview', (e, prefs, params) => {
    delete prefs.preload;
    prefs.nodeIntegration = false; prefs.contextIsolation = true; prefs.webSecurity = true;
    if (!/^https?:/i.test(params.src || '')) { e.preventDefault(); return; }
    params.partition = 'persist:gymedia';
  });

  if (state.maximized) mainWindow.maximize();

  const indexPath = path.join(__dirname, 'app', 'index.html');
  logBoot(`加载页面: ${indexPath}`);
  mainWindow.loadFile(indexPath).then(
    () => logBoot('页面加载完成'),
    err => {
      logBoot(`页面加载失败: ${(err && err.message) || err}`);
      dialog.showErrorBox('谷雨打不开',
        `页面加载失败：\n${indexPath}\n\n${(err && err.message) || err}\n\n` +
        `多半是打包时 app 文件夹没同步进来。\n重新运行一次「一键打包exe.bat」试试。\n\n日志：${logPath}`);
    });

  // 等页面画好再显示，避免先闪一下白屏
  //
  // ⚠️ "exe 里输入框不显示光标"就出在这一段。show:false + 后面 show() 这个写法，
  // 在 Windows 上窗口会出现、看起来也是激活的，但**键盘焦点不一定真的给到了渲染进程**
  // ——网页那边没拿到焦点，浏览器就不画光标（caret 只在获得焦点的文档里闪）。
  // 表现就是：窗口好好的、鼠标能点，光标死活不出来，点一下输入框有时才好。
  // 第一版修法（show 之后调一次 focus + webContents.focus）**没修好**，实测症状照旧：
  // 窗口起来了、鼠标能点，但所有输入框都打不了字，切出去再切回来就正常了。
  // "切回来就好"这条说明 mainWindow.on('focus') 里那句 webContents.focus() 是有效的，
  // 只是首次显示的时候调它等于白调——Windows 那时候还没把前台激活权给到这个窗口，
  // 窗口没被系统激活，webContents.focus() 就是个空操作。
  //
  // 根源是 show:false → 后面手动 show() 这个写法：这次 show 不是用户点出来的，
  // Windows 会拒绝把前台权交给它（防止程序抢焦点的机制）。
  // 所以改成"逐级加码 + 每一级都记日志"：
  //   ① 常规：app.focus({steal:true}) → 窗口 focus → 网页 focus
  //   ② 150ms 后没拿到：blur 再 focus，强制走一遍完整的焦点切换（等价于手动 alt-tab）
  //   ③ 600ms 后还没拿到：置顶一下再取消，Windows 上这招能强行拿到前台激活权
  // 每一级都只在"确实还没拿到"的时候才执行，正常情况下第①级就结束了，不会有闪烁。
  // 日志会写进 启动日志.txt，万一还是不行，看日志就知道卡在哪一级，不用再猜。
  const focusState = () => {
    try {
      return 'win=' + mainWindow.isFocused() + ' web=' + mainWindow.webContents.isFocused();
    } catch (e) { return '(读不到)'; }
  };
  const grabWebFocus = () => { try { mainWindow.webContents.focus(); } catch (e) {} };
  const hasWebFocus = () => { try { return mainWindow.webContents.isFocused(); } catch (e) { return false; } };
  const alive = () => mainWindow && !mainWindow.isDestroyed();

  const showAndFocus = () => {
    if (!alive()) return;
    mainWindow.show();
    // Windows 专用：把前台激活权抢过来。不加这句，下面两个 focus 经常都是空操作。
    if (process.platform === 'win32') { try { app.focus({ steal: true }); } catch (e) {} }
    mainWindow.focus();
    grabWebFocus();
    logBoot('① 显示并请求焦点 → ' + focusState());

    setTimeout(() => {
      if (!alive() || hasWebFocus()) return;
      logBoot('② 网页仍未拿到焦点，强制走一遍焦点切换 → ' + focusState());
      try { mainWindow.blur(); mainWindow.focus(); } catch (e) {}
      grabWebFocus();
    }, 150);

    setTimeout(() => {
      if (!alive() || hasWebFocus()) return;
      logBoot('③ 还是没拿到，用置顶强行激活 → ' + focusState());
      try {
        mainWindow.setAlwaysOnTop(true);
        mainWindow.focus();
        mainWindow.setAlwaysOnTop(false);
      } catch (e) {}
      grabWebFocus();
      setTimeout(() => { if (alive()) logBoot('④ 最终焦点状态 → ' + focusState()); }, 200);
    }, 600);
  };
  mainWindow.once('ready-to-show', () => { logBoot('ready-to-show'); showAndFocus(); });
  // 页面加载完再补一次：ready-to-show 有时早于渲染进程真正就绪
  mainWindow.webContents.on('did-finish-load', () => { if (alive() && mainWindow.isVisible()) grabWebFocus(); });

  // 从任务栏点回来、或者从别的程序切回来时，同样把焦点交还给网页。
  // （这条本来就是对的——你"切出去再切回来就能打字"，靠的就是它。）
  mainWindow.on('focus', () => { grabWebFocus(); });
  mainWindow.on('restore', () => { grabWebFocus(); });
  mainWindow.on('show', () => { grabWebFocus(); });

  // ------------------------------------------------------------------
  // 焦点看门狗
  //
  // 不去猜"焦点会在什么时候丢"，直接盯**结果**：
  // 只要出现「窗口是激活的，但网页那层没有焦点」这种自相矛盾的状态，就把它修回来。
  //
  // 已知会造成这个状态的是原生弹窗（alert/confirm/prompt）——用户实测是导入备份
  // 之后必现，因为那一支最后会 alert 一下。渲染进程那边也包了一层去抢焦点
  // （见 js/01 开头），这里是第二道保险：万一还有别的没想到的路径能弄丢焦点，
  // 最多两秒也会被这条捞回来，不用再靠"把窗口切出去再切回来"。
  //
  // 开销可以忽略：两秒一次，就读两个布尔值。修好时记一次日志，方便回头看它到底救过几次。
  // ------------------------------------------------------------------
  let focusFixCount = 0;
  const focusWatchdog = setInterval(() => {
    if (!alive() || !mainWindow.isVisible()) return;
    try {
      if (mainWindow.isFocused() && !mainWindow.webContents.isFocused()) {
        grabWebFocus();
        focusFixCount++;
        // 只记前几次，别把日志刷爆
        if (focusFixCount <= 5) {
          logBoot(`[焦点看门狗] 窗口是激活的但网页没焦点，已抢回（第 ${focusFixCount} 次）`);
        }
      }
    } catch (e) {}
  }, 2000);
  mainWindow.on('closed', () => clearInterval(focusWatchdog));

  // ------------------------------------------------------------------
  // 把「网页里发生了什么」也记进启动日志
  //
  // 上一轮日志证明了窗口和网页的焦点都拿到了（win=true web=true），
  // 但界面点了没反应 —— 说明问题在网页那一层，不在主进程。
  // 而网页那层的报错平时只有开发者工具能看到，用户不一定会开。
  // 这里把渲染进程的 console 错误、崩溃、卡死、资源加载失败统统转写进同一份
  // 启动日志.txt，用户照旧把那个文件发出来就够了。
  // ------------------------------------------------------------------
  mainWindow.webContents.on('console-message', (...args) => {
    try {
      let level, message, line, sourceId;
      // Electron 新版把这些合进了一个事件对象，老版是分开的参数，两种都兼容
      const a0 = args[0];
      if (a0 && typeof a0 === 'object' && typeof a0.message === 'string') {
        level = a0.level; message = a0.message; line = a0.lineNumber; sourceId = a0.sourceId;
      } else {
        level = args[1]; message = args[2]; line = args[3]; sourceId = args[4];
      }
      const isBad = level === 'error' || level === 'warning' || level === 2 || level === 3;
      if (!isBad) return;
      logBoot(`[网页${(level === 'error' || level === 3) ? '报错' : '警告'}] ${message}` +
              (sourceId ? `   @ ${String(sourceId).split(/[\\/]/).pop()}:${line}` : ''));
    } catch (e) { /* 记日志本身不能出事 */ }
  });
  mainWindow.webContents.on('did-fail-load', (e, code, desc, url) => {
    logBoot(`[资源加载失败] ${code} ${desc} ${url}`);
  });
  mainWindow.webContents.on('render-process-gone', (e, details) => {
    logBoot('!!! 渲染进程没了: ' + JSON.stringify(details));
  });
  // 这两条最值钱：直接告诉我们主线程是不是被卡住了 —— "点了没反应"最常见的成因
  mainWindow.webContents.on('unresponsive', () => logBoot('!!! 页面无响应（主线程被卡住了）'));
  mainWindow.webContents.on('responsive', () => logBoot('页面恢复响应'));

  // 起来 6 秒之后，主动问网页几个问题，把答案写进日志。
  // 这几项基本能定位"点了没反应"到底是哪一类：
  //   启动完成了吗 / 有没有东西盖在最上层 / 样式表加载了没 / 焦点在哪个元素上
  setTimeout(() => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.executeJavaScript(`(function () {
      try {
        var covers = [];
        var all = document.body ? document.body.querySelectorAll('*') : [];
        for (var i = 0; i < all.length; i++) {
          var el = all[i], cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          if (cs.position !== 'fixed' && cs.position !== 'absolute') continue;
          var r = el.getBoundingClientRect();
          if (r.width > innerWidth * 0.8 && r.height > innerHeight * 0.8) {
            covers.push('<' + el.tagName.toLowerCase() + ' id=' + (el.id || '-') +
                        ' class=' + String(el.className || '-').slice(0, 30) + ' z=' + cs.zIndex + '>');
          }
        }
        var mid = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
        return JSON.stringify({
          启动完成: !!window.__guyuBooted,
          文档有焦点: document.hasFocus(),
          焦点元素: document.activeElement ? (document.activeElement.tagName + '#' + (document.activeElement.id || '')) : null,
          样式表数: document.styleSheets.length,
          盖住大半屏的元素: covers,
          屏幕正中点到的是: mid ? ('<' + mid.tagName.toLowerCase() + ' id=' + (mid.id || '-') + '>') : null,
          有没有聊天输入框: !!document.getElementById('chatInput'),
          正文开头: (document.body ? (document.body.innerText || '') : '').replace(/\\s+/g, ' ').slice(0, 100)
        });
      } catch (e) { return 'probe error: ' + (e && e.message); }
    })()`, true).then(
      r => logBoot('页面自检 → ' + r),
      err => logBoot('页面自检失败 → ' + ((err && err.message) || err))
    );
  }, 6000);

  // 兜底：万一 ready-to-show 因为页面异常一直不触发，也要把窗口显示出来，
  // 否则用户看到的就是"进程在跑但没有窗口"，比直接报错还难查。
  setTimeout(() => {
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) {
      logBoot('ready-to-show 超时未触发，强制显示窗口');
      showAndFocus();
    }
  }, 10000);

  // 最大化前记一下还原尺寸，不然下次启动会以最大化时的尺寸当默认窗口大小
  mainWindow.on('maximize', () => { mainWindow.__restoreBounds = mainWindow.getNormalBounds(); });
  mainWindow.on('close', e => {
    saveWindowState(mainWindow);
    // 🧸 小 TA 在桌面上时：× 只是藏起窗口，程序接着跑（右键小 TA →「退出」才真退出）
    if (!quitting && petWin && !petWin.isDestroyed()) { e.preventDefault(); mainWindow.hide(); }
  });
  mainWindow.on('closed', () => { mainWindow = null; });

  // 站外链接一律丢给系统浏览器，不在应用窗口里打开
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) { shell.openExternal(url); return { action: 'deny' }; }
    return { action: 'allow' };
  });
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) { e.preventDefault(); shell.openExternal(url); }
  });

  // 渲染进程崩了给个明确提示，而不是窗口白着让人以为卡死
  mainWindow.webContents.on('render-process-gone', (e, details) => {
    dialog.showErrorBox('谷雨崩溃了', `渲染进程异常退出：${details.reason}\n\n存档在：${app.getPath('userData')}\n重启一下试试。`);
  });
}

// ------------------------------------------------------------------
// 菜单
// ------------------------------------------------------------------
function buildMenu() {
  const template = [
    {
      label: '文件',
      submenu: [
        {
          label: '打开存档所在文件夹',
          click: () => shell.openPath(app.getPath('userData')),
        },
        { type: 'separator' },
        { role: 'quit', label: '退出' },
      ],
    },
    {
      label: '编辑',
      submenu: [
        { role: 'undo', label: '撤销' },
        { role: 'redo', label: '重做' },
        { type: 'separator' },
        { role: 'cut', label: '剪切' },
        { role: 'copy', label: '复制' },
        { role: 'paste', label: '粘贴' },
        { role: 'selectAll', label: '全选' },
      ],
    },
    {
      label: '视图',
      submenu: [
        { role: 'reload', label: '刷新' },
        { role: 'forceReload', label: '强制刷新' },
        { type: 'separator' },
        { role: 'resetZoom', label: '实际大小' },
        { role: 'zoomIn', label: '放大' },
        { role: 'zoomOut', label: '缩小' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: '全屏' },
        { role: 'toggleDevTools', label: '开发者工具' },
      ],
    },
    {
      label: '帮助',
      submenu: [
        {
          label: '关于',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: '关于谷雨',
              message: '谷雨 桌面版',
              detail:
                `版本：${app.getVersion()}\n` +
                `Electron：${process.versions.electron}\n` +
                `Chromium：${process.versions.chrome}\n\n` +
                `存档位置：\n${app.getPath('userData')}\n\n` +
                `本应用为 AI 生成，分享内容时请标明。`,
              buttons: ['知道了'],
            });
          },
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ------------------------------------------------------------------
// 生命周期
// ------------------------------------------------------------------

// 只允许开一个实例：开第二个时把已有窗口顶到前面，
// 避免两个窗口同时读写同一份 IndexedDB 把存档写坏。
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  // 已经有一个谷雨在跑，本次直接退出、把已有窗口顶到前面。
  // 注意：如果上一次是崩溃退出、进程还残留在后台（任务管理器里能看到但没有窗口），
  // 之后每次双击都会走到这里、闪一下就没 —— 这正是"打不开"最常见的原因，
  // 所以这里一定要留下日志，诊断脚本会把它读出来。
  logBoot('已有另一个谷雨实例在运行，本次启动退出。');
  logBoot('如果屏幕上并没有谷雨窗口，说明后台残留了僵尸进程 —— 到任务管理器结束「谷雨」再试。');
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  // 🎧 网页里的播放器不用先点一下才能出声
  app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
  // 🎧 小窗里的网站要开新窗口（比如 QQ 音乐的播放页、登录弹窗）：就在小窗里打开，不另起一个窗口
  app.on('web-contents-created', (e, contents) => {
    if (contents.getType() !== 'webview') return;
    contents.setWindowOpenHandler(({ url }) => {
      if (/^https?:/i.test(url)) { contents.loadURL(url); }
      return { action: 'deny' };
    });
  });

  app.whenReady().then(() => {
    logBoot('app ready');
    try { gyHotInstall(); } catch (e) { logBoot('热更新没装上：' + ((e && e.message) || e)); }
    try {
      buildMenu();
      createWindow();
    } catch (e) {
      fatal('创建窗口', e);
      return;
    }
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  }).catch(e => fatal('app.whenReady', e));

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
