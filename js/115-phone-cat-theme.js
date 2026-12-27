/* 小手机正式主题：只装饰原生界面，所有应用继续使用原入口和存档。 */
(() => {
    'use strict';
    const asset = name => `./img/phone-cat/${name}.png`;
    // Preserve the host's previous status bar setting when leaving phone mode.
    let previousFullscreen;
    function fitCamera(enabled) {
        const a=window.plus?.android;
        if(!a?.importClass) return;
        try {a.importClass('com.guyu.guard.BackGesture')?.phoneScreen?.(a.runtimeMainActivity(),enabled);}
        catch(e){console.warn('[小手机摄像头区域]',e);}
    }
    function syncFullscreen() {
        const nav=window.plus?.navigator;
        const active=document.body.classList.contains('gyphm-mob');
        if(!nav?.setFullscreen || !nav.isFullscreen) return;
        try {
            if(active && previousFullscreen===undefined) {
                previousFullscreen=nav.isFullscreen();
                const height=Number(nav.getStatusbarHeight?.());
                if(height>0) document.body.style.setProperty('--pm-hardware-inset',Math.min(height,56)+'px');
                fitCamera(true);
                if(!previousFullscreen) nav.setFullscreen(true);
            } else if(!active && previousFullscreen!==undefined) {
                fitCamera(false);
                if(!previousFullscreen) nav.setFullscreen(false);
                previousFullscreen=undefined;
                document.body.style.removeProperty('--pm-hardware-inset');
            }
        } catch(e) {console.warn('[小手机全屏]',e);}
    }
    document.addEventListener('plusready',syncFullscreen);
    document.addEventListener('resume',()=>{
        syncFullscreen();
        if(document.body.classList.contains('gyphm-mob')){
            const nav=window.plus?.navigator;
            if(nav?.isFullscreen && !nav.isFullscreen())nav.setFullscreen(true);
            fitCamera(true);
        }
    });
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
    // 同一套谷雨入口供大卡片和分页快捷键使用。
    const glyphs={
        sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
        speaker:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 6q6 6 0 12"/>',
        prev:'<path d="M5 5v14M19 5 8 12l11 7z" fill="currentColor"/>',
        next:'<path d="M19 5v14M5 5l11 7-11 7z" fill="currentColor"/>',
        play:'<path d="M6 4v16l13-8z" fill="currentColor"/>',
        pause:'<path d="M8 5v14M16 5v14" stroke-width="4"/>',
        dark:'<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor"/>',
        recent:'<path d="M3 5v5h5M3 10a9 9 0 1 1 1 7M12 7v5l3 2"/>',
        saver:'<path d="M20 4C8 3 2 8 5 17c9 5 15-1 15-13ZM3 21l11-11"/>',
        edit:'<path d="M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4"/>',
        todo:'<rect x="4" y="3" width="16" height="18" rx="4"/><path d="m8 11 3 3 5-5"/>',
        more:'<path d="M12 5v.1M12 12v.1M12 19v.1" stroke-width="3.4"/>',
        close:'<path d="m6 6 12 12M6 18 18 6"/>'
    };
    const glyph=k=>glyphs[k]?`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${glyphs[k]}</svg>`:window.__gyPm.svg(k,1.7);
    const quickPages=[
        ['beauty','todo','saver','lock','calendar','dark','lockscr','kit','wallet','map','mem','library'],
        ['home','theater','book','film','forum','anon','gossip','mall','days','rel','now','emo'],
        ['labels','p3d','edit','music','set','notif','recent','mini','today','diary','photos','chat']
    ];
    let musicTimer;
    window.gyPmCatControls = () => {
        const C=cfg(), apps=window.__gyPm.APPS;
        const actions={
            recent:['recent','最近打开的应用',window.gyPmCatRecent],
            nc:['bell','通知中心',()=>{window.gyPmCloseSheet();window.gyPmNC(true);}],
            todo:['todo','便签与待办',window.gyPmCatTodo],
            edit:['edit','编辑桌面',()=>{window.gyPmHome();window.gyPmEdit(true);}],
            library:['apps','应用库',()=>{window.gyPmHome();window.gyPmLibrary();}],
            lock:['lock','进入时锁屏',()=>window.gyPmCatToggle('lock'),C.lock!==false],
            lockscr:['lock','锁定手机',()=>{window.gyPmCloseSheet();window.gyPmLockNow(true);}],
            dark:['dark','深色桌面',()=>window.gyPmCatToggle('dark'),!!C.dark],
            saver:['saver','自动功能省电',()=>{window.gyPmSaver();window.gyPmCatControls();},!!window.gyPmSaverOn?.()],
            labels:['home','图标名称',()=>window.gyPmCatToggle('labels'),C.labels!==false],
            p3d:['image','壁纸视差',()=>window.gyPmCatToggle('p3d'),!!C.p3d],
            more:['more','更多快捷键',()=>turn(2)],
            close:['close','关闭控制中心',window.gyPmCloseSheet]
        };
        const previous=document.querySelector('#gyPmSheet.on .cat-pages');
        const page=previous?.clientWidth?Math.round(previous.scrollLeft/previous.clientWidth):0;
        function keyButton(key,showName=true,sub='') {
            const app=apps.find(a=>a[0]===key);
            const [icon,name,,on]=actions[key]||[app[2],app[1]];
            const short={saver:'自动功能省电',recent:'最近应用',todo:'便签待办',lock:'进入时锁屏'}[key]||name;
            return `<button type="button" data-quick="${key}" aria-label="${esc(name)}" title="${esc(name)}" ${on==null?'':'aria-pressed="'+on+'"'}><i>${glyph(icon)}</i>${showName?`<span>${esc(short)}${sub?`<small>${esc(sub)}</small>`:''}</span>`:''}</button>`;
        }
        const slider=(icon,name,value,min)=>`<label class="cat-meter" style="--level:${(value-min)*100/(100-min)}%"><input type="range" aria-label="${name}" min="${min}" max="100" value="${value}">${glyph(icon)}</label>`;
        const unread=(typeof globalNotifications!=='undefined'?globalNotifications:[]).filter(n=>n&&!n.read).length;
        const recent=window.gyPmRecentApps();
        const sheet=window.gyPmSheet(`<section class="cat-panel" aria-label="控制中心">
          <header><div><time></time><span>控制中心</span></div>
            <div><strong></strong>${['edit','set','more'].map(k=>keyButton(k,false)).join('')}</div></header>
          <div class="cat-wide">${keyButton('nc',true,unread?unread+' 条未读':'暂无未读')}${keyButton('recent',true,recent[0]?.[1]||'暂无记录')}</div>
          <div class="cat-media">
            <div class="cat-player">
              <button type="button" data-quick="music" aria-label="音乐盒"><img alt=""><span>音乐盒</span></button>
              <b></b>
              <div>${['prev','play','next'].map((k,i)=>`<button type="button" data-player="${k}" aria-label="${['上一首','播放','下一首'][i]}">${glyph(k)}</button>`).join('')}</div>
            </div>
            ${slider('sun','小手机亮度',Number(C.catBrightness)||100,40)}
            ${slider('speaker','音乐盒音量',Math.round((window.gymState?.()?.volume??.8)*100),0)}
          </div>
          <div class="cat-squares">${['chat','chars','photos','diary'].map(k=>keyButton(k,false)).join('')}</div>
          <div class="cat-pages">${quickPages.map(keys=>`<div>${keys.map(k=>keyButton(k)).join('')}</div>`).join('')}</div>
          <footer>${quickPages.map((_,i)=>`<button aria-label="第${i+1}页" data-page="${i}"></button>`).join('')}</footer>
          <button class="cat-pull-handle" aria-label="收起控制中心" onclick="gyPmCloseSheet()"><i></i></button></section>`);
        const panel=sheet.querySelector('.cat-panel'), pages=panel.querySelector('.cat-pages');
        const dots=panel.querySelectorAll('footer button');
        function updateDots(){
            const index=Math.round(pages.scrollLeft/pages.clientWidth);
            dots.forEach((dot,i)=>dot.setAttribute('aria-current',String(i===index)));
        }
        function turn(i){pages.scrollLeft=pages.clientWidth*i;updateDots();}
        pages.onscroll=updateDots;
        turn(page);
        panel.querySelectorAll('[data-quick]').forEach(btn=>btn.onclick=()=>{
            const k=btn.dataset.quick;
            if (actions[k]) return actions[k][2]();
            window.gyPmCloseSheet();
            if (k!=='beauty') window.gyPmHome();
            window.gyPmOpen(k);
        });
        dots.forEach((dot,i)=>dot.onclick=()=>turn(i));
        const [light,volume]=panel.querySelectorAll('input');
        for(const input of [light,volume])input.oninput=()=>{
            const value=Number(input.value),min=Number(input.min);
            input.parentElement.style.setProperty('--level',(value-min)*100/(100-min)+'%');
            if(input===light) window.gyPmCatBrightness(value);
            else window.gymSetVolume(value/100);
        };
        light.onchange=save;
        // Older WebViews render range controls horizontally even in vertical writing mode.
        for (const input of [light,volume]) {
            let bounds;
            const drag=e=>{
                if (!bounds || !input.hasPointerCapture(e.pointerId)) return;
                input.value=Math.round(+input.min+(100-input.min)*(bounds.bottom-e.clientY)/bounds.height);
                input.oninput();
            };
            input.onpointerdown=e=>{
                if (!e.isPrimary || e.button!==0) return;
                e.preventDefault();
                bounds=input.getBoundingClientRect();
                input.setPointerCapture(e.pointerId);
                drag(e);
            };
            input.onpointermove=drag;
            input.onlostpointercapture=()=>{bounds=null;if(input===light)save();};
        }
        const player=panel.querySelector('.cat-player'), cover=player.querySelector('img'), play=player.querySelector('[data-player=play]');
        let lastTrack;
        function refresh(){
            if (!panel.isConnected || !sheet.classList.contains('on')) {clearInterval(musicTimer);return;}
            const now=window.gymNowInfo?.(), d=new Date();
            panel.querySelector('time').textContent=d.toTimeString().slice(0,5);
            panel.querySelector('strong').textContent=(d.getMonth()+1)+'月'+d.getDate()+'日  周'+'日一二三四五六'[d.getDay()];
            const state=[now?.id,now?.title,now?.playing].join('|');
            if(lastTrack===state)return;
            lastTrack=state;
            cover.src=now?.cover||asset('cat-widget-music');
            player.querySelector('b').textContent=now?.title||'未在播放';
            play.innerHTML=glyph(now?.playing?'pause':'play');
            play.setAttribute('aria-label',now?.playing?'暂停':'播放');
            player.querySelectorAll('[data-player]:not([data-player=play])').forEach(b=>b.disabled=!now);
        }
        player.querySelectorAll('[data-player]').forEach(btn=>btn.onclick=()=>{
            if(!window.gymNowInfo?.())return window.gyPmCatMusicBox();
            ({prev:window.gymPrev,next:window.gymNext,play:window.gymToggle})[btn.dataset.player]();
            refresh();
        });
        clearInterval(musicTimer);
        musicTimer=setInterval(refresh,1000);
        refresh();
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
