import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { chromium } from 'playwright';
import { launchBrowser } from './_launch.mjs';

const input = { value: '想吃面', dispatchEvent() {}, focus() {} };
const pages = [];
let confirm = true, answer, requests = 0;
const c = {
    document: { addEventListener() {}, getElementById: () => input },
    currentChatSessionId: 'role', myCharacters: [{ id: 'role', name: '测试员' }], Event,
    confirm: () => confirm, alert() {},
    plus: {
        webview: { create(url, id, options) {
            const page = { url, options, show() {}, close() { this.closed = true; this.onclose?.(); }, getURL() { return this.url; }, evalJS(code) { this.script = code; }, addEventListener(name, cb) { this["on"+name] = cb; } };
            pages.push(page);
            return page;
        } },
        geolocation: { getCurrentPosition(ok) { requests++; answer = () => ok({ coords: { latitude: 30, longitude: 120, accuracy: 10 } }); } }
    }
};
c.window = c;
vm.runInNewContext(fs.readFileSync('js/99-shopping-card.js','utf8'), c);
const api = c.gyShoppingCard, button = { disabled: false };
api.openTakeout();
api.openTakeout('蜜雪冰城');
assert(pages[0].closed);
const page = pages.at(-1);
assert(page.url.endsWith('/mindex/search'));
assert.equal(page.options.plusrequire, 'none');
page.onloaded();
const searchButton = {childElementCount:0,getClientRects:()=>[{}],textContent:'搜索',click(){this.clicked=true;}};
const searchInput = {type:'text',placeholder:'请输入商家或商品名称',getClientRects:()=>[{}],dispatchEvent(){},closest:()=>({querySelectorAll:()=>[searchButton]})};
const NativeInput = function(){};
Object.defineProperty(NativeInput.prototype,'value',{set(value){this.query=value;}});
let rendered=false, retry;
const web = {location:new URL('https://example.com'),document:{querySelectorAll:()=>rendered?[searchInput]:[]},HTMLInputElement:NativeInput,Event,clearTimeout(){},setTimeout(fn){retry=fn;}};
web.window=web;
vm.runInNewContext(page.script,web);
assert.equal(searchInput.query,undefined);
web.location=new URL(page.url);
vm.runInNewContext(page.script,web);
rendered=true;
retry();
assert.equal(searchInput.query,'蜜雪冰城');
assert.equal(searchButton.clicked,true);
c.plus.nativeUI={prompt(message,callback){callback({index:0,value:'牛肉面'});}};
page.options.titleNView.buttons[1].onclick();
assert(page.closed);
assert.match(pages.at(-1).options.titleNView.titleText,/牛肉面/);
pages.at(-1).options.titleNView.buttons[0].onclick();
api.openTakeout();
assert(pages.at(-1).url.endsWith('/mindex/home'));
let poll, timeout;
Object.assign(c,{URL, setInterval(fn){poll=fn;},setTimeout(fn){timeout=fn;},clearInterval(){},clearTimeout(){}});
const read = api.searchTakeout('蜜雪冰城',undefined,undefined,true);
const results = pages.at(-1);
results.url = 'https://example.org/';
poll();
assert.equal(results.script,undefined);
results.url = 'https://h5.waimai.meituan.com/waimai/mindex/search';
poll();
const browser = await launchBrowser(chromium);
try {
    const tab = await browser.newPage();
    await tab.route('**/*',route=>route.fulfill({contentType:'text/html; charset=utf-8',body:
        '<div class="shopCard_test"><div class="nameLine_test"><span class="name_test">蜜雪冰城（东门店）</span></div><div class="product_test"><span class="name_test">冰鲜柠檬水</span></div></div>' +
        '<div class="shopCard_test" hidden><div class="nameLine_test"><span class="name_test">隐藏店</span></div></div>'}));
    const actual = results.url + 'results?keyword=';
    await tab.goto(actual+'其他');
    await tab.evaluate(results.script);
    assert.match(await tab.title(),/keyword_mismatch/);
    results.ontitleUpdate({title:await tab.title()});
    await tab.goto(actual+'蜜雪冰城');
    await tab.evaluate(results.script);
    const title = await tab.title();
    assert.match(title,/stores_read/);
    results.getTitle = () => title;
    poll();
    const result=await read;
    assert.deepEqual(Array.from(result.stores),['蜜雪冰城（东门店）']);
    assert.equal(result.meals[0].store,'蜜雪冰城（东门店）');
    assert.equal(result.meals[0].dish,'冰鲜柠檬水');
} finally {await browser.close();}
const submitted=[];
const abandoned = api.searchTakeout('面条',undefined,term=>{submitted.push(term);return true;});
pages.at(-1).options.titleNView.buttons[1].onclick();
assert.deepEqual(submitted,['牛肉面']);
assert.equal(pages.at(-1).closed,true);
api.openTakeout();
poll();
assert.equal((await abandoned).stores.length,0);
const slow = api.searchTakeout('面条');
timeout();
assert.equal((await slow).diagnostic,'no_page_reply');
confirm = false;
await api.locationDraft(button);
assert.equal(requests, 0);
confirm = true;
let pending = api.locationDraft(button);
c.currentChatSessionId = 'other';
answer(); await pending;
assert.equal(input.value, '想吃面');
c.currentChatSessionId = 'role';
pending = api.locationDraft(button);
answer(); await pending;
assert.match(input.value, /^想吃面 我的位置：纬度 30\.00000，经度 120\.00000（精度约 10 米）$/);
assert.equal(button.disabled, false);
console.log('PASS fresh takeout search, scoped submit, delayed input, manual retry, close/reopen, private location draft, cancel and chat switch');
