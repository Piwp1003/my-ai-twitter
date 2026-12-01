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

    window.gyShoppingCard = Object.freeze({ fromResult, html });
})();
