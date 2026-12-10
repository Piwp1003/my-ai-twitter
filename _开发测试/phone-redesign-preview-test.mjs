import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium,{headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const url=fileUrl(process.cwd()+'/文档/小手机模式新版预览.html');
await page.goto(url);await page.waitForTimeout(300);
await page.screenshot({path:'文档/小手机模式预览-桌面.png'});
assert.equal(await page.locator('.dock .app-item').count(),4);
await page.evaluate(()=>actions.conversation());
await page.locator('input').first().fill('晚安，明天见。');
await page.locator('form').first().evaluate(f=>f.requestSubmit());
assert.ok(await page.getByText('晚安，明天见。',{exact:true}).count());
await page.evaluate(()=>actions.home());
await page.evaluate(()=>actions.edit());
await page.evaluate(()=>actions.addWidget());
await page.locator('[data-act=chooseWidget][data-k=weather]').click();
assert.ok(await page.locator('[data-widget=weather]').count());
await page.evaluate(()=>actions.done());
await page.evaluate(()=>actions.appearance());
await page.locator('[data-act=wall][data-wall="1"]').click();
await page.locator('[data-act=applyAppearance]').click();
await page.evaluate(()=>actions.lock());
await page.screenshot({path:'文档/小手机模式预览-锁屏.png'});
await page.evaluate(()=>actions.unlock());
await page.evaluate(()=>actions.library());
assert.ok(await page.locator('[data-library]').count()>30);
await page.evaluate(()=>actions.home());
for(const width of [390,320]){
 await page.setViewportSize({width,height:844});
 for(const go of ['home','library','conversation','gallery','lock']){
  await page.evaluate(k=>actions[k](),go);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+' '+go+' overflow');
  if(go==='home')await page.screenshot({path:'文档/小手机模式预览-手机'+width+'.png'});
  if(go==='lock')await page.evaluate(()=>actions.unlock());
 }
}
await page.setViewportSize({width:390,height:844});
await page.evaluate(()=>actions.home());
await page.evaluate(()=>{state.page=1;render()});
await page.screenshot({path:'文档/小手机模式预览-软件页.png'});
await page.evaluate(()=>openApp('music'));
await page.waitForTimeout(1000);
assert.ok(await page.locator('iframe').count());
await page.screenshot({path:'文档/小手机模式预览-应用.png'});
await page.reload();assert.equal(await page.evaluate(()=>cfg.wall),1);
assert.deepEqual(errors,[]);
fs.writeFileSync('文档/小手机模式新版预览-验收.json',JSON.stringify({ok:true,viewports:[1440,390,320],checks:['聊天发送','小组件添加','外观切换及保存','锁屏解锁','资源库入口','手机无横向溢出','网易云嵌入'],errors},null,2));
await browser.close();console.log('PASS');

