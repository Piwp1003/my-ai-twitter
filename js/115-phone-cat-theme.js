/* 小手机正式主题：只装饰原生界面，所有应用继续使用原入口和存档。 */
(() => {
    'use strict';
    const asset = name => `./img/phone-cat/${name}.png`;
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const aliases = {home:'feed',chars:'characters',book:'reading',mem:'memory',rel:'relations',emo:'emoji',notif:'notifications',set:'settings',lockscr:'lock',theater:'characters',imessage:'imsg'};
    const icons = new Set('chat feed diary characters today calendar music beauty wechat imsg bubble red douban douyin community photos film reading map mall wallet mini memory forum anon gossip kit days relations now emoji notifications settings lock'.split(' '));
    window.gyPmCatIcon = key => {
        let k = aliases[key] || key.replace(/^(soft[-_:]|gys[-_:])/, '');
        if (!icons.has(k)) {
            const label = window.__gyPm?.APPS?.find(a => a[0] === key)?.[1] || key;
            const matches = [['微信|wechat','wechat'],['imessage','imsg'],['bubble|泡泡','bubble'],['小红书','red'],['豆瓣','douban'],['抖音','douyin'],['社区','community'],['音乐|网易','music'],['商城|拼多多','mall']];
            k = matches.find(([pattern]) => new RegExp(pattern,'i').test(label))?.[1] || [...icons][[...key].reduce((n,c)=>n+c.charCodeAt(0),0)%icons.size];
        }
        return asset('cat-app-' + k);
    };
    const cfg = () => window.gyPmDesktopConfig?.() || {};
    const save = () => window.gyPmDesktopSave?.();
    const chars = () => window.__gyPm?.chars?.() || [];
    const role = () => chars().find(c => String(c.id) === String(cfg().catRoleId)) || chars()[0];
    const image = c => cfg().catCovers?.[c.id] || c.avatarImg || c.bgImg || '';
    window.gyPmCatRole = () => {
        const c = role();
        const header = `<header><span>MY LITTLE WORLD</span><button type="button" onclick="gyPmCatMenu()" aria-label="桌面菜单">···</button></header>`;
        const tools = `<nav class="cat-tools"><button onclick="gyPmLibrary()" title="所有应用">应用库</button><button onclick="gyPmNC(true)" title="通知中心">通知</button><button onclick="gyPmBeauty()" title="桌面设置">美化</button></nav>`;
        if (!c) return `<section class="pm-page pm-cat-role">${header}<div class="cat-empty"><img src="${asset('cat-wall-pair')}" alt=""><p>把喜欢的人，放在这里。</p><button onclick="gyPmOpen('chars')">添加角色</button></div>${tools}</section>`;
        const img = image(c);
        return `<section class="pm-page pm-cat-role">${header}<article class="cat-portrait">${img ? `<img src="${esc(img)}" alt="${esc(c.name)}">` : `<div class="cat-initial">${esc((c.name || 'TA').slice(0,1))}</div>`}<div class="cat-portrait-caption"><small>CHARACTER / ${String(chars().indexOf(c) + 1).padStart(2,'0')}</small><h2>${esc(c.remark || c.name)}</h2><span>${esc(c.handle || '')}</span></div></article><p class="cat-bio">${esc((c.bio || '').replace(/<[^>]*>/g, '').slice(0, 90)) || '留一点时间，和 TA 在一起。'}</p><div class="cat-role-actions"><button onclick="gyPmCatChat()">发消息 ↗</button><button onclick="gyPmCatProfile()">角色主页</button></div>${tools}</section>`;
    };
    window.gyPmCatChat = () => { const c = role(); if (c) window.gyPmOpenChat(c.id); };
    window.gyPmCatProfile = () => { const c = role(); if (!c) return; window.__gyPm?.enterApp(); switchMainView('profile', c.id); };
    window.gyPmCatPick = id => { cfg().catRoleId = id; save(); window.gyPmCloseSheet(); window.gyPmHomeRender(); };
    window.gyPmCatDecor = () => { cfg().catDecor = cfg().catDecor === false; save(); window.gyPmCloseSheet(); window.gyPmHomeRender(); };
    window.gyPmCatMenu = () => {
        const c = role();
        window.gyPmSheet(`<h4>我的小手机</h4><div class="cat-menu">${chars().map(x => `<button data-cat-role="${esc(x.id)}">${esc(x.remark || x.name)} ${x === c ? '✓' : ''}</button>`).join('')}${c ? '<button onclick="gyPmCatCover()">更换角色展示图</button><button onclick="gyPmCatCover(true)">使用角色卡原图</button>' : ''}<button onclick="gyPmCatDecor()">${cfg().catDecor === false ? '显示' : '收起'}桌面贴纸</button><button onclick="gyPmCatControls()">控制中心</button><button onclick="gyPmCloseSheet();gyPmEdit(true)">编辑图标与小组件</button><button onclick="gyPmCloseSheet();gyPmLibrary()">所有应用</button><button onclick="gyPmCloseSheet();gyPmSet(false)">退出小手机</button></div>`);
        document.querySelectorAll('[data-cat-role]').forEach(b => b.onclick = () => window.gyPmCatPick(b.dataset.catRole));
    };
    window.gyPmCatCover = reset => {
        const c = role(); if (!c) return;
        const set = value => { const C = cfg(); C.catCovers ||= {}; if (value) C.catCovers[c.id] = value; else delete C.catCovers[c.id]; save(); window.gyPmCloseSheet(); window.gyPmHomeRender(); };
        if (reset) { set(null); return; }
        const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*';
        input.onchange = () => { const f = input.files[0]; if (!f || !f.type.startsWith('image/')) return; const reader = new FileReader(); reader.onload = () => set(reader.result); reader.readAsDataURL(f); };
        input.click();
    };
    // 超出一屏的项目移到后续应用页，保留 ID / 内容 / 自定义图标，避免简单裁掉入口。
    window.gyPmCatFit = (C, m, api) => {
        const home = document.getElementById('gyPmHome');
        if (!home || home.clientHeight < 260 || !document.body.classList.contains('gyphm')) return false;
        const H = Math.max(90, home.clientHeight - 180 - (document.body.classList.contains('gyphm-edit') ? 50 : 0));
        let changed = false;
        const backup = () => { if (C.catLayoutBackup) return; C.catLayoutBackup = true; window.__gyPm?.store?.setItem('preCatLayout', JSON.parse(JSON.stringify(C))); };
        for (let p = 0; p < C.pages.length; p++) {
            const pg = C.pages[p];
            for (const it of [...pg]) {
                const r = api.isW(it) ? api.rectOf(it,m) : api.cellR(it.x,it.y,m);
                if (r.b <= H + 1) continue;
                backup(); changed = true;
                // 单个自定义超高组件也必须能完整放在一屏里。
                if (api.isW(it) && it.g.h * m.W > H) it.g.h = H / m.W;
                pg.splice(pg.indexOf(it),1);
                let placed = false;
                for (let q = p+1; q <= C.pages.length; q++) {
                    const dest = C.pages[q] || (C.pages[q] = []);
                    if (api.isW(it)) {
                        const f = api.spotFor(dest,it.g.w,it.g.h,m);
                        if ((f.y+it.g.h)*m.W > H+1) continue;
                        it.g.x=f.x; it.g.y=f.y;
                    } else {
                        const f = api.firstFree(dest,null,null,Math.floor((H+m.gy)/(m.rh+m.gy)),m);
                        if (!f) continue;
                        it.x=f.x; it.y=f.y;
                    }
                    dest.push(it); placed=true; break;
                }
                if (!placed) throw new Error('小手机分页失败');
            }
        }
        return changed;
    };
    const widgetAliases = {aclock:'clock',cal:'calendar',week:'calendar',recent:'contact',say:'quote',year:'year',unread:'unread',photo:'photo',battery:'battery',todo:'todo',note:'note',days:'days',music:'music',weather:'weather',mood:'mood',fortune:'fortune',food:'food',progress:'progress',contact:'contact',clock:'clock'};
    window.gyPmCatDecorate = home => {
        home.classList.toggle('cat-decor-off', cfg().catDecor === false);
        home.querySelectorAll('.pm-w').forEach(el => {
            const key = [...el.classList].find(x => x.startsWith('wk-'))?.slice(3);
            const k = widgetAliases[key] || 'quote';
            el.style.setProperty('--cat-widget-art',`url("${asset('cat-widget-'+k)}")`);
        });
    };
    window.gyPmCatToggle = key => {
        if (!['dark','lock','labels','p3d'].includes(key)) return;
        const C=cfg(); C[key]=key==='labels'||key==='lock' ? C[key]===false : !C[key];
        save(); window.gyPmHomeRender(); window.gyPmCatControls();
    };
    window.gyPmCatMusicBox = () => { window.gyPmCloseSheet(); window.__gyPm?.enterApp(); window.__gyPm?.setTitle('音乐盒'); gyOpenFeaturePage('music'); };
    window.gyPmCatControls = () => {
        const C=cfg();
        window.gyPmSheet(`<h4>控制中心</h4><div class="cat-controls">${[['dark','深色外观',!!C.dark],['lock','锁屏',C.lock!==false],['labels','图标名称',C.labels!==false],['p3d','壁纸视差',!!C.p3d]].map(([k,n,on])=>`<button aria-pressed="${on}" onclick="gyPmCatToggle('${k}')"><b>${n}</b><small>${on?'已开启':'已关闭'}</small></button>`).join('')}<button onclick="gyPmCloseSheet();gyPmNC(true)"><b>通知中心</b><small>查看真实消息</small></button><button onclick="gyPmCatMusicBox()"><b>音乐盒</b><small>播放与收藏</small></button><button onclick="gyPmSaver();gyPmCatControls()"><b>自动功能省电</b><small>${window.gyPmSaverOn?.()?'已暂停':'正常运行'}</small></button><button onclick="gyPmBeauty()"><b>桌面与锁屏</b><small>壁纸 / 字体 / 图标</small></button></div><button class="it muted" onclick="gyPmCloseSheet()">完成</button>`);
    };
    // 组件选择器沿用原注册表、尺寸和编辑器，仅补主题素材。
    const nativeSheet=window.gyPmSheet;
    window.gyPmSheet=function(...args) { const result=nativeSheet.apply(this,args); if(result) window.gyPmCatDecorate(result); return result; };
    // 从软件回桌面时走软件自己的关闭钩子，不能只把手机的 app 标记移除。
    const nativeHome=window.gyPmHome;
    const nativeOpen=window.gyPmOpen;
    window.gyPmOpen=function(key,...args) {
        // 随身物自己就有完整增改、赠送与背包入口，不依赖可选的关系四条线插件。
        if(key!=='kit') return nativeOpen.call(this,key,...args);
        window.__gyPmNativeKit=true;
        try{return nativeOpen.call(this,key,...args);}finally{window.__gyPmNativeKit=false;}
    };
    let closingHome=false;
    window.gyPmHome=function(...args) {
        if(closingHome) return;
        closingHome=true;
        try {
            document.querySelectorAll('.gys-root.on[id^="gys_"]').forEach(el=>window.GYS?.close?.(el.id.slice(4)));
            window.GYConfirmed?.close?.();
            window.gyImageHubClose?.();
            if(document.getElementById('gyLifeSpaces')) window.switchMainView('home');
            document.querySelector('#gyRelationshipHub #grh-back')?.click();
            // 新版功能页在独立根容器里。回桌面时走原来的退出逻辑，
            // 不能只关闭手机标记，留下地图、社区等页面挡住下一应用。
            document.querySelectorAll('body > .gy-blue-panel:not(.gyx-inhub),body > .gy-world-map,body > .gy-blue-native').forEach(root=>{
                if(root.getClientRects().length && getComputedStyle(root).visibility!=='hidden') window.gyReturnFeatureFrom?.(root);
            });
            window.gyBillClose?.(); window.gyGalleryClose?.();
            return nativeHome.apply(this,args);
        } finally {closingHome=false;}
    };
    // 自绘滚动提示；离开滚动容器就隐藏，桌面始终只支持横向翻页。
    let timer, active;
    document.addEventListener('pointerover', e => {
        if (!document.body.classList.contains('gyphm')) return;
        let el=e.target instanceof Element ? e.target : null;
        while(el && el !== document.body) {
            if (!el.closest('#gyPmHome') && el.scrollHeight>el.clientHeight+2 && /auto|scroll/.test(getComputedStyle(el).overflowY)) break;
            el=el.parentElement;
        }
        if (!el || el === document.body || el === active) return;
        active?.classList.remove('pm-cat-scroll'); clearTimeout(timer); active=el;
        timer=setTimeout(()=>{ if(active===el && el.isConnected) el.classList.add('pm-cat-scroll'); },1400);
    },{passive:true});
    document.addEventListener('pointerout',e=>{ if(active && !active.contains(e.relatedTarget)) { active.classList.remove('pm-cat-scroll'); active=null; clearTimeout(timer); } },{passive:true});
    window.addEventListener('resize',()=>{ clearTimeout(window.__pmCatResize); window.__pmCatResize=setTimeout(()=>{ if(document.body.classList.contains('gyphm')) window.gyPmHomeRender?.(); },180); });
    window.__gyPmCatLoaded = true;
    if (document.body.classList.contains('gyphm')) window.gyPmHomeRender?.();
})();
