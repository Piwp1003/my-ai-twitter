/* v385 · Approved music layout, backed by the existing music and music-box stores. */
const muIcon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${muPaths[({grid:'box',roam:'fm'})[n]||n]||muPaths.music}</svg>`;
const muBtn = (text, fn, cls='btn', label='') => `<button class="${cls}" onclick="${fn}"${label?` aria-label="${esc(label)}"`:''}>${text}</button>`;
const muCv = (s, cls='') => { const im=coverImg(s);return `<span class="cover ${cls}">${im?`<img src="${esc(im)}" alt="">`:`<svg viewBox="0 0 200 200" aria-hidden="true"><rect width="200" height="200" fill="#a6b3ad"/><circle cx="140" cy="65" r="58" fill="#d8d0b9"/><path d="M0 150Q60 80 100 135T200 110V200H0Z" fill="#7c908b"/><path d="M0 177Q55 140 90 165T200 150V200H0Z" fill="#b6c1b6"/><path d="M27 30h38M27 37h23" stroke="white" opacity=".6"/><text x="27" y="65" fill="white" font-size="12">MUSIC FOR YOU</text></svg>`}</span>`; };
let muNativeTab='home', muNativeTick=null;
function muNativeNow() {
    const bi=window.gymNowInfo?.();
    if(bi){const known=Object.values(D.songs).find(s=>s.bid===bi.id);if(known&&(known.t!==bi.title||known.a!==bi.artist)){known.t=bi.title;known.a=bi.artist;saveD();}}
    if(bi && (bi.playing || !NOW || NOW.real && (!songOf(NOW.id) || songOf(NOW.id).bid!==bi.id))) {
        const s=syncBox().find(s=>s.bid===bi.id); if(s && (!NOW || NOW.id!==s.id)) {NOW={id:s.id,real:1,t0:Date.now(),dur:0};if(bi.playing){addPlay('me',s);listening().forEach(cid=>addPlay('c:'+cid,s));}}
    }
    return nowInfo();
}
function muNativeRows(ids) {
    const list=ids.map(songOf).filter(Boolean), n=muNativeNow();
    return `<div class="table-labels"><span>#</span><span>歌曲 / 歌手</span><span>专辑</span><span>时长</span><span></span></div>${list.map((s,i)=>{const tr=box()?.tracks.find(t=>t.id===s.bid);return `<div class="track-row ${n?.s.id===s.id?'current':''}"><span class="track-no">${String(i+1).padStart(2,'0')}</span><button class="track-title" onclick="gysMu.playIn(${esc(JSON.stringify(list.map(s=>s.id)))},${i})">${muCv(s)}<span class="track-copy"><b>${esc(s.t)}${playable(s)?'<i class="badge local">音源</i>':s.ta?'<i class="badge">原创</i>':''}</b><small>${esc(s.a||'未知歌手')}</small></span></button><span class="track-album">${esc(s.al||'单曲')}</span><span class="track-duration">${tr?.dur?mmss(tr.dur):'—'}</span>${muBtn(muIcon('more'),`gysMu.menu('${s.id}')`,'track-more','歌曲更多操作')}</div>`}).join('')||'<div class="empty">还没有歌曲，打开音乐盒添加音频，或搜索你喜欢的歌。</div>'}`;
}
function muNativeLists() {
    return `<div class="playlist-grid"><button class="playlist-card" onclick="gysMu.shared()">${muCv(null)}<b>我们的共享歌单</b><small>你一首，我一首</small></button>${D.lists.slice(0,4).map(l=>`<button class="playlist-card" onclick="gysMu.list('${l.id}')">${l.cover?`<span class="cover"><img src="${esc(l.cover)}" alt=""></span>`:muCv(songOf(l.ids[0]))}<b>${esc(l.name)}</b><small>${l.ids.length} 首 · ${esc(nameOf(l.by))}</small></button>`).join('')}<button class="playlist-card" onclick="gysMu.askList()">${muCv(null)}<b>叫 TA 做一张歌单</b><small>把此刻的心情交给 TA</small></button></div>`;
}
function muNativeHome() {
    if(!D.daily || D.daily.day!==X.day())genDaily(); syncBox();
    const first=songOf(D.daily?.ids?.[0]), recent=[...new Set(D.hist.map(x=>x.id))];
    return `<section class="page"><div class="page-heading"><div><p class="eyebrow">MUSIC FOR YOUR MOMENTS</p><h1>给今天，一点旋律。</h1><p>你喜欢的音乐，和想一起分享的人。</p></div><small class="date-note">${new Date().getMonth()+1}月${new Date().getDate()}日</small></div><article class="hero"><div class="hero-copy"><p class="eyebrow">DAILY SELECTION / ${new Date().getDate()}</p><h2>把日落，<br>装进今天的耳机。</h2><p>${first?'为你选了《'+esc(first.t)+'》，点开听听。':'为普通的一天，留一段柔软的时间。'}</p>${muBtn(muIcon('play')+' 今日推荐','gysMu.daily()')}</div><div class="hero-record">${muCv(first)}</div></article><div class="shortcuts">${[['calendar','每日推荐','gysMu.daily()'],['roam','私人 FM',"gysMu.nav('fm')"],['chart','排行榜','gysMu.charts()'],['music','深夜电台','gysMu.podcasts()'],['people','一起听','gysMu.listenPage()']].map(([ic,n,fn])=>muBtn('<span>'+muIcon(ic)+'</span>'+n,fn,'')).join('')}</div><div class="section-head"><h2>刚好，想让你听见</h2>${muBtn('全部歌单 ›','gysMu.listsAll()','')}</div>${muNativeLists()}<div class="section-head"><h2>最近常听</h2>${muBtn('播放记录 ›','gysMu.recent()','')}</div>${muNativeRows(recent.length?recent.slice(0,5):Object.keys(D.songs).slice(0,5))}</section>`;
}
function muNativeMe() {
    syncBox();if(syncOn()&&Date.now()-((D.last||{}).syncLists||0)>12*3600e3&&!BUSY.sl)setTimeout(()=>M.syncLists(1),50);
    const p=G.prof(APP,'me');
    return `<section class="page"><div class="profile-header">${G.av(APP,'me',64)}<div><h1>${esc(p.nick)}</h1><p>今天也留一点时间，给喜欢的音乐。</p></div>${muBtn('编辑资料','gysMu.editMe()')}</div><div class="stats"><div><b>${(D.likes.me||[]).length}</b><small>喜欢的歌</small></div><div><b>${D.lists.filter(l=>l.by==='me').length}</b><small>创建歌单</small></div><div><b>${D.hist.length}</b><small>听歌记录</small></div></div><div class="me-links">${[['heart','我喜欢的音乐','gysMu.likedList()'],['clock','最近播放','gysMu.recent()'],['box','音乐盒','gysMu.box()'],['music','TA 写给你的歌','gysMu.taSongs()'],['people','一起听','gysMu.listenPage()'],['list','新建歌单','gysMu.newList()'],['chart','听歌排行',"gysMu.rankPage('me')"],['note','听歌报告','gysMu.report()'],['person','装扮与背景','gysMu.dress()'],['music','播客 / 留声机','gysMu.podcasts()'],['search','在线音乐 / 账号登录','gysMu.onlinePage()'],['settings','设置 / 同步 / 导出','gysMu.settings()']].map(([i,n,f])=>muBtn(muIcon(i)+n,f,'')).join('')}</div><div class="section-head"><h2>我的歌单</h2>${muBtn('歌单广场 ›','gysMu.listsAll()','')}</div>${muNativeLists()}<div class="section-head"><h2>音乐好友</h2></div><div class="mu-native-people">${G.chars().map(c=>muBtn(G.av(APP,'c:'+c.id,32)+esc(c.name),`gysMu.prof('c:${c.id}')`)).join('')||'<p class="small-note">添加角色后，可以查看 TA 的音乐主页和匹配度。</p>'}</div></section>`;
}
function muNativeHead() {
    return `<header class="topbar">${muBtn(muIcon('back'),"GYS.close('music')",'back-btn','关闭网易云音乐')}<span class="mobile-brand">${muIcon('disc')}</span><form class="search" onsubmit="event.preventDefault();gysMu.search(this.elements.q.value)">${muIcon('search')}<input name="q" aria-label="搜索歌曲" placeholder="搜索歌曲、歌手、歌单"></form><div class="top-tools">${muBtn(muIcon('box')+'<span>音乐盒</span>','gysMu.box()','box-entry','打开音乐盒')}${muBtn(muIcon('settings'),'gysMu.settings()','settings-button','音乐设置')}${muBtn(G.av(APP,'me',30),"gysMu.nav('me')",'profile-button','我的音乐')}</div></header>`;
}
function muNativeSidebar() {
    const nav=(key,ic,text,fn)=>muBtn(muIcon(ic)+text,fn||`gysMu.nav('${key}')`,'nav-item '+(muNativeTab===key&&!G.top(APP)?'active':'')+(key==='box'?' box-nav':''));
    return `<aside class="sidebar"><div class="brand"><span>${muIcon('disc')}</span>网易云音乐</div><nav>${nav('home','disc','发现音乐')}${nav('fm','roam','私人 FM')}${nav('post','note','音乐笔记')}${nav('me','person','我的音乐')}</nav><div class="nav-label">音乐工具</div><nav>${nav('box','grid','音乐盒','gysMu.box()')}${nav('together','people','一起听','gysMu.listenPage()')}</nav><div class="nav-label">我的歌单 ${muBtn('＋','gysMu.newList()','','新建歌单')}</div><div class="mini-list">${muBtn(muIcon('heart')+'我喜欢的音乐','gysMu.likedList()','')}${D.lists.filter(l=>l.by==='me').slice(0,8).map(l=>muBtn(muIcon('list')+esc(l.name),`gysMu.list('${l.id}')`,'')).join('')}</div><div class="sidebar-footer">${G.av(APP,'me',30)}<span>${esc(nameOf('me'))} · 今天也听一首</span>${muBtn(muIcon('settings'),'gysMu.settings()','','音乐设置')}</div></aside>`;
}
function muNativeProgress(n) {return `<div class="progress-row"><span data-mu-elapsed>${mmss(n.t)}</span><input type="range" data-mu-progress min="0" max="${n.d||0}" step=".1" value="${n.t}" aria-label="播放进度" oninput="gysMu.nativeSeek(this.value)"><span data-mu-duration>${mmss(n.d)}</span></div>`;}
function muNativeControls(n) {return `<div class="play-controls">${muBtn(muIcon('prev'),'gysMu.prev()','prev','上一首')}${muBtn(muIcon(n.playing?'pause':'play'),'gysMu.toggle()','main-play','播放或暂停')}${muBtn(muIcon('next'),'gysMu.next()','next','下一首')}</div>`;}
function muNativeDock() {
    const n=muNativeNow();if(!n)return `<footer class="dock mu-empty-dock"><span>♫ 从一首喜欢的歌开始</span>${muBtn(muIcon('box')+' 打开音乐盒','gysMu.box()','btn')}</footer>`;
    return `<footer class="dock"><button class="dock-song" onclick="gysMu.openPlayer()">${muCv(n.s)}<span><b>${esc(n.s.t)}</b><small>${esc(n.s.a||'未知歌手')}</small></span></button><div class="dock-center">${muNativeControls(n)}${muNativeProgress(n)}</div><div class="dock-tools">${muBtn(muIcon('heart'),`gysMu.like('${n.s.id}')`,'like-tool '+(liked('me',n.s.id)?'liked':''),'喜欢当前歌曲')}<span class="volume">${muIcon('volume')}<input type="range" min="0" max="1" step=".01" value="${box()?.volume??.8}" aria-label="音量" oninput="gymSetVolume(this.value)"></span>${muBtn(muIcon('float'),"gymSetDisplay('float')",'float-tool','切换悬浮窗')}${muBtn(muIcon('list'),'gysMu.queue()','','播放队列')}${muBtn(muIcon('box'),'gysMu.box()','','打开音乐盒')}</div></footer>`;
}
function muNativePlayer() {
    const n=muNativeNow();if(!n)return '<div class="empty">还没开始播放，选一首喜欢的歌吧。</div>';
    if(D.cfg.playerView==='flow')return muFlowHtml(n);
    const s=n.s,cid=tgCid(),lines=lyricsOf(s), timed=lyricsTimed(s)||[];
    return `<div class="mu-player mu-native-player ${n.playing?'':'paused'}"><div class="player-top">${muBtn(muIcon('down'),"GYS.back('music')",'','返回音乐页面')}<span>${cid?'和 '+esc(nameOf('c:'+cid))+' 一起听':'把此刻，交给音乐'}</span><div>${muBtn(muIcon('float'),"gysMu.playerDisplay('float')",'','切换悬浮窗')}${muBtn(muIcon('more'),`gysMu.menu('${s.id}')`,'','歌曲更多操作')}</div></div><div class="player-layout ${LYR?'lyrics-open':''}"><div class="record-side"><button class="record" onclick="gysMu.lyr()" aria-label="切换唱片与歌词">${muCv(s)}</button><div class="song-title-line"><div><h1>${esc(s.t)}</h1><p>${esc(s.a||'未知歌手')}${s.al?' · '+esc(s.al):''}</p></div>${muBtn(muIcon('heart'),`gysMu.like('${s.id}')`,liked('me',s.id)?'liked':'','喜欢当前歌曲')}</div>${muNativeProgress(n)}${muNativeControls(n)}<div class="player-actions">${muBtn(muIcon(mode()==='shuffle'?'shuffle':'repeat')+'<span>'+MODE_N[mode()]+'</span>','gysMu.mode()')}${muBtn(muIcon('chat')+'<span>评论</span>',`gysMu.cmts('${s.id}')`)}${muBtn(muIcon('people')+'<span>一起听</span>','gysMu.listenPage()')}${muBtn(muIcon('clock')+'<span>'+(TMR?tmrLeft():'定时')+'</span>','gysMu.timer()')}${muBtn(muIcon('list')+'<span>队列</span>','gysMu.queue()')}${muBtn(muIcon('box')+'<span>音乐盒</span>','gysMu.box()')}</div>${cid?`<button class="player-together" onclick="gysMu.tgChat()">${G.av(APP,'c:'+cid,25)} 和 ${esc(nameOf('c:'+cid))} 一起听 · ${tgMin(cid)} 分钟 · 聊两句 ›</button>`:''}<div class="player-source">${playable(s)?'音源：音乐盒':s.ta?'TA 写给你的歌':'未添加音源 · '+muBtn('在音乐盒添加音频','gysMu.box()','text-btn')}</div></div><div class="lyrics-side"><p class="lyric-heading">LYRICS / 歌词</p><div class="lyrics-lines">${(timed.length?timed.map(l=>({t:l.t,text:l.x})):lines.map((text,i)=>({t:n.d/Math.max(lines.length,1)*i,text}))).map(l=>muBtn(esc(l.text),`gysMu.nativeSeek(${l.t})`,'mu-native-lyric')?.replace('<button ','<button data-lyric-time="'+l.t+'" ')).join('')||'<p class="small-note">还没有歌词，可在音乐盒歌曲编辑里导入。</p>'}</div><div class="lyric-bottom">${muBtn('导入 / 编辑歌词','gysMu.box()','text-btn')}${muBtn('换播放背景','gysMu.pbg()','text-btn')}${muBtn('分享给 TA',`gysMu.share('${s.id}')`,'text-btn')}</div></div></div></div>`;
}
M.nativeSeek=v=>{const n=nowInfo();if(!n)return;v=Math.max(0,Math.min(n.d,+v||0));if(NOW.real)window.gymSeekTo?.(v);else if(NOW.paused)NOW.pausedAt=v*1000;else NOW.t0=Date.now()-v*1000;muNativeUpdate();};
M.nav=t=>{muNativeTab=t;G.tab(APP,t);};
M.box=t=>{if(!window.gymManagerHtml)return X.toast('音乐盒正在加载','稍后再试');if(G.top(APP)?.id==='music-box'){G.repaint(APP);if(t)gymTab(t);return;}G.push(APP,{id:'music-box',title:'音乐盒',html:()=>`<section class="page"><div class="page-heading"><div><p class="eyebrow">GUYU MUSIC BOX</p><h1>音乐盒</h1><p>你的音源、播放外观与一起听，都在这里。</p></div>${muBtn('在线找歌 / 登录','gysMu.onlinePage()')}</div><div id="gymEmbedded">${gymManagerHtml(t||undefined)}</div></section>`});t=null;};
M.toBox=()=>M.box();
M.podcasts=()=>G.push(APP,{title:'播客与电台',html:()=>podTab()});
M.listenPage=()=>G.push(APP,{id:'music-together',title:'一起听',html:()=>`<section class="page"><div class="page-heading"><div><h1>把这首歌，分享给 TA。</h1><p>同一首歌，也可以聊聊此刻的心情。</p></div>${muBtn('邀请 / 管理成员','gysMu.together()','btn primary')}</div>${listening().map(cid=>`<div class="together-card">${G.av(APP,'c:'+cid,44)}<div><b>${esc(nameOf('c:'+cid))}</b><p>已经一起听了 ${tgMin(cid)} 分钟</p></div>${muBtn('聊两句','gysMu.tgChat()')}${muBtn('音乐匹配度',`gysMu.match('c:${cid}')`)}</div>`).join('')}<div class="me-links">${muBtn('让 TA 点一首','gysMu.taPick()')}${muBtn('音乐口味 / 记忆 / 一起听设置',"gysMu.box('listen')")}</div></section>`});
M.playerDisplay=mode=>{G.back(APP);window.gymSetDisplay?.(mode);};
M.displayChanged=()=>{if(!G.isOpen(APP))return;const r=document.getElementById('gys_music');r.querySelector(':scope>.dock')?.remove();if(G.top(APP)?.id!=='player'&&gymDisplay()==='inline'){const nav=r.querySelector(':scope>.mobile-nav');if(nav)nav.insertAdjacentHTML('beforebegin',muNativeDock());else r.insertAdjacentHTML('beforeend',muNativeDock());}muNativeUpdate();};
M.openPlayer=()=>{if(!muNativeNow())return;const view={id:'player',title:'',cls:'mu-native-full',html:muNativePlayer};if(G.top(APP)?.id==='player')G.replace(APP,view);else G.push(APP,view);};
const muPreviousPlay=M.play;
M.play=async(id,quiet)=>{const s=songOf(id);if(!s)return;if(!playable(s)&&!s.on&&window.gymNowInfo?.()?.playing)window.gymToggle?.();await muPreviousPlay(id,true);if(quiet)G.repaint(APP);else M.openPlayer();};
M.local=()=>M.box('lib');
function muNativeUpdate() {
    if(!G.isOpen(APP))return;const n=muNativeNow();if(!n)return;
    const r=document.getElementById('gys_music');
    const dock=r.querySelector('.dock');if(dock&&dock.dataset.song!==n.s.id){dock.outerHTML=muNativeDock();r.querySelector('.dock').dataset.song=n.s.id;}
    r.querySelectorAll('[data-mu-elapsed]').forEach(e=>e.textContent=mmss(n.t));r.querySelectorAll('[data-mu-duration]').forEach(e=>e.textContent=mmss(n.d));
    r.querySelectorAll('[data-mu-progress]').forEach(e=>{if(document.activeElement!==e)e.value=n.t;e.max=n.d||0;e.style.setProperty('--pct',(n.d?n.t/n.d*100:0)+'%')});
    r.querySelectorAll('.main-play').forEach(e=>e.innerHTML=muIcon(n.playing?'pause':'play'));
    r.querySelectorAll('.mu-native-player').forEach(e=>e.classList.toggle('paused',!n.playing));
    if(D.cfg.playerView==='flow'&&G.top(APP)?.id==='player')muFlowSync(r,n);
    const ls=[...r.querySelectorAll('[data-lyric-time]')];let current=-1;ls.forEach((e,i)=>{if(+e.dataset.lyricTime<=n.t)current=i});ls.forEach((e,i)=>e.classList.toggle('active',i===current));
    if(!NOW.real&&!n.playing&&n.t>=n.d&&!NOW.ended){NOW.ended=1;M.next(1);}
}
function muNativeAfter(r,v) {
    r.classList.add('mu-native');const full=v?.id==='player';r.classList.toggle('full-player',full);
    r.classList.toggle('flow-player',full&&D.cfg.playerView==='flow');
    r.insertAdjacentHTML('afterbegin',muNativeSidebar());
    const brand=r.querySelector('.mobile-brand');if(brand){brand.setAttribute('role','button');brand.setAttribute('aria-label','关闭网易云音乐');brand.tabIndex=0;brand.onclick=()=>G.close(APP);brand.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')G.close(APP)};}
    const player=r.querySelector('.mu-native-player');if(player&&D.cfg.pbg){const bg=pbgStyle(nowInfo()?.s);player.style.setProperty('background',D.cfg.pbg.kind==='img'?`url("${D.cfg.pbg.v}") center / cover`:D.cfg.pbg.v,'important');}
    if(full){const top=r.querySelector('.player-top'),title=top?.querySelector(':scope>span');if(title)title.outerHTML=`<div class="mu-view-heading"><span>${title.innerHTML}</span><div class="mu-view-switch" role="group" aria-label="播放页展示方式">${[['record','唱片'],['flow','封面墙']].map(([k,n])=>`<button onclick="gysMu.setPlayerView('${k}')" aria-label="${n}视图" aria-pressed="${(D.cfg.playerView||'record')===k}">${n}</button>`).join('')}</div></div>`;if(D.cfg.playerView==='flow')muFlowBind(r);}
    if(!full&&(window.gymDisplay?.()||'inline')==='inline')r.insertAdjacentHTML('beforeend',muNativeDock());
    r.querySelector(':scope>.gys-tabs')?.remove();
    if(!full)r.insertAdjacentHTML('beforeend',`<nav class="mobile-nav">${[['home','disc','首页'],['fm','roam','漫游'],['box','grid','音乐盒'],['me','person','我的']].map(([k,i,n])=>muBtn(muIcon(i)+n,k==='box'?'gysMu.box()':`gysMu.nav('${k}')`,(!v&&muNativeTab===k||k==='box'&&v?.id==='music-box')?'active':'')).join('')}</nav>`);
    window.gymSetMusicContext?.(true,full);muNativeUpdate();
    clearInterval(muNativeTick);muNativeTick=setInterval(muNativeUpdate,1000);
}
G.app(APP,{tabs:[['home','i:disc','首页'],['fm','i:roam','漫游'],['box','i:grid','音乐盒'],['me','i:person','我的']],head:t=>{muNativeTab=t;return muNativeHead()},render:t=>t==='box'?`<section class="page"><div class="page-heading"><div><h1>音乐盒</h1><p>你的音源、播放外观与一起听，都在这里。</p></div>${muBtn('在线找歌 / 登录','gysMu.onlinePage()')}</div><div id="gymEmbedded">${window.gymManagerHtml?gymManagerHtml():'音乐盒正在加载…'}</div></section>`:t==='fm'?fmTab():t==='post'?`<section class="page"><div class="page-heading"><div><h1>音乐笔记</h1><p>给此刻的心情，配一首歌。</p></div></div>${postTab()}</section>`:t==='me'?muNativeMe():t==='search'?search2():muNativeHome(),afterPage:muNativeAfter});
window.gysMusicOpenBox=t=>{if(!G.isOpen(APP))G.open(APP,'home');M.box(t);};
const muClose=G.close;G.close=function(key){const out=muClose.apply(this,arguments);if(key===APP){clearInterval(muNativeTick);window.gymSetMusicContext?.(false,false)}return out;};
// Native overlay removal / system back can close the shell without calling G.close.
new MutationObserver(()=>{const r=document.getElementById('gys_music');if(!r?.classList.contains('on')){clearInterval(muNativeTick);window.gymSetMusicContext?.(false,false)}}).observe(document.body,{childList:true,subtree:false});
