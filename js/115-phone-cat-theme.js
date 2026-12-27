/* 小手机正式主题：只装饰原生界面，所有应用继续使用原入口和存档。 */
(() => {
    'use strict';
    const asset = name => `./img/phone-cat/${name}.png`;
    // Preserve the host's previous status bar setting when leaving phone mode.
    let previousFullscreen;
    function syncFullscreen() {
        const nav=window.plus?.navigator;
        const active=document.body.classList.contains('gyphm-mob');
        if(!nav?.setFullscreen || !nav.isFullscreen) return;
        try {
            if(active && previousFullscreen===undefined) {
                previousFullscreen=nav.isFullscreen();
                const height=Number(nav.getStatusbarHeight?.());
                if(height>0) document.body.style.setProperty('--pm-hardware-inset',height+'px');
                if(!previousFullscreen) nav.setFullscreen(true);
            } else if(!active && previousFullscreen!==undefined) {
                if(!previousFullscreen) nav.setFullscreen(false);
                previousFullscreen=undefined;
                document.body.style.removeProperty('--pm-hardware-inset');
            }
        } catch(e) {console.warn('[小手机全屏]',e);}
    }
    document.addEventListener('plusready',syncFullscreen);
    new MutationObserver(syncFullscreen).observe(document.body,{attributes:true,attributeFilter:['class']});
    syncFullscreen();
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
    function phoneSettings() {
        const host=document.getElementById('setIndex');
        if(!host || document.getElementById('pmCatSettings')) return;
        const el=document.createElement('section');
        el.id='pmCatSettings';
        el.innerHTML='<header><img alt="" src="'+asset('cat-wall-pair')+'"><div><strong>我的小手机</strong><small>小猫主题</small></div></header>';
        const groups=[
            ['桌面与外观',[
                ['beauty','壁纸与美化','图标样式、字体、各项细节',()=>window.gyPmBeauty()],
                ['calendar','编辑桌面','位置、Dock 与小组件',()=>{window.gyPmHome();window.gyPmEdit(true);}]
            ]],
            ['通知与显示',[
                ['notifications','通知中心','查看最近的消息',()=>window.gyPmNC(true)],
                ['settings','控制中心','锁屏、外观与音乐盒',()=>window.gyPmCatControls()]
            ]],
            ['应用与浏览',[
                ['mini','所有应用','查看完整应用库',()=>window.gyPmLibrary()],
                ['feed','切回谷雨','退出小手机模式',()=>window.gyPmSet(false)]
            ]]
        ];
        for(const [name,items] of groups) {
            const group=document.createElement('div');
            group.innerHTML='<h3>'+name+'</h3>';
            for(const [key,title,note,action] of items){
                const b=document.createElement('button');
                b.type='button';
                b.innerHTML='<img alt="" src="'+asset('cat-app-'+key)+'"><span>'+title+'<small>'+note+'</small></span><i>›</i>';
                b.onclick=action;
                group.append(b);
            }
            el.append(group);
        }
        el.insertAdjacentHTML('beforeend','<h3>谷雨设置</h3>');
        host.prepend(el);
    }
    phoneSettings();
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
        if (home.id==='gyPmHome') window.gyPmCatBrightness?.(cfg().catBrightness);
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
        save();
        if (key==='p3d') window.gyPmHomeRender();
        else window.gyPmApplyPrefs();
        window.gyPmCatControls();
        if (key==='p3d'||key==='labels') document.querySelector('.cat-panel details').open=true;
    };
    window.gyPmCatMusicBox = () => { window.gyPmCloseSheet(); window.gyPmOpen('music'); };
    // Only dim this app. Do not touch the device's system brightness.
    const dim=document.createElement('div');
    dim.id='pmCatDim';
    dim.setAttribute('aria-hidden','true');
    document.body.append(dim);
    window.gyPmCatBrightness = value => {
        const level=Math.max(40,Math.min(100,Number(value)||100));
        dim.classList.toggle('dimmed',level<100);
        dim.style.opacity=String(1-level/100);
        cfg().catBrightness=level;
    };
    window.gyPmCatRecent = () => {
        const apps=window.gyPmRecentApps();
        const sheet=window.gyPmSheet(`<h4>最近打开的应用</h4>${apps.length?'':'<p>还没有打开过应用</p>'}<div class="cat-recent"></div><button class="it muted" onclick="gyPmCatControls()">返回控制中心</button>`);
        for (const [key,title] of apps) {
            const button=document.createElement('button');
            button.type='button';
            button.className='it';
            button.textContent=title;
            button.onclick=()=>{window.gyPmCloseSheet();window.gyPmHome();window.gyPmOpen(key);};
            sheet.querySelector('.cat-recent').append(button);
        }
    };
    window.gyPmCatTodo = () => {
        const todo=cfg().pages.flat().find(w=>w.t==='w' && w.k==='todo');
        if (!todo) {window.gyPmHome();window.gyPmAddWidget();return;}
        window.gyPmHome();
        window.gyPmPage(cfg().pages.findIndex(pg=>pg.includes(todo)));
        window.gyPmTodoAdd(todo.id);
    };
    window.gyPmCatControls = () => {
        const C=cfg(), icon=window.__gyPm.svg;
        const tiles=[
            ['gear','自动功能省电',window.gyPmSaverOn?.(),'gyPmSaver();gyPmCatControls()'],
            ['lock','进入时锁屏',C.lock!==false,"gyPmCatToggle('lock')"],
            ['today','深色桌面',!!C.dark,"gyPmCatToggle('dark')"],
            ['music','音乐盒',null,'gyPmCatMusicBox()']
        ];
        const sheet=window.gyPmSheet(`<section class="cat-panel">
            <header>控制中心<button type="button" aria-label="关闭控制中心" onclick="gyPmCloseSheet()">×</button></header>
            <div class="cat-quiet"><img alt="" src="${asset('cat-wall-pair')}"><span>留一点安静给自己<small>ฅ( ̳• · • ̳)ฅ</small></span></div>
            <div class="cat-controls">${tiles.map(([key,label,on,action])=>`<button type="button" ${on==null?'':'aria-pressed="'+on+'"'} onclick="${action}">${icon(key,1.5)}<b>${label}</b></button>`).join('')}</div>
            <label>小手机亮度<input type="range" min="40" max="100" value="${Number(C.catBrightness)||100}" oninput="gyPmCatBrightness(this.value)" onchange="gyPmDesktopSave()"></label>
            <button onclick="gyPmCloseSheet();gyPmNC(true)">通知中心</button>
            <button onclick="gyPmCloseSheet();gyPmLockNow(true)">锁定手机</button>
            <button onclick="gyPmCatRecent()">最近打开的应用</button>
            <button onclick="gyPmCatTodo()">便签与待办</button>
            <details><summary>更多桌面设置</summary>
                <button onclick="gyPmCatToggle('labels')">图标名称 · ${C.labels===false?'关':'开'}</button>
                <button onclick="gyPmCatToggle('p3d')">壁纸视差 · ${C.p3d?'开':'关'}</button>
                <button onclick="gyPmBeauty()">壁纸与美化</button>
            </details><button class="cat-pull-handle" aria-label="收起控制中心" onclick="gyPmCloseSheet()"><i></i></button></section>`);
        return sheet;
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
    window.__gyPmCatLoaded = true;
    if (document.body.classList.contains('gyphm')) window.gyPmHomeRender?.();
})();
