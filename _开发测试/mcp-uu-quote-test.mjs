import assert from 'node:assert/strict';
import { setup } from './mcp-cancel-test.mjs';

async function quote(payload) {
    const { c } = setup('none');
    const price = 'uupt_order_price', create = 'uupt_create_order';
    const names = [price, create].map(name => ({ name, inputSchema: { type: 'object', properties: {} } }));
    c.gyMcpState().servers.splice(0, 1, {
        id: 'uu', name: 'UU', kind: 'http', url: 'https://api-open.uupt.com/mcp/order', uuQuoteOnly: true, tools: names
    });
    let called = 0;
    c.smartFetch = async (url, options) => {
        const body = JSON.parse(options.body);
        if (url.includes('model.invalid')) {
            assert(!body.tools.some(tool => tool.function.name.endsWith(create)));
            const calls = called ? [] : [{ id: 'quote', type: 'function', function: {
                name: 's0__' + price, arguments: '{"fromAddress":"private-address","toAddress":"public-place","cityName":"郑州市"}'
            } }];
            return { json: async () => ({ choices: [{ message: { tool_calls: calls } }] }) };
        }
        let result = {};
        if (body.method === 'tools/list') result = { tools: names };
        if (body.method === 'tools/call') {
            assert.equal(body.params.name, price);
            called++;
            result = { isError: false, content: [{ type: 'text', text: JSON.stringify(payload) }] };
        }
        return { ok: true, text: async () => JSON.stringify({ id: body.id, result }) };
    };
    const [item] = await c.gyMcpDecide('c', '查询 UU 配送费');
    assert.equal(called, 1);
    assert(!JSON.stringify(item).includes('private-address'));
    assert(!JSON.stringify(item).includes('private-price-token'));
    assert.equal(c.gyMcpExecution.status().blocked, false);
    return item;
}
assert.equal((await quote('没有授权信息')).error, 'uu_authorization_required');
assert.equal((await quote({ body: {} })).error, 'uu_quote_unverified');
assert.match((await quote({ body: { priceToken: 'private-price-token', needPayMoney: 930 } })).out, /930/);
console.log('PASS UU quote authorization, quote validation, privacy, device release and tool filtering');
