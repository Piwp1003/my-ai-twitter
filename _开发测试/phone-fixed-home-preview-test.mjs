import {chromium} from 'playwright';import {launchBrowser,fileUrl} from './_launch.mjs';import assert from 'node:assert/strict';
const b=await launchBrowser(chromium,{headless:true});const p=await b.newPage();
await p.goto(fileUrl(process.cwd()+'/文档/小手机模式新版预览.html'));
for(const [width,height]of [[1440,1000],[393,852],[390,600],[320,568]]){
 await p.setViewportSize({width,height});await p.evaluate(()=>{cfg=defaultCfg();state.page=0;state.screen='home';state.editing=false;render()});
 const check=()=>p.evaluate(()=>{const s=document.querySelector('.home-scroll'),r=s.getBoundingClientRect();return {style:getComputedStyle(s).overflowY,scroll:s.scrollHeight,client:s.clientHeight,clipped:[...s.querySelectorAll('.widget,.app-item')].filter(e=>{const b=e.getBoundingClientRect();return b.bottom>r.bottom+1||b.right>r.right+1}).length}});
 let c=await check();assert.equal(c.style,'hidden');assert.equal(c.clipped,0,JSON.stringify({width,height,c}));
 await p.locator('.home-scroll').hover();await p.mouse.wheel(0,500);assert.equal(await p.locator('.home-scroll').evaluate(e=>e.scrollTop),0);
 await p.evaluate(()=>{cfg.widgets[0].push('weather','note','battery');cfg.pages[0].push(...apps.filter(a=>!cfg.pages.flat().includes(a.id)&&!cfg.dock.includes(a.id)).map(a=>a.id));render()});
 const count=await p.evaluate(()=>cfg.pages.length);for(let i=0;i<count;i++){await p.evaluate(i=>{state.page=i;render()},i);c=await check();assert.equal(c.clipped,0,'overflow page '+i+' '+width)}
 await p.evaluate(()=>{cfg=defaultCfg();state.page=0;render()});
 await p.screenshot({path:'文档/小手机模式预览-iPhone固定桌面-'+width+'.png'});
}
await b.close();console.log('PASS fixed home, wheel, automatic pagination; 1440/393/390/320');

