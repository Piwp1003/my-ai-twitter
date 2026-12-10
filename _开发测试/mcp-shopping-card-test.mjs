import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const remote = 'https://shopping.invalid/mcp';
const title = '<商品 A>';
const good = { platform: 'taobao', title, priceCents: 1599, url: 'https://item.taobao.com/item.htm?id=123&spm=track#frag' };
const hostile = { ...good, title: '伪造商品', url: 'https://item.taobao.com.example.net/item.htm?id=123' };
const detailed = { ...good, title: '<商品 A 详情>', priceCents: 1699 };
const calls = [];
const events = {};
const stored = new Map();
const opened = [];
const response = data => ({ ok: true, text: async () => JSON.stringify(data), json: async () => data });
const names = ['gy_shopping_search', 'gy_shopping_inspect'];
const modelCalls = [...names, ...names.slice(0, 1)];
function modelReply(name) {
    return { choices: [{ message: { content: '无', tool_calls: name ? [{
        id: name, type: 'function', function: { name: 's0__' + name, arguments: '{"platform":"taobao"}' }
    }] : [] } }] };
}
let modelStep = 0;
stored.set('gyMcpCfg', JSON.stringify({
    rounds: 2, servers: [{ id: 'shop', name: '测试渠道', kind: 'http', url: remote, tools: names.map(name => ({ name })) }]
}));
const context = vm.createContext({
    URL, AbortController, console, addEventListener() {}, setTimeout, clearTimeout, setInterval() {},
    document: { getElementById: () => null, addEventListener: (name, handler) => events[name] = handler },
    localStorage: { getItem: key => stored.get(key), setItem: (key, value) => stored.set(key, value), removeItem: key => stored.delete(key) },
    myCharacters: [{ id: 'role', name: '测试员' }], globalChats: {}, isAutoOn: () => true,
    getApiConfig: () => ({ url: 'https://model.invalid', key: 'test' }),
    smartFetch: async (url, request) => {
        if (url !== remote) return response(modelReply(modelCalls[modelStep++]));
        const { id, method, params } = JSON.parse(request.body);
        if (method === 'tools/call') calls.push(params.name);
        if (method === 'initialize') return response({ id, result: { protocolVersion: '2025-06-18' } });
        if (method === 'tools/list') return response({ id, result: { tools: names.map(name => ({ name })) } });
        const items = calls.length === 1 ? [good, { ...good }, hostile] : calls.length === 2 ? [detailed] : [hostile];
        const status = calls.length === 3 ? 'login_required' : undefined;
        return response({ id, result: { structuredContent: { ok: true, items, status } } });
    }
});
context.window = context;
for (const file of ['99-shopping-card.js', '99-mcp-tasks.js', '99-mcp-execution.js', '99-mcp.js']) {
    vm.runInContext(fs.readFileSync('js/' + file, 'utf8'), context, { filename: file });
}

const cards = () => context.globalChats.role.filter(message => message.type === 'shoppingItem');
await context.gyMcpDecide('role', '帮我选一个淘宝商品');
assert.deepEqual(calls, names);
assert.equal(cards().length, 1);
const [card] = cards();
assert.equal(card.shoppingItem.url, 'https://item.taobao.com/item.htm?id=123');
assert.equal(card.shoppingItem.priceCents, 1699);
const html = context.gyShoppingCard.html(card, 'role');
assert.match(html, /&lt;商品 A 详情&gt;/);
assert.match(html, /¥16\.99/);
assert.match(html, /rel="noopener noreferrer"/);
assert.equal(context.gyShoppingCard.html(card, 'other'), '');
for (const [platform, url, label] of [
    ['tmall', 'https://detail.tmall.com/item.htm?id=123', '天猫'],
    ['jd', 'https://item.jd.com/123.html', '京东']
]) {
    assert.match(context.gyShoppingCard.html({
        ...card, shoppingItem: { platform, url, title }
    }, 'role'), new RegExp(label));
    assert.equal(context.gyShoppingCard.fromResult({ ok: true, items: [{ platform, url, title }] }, 'taobao').length, 0);
}
for (const url of [
    'http://item.taobao.com/item.htm?id=123',
    'https://evil@item.taobao.com/item.htm?id=123',
    'https://item.taobao.com/item.htm?id=123&id=456',
    'https://item.taobao.com/redirect?id=123',
    'https://item.jd.com/123.html'
]) {
    assert.equal(context.gyShoppingCard.html({ ...card, shoppingItem: { ...good, url } }, 'role'), '');
}
context.plus = { runtime: { openURL: url => opened.push(url) } };
const anchor = { href: good.url, dataset: { gyShoppingPlatform: 'taobao' } };
let prevented = false;
const click = { target: { closest: () => anchor }, preventDefault: () => { prevented = true; } };
events.click(click);
assert.equal(opened.length, 0);
events.click({ ...click, isTrusted: true });
assert.deepEqual(opened, [card.shoppingItem.url]);
assert(prevented);
const blocked = await context.gyMcpDecide('role', '再搜一次淘宝商品');
assert.equal(cards().length, 1);
assert.match(blocked[0].out, /需要用户登录/);
assert(!JSON.stringify([...stored]).includes(hostile.url));
console.log('PASS shopping MCP: remote search, detail, safe card, empty result and Android link dispatch');
