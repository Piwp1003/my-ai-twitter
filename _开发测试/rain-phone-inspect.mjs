import {chromium} from 'playwright';import{launchBrowser,fileUrl}from'./_launch.mjs';
const b=await launchBrowser(chromium),p=await b.newPage({viewport:{width:390,height:844}});
await p.goto(fileUrl(process.cwd()+'/文档/谷雨忧郁雨季主题预览.html')+'#phone');await p.waitForTimeout(1200);
for(const f of p.frames())console.log(await f.evaluate(()=>{const e=document.querySelector('.character-hero>img'),c=e&&getComputedStyle(e),h=document.querySelector('.character-home');return {cls:document.body.className,hero:e?.outerHTML,style:c&&{width:c.width,height:c.height,display:c.display,opacity:c.opacity,visibility:c.visibility,z:c.zIndex},home:h&&getComputedStyle(h).backgroundImage,broken:[...document.images].filter(x=>x.complete&&!x.naturalWidth).map(e=>e.src)}}));
await p.screenshot({path:'文档/忧郁雨季主题检查/phone-390.png'});await b.close();
