import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { itemUrl, createTaobaoBrowser } from '../shopping-mcp/taobao.mjs';

const search = 'gy_shopping_search', inspect = 'gy_shopping_inspect';
const rpc = (id, method, params) => ({ jsonrpc: '2.0', id, method, params });
const request = (id, name, args) => rpc(id, 'tools/call', { name, arguments: args });
const messages = [
    rpc(1, 'initialize'), rpc(2, 'tools/list'), request(3, search, { platform: 'taobao', query: '   ' }),
    request(4, inspect, { platform: 'taobao', url: 'https://item.taobao.com.example.net/item.htm?id=9' }),
    request(5, 'submit_order', { platform: 'taobao' })
];
const child = spawnSync(process.execPath, ['shopping-mcp/server.mjs'], {
    input: messages.map(message => JSON.stringify(message)).join('\n') + '\n', encoding: 'utf8', timeout: 8000
});
assert.equal(child.status, 0, child.stderr);
const responses = child.stdout.trim().split('\n').map(line => JSON.parse(line));
assert.equal(responses[0].result.protocolVersion, '2025-06-18');
assert.deepEqual(responses[1].result.tools.map(tool => tool.name), [search, inspect]);
assert.equal(responses[2].result.structuredContent.status, 'invalid_arguments');
assert.equal(responses[3].result.structuredContent.status, 'invalid_arguments');
assert.equal(responses[4].error.code, -32602);
const canonical = 'https://item.taobao.com/item.htm?id=9';
assert.equal(itemUrl(canonical + '&tracking=private#here'), canonical);
assert.equal(itemUrl(canonical + '&id=10'), null);
assert.equal(itemUrl('http://item.taobao.com/item.htm?id=9'), null);
assert.equal(itemUrl('https://item.taobao.com:8443/item.htm?id=9'), null);
console.log('PASS Taobao MCP stdio handshake, tool list, URL checks and invalid calls');

if (process.argv.includes('--browser')) {
    const { chromium } = await import('playwright');
    const chromiumBrowser = await chromium.launch({
        channel: process.env.GUYU_SHOPPING_BROWSER || 'msedge', headless: true, chromiumSandbox: true, timeout: 12000
    });
    const context = await chromiumBrowser.newContext();
    const connector = createTaobaoBrowser(async () => context);
    try {
        await context.route('**/*', async route => {
            const url = new URL(route.request().url());
            let html;
            if (url.hostname === 'login.taobao.com') html = '<title>淘宝登录</title><h1>请登录</h1>';
            if (url.hostname === 's.taobao.com') {
                const query = url.searchParams.get('q');
                if (query === '需要登录') {
                    await route.fulfill({ contentType: 'text/html', body: '<script>location.replace("https://login.taobao.com/login.htm")</script>' });
                    return;
                }
                html = query === '需要验证' ? '<title>安全验证</title>'
                    : `<title>搜索</title><a href="${canonical}&tracking=private">USB-C 编织线<br>¥15.99</a>
                    <a href="${canonical}">重复链接</a><a href="https://item.taobao.com/item.htm?id=10" hidden>隐藏商品</a>`;
            }
            if (url.hostname === 'item.taobao.com') {
                if (url.searchParams.get('id') === '100') {
                    await route.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(canonical)})</script>` });
                    return;
                }
                html = '<title>商品</title><h1>USB-C 编织线 1 米</h1>';
            }
            if (html) await route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
            else await route.abort();
        });
        const result = await connector.browse(search, { query: 'USB-C 数据线' });
        assert.deepEqual(result.items, [{ platform: 'taobao', url: canonical, title: 'USB-C 编织线', priceCents: 1599 }]);
        const detail = await connector.browse(inspect, { url: canonical });
        assert.equal(detail.items[0].title, 'USB-C 编织线 1 米');
        assert.equal((await connector.browse(inspect, { url: canonical.replace('=9', '=100') })).status, 'page_unavailable');
        assert.equal((await connector.browse(search, { query: '需要登录' })).status, 'login_required');
        assert.equal((await connector.browse(search, { query: '需要验证' })).status, 'verification_required');
        console.log('PASS Taobao browser fixture: visible products, price, detail identity, login and verification');
    } finally {
        await chromiumBrowser.close();
    }
}
