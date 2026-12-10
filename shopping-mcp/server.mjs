import { createInterface } from 'node:readline';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { createTaobaoBrowser, itemUrl } from './taobao.mjs';

const protocolVersion = '2025-06-18';
const SEARCH = 'gy_shopping_search';
const INSPECT = 'gy_shopping_inspect';
const tools = [
    { name: SEARCH, title: '淘宝后台搜索商品', description: '在隔离的电脑浏览器中读取淘宝搜索结果；用户点击聊天卡片后去淘宝确认规格。', key: 'query',
        valueSchema: { type: 'string', minLength: 1, maxLength: 100 } },
    { name: INSPECT, title: '淘宝后台查看商品', description: '按淘宝搜索返回的 HTTPS 商品详情原链接读取同一商品。', key: 'url',
        valueSchema: { type: 'string', minLength: 1, maxLength: 2048 } }
].map(({ key, valueSchema, ...tool }) => ({
    ...tool,
    inputSchema: {
        type: 'object',
        properties: { platform: { type: 'string', enum: ['taobao'] }, [key]: valueSchema },
        required: ['platform', key],
        additionalProperties: false
    },
    annotations: { readOnlyHint: true }
}));

const browser = createTaobaoBrowser(async () => {
    const { chromium } = await import('playwright');
    const channel = process.env.GUYU_SHOPPING_BROWSER || 'msedge';
    if (!['msedge', 'chrome', 'chromium'].includes(channel)) throw new Error('Unsupported browser channel');
    const profile = process.env.GUYU_SHOPPING_ISOLATED === '1' ? ''
        : resolve(process.env.LOCALAPPDATA || homedir(), 'GuyuData', 'shopping-taobao-browser');
    return chromium.launchPersistentContext(profile, {
        channel, headless: process.env.GUYU_SHOPPING_HEADLESS === '1',
        acceptDownloads: false, chromiumSandbox: true, timeout: 12000
    });
});

function badInput() {
    return { ok: true, status: 'invalid_arguments', items: [] };
}

async function call({ name, arguments: args } = {}) {
    const key = name === SEARCH ? 'query' : 'url';
    if (!args || args.platform !== 'taobao' || typeof args[key] !== 'string'
        || Object.keys(args).length !== 2
        || (name === SEARCH && (!args.query.trim() || [...args.query].length > 100))
        || (name === INSPECT && !itemUrl(args.url))) return badInput();
    return browser.browse(name, name === SEARCH ? { query: args.query.trim() } : { url: args.url });
}

async function dispatch(message) {
    if (!message || message.jsonrpc !== '2.0' || message.id == null) return null;
    const response = { jsonrpc: '2.0', id: message.id };
    switch (message.method) {
        case 'initialize':
            return { ...response, result: { protocolVersion, capabilities: { tools: {} },
                serverInfo: { name: 'guyu-shopping-taobao', version: '1.0.0' } } };
        case 'ping':
            return { ...response, result: {} };
        case 'tools/list':
            return { ...response, result: { tools } };
        case 'tools/call': {
            if (!tools.some(tool => tool.name === message.params?.name)) {
                return { ...response, error: { code: -32602, message: 'Unknown shopping tool' } };
            }
            const data = await call(message.params);
            return { ...response, result: { structuredContent: data, content: [{ type: 'text', text: JSON.stringify(data) }] } };
        }
        default:
            return { ...response, error: { code: -32601, message: 'Method not found' } };
    }
}

try {
    // Serialize requests so the current page always belongs to the executing query.
    for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
        let message;
        try { message = JSON.parse(line); }
        catch { continue; }
        const response = await dispatch(message);
        if (response) process.stdout.write(JSON.stringify(response) + '\n');
    }
} finally {
    await browser.close();
}
