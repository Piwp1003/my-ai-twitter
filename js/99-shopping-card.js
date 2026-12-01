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

    let takeoutPage;
    function openTakeout() {
        const url = 'https://h5.waimai.meituan.com/waimai/mindex/home';
        const webview = window.plus?.webview;
        if (!webview) {
            window.open(url, '_blank', 'noopener,noreferrer');
            return;
        }
        try {
            if (!takeoutPage) {
                const page = webview.create(url, 'gy-personal-takeout', {
                    plusrequire: 'none', backButtonAutoControl: 'hide',
                    titleNView: { titleText: '美团外卖', buttons: [
                        { text: '返回聊天', width: '85px', fontSize: '14px', onclick: () => page.hide() }
                    ] }
                });
                takeoutPage = page;
                page.addEventListener('close', () => { if (takeoutPage === page) takeoutPage = null; });
            }
            takeoutPage.show();
        } catch { window.alert('美团购物页未能打开，请关闭后重试。'); }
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
    window.gyShoppingCard = Object.freeze({ fromResult, html, openTakeout, locationDraft });
})();
