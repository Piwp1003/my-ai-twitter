/* Shared Android, browser and in-page back navigation. */
(function () {
    'use strict';
    if (window.__gyBackNavLoaded) return;
    window.__gyBackNavLoaded = true;
    const vis = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && +getComputedStyle(el).opacity > 0 && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0;
    const toast = a => window.showToast?.('',a,'',null,null,false);
    const byId = id => document.getElementById(id);
    const main = () => [...document.querySelectorAll('.main-content > [id^="view-"]')].find(vis);
    const features = '.gy-blue-panel:not(.gyx-inhub),#gyInnerOv:not([data-gy-merged]),.gy-blue-native,.gy-world-map';
    function topOverlay() {
        const dialog = Array.from(document.querySelectorAll('dialog[open]')).pop();
        if (dialog) return dialog;
        const candidates = [...document.querySelectorAll(
            '.modal-overlay,#gyMysOv,[data-gy-overlay],.gy-aspage,#gyConfirmedPages,#gyPmSheet.on,#gyCallModal,' +
            '.custom-context-menu,#chatMoreMenu.on,.gys-sheet,.gys-alert,.gys-imgv,#gyPhotoModal.on,#gyGalModal.on,#gymMgr.on,#gyPmNC.on,#gyPmXDr.on,.gy-library.gl-editing .gl-editor,' + features
        )].filter(el => !el.matches('[data-gy-image]') &&
            !el.closest('.gsu-help-embedded,.gsu-embedded,.gy-space-native,[data-gy-merged]') &&
            (vis(el) || (el.matches('.gys-alert,.gys-sheet') && el.getClientRects().length) ||
                (el.id === 'gyPmSheet' && vis(el.firstElementChild))));
        const z = el => parseInt(getComputedStyle(el).zIndex, 10) || 0;
        return candidates.sort((a,b) => b.contains(a) ? -1 : a.contains(b) ? 1 : z(b)-z(a) ||
            (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? 1 : -1))[0];
    }

    function closeEl(top) {
        if (!top) return false;
        if(top.gyDismiss){top.gyDismiss();return true;}
        // 动态建出来的浮层（xxxOv）：直接拿掉
        if (/Ov$/.test(top.id || '') || top.dataset.gyOverlay != null) { top.remove(); return true; }
        // 有自己的关闭按钮就点它（它可能还要顺手存东西）
        const x = top.querySelector('[data-close], .modal-close, .close-btn, .bl-hd > span, .bp-hd > span, .gysp-hd > span');
        if (x) { x.click(); if (!vis(top)) return true; }
        if (top.id && typeof closeModal === 'function' && top.classList.contains('modal-overlay') && top.parentNode === document.body && document.querySelector('#' + CSS.escape(top.id)) && !/^(bailu|gyMys|gySprite)/.test(top.id)) {
            try { closeModal(top.id); } catch (e) {}
            if (!vis(top)) return true;
        }
        if (/Ov$/.test(top.id || '') || top.dataset.gyOverlay != null) top.remove(); else top.style.display = 'none';
        return true;
    }
    window.gyCloseOverlayEl = closeEl;
    function inChat() { const a = document.getElementById('chatInputArea'); const vc = document.getElementById('view-chat'); return !!(a && a.style.display !== 'none' && vc && vis(vc)); }

    // Store route parameters and positions alongside the app's existing history.
    const routes = [];
    let restoring = false, listY = 0, exitAt = 0;
    window.gyRememberRoute = (name, param) => {
        exitAt = 0;
        if (restoring) return;
        const i = viewHistory.length - 1;
        routes.length = i + 1;
        if (name !== viewHistory[i]) {
            const el = main();
            routes[i] = {name:viewHistory[i], param:routes[i]?.param, el, y:scrollY, top:el?.scrollTop,
                container:el?.parentElement?.scrollTop, panel:el?.id === 'view-settings' ? currentSettingsPanel : null};
            routes.push({name,param});
        } else routes[i] = {name,param};
    };
    window.gyPreviousRoute = name => {
        const entry = routes[viewHistory.length-1];
        if (entry?.name !== name) return;
        restoring = true;
        return entry;
    };
    window.gyRestoreRoute = entry => {
        restoring = false;
        if (vis(entry.el)) {
            if (entry.panel) openSettingsPanel(entry.panel);
            entry.el.scrollTop = entry.top;
            entry.el.parentElement.scrollTop = entry.container;
            window.scrollTo(0,entry.y);
        }
    };
    document.addEventListener('scroll', e => {
        if (e.target.id === 'chatListVertical' && e.target.clientHeight) listY = e.target.scrollTop;
    }, true);

    // A bounded, inert copy for views whose renderer replaces the previous DOM.
    // Never mount duplicate ids, active form controls, media or nested WebViews.
    const recent = [];
    function preview(el) {
        if (!el || innerWidth > 900 || el.getElementsByTagName('*').item(1600)) return;
        const copy = el.cloneNode(true);
        // The inert copy loses ID-based styles below. Keep a high-resolution
        // profile picture at header size even during the very first frame.
        const avatar = copy.querySelector('#gyHomeAvatar');
        if (avatar) {
            avatar.style.cssText = 'display:inline-flex;width:36px;height:36px;padding:0;border:none;border-radius:50%;overflow:hidden;flex:none';
            const img = avatar.querySelector('img');
            if (img) img.style.cssText = 'width:100%;height:100%;object-fit:cover';
        }
        copy.querySelectorAll('#pmCatSettings,script,style,link,iframe,object,embed,audio,video,form,dialog,[data-gy-overlay]').forEach(n=>n.remove());
        for (const node of [copy,...copy.querySelectorAll('*')]) {
            for (const attr of node.getAttributeNames()) {
                if (/^(id|name|autofocus|on.*|data-gy-.*)$/i.test(attr)) node.removeAttribute(attr);
            }
            node.classList.remove('gys-pushin','gys-popin');
        }
        copy.classList.remove('on','gys-root','framed');
        copy.style.cssText = 'display:flex;flex-direction:column;height:100%;overflow:hidden;pointer-events:none';
        copy.inert = true;
        const body = el.querySelector('.gys-body');
        return {copy,top:body?.scrollTop ?? el.scrollTop};
    }
    window.gyBackPreview = el => {
        const p = preview(el);
        if (p) {
            recent.push(p);
            if (recent.length > 3) recent.shift().copy = null;
        }
        return p;
    };
    // The list is hidden in a conversation. Capture just the visible rows
    // before that happens so the first drag frame never clones a long list.
    let listPreview;
    window.gyRememberChatList = () => {
        const list = byId('chatListVertical');
        listPreview = null;
        if (innerWidth > 900 || !list?.clientHeight || !list.firstElementChild?.matches('.chat-list-row')) return;
        listY = list.scrollTop;
        const rows = list.children, rect = list.getBoundingClientRect();
        let lo = 0, hi = rows.length;
        while (lo < hi) {
            const mid = (lo + hi) >>> 1;
            if (rows[mid].getBoundingClientRect().bottom <= rect.top) lo = mid + 1;
            else hi = mid;
        }
        if (!rows[lo]) return;
        const slice = list.cloneNode(false);
        const offset = rows[lo].getBoundingClientRect().top - rect.top;
        for (let i=lo; i<Math.min(rows.length,lo+32); i++) {
            if (rows[i].getBoundingClientRect().top > rect.bottom) break;
            slice.append(rows[i].cloneNode(true));
        }
        const p = preview(slice);
        if (p) listPreview = {...p,offset,width:innerWidth,
            phone:document.body.classList.contains('gyphm-mob'),rowHeight:rows[lo].getBoundingClientRect().height};
    };
    function chatPreview() {
        const list = byId('chatListVertical');
        const phone = document.body.classList.contains('gyphm-mob');
        const p = listPreview?.width === innerWidth && listPreview.phone === phone ? listPreview : preview(list);
        if (!p?.copy) return;
        p.copy.style.cssText += ';padding:12px 20px;box-sizing:border-box';
        if (p.offset != null) {
            p.copy.style.paddingTop = Math.max(0,p.offset)+'px';
            p.copy.firstElementChild.style.setProperty('margin-top',Math.min(0,p.offset)+'px','important');
        }
        const header = document.createElement('div');
        header.textContent = '消息';
        header.style.cssText = 'font-size:27px;padding:16px 20px';
        const box = document.createElement('div');
        box.style.cssText = 'display:flex;flex-direction:column;height:100%';
        if (phone) {
            box.className = 'pm-list-preview';
            header.textContent = document.body.classList.contains('gyphm-xdm') ? '私信' : '聊天';
            header.style.cssText = '';
            p.copy.style.paddingInline = '16px';
            if (p.rowHeight) p.copy.style.setProperty('--preview-row',p.rowHeight+'px');
        }
        box.append(header,p.copy);
        return {copy:box, scroller:p.copy, top:p.offset == null ? listY : 0};
    }

    // Resolve once on direction lock, and recheck before committing a drag.
    function target() {
        const el = topOverlay();
        if (el) {
            if (el.matches('.custom-context-menu')) return {el,run:()=>{el.style.display='none';}};
            if (el.id === 'chatMoreMenu') return {el,run:()=>{
                el.classList.remove('on');
                byId('chatMoreBtn')?.setAttribute('aria-expanded','false');
            }};
            // Let each modal settle its own promise. Back must never mean OK.
            if (el.matches('.gys-alert')) {
                const dismiss = el.querySelector('[data-v="0"]');
                return {el:dismiss ? el : null,run:()=>dismiss?.click()};
            }
            if (el.matches('.gys-sheet,.gys-imgv')) return {el,run:()=>el.click()};
            if (el.id === 'gyPmXDr') return {el:null,run:()=>gyPmXDrawer(false)};
            if (el.id === 'gyPmNC') return {el,run:()=>gyPmNC(false)};
            if (el.id === 'gymMgr') return {el,run:()=>gymCloseMgr()};
            if (el.id === 'gyPhotoModal') return {el,run:()=>gyPhotoClose()};
            if (el.id === 'gyGalModal') return {el,run:()=>gyGalleryClose()};
            if (el.id === 'gyBillModal') return {el,run:()=>gyBillClose()};
            if (el.id === 'gyGameHall') {
                const inner = el.querySelector('#gghBack:not([data-gy-page-back])');
                if (inner) return {el,token:inner,run:()=>inner.click()};
            }
            if (el.id === 'gymallModal') return {el,run:()=>gymallClose()};
            if (el.matches('.gl-editor')) return {el,run:()=>el.querySelector('.gl-editor-head button')?.click()};
            if (el.matches('dialog')) return {el,run:()=>el.close()};
            if (el.id === 'gyPmSheet') return {el,run:()=>window.gyPmCloseSheet ? gyPmCloseSheet() : el.classList.remove('on')};
            if (el.id === 'gyCallModal') return {el,run:()=>window.gyCallMin?.()};
            if (el.id === 'gyConfirmedPages') return {el,run:()=>el.querySelector('.gyl-head button')?.click()};
            if (el.matches('.gys-root') && window.GYS) {
                const key = el.id.slice(4);
                return {el,token:GYS.top(key),preview:()=>GYS.parentPreview?.(key),run:()=>GYS.back(key)};
            }
            if (el.matches('.gy-as-page') && document.body.classList.contains('gyphm-app'))
                return {el,run:window.gyPmBack};
            if (el.matches(features) && window.gyReturnFeatureFrom) return {el,run:()=>gyReturnFeatureFrom(el)};
            return {el,run:()=>closeEl(el)};
        }
        if (byId('mobileDrawer')?.classList.contains('open')) return {el:byId('mobileDrawer'),run:closeDrawer};
        if (vis(byId('characterFormView'))) return {el:byId('characterFormView'),run:showRoleList};
        if (vis(byId('gyRoleDetail'))) return {el:byId('gyRoleDetail'),run:()=>byId('gyRoleDetail')?.querySelector('[data-social=roster]')?.click()};
        if (vis(byId('view-settings')) && typeof currentSettingsPanel !== 'undefined' && currentSettingsPanel)
            return {el:byId('view-settings'),token:currentSettingsPanel,preview:()=>preview(byId('setIndex')),run:closeSettingsPanel};
        const b = document.body.classList;
        const view = main();
        if (b.contains('gyphm')) {
            if (b.contains('gyphm-app')) {
                const page = b.contains('gyphm-native') ? byId('gyPmApp') : view;
                const phone = window.__gyPm;
                const thread = !phone?.S.native && phone?.S.view === 'chat' && inChat();
                const mobile = b.contains('gyphm-mob') && !b.contains('gyphm-float');
                const launcher = mobile && !thread && phone && !phone.canBack();
                const token = thread ? currentChatSessionId : phone?.S.native || phone?.S.stack.at(-1);
                const list = thread && typeof chatListViewMode !== 'undefined' && chatListViewMode !== 'row';
                return {el:page || byId('gyPmBar'),token,launcher,preview:mobile && list ? chatPreview : undefined,
                    run:()=>{
                        window.gyPmBack();
                        if (list && byId('chatListVertical')) {
                            byId('chatListVertical').scrollTop = listY;
                            listPreview = null;
                        }
                    }};
            }
            if (window.gyPmPipOn?.()) return {el:byId('gyPmPip'),run:window.gyPmPipClose};
            return;
        }
        if (b.contains('gywx') && innerWidth <= 900) {
            if (b.contains('gywx-away')) return {el:view,run:()=> {
                if (inChat()) window.gyChatBack?.();
                if (b.contains('gywx-away')) window.gyWxHome?.();
            }};
            if (window.gyWxState?.().sub) return {el:view,run:()=>window.gyWxSub(null)};
            return;
        }
        if (inChat()) return {el:byId('view-chat'),token:currentChatSessionId,preview:chatPreview,run:()=>{
            const btn = byId('gyBlueChatBack');
            if (vis(btn)) btn.click();
            else (window.gyChatBack || backToContactList)();
            byId('chatListVertical').scrollTop = listY;
            listPreview = null;
        }};
        if (typeof viewHistory !== 'undefined' && viewHistory.length > 1) {
            const prev = routes[viewHistory.length-2];
            return {el:view,token:viewHistory.length,run:goBackToPreviousView,preview:()=>{
                if (prev?.name !== viewHistory.at(-2) || prev.el === view) return;
                const p = preview(prev.el);
                if (p) p.top = prev.top || prev.y;
                return p;
            }};
        }
    }

    let native = false, drag, settling = false, last = 0, source;
    function commit(t, src) {
        exitAt = 0;
        last = Date.now(); source = src;
        t.run();
    }
    window.gyBack = function(src) {
        if (settling || (Date.now()-last < 140 && source !== src)) return true;
        cancel();
        const t = target();
        if (!t) return false;
        commit(t,src);
        return true;
    };
    function systemBack(src) {
        if (window.gyBack(src)) { arm(); return; }
        const now = Date.now();
        last = now;
        source = src;
        if (exitAt && now - exitAt < 2200) {
            exitAt = 0;
            if (native) window.plus.runtime.quit();
            else history.back();
            return;
        }
        exitAt = now;
        if (native && window.plus.nativeUI?.toast) plus.nativeUI.toast('再按一次返回就退出');
        else toast('再按一次返回就退出');
        arm();
    }
    // The OS owns edge drags on gesture-navigation devices. Its invoke/cancel
    // decision takes precedence over the in-page distance and velocity rules.
    let bridge, predictive;
    function resetPrediction() {
        predictive?.clean?.();
        predictive = null;
    }
    function onGesture(phase,edge,progress) {
        if (phase === 'start') {
            cancel();
            resetPrediction();
            if (settling) return;
            const t = target();
            const d = predictive = {target:t,dir:Number(edge)===1?-1:1,width:innerWidth,dx:0};
            if (!t?.el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            begin(d);
            d.paint(0);
        } else if (phase === 'move') {
            const d = predictive;
            if (!d?.paint || !Number.isFinite(+progress)) return;
            d.dx = d.width * Math.min(1,Math.max(0,+progress));
            if (!d.queued) {
                d.queued = true;
                requestAnimationFrame(()=>{
                    d.queued = false;
                    if (predictive === d) d.paint(d.dx);
                });
            }
        } else if (phase === 'invoke' || phase === 'cancel') {
            const d = predictive;
            predictive = null;
            if (d?.paint) finish(d,phase==='invoke');
            else if (phase==='invoke') systemBack('dispatcher');
        }
    }
    function attachDispatcher() {
        const android = window.plus?.android;
        if (bridge || !android?.implements || !android?.importClass) return;
        try {
            const name = 'com.guyu.guard.BackGesture';
            const api = android.importClass(name);
            if (!api?.attach) return; // Earlier APK with a newer WGT.
            const activity = android.runtimeMainActivity();
            const id = Date.now() + '-' + Math.random();
            const listener = android.implements(name+'$Listener',{onGesture});
            if (!listener) return;
            api.attach(activity,id,listener);
            bridge = {api,activity,id,listener};
        } catch (err) { console.warn('[系统手势] 使用普通返回',err); }
    }
    function interruptGesture() {
        drawerSwipe=null;
        exitAt = 0;
        cancel();
        resetPrediction();
        if (settling) {
            settling.clean();
            settling = false;
        }
    }
    window.addEventListener('pagehide',()=>{
        interruptGesture();
        if (bridge) {
            const {api,activity,id} = bridge;
            bridge = null;
            try { api.detach(activity,id); } catch (err) { console.warn('[系统手势]',err); }
        }
    });
    window.addEventListener('pageshow',attachDispatcher);
    document.addEventListener('pause',interruptGesture);
    window.addEventListener('pagehide',interruptGesture);
    function bindNative() {
        attachDispatcher();
        if (native || !window.plus?.key?.addEventListener) return;
        try {
            plus.key.addEventListener('backbutton',()=>{
                if (!predictive) systemBack('native');
            },false);
            native = true;
        } catch (err) { console.warn('[返回]',err); }
    }
    document.addEventListener('plusready',bindNative);
    bindNative();
    function arm() {
        if (native) return;
        try { if (!history.state?.gyBack) history.pushState({gyBack:1}, ''); } catch {}
    }
    window.addEventListener('popstate',()=>{
        if (native) return;
        systemBack('history');
    });
    window.gyBackArm = arm;
    if (document.readyState === 'complete') arm();
    else window.addEventListener('load',arm);
    // Translate the live page. The preview is clipped to the exposed strip so
    // fixed headers and unrelated stacking contexts cannot obscure the drag.
    function begin(d) {
        window.gyCancelPageFade?.();
        if (document.body.classList.contains('gyphm')) window.gyPmStopTransition?.();
        const el = d.target.el;
        const p = d.target.preview?.();
        // The launcher is already mounted. Clip it above the old page instead
        // of copying wallpapers, live widgets and offscreen role portraits.
        const home = d.target.launcher && byId('gyPmHome');
        if (home) {
            home.classList.add('pm-back-preview');
            window.gyPmAlignDesktop?.();
        }
        const pane = document.createElement('div');
        pane.className = 'gy-back-preview';
        pane.inert = true;
        pane.setAttribute('aria-hidden','true');
        pane.style.cssText = `position:fixed;inset:0;z-index:2147483000;overflow:hidden;pointer-events:none;clip-path:inset(0 100% 0 0)`;
        if (p?.copy) {
            pane.style.background = document.body.classList.contains('dark-theme') ? '#17191d' : '#fff';
            pane.append(p.copy);
        }
        const dim = document.createElement('div');
        dim.style.cssText = 'position:absolute;inset:0;background:#000;pointer-events:none';
        pane.append(dim);
        document.body.append(pane);
        if (p?.copy) (p.scroller || p.copy.querySelector('.gys-body') || p.copy).scrollTop = p.top || 0;
        const prop = CSS.supports('translate','1px') ? 'translate' : 'transform';
        const moving = [el];
        if (home || p?.copy?.classList.contains('pm-list-preview')) {
            for (const node of [byId('gyPmBar'),byId('gyPmX')]) {
                if (node && node !== el && node.getClientRects().length) moving.push(node);
            }
        }
        const saved = moving.map(node=>[node,[prop,'transition','box-shadow','will-change'].map(k=>
            [k,node.style.getPropertyValue(k),node.style.getPropertyPriority(k)])]);
        const set = (k,v)=>moving.forEach(node=>node.style.setProperty(k,v,'important'));
        set('transition','none');
        set('will-change',prop);
        set('box-shadow','-6px 0 20px #0002');
        d.paint = x => {
            const f = x / d.width;
            set(prop,prop==='translate' ? d.dir*x+'px 0' : 'translate3d('+d.dir*x+'px,0,0)');
            const cut = Math.max(0,100-f*100);
            pane.style.clipPath = d.dir>0 ? 'inset(0 '+cut+'% 0 0)' : 'inset(0 0 0 '+cut+'%)';
            if (home) home.style.setProperty('--pm-back-clip',pane.style.clipPath);
            if (p?.copy && !p.copy.classList.contains('pm-list-preview')) p.copy.style.transform = 'translate3d('+(-d.dir*(1-f)*25)+'%,0,0)';
            dim.style.opacity = String(.16*(1-f));
        };
        d.clean = () => {
            pane.remove();
            if (p?.copy) p.copy.remove();
            if (home) {
                home.classList.remove('pm-back-preview');
                home.style.removeProperty('--pm-back-clip');
            }
            for (const [node,styles] of saved) for (const args of styles) node.style.setProperty(...args);
        };
    }
    function cancel() {
        drag?.clean?.();
        drag = null;
    }
    function finish(d,ok) {
        settling = d;
        const start = performance.now(), end = ok ? d.width : 0;
        const ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180+90*Math.abs(end-d.dx)/d.width;
        function frame(now) {
            if (settling !== d) return;
            const f = ms ? Math.min(1,Math.max(0,(now-start)/ms)) : 1;
            if (f < 1) {
                d.paint(d.dx+(end-d.dx)*(1-(1-f)**3));
                requestAnimationFrame(frame);
                return;
            }
            try {
                const t = ok && target();
                if (t && t.el === d.target.el && t.token === d.target.token) {
                    window.gyBackSliding = true;
                    commit(t,'swipe');
                }
            } finally {
                d.clean();
                settling = window.gyBackSliding = false;
            }
        }
        requestAnimationFrame(frame);
    }
    const controls = [
        'input,textarea,select,[contenteditable]:not([contenteditable=false]),video,audio,canvas,[role=slider]',
        '[draggable=true],[data-no-back],.swiper,.swiper-container,.carousel,.gyvc-track,.gys-homebar',
        '#cropModal,#gyGalView,#grh-graph,.gys-imgv,.mu-flow-stage,.mu-prog,.mu2-prog,#gymRoot,.gy-w-grip',
        '#gyPmFloat .gb,#gyPmPip .gb,#gyPmPip.snap,.pm-ncgrab,.pm-sb,[onpointerdown*="startDragResize"]'
    ].join(',');
    function reserved(el,x) {
        if (el.closest(controls)) return true;
        // The record/lyrics switcher owns horizontal movement except its left edge.
        if (x>=30 && el.closest('.mu-player')) return true;
        if (document.body.matches('.gyphm-edit,.pm-fl-drag')) return true;
        if (!window.getSelection()?.isCollapsed) return true;
        for (let n=el; n && n!==document.body; n=n.parentElement) {
            if (n.scrollWidth>n.clientWidth+3 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true;
        }
        return false;
    }
    // Observe the timeline before feed children can consume touch events.
    // The outer strips still belong to back, even for a fast flick.
    const edgeWidth=28;
    let drawerSwipe=null;
    function twitterHome() {
        return document.body.matches('.gyphm.gyphm-xa:not(.gyphm-layer,.gyphm-edit,.gyphm-float,.gys-on)') &&
            document.querySelector('#gyPmXHead.x-home') &&
            !document.querySelector('#gyPmXDr.on,#gyPmSheet.on,#gyPmNC.on');
    }
    function startDrawer(e) {
        drawerSwipe=null;
        const t=e.touches ? (e.touches.length===1 && e.touches[0]) : (e.isPrimary && e.button===0 && e);
        if (!t || settling || predictive || !twitterHome()) return;
        const el=e.target;
        if (!el.matches('.main-content') && !el.closest('#view-home,#gyPmXHead.x-home')) return;
        const frame=document.querySelector('.main-content').getBoundingClientRect();
        if (t.clientX<=frame.left+edgeWidth || t.clientX>=frame.right-edgeWidth) return;
        if (el.closest(controls) || window.getSelection()?.isCollapsed===false) return;
        // Only a nested horizontal scroller owns this gesture, not an overflowing app shell.
        for(let n=el;n && !n.matches('#view-home,.main-content,#gyPmXHead');n=n.parentElement) {
            if(n.scrollWidth>n.clientWidth+3 && /auto|scroll/.test(getComputedStyle(n).overflowX))return;
        }
        drawerSwipe={x:t.clientX,y:t.clientY,id:e.pointerId,el};
    }
    function trackDrawer(e) {
        const d=drawerSwipe;
        if (!d || d.id!==e.pointerId) return;
        const end=e.type==='pointerup'||e.type==='touchend';
        if(end) drawerSwipe=null;
        const t=e.changedTouches?.[0] || e;
        const dx=t.clientX-d.x,dy=Math.abs(t.clientY-d.y);
        if (Math.max(Math.abs(dx),dy)<9) return;
        if (dx<dy*1.2 || dx<=0) {drawerSwipe=null;return;}
        if (!d.active) {
            d.active=true;
            cancel();
            if(!end && d.id!=null)try{d.el.setPointerCapture(d.id);}catch{}
        }
        if(e.cancelable)e.preventDefault();
        if(end && dx>=32 && !predictive && !settling && twitterHome()) window.gyPmXDrawer(true);
    }
    const pointer=!!window.PointerEvent;
    window.addEventListener(pointer?'pointerdown':'touchstart',startDrawer,{capture:true,passive:true});
    window.addEventListener(pointer?'pointermove':'touchmove',trackDrawer,{capture:true,passive:false});
    window.addEventListener(pointer?'pointerup':'touchend',trackDrawer,{capture:true,passive:false});
    window.addEventListener(pointer?'pointercancel':'touchcancel',()=>{drawerSwipe=null;},{capture:true,passive:true});
    document.addEventListener('touchstart',e=>{
        cancel();
        if (settling || predictive || e.touches.length!==1 || e.defaultPrevented) return;
        if (e.target.closest('#gyPmPullEdge,.cat-panel,.pm-lock,#gyPmNC .nc-grab')) return;
        const t = e.touches[0], x = t.clientX;
        if (innerWidth>900 && (x>26 || e.target.closest('.gys-root'))) return;
        if (e.target.closest('.gys-root') && window.GYS?.ui?.swipe===false) return;
        drag = {x,y:t.clientY,dir:x>=innerWidth-edgeWidth?-1:1,width:innerWidth,time:e.timeStamp,dx:0,velocity:0};
    },{passive:true});
    document.addEventListener('touchmove',e=>{
        const d = drag;
        if (!d) return;
        if (e.touches.length!==1 || e.defaultPrevented || !e.cancelable) return cancel();
        const t = e.touches[0], dx = d.dir*(t.clientX-d.x), dy = Math.abs(t.clientY-d.y);
        if (!d.paint) {
            if (Math.max(Math.abs(dx),dy)<10) return;
            // Avoid reading layout along the ancestor chain on taps and vertical scrolls.
            if (dx<dy*1.5 || e.timeStamp-d.time>450 || reserved(e.target,d.x)) return cancel();
            d.target = target();
            if (!d.target?.el) return cancel();
            if (e.target.closest('.chat-bubble')) window.chatBubbleTouchEnd?.(e);
            if (e.target.closest('.chat-system-msg')) window.gySystemChatTouchEnd?.();
            begin(d);
        }
        e.preventDefault();
        const dt = Math.max(1,e.timeStamp-d.time);
        d.velocity = (dx-d.dx)/dt;
        d.time = e.timeStamp;
        d.dx = Math.min(d.width,Math.max(0,dx));
        d.paint(d.dx);
    },{passive:false});
    document.addEventListener('touchend',e=>{
        const d = drag;
        drag = null;
        if (!d?.paint) return;
        if (e.cancelable) e.preventDefault();
        const speed = e.timeStamp-d.time<100 ? d.velocity : 0;
        finish(d,speed>-.5 && (d.dx>=d.width*.35 || (d.dx>=36 && speed>.65)));
    },{passive:false});
    document.addEventListener('touchcancel',cancel,{passive:true});
    window.addEventListener('blur',interruptGesture);
    document.addEventListener('visibilitychange',()=>{if (document.hidden) interruptGesture();});
    window.addEventListener('mouseup',e=>{if(e.button===3){e.preventDefault();window.gyBack('mouse');}});
    window.addEventListener('mousedown',e=>{if(e.button===3)e.preventDefault();});
})();
