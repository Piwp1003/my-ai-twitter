import {chromium} from 'playwright';import {launchBrowser,fileUrl} from './_launch.mjs';import assert from 'node:assert/strict';
const b=await launchBrowser(chromium,{headless:true});const p=await b.newPage({viewport:{width:393,height:852}});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(fileUrl(process.cwd()+'/文档/小手机模式新版预览.html'));
for(const a of ['library','lock','notifications','controls','addWidget','iconGallery','edit']){
 await p.evaluate(a=>{actions.home();actions[a]()},a);await p.screenshot({path:'文档/小手机清透预览-'+a+'.png'});
 if(a==='iconGallery'){assert.equal(await p.locator('.icon-gallery .material-app-image').count(),34);assert.equal(await p.locator('.icon-gallery .app-item').count(),34)}
}
await p.evaluate(()=>{actions.home();actions.notifications();actions.readAll()});assert.ok(await p.locator('.notification-screen.all-read').count());
await p.evaluate(()=>{actions.home();actions.library()});await p.getByRole('button',{name:'设置',exact:true}).click();await p.getByRole('button',{name:/图标一览/}).click();assert.ok(await p.locator('.icon-gallery').count());
for(const w of [320,393]){await p.setViewportSize({width:w,height:852});for(const a of ['controls','addWidget','iconGallery']){await p.evaluate(a=>{actions.home();actions[a]()},a);assert.ok(await p.locator('.sheet').evaluate(e=>e.getBoundingClientRect().width<=innerWidth))}}
assert.deepEqual(errors,[]);await b.close();console.log('PASS 34 material icons, all preview routes, read state, sheets at 320/393');

