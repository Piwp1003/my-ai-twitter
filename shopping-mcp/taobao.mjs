const SEARCH = 'https://s.taobao.com/search';
const ITEM_HOST = 'item.taobao.com';
const ITEM_LINKS = 'a[href*="item.taobao.com/item.htm"]:visible';
const PAGE_TIMEOUT = 14000;
const PRODUCT_TIMEOUT = 10000;

export function itemUrl(value) {
    if (typeof value !== 'string' || value.length > 2048) return null;
    try {
        const url = new URL(value);
        const ids = url.searchParams.getAll('id');
        if (url.origin === 'https://' + ITEM_HOST && url.pathname === '/item.htm'
            && !url.username && !url.password && ids.length === 1 && /^\d{1,20}$/.test(ids[0])) {
            return url.origin + '/item.htm?id=' + ids[0];
        }
    } catch { /* Invalid platform link. */ }
    return null;
}

function statusOnPage(url, title) {
    if (!/(^|\.)(taobao|tmall)\.com$/.test(url.hostname)) return 'page_unavailable';
    if (/^\/(?:login|member\/login)(?:[/.]|$)/i.test(url.pathname)
        || /^(?:login|passport)\./.test(url.hostname) || /^(?:淘宝网?|天猫)?\s*[-–·]?\s*(?:登录|请登录)$/.test(title.trim())) {
        return 'login_required';
    }
    if (/(?:verify|captcha|punish|challenge)/i.test(url.pathname)
        || /^(?:安全验证|访问验证|滑动验证|请完成验证)/.test(title.trim())) return 'verification_required';
    return null;
}

function titleOf(value) {
    return String(value || '').split(/[\r\n]+/).map(line => line.trim()).find(line =>
        line.length >= 3 && /[\p{L}]/u.test(line)
        && !/^(?:淘宝网?|商品详情|查看详情|立即购买|加入购物车|商品图片|搜索|登录)$/.test(line)
        && !/^(?:已售|月销|销量|付款人数|[¥￥])/.test(line))?.slice(0, 120) || '';
}

function readablePrice(value) {
    const amount = /^\s*[¥￥]\s*(\d{1,7})(?:\.(\d{1,2}))?\s*$/.exec(value);
    return amount ? Number(amount[1]) * 100 + Number((amount[2] || '').padEnd(2, '0')) : undefined;
}

function product(raw) {
    const url = itemUrl(raw.url), title = titleOf(raw.title);
    if (!url || !title) return null;
    const priceCents = readablePrice(raw.price);
    return { platform: 'taobao', url, title, ...(priceCents === undefined ? {} : { priceCents }) };
}

const reply = (status, items = []) => ({ ok: true, status, items });
const errorStatus = {
    browser_unavailable: '本机浏览器启动失败，请检查 Playwright、浏览器安装或独立配置目录。',
    page_unavailable: '淘宝页面暂时不可用。',
    navigation_timeout: '等待淘宝页面超时。'
};

function failure(status) {
    return { ...reply(status), message: errorStatus[status] };
}

async function pageStatus(page, response) {
    const status = statusOnPage(new URL(page.url()), await page.title());
    if (status) return status;
    if ([403, 429].includes(response?.status())) return 'verification_required';
    if (response && !response.ok()) return 'page_unavailable';
    if (await page.locator('iframe[src*="login.taobao.com/"]:visible').count()) return 'login_required';
    return null;
}

function sameSearch(value, query) {
    const url = new URL(value);
    return url.origin + url.pathname === SEARCH && url.searchParams.get('q') === query;
}

export function createTaobaoBrowser(startBrowser) {
    let context;
    let page;
    async function browse(name, args) {
        let target = itemUrl(args.url);
        if (name === 'gy_shopping_search') {
            const search = new URL(SEARCH);
            search.searchParams.set('q', args.query);
            target = search.href;
        }
        try {
            if (!context) {
                context = await startBrowser();
                context.once('close', () => { context = null; page = null; });
            }
            if (!page || page.isClosed()) page = context.pages().find(p => p.url() === 'about:blank') || await context.newPage();
        } catch {
            return failure('browser_unavailable');
        }
        try {
            const response = await page.goto(target, { waitUntil: 'domcontentloaded', timeout: PAGE_TIMEOUT });
            const initialStatus = await pageStatus(page, response);
            if (initialStatus) return failure(initialStatus);
            if (name === 'gy_shopping_inspect' && itemUrl(page.url()) !== target) return failure('page_unavailable');
            const locator = page.locator(name === 'gy_shopping_search' ? ITEM_LINKS : 'h1:visible').first();
            await locator.waitFor({ state: 'visible', timeout: PRODUCT_TIMEOUT }).catch(() => {});
            const finalStatus = await pageStatus(page, response);
            if (finalStatus) return failure(finalStatus);
            if (name === 'gy_shopping_inspect') {
                if (itemUrl(page.url()) !== target) return failure('page_unavailable');
                const title = await locator.textContent({ timeout: 1000 }).catch(() => '');
                const item = product({ url: target, title });
                return item ? reply('results', [item]) : reply('layout_unverified');
            }
            if (!sameSearch(page.url(), args.query)) return reply('layout_unverified');
            const rows = await page.locator(ITEM_LINKS).evaluateAll(links => links.slice(0, 100).flatMap(link => {
                if (!link.getClientRects().length || getComputedStyle(link).visibility !== 'visible') return [];
                const text = link.innerText || '';
                const titled = link.getAttribute('title') || link.getAttribute('aria-label');
                const price = text.split(/\r?\n/).find(line => /^\s*[¥￥]\s*\d/.test(line));
                return [{ url: link.href, title: titled || text || link.querySelector('img[alt]')?.alt, price }];
            }));
            const items = new Map();
            for (const row of rows) {
                const item = product(row);
                if (item && !items.has(item.url)) items.set(item.url, item);
                if (items.size === 8) break;
            }
            if (items.size) return reply('results', [...items.values()]);
            const loading = await page.getByText(/^加载中(?:\.{3}|…)?$/).first().isVisible();
            return reply(loading ? 'results_loading' : 'layout_unverified');
        } catch (error) {
            return failure(error?.name === 'TimeoutError' ? 'navigation_timeout' : 'page_unavailable');
        }
    }
    return { browse, close: () => context?.close() };
}
