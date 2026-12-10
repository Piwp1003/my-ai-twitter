import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import fs from 'node:fs/promises';
const browser=await launchBrowser(chromium),out='文档/忧郁雨季主题检查',results=[];await fs.mkdir(out,{recursive:true});
try{for(const width of [1440,390,320]){
 const context=await browser.newContext({viewport:{width,height:width===1440?1000:844}}),page=await context.newPage(),errors=[],failed=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('requestfailed',r=>{if(r.url().startsWith('file:'))failed.push(r.url())});
 await page.goto(fileUrl(process.cwd()+'/文档/谷雨忧郁雨季主题预览.html'));
 for(const route of ['home','characters','mine','chat','settings','more','phone']){
  await page.evaluate(route=>location.hash=route,route);await page.waitForTimeout(450);
  if(route==='phone')await page.frameLocator('.preview-stage iframe').locator('.character-home').waitFor();
  for(const frame of page.frames())await frame.evaluate(async()=>{await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));});
  const state=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,content:document.getElementById('main').textContent.trim().length,broken:[...document.images].filter(x=>x.complete&&!x.naturalWidth).map(x=>x.src)}));
  results.push({name:`${width}:${route}`,ok:state.scroll<=width+1&&state.content>0&&state.broken.length===0,state});
  if(route==='phone'){
   const f=await (await page.$('.preview-stage iframe')).contentFrame();
   const phone=await f.evaluate(()=>({background:getComputedStyle(document.querySelector('.character-home')).backgroundImage,image:document.querySelector('.character-hero>img')?.naturalWidth,broken:[...document.images].filter(x=>x.complete&&!x.naturalWidth).map(x=>x.src)}));
   results.push({name:`${width}:小手机胶片照片与背景`,ok:phone.background.includes('rain-night')&&phone.image>0&&!phone.broken.length,phone});
  }
  await page.screenshot({path:`${out}/${route}-${width}.png`});
 }
 results.push({name:`${width}:无资源或脚本错误`,ok:!errors.length&&!failed.length,errors,failed:[...new Set(failed)]});await context.close();
}}finally{await browser.close();await fs.writeFile(out+'/结果.json',JSON.stringify(results,null,2));}
console.log(JSON.stringify(results.filter(x=>!x.ok),null,2));console.log(`${results.filter(x=>x.ok).length}/${results.length} passed`);if(results.some(x=>!x.ok))process.exitCode=1;
