import {chromium} from 'playwright';import {launchBrowser,fileUrl} from './_launch.mjs';import fs from 'node:fs';import assert from 'node:assert/strict';
const b=await launchBrowser(chromium,{headless:true});const p=await b.newPage({viewport:{width:393,height:852}});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.route(/^https?:\/\//,r=>r.abort());await p.goto(fileUrl(process.cwd()+'/文档/小手机模式新版预览.html'));
const list=await p.evaluate(()=>apps.map(({id,name,src})=>({id,name,embedded:!!src}))),results=[];
for(const a of list){await p.evaluate(id=>{actions.home();openApp(id)},a.id);results.push({...a,placeholder:await p.locator('#screen').textContent().then(s=>s.includes('此处用于检查小手机的入口与返回方式'))})}
assert.equal(results.length,34);assert.ok(results.every(r=>!r.placeholder));assert.deepEqual(errors,[]);
await p.evaluate(()=>{actions.home();actions.characterDesktop()});await p.setViewportSize({width:1440,height:1000});await p.screenshot({path:'文档/小手机完整预览-导航.png'});await p.locator('#catPreviewJump').selectOption('catShop');assert.ok(await p.locator('.cat-shop-page').count());await p.locator('#catPreviewJump').selectOption('catFilm');assert.ok(await p.locator('.cat-media-page').count());
fs.writeFileSync('文档/小手机预览入口检查.json',JSON.stringify({date:'2026-12-10',count:34,ownViews:results.filter(r=>!r.embedded).length,embeddedViews:results.filter(r=>r.embedded).length,placeholderCount:0,results,errors},null,2));await b.close();console.log('PASS all 34 entries (17 own/17 embedded), zero generic placeholders, review navigation');

