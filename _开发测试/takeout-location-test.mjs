import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const input = { value: '想吃面', dispatchEvent() {}, focus() {} };
const pages = [];
let confirm = true, answer, requests = 0;
const c = {
    document: { addEventListener() {}, getElementById: () => input },
    currentChatSessionId: 'role', myCharacters: [{ id: 'role', name: '测试员' }], Event,
    confirm: () => confirm, alert() {},
    plus: {
        webview: { create(url, id, options) {
            const page = { url, options, show() {}, hide() {}, evalJS(code) { this.script = code; }, addEventListener(name, cb) { this[name] = cb; } };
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
pages[0].options.titleNView.buttons[0].onclick();
api.openTakeout();
assert.equal(pages.length, 1);
assert.equal(pages[0].options.plusrequire, 'none');
pages[0].close();
api.openTakeout();
assert.equal(pages.length, 2);
api.openTakeout('蜜雪冰城');
pages[1].loaded();
const searchInput = {type:'search',getClientRects:()=>[{}],dispatchEvent(){},form:null};
const NativeInput = function(){};
Object.defineProperty(NativeInput.prototype,'value',{set(value){this.query=value;}});
const web = {location:{origin:'https://example.com'},document:{querySelectorAll:()=>[searchInput]},HTMLInputElement:NativeInput,Event};
vm.runInNewContext(pages[1].script,web);
assert.equal(searchInput.query,undefined);
web.location.origin='https://h5.waimai.meituan.com';
vm.runInNewContext(pages[1].script,web);
assert.equal(searchInput.query,'蜜雪冰城');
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
console.log('PASS takeout page reuse, close/reopen, private location draft, cancel and chat switch');
