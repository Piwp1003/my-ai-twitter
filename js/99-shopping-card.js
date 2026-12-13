(() => {
    'use strict';
    const labels = Object.freeze({ taobao: '淘宝', tmall: '天猫', jd: '京东' });
    const pages = new Map([
        ['item.taobao.com', ['taobao', '/item.htm']],
        ['detail.tmall.com', ['tmall', '/item.htm']],
        ['item.jd.com', ['jd', null]]
    ]);
    const esc = value => String(value).replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);

    function cleanLink(value, platform) {
        if (typeof value !== 'string' || value.length > 2048) return null;
        let url;
        try { url = new URL(value); } catch { return null; }
        const page = pages.get(url.hostname);
        if (!page || page[0] !== platform || url.protocol !== 'https:' || url.port || url.username || url.password) return null;
        if (platform === 'jd') {
            return /^\/\d{1,20}\.html$/.test(url.pathname) ? url.origin + url.pathname : null;
        }
        const ids = url.searchParams.getAll('id');
        if (url.pathname !== page[1] || ids.length !== 1 || !/^\d{1,20}$/.test(ids[0])) return null;
        return url.origin + page[1] + '?id=' + ids[0];
    }

    function normalize(item) {
        const url = cleanLink(item?.url, item?.platform);
        if (!url || typeof item.title !== 'string' || !item.title.trim()) return null;
        const priceCents = Number.isSafeInteger(item.priceCents) && item.priceCents >= 0 && item.priceCents < 1e10
            ? item.priceCents : null;
        return { platform: item.platform, url, title: item.title.trim().slice(0, 120), priceCents };
    }

    function fromResult(data, requestedPlatform) {
        if (data?.ok !== true || (data.status != null && data.status !== 'results')
            || !Object.hasOwn(labels, requestedPlatform) || !Array.isArray(data.items)) return [];
        const items = new Map();
        for (const item of data.items.slice(0, 20)) {
            if (item?.platform !== requestedPlatform) continue;
            const product = normalize(item);
            if (product && !items.has(product.url)) items.set(product.url, product);
        }
        return [...items.values()].slice(0, 3);
    }

    function html(msg, sessionId) {
        const item = normalize(msg.shoppingItem);
        if (!item || String(msg.sender) !== String(sessionId)) return '';
        const time = Number.isFinite(msg.timestamp) ? new Date(msg.timestamp).toLocaleString() : '';
        const price = item.priceCents === null ? '' : '<p>查询时页面价 ¥' + (item.priceCents / 100).toFixed(2) + '</p>';
        return `<article class="gy-shopping-card"><header><span>${labels[item.platform]}</span><strong>商品推荐</strong></header>
            <h4>${esc(item.title)}</h4>${price}
            <p>规格和价格以平台页面为准。</p>
            <footer><a href="${esc(item.url)}" data-gy-shopping-platform="${item.platform}" target="_blank" rel="noopener noreferrer">打开商品</a><small>${esc(time)}</small></footer></article>`;
    }

    document.addEventListener('click', event => {
        const anchor = event.target.closest?.('a[data-gy-shopping-platform]');
        const runtime = window.plus?.runtime;
        if (!anchor || !event.isTrusted || !runtime?.openURL || event.defaultPrevented) return;
        const url = cleanLink(anchor.href, anchor.dataset.gyShoppingPlatform);
        if (!url) return;
        try {
            runtime.openURL(url);
            event.preventDefault();
        } catch {
            // Let the normal link handle the click if the native bridge is unavailable.
        }
    });

    let takeoutPage, takeoutSequence = 0;
    const cashierPages = new WeakSet(), manualPages = new WeakSet();
    // Runs in the isolated platform page, without access to the native bridge.
    function fillTakeoutSearch(query) {
        if (location.origin !== 'https://h5.waimai.meituan.com' ||
            location.pathname !== '/waimai/mindex/search') return;
        const previous = window.__gySearchTimer;
        clearTimeout(previous);
        let attempts = 0;
        function fill() {
            const inputs = Array.from(document.querySelectorAll('input')).filter(input =>
                ['text','search'].includes(input.type) && !input.disabled && !input.readOnly &&
                input.getClientRects().length && /商家|商品|搜/.test(input.placeholder));
            if (inputs.length !== 1) {
                if (++attempts < 20) window.__gySearchTimer = setTimeout(fill, 250);
                else alert('美团搜索框尚未就绪，请在搜索页重试。');
                return;
            }
            const input = inputs[0];
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, query);
            input.dispatchEvent(new Event('input', { bubbles: true }));
            const bar = input.closest('[class*="shopSearchInput"]') || input.form;
            const buttons = Array.from(bar?.querySelectorAll('button,[role="button"],div') || []).filter(el =>
                el.childElementCount === 0 && !el.disabled && el.getClientRects().length && el.textContent.trim() === '搜索');
            if (buttons.length === 1) buttons[0].click();
            else alert('已填入搜索词，请点美团页面上的「搜索」。');
        }
        fill();
    }
    // A separate WebView keeps the manual order out of automated search and submit flows.
    const manualReturn = new WeakMap();
    function continueMeal(visit,sessionId){
        const page=takeoutPage;
        if(!page || visit!==takeoutSequence || manualPages.has(page) || cashierPages.has(page))return false;
        if(!openMealCheckout(sessionId,page))return false;
        window.plus.nativeUI?.toast?.('角色已停止操作。可手动选餐并提交，在待付款页等候回传卡片。');
        return true;
    }
    function openMealCheckout(sessionId,existing){
        if(!window.plus?.webview || !window.gyOrderCard?.importCashier)return false;
        if(!myCharacters.some(c=>String(c.id)===String(sessionId)))return false;
        let page, timer, reading, card, closed=false;
        const notify=text=>window.plus.nativeUI.toast(text);
        const stop=()=>{clearInterval(timer);closed=true;manualPages.delete(page);manualReturn.delete(page)};
        function read(){
            if(closed || card)return Promise.resolve(card);
            if(!reading)reading=window.gyOrderCard.importCashier(sessionId,page)
                .then(id=>{
                    if(!id || closed)return;
                    card=id;
                    clearInterval(timer);
                    page.hide();
                    if(window.GYS?.isOpen('pdd'))window.GYS.close('pdd');
                    switchMainView('chat');
                    switchChatSession(sessionId);
                    return id;
                }).finally(()=>{reading=null});
            return reading;
        }
        async function back(){
            if(card){
                page.hide();
                window.gyOrderCard.checkReturn(card);
                return;
            }
            try{if(await read())return}catch{}
            if(!closed && window.confirm('尚未核对到待付款订单。关闭页面不会取消已提交的订单，请到美团核对，避免重复下单。确定关闭？')){
                stop();page.close();
            }
        }
        try{
            page=existing || window.plus.webview.create('https://h5.waimai.meituan.com/waimai/mindex/home','gy-manual-meal-'+Date.now(),{
                plusrequire:'none',backButtonAutoControl:'none',
                titleNView:{titleText:'美团外卖',buttons:[
                    {text:'返回',width:'55px',fontSize:'14px',onclick:back},
                    {text:'核对订单',width:'84px',fontSize:'14px',onclick:async()=>{
                        if(card){await back();return}
                        try{if(!await read())notify('未识别到待付订单，请在美团收银台核对，勿重复提交。')}
                        catch{notify('核对失败，请查看美团原订单。')}
                    }}
                ]}
            });
            manualPages.add(page);
            if(existing)manualReturn.set(page,back);
            page.addEventListener('close',stop);
            const poll=()=>read().catch(()=>{});
            page.addEventListener('loaded',poll);
            timer=setInterval(poll,1800);
            if(existing)poll();
            else page.show();
            return true;
        }catch{stop();if(!existing)page?.close();return false}
    }
    function openTakeout(query = '', repeatSearch) {
        const home = 'https://h5.waimai.meituan.com/waimai/mindex/';
        const url = home + (query ? 'search' : 'home');
        const webview = window.plus?.webview;
        if (!webview) {
            window.open(url, '_blank', 'noopener,noreferrer');
            return;
        }
        try {
            const page = webview.create(url, 'gy-takeout-' + (++takeoutSequence), {
                plusrequire: 'none', backButtonAutoControl: 'close',
                titleNView: { titleText: query ? '美团搜索 · ' + query : '美团外卖', buttons: [
                    { text: '返回聊天', width: '85px', fontSize: '14px', onclick: () => manualReturn.has(page) ? manualReturn.get(page)() : cashierPages.has(page) ? page.hide() : page.close() },
                    { text: '搜索', width: '60px', fontSize: '14px', onclick: () => {
                        if (takeoutPage !== page) return;
                        window.plus.nativeUI.prompt('输入要搜的商家或商品', event => {
                            const term = String(event.value || '').trim();
                            if (event.index !== 0 || !term || term.length > 80 || takeoutPage !== page) return;
                            if (repeatSearch) { if (repeatSearch(term)) page.close(); }
                            else openTakeout(term);
                        }, '美团外卖', query, [repeatSearch ? '让角色搜索' : '搜索','取消']);
                    } }
                ] }
            });
            const previous = takeoutPage;
            takeoutPage = page;
            if (previous && !cashierPages.has(previous)) previous.close();
            let pending = !!query;
            page.addEventListener('loaded', () => {
                if (takeoutPage !== page || !pending) return;
                if (page.getURL().split(/[?#]/)[0] !== url) {
                    window.plus.nativeUI.toast('网页已跳转，请完成页面提示后点顶部「搜索」。');
                    return;
                }
                pending = false;
                page.evalJS('(' + fillTakeoutSearch.toString() + ')(' + JSON.stringify(query) + ')');
            });
            page.addEventListener('close', () => { if (takeoutPage === page) takeoutPage = null; });
            page.show();
            return true;
        } catch { window.alert('美团购物页未能打开，请关闭后重试。'); return false; }
    }

    // Serialized into the shopping WebView. Read only store names on the matching results route.
    function readStoreNames(query, prefix, withMeals) {
        const url = new URL(location.href);
        if (url.origin !== 'https://h5.waimai.meituan.com') return;
        function report(stage, names = [], meals = []) {
            const title = prefix + JSON.stringify({stage,names,meals});
            if (document.title !== title) document.title = title;
        }
        if (url.pathname.replace(/\/$/, '') !== '/waimai/mindex/searchresults') return report('waiting_results_page');
        if (url.searchParams.get('keyword') !== query) return report('keyword_mismatch');
        const names = new Set();
        const meals = [];
        const rows = document.querySelectorAll('[class*="shopCard_"] [class*="nameLine_"] > [class*="name_"], [class*="shopListItem_"] [class*="shopName_"]');
        for (const el of rows) {
            if (el.closest('[class*="recommend"],[class*="Recommend"]')) continue;
            const box = el.getBoundingClientRect();
            if (!box.width || !box.height || box.bottom <= 0 || box.top >= innerHeight || getComputedStyle(el).visibility !== 'visible') continue;
            const name = el.innerText.trim();
            if (name.length > 0 && name.length <= 80 && !/[<>\x00-\x1f]/.test(name)) names.add(name);
            if (withMeals && names.has(name)) {
                const card = el.closest('[class*="shopCard_"],[class*="shopListItem_"]');
                for (const label of card?.querySelectorAll('[class*="product_"] [class*="name_"],[class*="productItem_"] [class*="productName_"],[class*="foodItem_"] [class*="foodName_"]') || []) {
                    const rect = label.getBoundingClientRect();
                    const dish = label.innerText.trim();
                    if (rect.width && rect.height && rect.bottom > 0 && rect.top < innerHeight &&
                        dish && dish.length <= 60 && !/[<>\x00-\x1f]/.test(dish) && meals.length < 12 &&
                        !meals.some(m => m.store === name && m.dish === dish)) meals.push({store:name,dish});
                }
            }
            if (names.size === 5) break;
        }
        report(names.size ? 'stores_read' : rows.length ? 'no_visible_names' : 'no_store_elements', [...names], meals);
    }

    async function searchTakeout(query, check, repeatSearch, withMeals = false) {
        if (!openTakeout(query, repeatSearch)) return {ok:false,error:'takeout_browser_open_failed',actionAccepted:false};
        const page = takeoutPage;
        const prefix = 'gy-stores-' + takeoutSequence + ':';
        const opened = {ok:true,pageShown:true,searchRequested:true,webVisit:takeoutSequence};
        let diagnostic = 'no_page_reply';
        function officialPage() {
            try { return new URL(page.getURL()).origin === 'https://h5.waimai.meituan.com'; }
            catch { return false; }
        }
        return new Promise(resolve => {
            let done = false, firstNamesAt = 0;
            function finish(stores = [], meals = []) {
                if (done) return;
                done = true;
                clearInterval(poll);
                clearTimeout(timeout);
                try { page.removeEventListener('titleUpdate', onTitle); } catch { /* Already closed. */ }
                resolve({...opened,stores,diagnostic,...(withMeals ? {meals} : {})});
                if (stores.length) window.plus.nativeUI?.toast?.(withMeals ? '正在选店和读菜单，请保持页面打开，暂时不要返回或手动加购。' : '已读到 ' + stores.length + ' 家店铺，点「返回聊天」查看');
            }
            function onTitle(event) {
                try {
                    check?.();
                    if (done || takeoutPage !== page || !officialPage() || typeof event.title !== 'string' || event.title.length > (withMeals ? 3200 : 650) || !event.title.startsWith(prefix)) return;
                    const {stage,names,meals} = JSON.parse(event.title.slice(prefix.length));
                    if (['waiting_results_page','keyword_mismatch','no_visible_names','no_store_elements'].includes(stage)) {
                        diagnostic = stage;
                        return;
                    }
                    if (stage === 'stores_read' && Array.isArray(names) && names.length && names.length <= 5 && names.every(n =>
                        typeof n === 'string' && n.trim() && n.length <= 80 && !/[<>\x00-\x1f]/.test(n))) {
                        diagnostic = stage;
                        const offers = withMeals && Array.isArray(meals) ? meals.slice(0,12).filter(m =>
                            names.includes(m?.store) && typeof m.dish === 'string' && m.dish.trim() &&
                            m.dish.length <= 60 && !/[<>\x00-\x1f]/.test(m.dish)) : [];
                        // The store list often paints before its product carousel.
                        if (withMeals && !offers.length && Date.now() - (firstNamesAt ||= Date.now()) < 1500) return;
                        finish([...new Set(names)],offers);
                    }
                } catch { /* Ignore unrelated titles or a page that just closed. */ }
            }
            const poll = setInterval(() => {
                try {
                    check?.();
                    if (takeoutPage !== page) { diagnostic = 'page_closed'; return finish(); }
                    if (!officialPage()) { diagnostic = 'waiting_official_page'; return; }
                    if (diagnostic === 'waiting_official_page') diagnostic = 'no_page_reply';
                    if (typeof page.getTitle === 'function') onTitle({title:page.getTitle()});
                    if (!done) page.evalJS('(' + readStoreNames.toString() + ')(' + JSON.stringify(query) + ',' + JSON.stringify(prefix) + ',' + JSON.stringify(withMeals) + ')');
                } catch { diagnostic = 'read_interrupted'; finish(); }
            }, 500);
            const timeout = setTimeout(finish, 28000);
            page.addEventListener('titleUpdate', onTitle);
        });
    }

    async function locationDraft(button) {
        if (button.disabled) return;
        const session = currentChatSessionId;
        const role = myCharacters.find(c => String(c.id) === String(session));
        if (!role) return window.alert('请先打开要分享位置的角色私聊。');
        if (!window.confirm('获取一次真实位置，放入与「' + role.name + '」的聊天草稿？点击发送后，坐标会进入聊天记录，并可能随聊天发送给模型服务。')) return;
        button.disabled = true;
        try {
            const geo = window.plus?.geolocation || navigator.geolocation;
            if (!geo) throw new Error();
            const pos = await new Promise((ok, fail) => geo.getCurrentPosition(ok, fail, {
                enableHighAccuracy: true, maximumAge: 0, timeout: 15000, geocode: false
            }));
            if (session !== currentChatSessionId) return;
            const { latitude, longitude, accuracy } = pos.coords;
            if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) throw new Error();
            const accuracyText = Number.isFinite(accuracy) && accuracy > 0 ? '（精度约 ' + Math.ceil(accuracy) + ' 米）' : '';
            const input = document.getElementById('chatInput');
            input.value += (input.value ? ' ' : '') + '我的位置：纬度 ' + latitude.toFixed(5) + '，经度 ' + longitude.toFixed(5) + accuracyText;
            input.dispatchEvent(new Event('input', { bubbles: true }));
            input.focus();
        } catch { if (session === currentChatSessionId) window.alert('未取得位置，请检查系统定位和谷雨的位置权限。'); }
        finally { button.disabled = false; }
    }
    window.gyMealWeb?.connect(window.gyOrderCard, {
        current:visit => visit === takeoutSequence && !manualPages.has(takeoutPage) ? takeoutPage : null,
        manual:page => manualPages.has(page),
        retain:page => cashierPages.add(page)
    });
    window.gyShoppingCard = Object.freeze({ fromResult, html, openTakeout, openMealCheckout, continueMeal, searchTakeout, locationDraft });
})();
