import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {chromium} from 'playwright';
import {fileUrl, launchBrowser} from './_launch.mjs';
import worker from '../community-worker.js';

const sqlite = new DatabaseSync(':memory:');
const DB = {
    prepare(sql) {
        let params = [];
        return {
            bind(...values) { params = values; return this; },
            first() { return sqlite.prepare(sql).get(...params); },
            all() { return {results:sqlite.prepare(sql).all(...params)}; },
            run() { return {meta:{last_row_id:sqlite.prepare(sql).run(...params).lastInsertRowid}}; }
        };
    },
    batch(statements) { return statements.map(statement => statement.run()); }
};
const origin = 'https://api.guyu.pw';
const request = (url, token, body) => worker.fetch(new Request(origin+url, {
    method: body ? 'POST' : 'GET',
    headers: token ? {'X-Gy-Token':token} : {},
    body: body ? JSON.stringify(body) : undefined
}), {DB});
const call = async (...args) => (await request(...args)).json();
const owner = await call('/join', '', {nick:'审核员'});
assert(owner.ok, owner.err);
const configured = await call('/cfg', owner.token, {join:'apply',apIntro:'请上传审核材料。仅申请人和审核员可查看。'});
assert(configured.ok, configured.err);
const a = await call('/join','',{nick:'申请人',adult:1});
const other = await call('/join','',{nick:'其他申请人',adult:1});
const image = 'data:image/jpeg;base64,'+fs.readFileSync('img/mag/wp_coffee.jpg').toString('base64');
const pic = await call('/f',a.token,{data:image});
assert(pic.id.startsWith('ai'));
assert.equal((await request('/f/'+pic.id,'')).status,404);
assert.equal((await request('/f/'+pic.id,other.token)).status,404);
assert.equal((await request('/f/'+pic.id,owner.token)).headers.get('Cache-Control'),'private, no-store');
assert(!(await call('/ap/send',other.token,{img:pic.id})).ok);
assert(!(await call('/ap/send',owner.token,{u:other.id,img:pic.id})).ok);
assert((await call('/ap/send',a.token,{img:pic.id,text:'这是我提交的审核图片。'})).ok);
const video = await call('/fv/begin',a.token,{mime:'video/mp4',size:3,parts:1});
assert(video.id.startsWith('av'));
assert(!(await call('/ap/send',a.token,{img:video.id})).ok);
assert(!(await call('/fv/part',other.token,{id:video.id,i:0,data:'YWJj'})).ok);
assert((await call('/fv/part',a.token,{id:video.id,i:0,data:'YWJj'})).ok);
assert((await call('/fv/done',a.token,{id:video.id})).ok);
assert((await call('/ap/send',a.token,{img:video.id,text:'还有一段审核视频。'})).ok);
assert.equal(await (await request('/f/'+video.id,owner.token)).text(),'abc');
assert.equal((await request('/f/'+video.id,other.token)).status,404);
const reply = await call('/f',owner.token,{reviewFor:a.id,data:image});
assert((await call('/ap/send',owner.token,{u:a.id,img:reply.id,text:'收到，谢谢。'})).ok);
assert.equal((await request('/f/'+reply.id,a.token)).status,200);
assert.equal((await request('/f/'+reply.id,other.token)).status,404);
const normal = await call('/f',owner.token,{data:image});
assert.equal((await request('/f/'+normal.id,'')).status,200);

const browser = await launchBrowser(chromium);
try {
    const page = await browser.newPage({viewport:{width:390,height:820}});
    await page.addInitScript(token => {
        Object.defineProperty(Navigator.prototype,'webdriver',{get:()=>false});
        localStorage.setItem('gyAdult','{"ok":1}');
        localStorage.setItem('gyGate',JSON.stringify({tok:token}));
    },a.token);
    await page.route(/^https?:/, async route => {
        const url = new URL(route.request().url());
        if (url.host !== 'api.guyu.pw') return route.abort();
        const r = route.request();
        const response = await worker.fetch(new Request(r.url(), {
            method:r.method(),headers:r.headers(),body:r.postData() || undefined
        }),{DB});
        await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
    });
    await page.goto(fileUrl(path.resolve('index.html')));
    await page.getByText('查看审核视频',{exact:false}).waitFor();
    assert(await page.locator('#ggPi').isEnabled());
    assert(await page.locator('#ggPv').isEnabled());
    if(process.argv.includes('--preview')) await page.screenshot({path:'文档/社区审核附件预览.png'});
    await page.getByRole('button',{name:'▧ 查看审核图片'}).first().click();
    const photo = page.getByRole('dialog').locator('img');
    await photo.waitFor();
    await page.waitForFunction(()=>document.querySelector('dialog[open] img')?.naturalWidth>0);
    if(process.argv.includes('--preview')) await page.screenshot({path:'文档/社区审核图片详情.png'});
    await page.getByRole('button',{name:'关闭预览'}).click();
} finally {
    await browser.close();
    sqlite.close();
}
console.log('PASS review media upload, access isolation, reviewer reply, public media and browser image preview');
