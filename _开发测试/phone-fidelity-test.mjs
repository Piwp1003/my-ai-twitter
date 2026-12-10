import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import fs from 'node:fs/promises';
const b=await launchBrowser(chromium),dir='文档/小手机适配复查',checks=[];
const check=(name,ok,data)=>checks.push({name,ok:!!ok,data});
await fs.mkdir(dir,{recursive:true});
try{
for(const [width,height] of [[1440,1000],[390,844],[320,640]]){
 const ctx=await b.newContext({viewport:{width,height}}),p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route(/^https?:\/\//,r=>r.abort());
 await p.goto(fileUrl(process.cwd()+'/index.html'));
 await p.waitForFunction(()=>window.__guyuBooted&&window.__gyPmResponsiveLoaded,null,{timeout:40000});
 await p.waitForTimeout(600);
 await p.evaluate(async()=>{
  if(typeof AUTO_FEATURE_DEFS!=='undefined')AUTO_FEATURE_DEFS.forEach(d=>setAutoFeature(d.key,false,true));
  myCharacters.length=0;myCharacters.push({id:9101,name:'测试角色',handle:'@test',avatarImg:'./img/phone-cat/cat-app-characters.png',worldbooks:[]});
  globalChats['9101']=[{sender:9101,text:'真实存档中的聊天消息',timestamp:Date.now()}];
  globalNotifications.length=0;globalNotifications.push({id:'fidelity-lock',text:'测试角色发来了一条消息',desc:'真实通知内容',timestamp:Date.now(),jump:{chat:9101},read:false});
  gyPmSet(true,true);await gyPmHomeLoad();const C=gyPmDesktopConfig();C.wall=null;C.wallColor=null;C.lockWall=null;C.lockColor=null;gyPmLockNow();gyPmResponsiveSync();
 });
 await p.waitForTimeout(150);
 const lock=await p.evaluate(()=>{const e=document.querySelector('.pm-lock'),art=e.querySelector('.lk-cat-art');return {art:art&&getComputedStyle(art).backgroundImage,z:art&&getComputedStyle(art).zIndex,absolute:art&&getComputedStyle(art).position,notifications:e.querySelector('.lk-ns').textContent,font:getComputedStyle(e.querySelector('.lk-t')).fontWeight};});
 check(`${width}:预览月亮图案、壁纸层级和真实通知`,lock.art?.includes('cat-widget-clock')&&lock.z==='1'&&lock.absolute==='absolute'&&lock.notifications.includes('测试角色'),lock);
 await p.screenshot({path:`${dir}/锁屏修复-${width}.png`});
 await p.evaluate(()=>{const C=gyPmDesktopConfig();C.lockColor='#cceedd';gyPmLockNow();});
 check(`${width}:自定义锁屏颜色保留`,await p.evaluate(()=>!document.querySelector('.lk-cat-art')&&getComputedStyle(document.querySelector('.pm-lock .pm-wall .bg')).backgroundColor==='rgb(204, 238, 221)'));
 await p.evaluate(()=>{const C=gyPmDesktopConfig();C.lockColor=null;gyPmLockNow();});
 const box=await p.locator('.pm-lock').boundingBox();
 const hit=await p.evaluate(({x,y})=>{const e=document.elementFromPoint(x,y);return {id:e?.id,cls:e?.className,html:e?.outerHTML.slice(0,140)};},{x:box.x+box.width/2,y:box.y+box.height-60});
 await p.mouse.move(box.x+box.width/2,box.y+box.height-60);await p.mouse.down();await p.mouse.move(box.x+box.width/2,box.y+box.height-220,{steps:8});await p.mouse.up();
 await p.waitForTimeout(450);
 check(`${width}:上滑正常解锁`,await p.locator('.pm-lock').count()===0,{hit,lock:await p.locator('.pm-lock').count()});
 await p.evaluate(()=>gyPmCatChat());await p.waitForTimeout(150);
 check(`${width}:聊天保留真实消息及预览纸张`,await p.evaluate(()=>document.getElementById('chatMessagesArea').textContent.includes('真实存档中的聊天消息')&&getComputedStyle(document.getElementById('chatMessagesArea')).backgroundImage.includes('cat-wall-cat')));
 for(const key of ['calendar','kit','days','now','book','set','chars','wallet','photos','mf_gysWechat','mf_gysImsg','mf_gysBubble','music','mf_gysDouban','mf_gysRed','mf_gysDouyin','mf_gyComm']){
  await p.evaluate(key=>{gyPmHome();gyPmOpen(key);gyPmResponsiveSync();},key);
  await p.waitForTimeout(220);
  const state=await p.evaluate(()=>{
   const s=getComputedStyle(document.getElementById('gyPmHome')),x=parseFloat(s.left)||0,y=parseFloat(s.top)||0,w=parseFloat(s.width),height=parseFloat(s.height);
   const h={x,y,right:x+w,bottom:y+height};
   const roots=[...document.querySelectorAll('.gys-root.on,#gyLifeSpaces,#gyConfirmedPages,#gyImageHub,#gyGalModal.on,#gyBillModal')].filter(e=>e.dataset.gyImage!=='1'&&e.getBoundingClientRect().height>1&&getComputedStyle(e).display!=='none');
   return roots.map(e=>{const r=e.getBoundingClientRect();return {id:e.id,parent:e.parentElement?.id,x:r.x,y:r.y,w:r.width,h:r.height,overflow:e.scrollWidth-e.clientWidth,inside:r.x>=h.x-2&&r.y>=h.y-2&&r.right<=h.right+2&&r.bottom<=h.bottom+2};});
  });
  check(`${width}:${key}界面位于手机内`,state.every(r=>r.inside),state);
  if(key.startsWith('mf_gys')||key==='music')check(`${width}:${key}没有被旧页面遮挡`,await p.evaluate(()=>!document.getElementById('gyImageHub')&&!document.getElementById('gyLifeSpaces')));
  if(['calendar','book','mf_gysImsg','music','mf_gysWechat'].includes(key))await p.screenshot({path:`${dir}/修复-${key}-${width}.png`});
 }
 if(width===1440){
  await p.evaluate(()=>{gyPmHome();gyPmOpen('mf_gysImsg');gyPmSet(false,true);gyPmResponsiveSync();GYS.paint('imsg');});await p.waitForTimeout(100);
  const restored=await p.evaluate(()=>({phone:document.body.classList.contains('gyphm'),copies:document.querySelectorAll('style[data-pm-readable]').length,sidebar:!!document.querySelector('#gys_imsg .im-desktop-sidebar'),vw:GYS.viewportWidth()}));
  check('退出小手机还原电脑排版及样式',!restored.phone&&restored.copies===0&&restored.sidebar&&restored.vw===1440,restored);
 }
 check(`${width}:无脚本异常`,errors.length===0,errors);
 await ctx.close();
}
}finally{await b.close();await fs.writeFile(dir+'/本次适配结果.json',JSON.stringify(checks,null,2));}
console.log(JSON.stringify(checks.filter(x=>!x.ok),null,2));
console.log(`${checks.filter(x=>x.ok).length}/${checks.length} passed`);
if(checks.some(x=>!x.ok))process.exitCode=1;
