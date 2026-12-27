import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import fs from 'node:fs/promises';
const browser=await launchBrowser(chromium),out='文档/小手机返回检查',results=[];
const keys=['home','chat','chars','set','calendar','kit','days','now','book','mem','photos','wallet','diary','forum','anon','gossip','theater','today','map','music','mf_gysWechat','mf_gysImsg','mf_gysBubble','mf_gysDouban','mf_gysRed','mf_gysDouyin','mf_gyComm'];
const selector='#gyPmBar .nav .l,#gyPmXHead .xb,button[aria-label*="返回"],[data-gy-page-back],.gys-bk,.back-btn,.gih-back,#grh-back,.gyl-head button,.db-close,.dy-top>span:first-child';
await fs.mkdir(out,{recursive:true});
try{for(const width of [1440,320]){
 const context=await browser.newContext({viewport:{width,height:width===320?640:1000}}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.route(/^https?:\/\//,r=>r.abort());
 await page.goto(fileUrl(process.cwd()+'/index.html'));await page.waitForFunction(()=>window.__guyuBooted&&window.__gyPmResponsiveLoaded,null,{timeout:40000});await page.waitForTimeout(600);
 await page.evaluate(async()=>{AUTO_FEATURE_DEFS.forEach(d=>setAutoFeature(d.key,false,true));globalNotifications.length=0;gyPmSet(true,true);await gyPmHomeLoad();gyPmUnlock();});
 await page.waitForTimeout(450);
 const atHome=()=>page.evaluate(()=>{
  const visible=e=>!!e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
  return !document.body.classList.contains('gyphm-app')&&!document.querySelector('.gys-root.on')&&![...document.querySelectorAll('body>.gy-blue-panel,body>.gy-world-map,body>.gy-blue-native,#gyConfirmedPages,#gyBillModal')].some(visible);
 });
 const button=()=>page.evaluate(sel=>{
  for(const e of document.querySelectorAll(sel)){
   const r=e.getBoundingClientRect(),s=getComputedStyle(e);if(!r.width||!r.height||s.visibility==='hidden'||s.display==='none')continue;
   const x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y);if(hit&&(hit===e||e.contains(hit)))return {x,y,cls:e.className,fn:e.getAttribute('onclick')};
  }return null;
 },selector);
 for(const key of keys){
  await page.evaluate(k=>{gyPmHome();gyPmOpen(k);gyPmResponsiveSync();},key);await page.waitForTimeout(250);
  if((key==='home'||key==='mf_gysWechat') && width===320){
   const hidden=!await page.locator(key==='home'?'#gyPmBar .nav .l':'#gys_wechat>.wx-hd>.gys-bk').isVisible();
   await page.evaluate(()=>gyBack('test'));
   await page.waitForTimeout(400);
   results.push({name:'320:'+key+'首页无返回按钮且系统返回可用',ok:hidden&&await atHome()});
   continue;
  }
  let steps=[],returned=false;
  for(let i=0;i<5;i++){
   if(await atHome()){returned=true;break;}
   const target=await button();steps.push(target);if(!target)break;
   await page.mouse.click(target.x,target.y);await page.waitForTimeout(180);
  }
  returned=returned||await atHome();results.push({name:`${width}:${key}实际点击返回`,ok:returned,steps});
  if(!returned)await page.screenshot({path:`${out}/未返回-${width}-${key}.png`});
 }
 // 通知横幅出现时，仍然可以点到应用返回键。
 await page.evaluate(()=>{gyPmHome();gyPmOpen('music');document.getElementById('gyPmIsl').className='gy-isl m-alert big';});await page.waitForTimeout(200);
 results.push({name:`${width}:通知不遮挡返回`,ok:!!await button()});
 await page.screenshot({path:`${out}/返回入口-${width}.png`});
 results.push({name:`${width}:没有脚本异常`,ok:errors.length===0,errors});await context.close();
}}finally{await browser.close();await fs.writeFile(out+'/结果.json',JSON.stringify(results,null,2));}
console.log(JSON.stringify(results.filter(x=>!x.ok),null,2));console.log(`${results.filter(x=>x.ok).length}/${results.length} passed`);if(results.some(x=>!x.ok))process.exitCode=1;
