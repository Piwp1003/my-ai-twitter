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

const owner=await call('/join','',{nick:'isolated-qr-render-test'});
const browser=await launchBrowser(chromium,{headless:true});
const page=await browser.newPage({viewport:{width:1000,height:850}});const errors=[];page.on('pageerror',e=>errors.push(e.message));let upstream=false,elapsedMs=0;
try{
 await page.addInitScript(token=>{localStorage.setItem('gyGate',JSON.stringify({tok:token}));localStorage.setItem('gyAdult','{"ok":1}');localStorage.setItem('gyPlayOn','1')},owner.token);
 await page.route(/^https?:/,async route=>{const r=route.request(),u=new URL(r.url());if(u.host!=='api.guyu.pw')return route.abort();if(u.pathname==='/mu/qrcheck')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,st:'wait'})});const start=Date.now();const res=await worker.fetch(new Request(r.url(),{method:r.method(),headers:r.headers(),body:r.postData()||undefined}),{DB});if(u.pathname==='/mu/qr'){elapsedMs=Date.now()-start;upstream=true}await route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:Buffer.from(await res.arrayBuffer())})});
 await page.goto(fileUrl(path.resolve('index.html')));await page.waitForFunction(()=>window.__gyPlayReady&&window.gyMuLogin);await page.addStyleTag({content:'#gyIntro,#gyFreeCard{display:none!important}'});await page.evaluate(()=>GYS.ready());await page.waitForTimeout(700);await page.evaluate(()=>{gysMusicOpen();gysMu.onlinePage();return gyMuLogin('ne')});
 await page.waitForFunction(()=>document.querySelector('.gymu-qrim img')?.naturalWidth>100);assert(upstream);assert.equal(await page.locator('.gymu-qrim img').count(),1);assert.match(await page.locator('.gymu-st').innerText(),/等你扫码/);await page.locator('.gymu-qr').screenshot({path:'文档/网易云二维码-真实取码显示.png'});await page.evaluate(()=>gyMuQrCancel());assert.deepEqual(errors,[]);
 fs.writeFileSync('文档/网易云二维码-真实取码验收.json',JSON.stringify({version:391,passed:true,isolatedDatabase:true,realNeteaseUpstream:true,elapsedMs,visibleImage:true,loginAuthorizationNotPerformed:true,errors},null,2));console.log(JSON.stringify({passed:true,realUpstream:true,elapsedMs,visibleImage:true}));
}finally{await browser.close();sqlite.close()}
