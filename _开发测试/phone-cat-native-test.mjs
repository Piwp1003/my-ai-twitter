import { chromium } from 'playwright';
import { launchBrowser, fileUrl } from './_launch.mjs';
import path from 'node:path';
import fs from 'node:fs/promises';
const browser = await launchBrowser(chromium);
const results=[];
const check=(name,ok,detail)=>results.push({name,ok:!!ok,...(detail?{detail}: {})});
const out=path.join(process.cwd(),'文档/小手机正式接入检查');
await fs.mkdir(out,{recursive:true});
try {
for(const [width,height] of [[1280,900],[390,844],[320,640]]) {
 const context=await browser.newContext({viewport:{width,height}});
 const page=await context.newPage(); const errors=[],warns=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='warning' && m.text().includes('[小手机]')) warns.push(m.text());});
 await page.route(/^https?:\/\//,r=>r.abort());
 await page.goto(fileUrl(path.join(process.cwd(),'index.html')));
 await page.waitForFunction(()=>window.__guyuBooted && window.__gyPmCatLoaded,{timeout:30000});
 await page.waitForTimeout(600);
 await page.evaluate(async()=>{
   if(typeof AUTO_FEATURE_DEFS!=='undefined' && typeof setAutoFeature==='function') AUTO_FEATURE_DEFS.forEach(d=>setAutoFeature(d.key,false,true));
   myCharacters.length=0;
   myCharacters.push({id:9101,name:'测试角色',handle:'@test',bio:'来自真实角色数据的签名',avatarImg:'./img/phone-cat/cat-app-characters.png',worldbooks:[]});
   globalChats['9101']=[{sender:9101,text:'原有的聊天内容',timestamp:Date.now()}];
   gyPmSet(true,true); await gyPmHomeLoad(); gyPmUnlock(); gyPmHomeRender();
 });
 await page.waitForTimeout(550);
 check(`${width}: 真实角色卡、图片和签名`,await page.locator('.cat-portrait img').getAttribute('src')==='./img/phone-cat/cat-app-characters.png' && await page.locator('.cat-bio').innerText()==='来自真实角色数据的签名');
 const home=await page.evaluate(()=>{
  const h=document.getElementById('gyPmHome'),box=h.querySelector('.pm-pages'),pages=[...h.querySelectorAll('.pm-page')];
  const ids=gyPmDesktopConfig().pages.flat().map(i=>i.id);
  return {height:h.clientHeight,pageHeight:box.clientHeight,pages:pages.length,overflow:pages.map(p=>p.scrollHeight-p.clientHeight),ids:ids.length,unique:new Set(ids).size,iconImages:[...h.querySelectorAll('.pm-ic.img img')].length,sb:getComputedStyle(h.querySelector('.pm-sb')).display,grip:getComputedStyle(document.getElementById('gyPmInd')).display,dock:h.querySelector('.pm-dock').getBoundingClientRect().height};
 });
 check(`${width}: 桌面无纵向溢出`,home.overflow.every(n=>n<=2),home);
 check(`${width}: 图标与组件分页无丢失或重复`,home.ids===home.unique && home.ids>=29,home.ids);
 check(`${width}: 小猫图标、Dock、隐藏状态与横线`,home.iconImages>20 && home.sb==='none' && home.grip==='none' && home.dock>=60);
 await page.screenshot({path:path.join(out,`正式桌面-${width}.png`)});
 await page.evaluate(()=>gyPmCatChat()); await page.waitForTimeout(250);
 const chatState=await page.evaluate(()=>({id:String(currentChatSessionId),messages:globalChats['9101'],roles:myCharacters.map(x=>x.id)}));
 check(`${width}: 发消息进入原聊天`,chatState.id==='9101' && chatState.messages.some(x=>x.text.includes('原有的聊天内容')),chatState);
 await page.evaluate(()=>{gyPmHome();gyPmCatProfile();}); await page.waitForTimeout(200);
 check(`${width}: 角色主页进入原资料页`,await page.evaluate(()=>String(currentProfileId)==='9101' && document.getElementById('view-profile').style.display!=='none'));
 await page.evaluate(()=>{gyPmHome();gyPmCatMenu();});
 check(`${width}: 更换背景收进菜单`,await page.locator('#gyPmSheet').innerText().then(t=>t.includes('更换角色展示图')&&t.includes('编辑图标与小组件')));
 await page.evaluate(()=>{gyPmCloseSheet();gyPmLibrary();});
 check(`${width}: 资源库保留原入口`,await page.evaluate(()=>document.querySelectorAll('#gyPmHome [data-where="lib"],#gyPmSheet [data-where="lib"]').length>15));
 await page.evaluate(()=>{gyPmCloseSheet();gyPmHome();gyPmPage(0);}); await page.waitForTimeout(500);
 check(`${width}: 无旧底栏遮挡与黑色玻璃覆盖`,await page.evaluate(()=>getComputedStyle(document.getElementById('mobileBottomNav')).display==='none' && !document.getElementById('gyPmHome').classList.contains('gy-lg-on')));
 await page.screenshot({path:path.join(out,`正式应用页-${width}.png`)});
 if(width===1280) {
   const missing=await page.evaluate(()=>__gyPm.APPS.filter(a=>a[4]?.fn && typeof window[a[4].fn]!=='function').map(a=>({key:a[0],fn:a[4].fn})));
   check('所有注册应用的函数入口存在',missing.length===0,missing);
   for(const key of ['calendar','kit','days','now','emo','book','wallet','photos','set','chars','home','music']) {
     const result=await page.evaluate(key=>{try{gyPmHome();gyPmOpen(key);return {ok:true,app:__gyPm.S.app,native:__gyPm.S.native,view:__gyPm.S.view};}catch(e){return {ok:false,error:e.message};}},key);
     await page.waitForTimeout(650);
     if(key==='kit') await page.screenshot({path:path.join(out,'正式随身物.png')});
     check(`原生入口 ${key}`,result.ok,result);
     const modal={kit:'gykitModal',days:'gydayModal',now:'gynowModal',emo:'emoticonManagerModal',book:'rtOverlay'}[key];
     if(modal) {const state=await page.evaluate(({id,key})=>{const e=document.getElementById(id),modern=key==='now'?document.getElementById('gyConfirmedPages'):null;return {exists:!!e||!!modern,parent:e?.parentElement?.id,text:(modern?.textContent||e?.textContent||'').trim().length,visible:!!(modern||e)?.getBoundingClientRect().height};},{id:modal,key});check(`原始功能 DOM ${key}`,state.exists&&state.text>15&&state.visible,state);}
     if(key==='wallet') {check('原账单弹窗',await page.evaluate(()=>getComputedStyle(document.getElementById('gyBillModal')).display==='flex'));await page.evaluate(()=>gyBillClose());}
     if(key==='photos') {check('原相册弹窗',await page.evaluate(()=>document.getElementById('gyGalModal').classList.contains('on')));await page.evaluate(()=>gyGalleryClose());}
   }
 }
 if(width===390) {
   await page.evaluate(()=>{gyPmHome();gyPmCatControls();});
   check('控制中心保留音乐盒与原设置入口',await page.locator('#gyPmSheet').innerText().then(t=>t.includes('音乐盒')&&t.includes('自动功能省电')));
   await page.screenshot({path:path.join(out,'正式控制中心.png')});
   await page.evaluate(()=>{gyPmCatMusicBox();}); await page.waitForTimeout(250);
   check('控制中心直达原音乐盒',await page.evaluate(()=>document.querySelector('.gys-root.on')?.textContent.includes('音乐盒') || !!document.querySelector('#gyfpBody #gymMgr')));
   await page.evaluate(()=>{gyPmHome();gyPmOpen('calendar');});await page.waitForTimeout(200);
   check('返回桌面关闭上一软件并进入日历',await page.evaluate(()=>!document.querySelector('.gys-root.on')&&document.getElementById('gyPmApp').classList.contains('on')));
   await page.screenshot({path:path.join(out,'正式日历.png')});
   await page.evaluate(()=>{gyPmHome();gyPmAddWidget();});
   check('原组件注册表仍可选全部组件',await page.locator('#gyPmSheet .pm-wg-card').count()>=17);
   await page.screenshot({path:path.join(out,'正式组件选择.png')});
   // 旧自定义布局与内容经过分页、保存、重新加载仍保持原值。
   const migration=await page.evaluate(async()=>{
     gyPmCloseSheet(); const C=gyPmDesktopConfig();
     C.names.diary='自定义日记'; C.imgs.diary='./img/phone-cat/cat-wall-pair.png'; C.wallColor='#cceedd';
     const it={id:'migration-note',t:'w',k:'note',size:'s',d:{text:'原便签内容'},g:{x:0,y:9,w:.5,h:.5}};
     C.pages[0].push(it); const before=C.pages.flat().map(x=>x.id).sort();
     gyPmHomeRender();await gyPmDesktopSave();await gyPmHomeLoad();gyPmHomeRender();
     const D=gyPmDesktopConfig();
     return {same:JSON.stringify(before)===JSON.stringify(D.pages.flat().map(x=>x.id).sort()),name:D.names.diary,img:D.imgs.diary,wall:D.wallColor,note:D.pages.flat().find(x=>x.id==='migration-note')?.d.text,bg:getComputedStyle(document.querySelector('#gyPmHome .pm-wall .bg')).backgroundColor};
   });
   check('旧布局分页、保存与重载不丢内容',migration.same&&migration.name==='自定义日记'&&migration.note==='原便签内容'&&migration.wall==='#cceedd'&&migration.bg==='rgb(204, 238, 221)',migration);
 }
 check(`${width}: 没有小手机入口异常`,warns.length===0,warns);
 check(`${width}: 页面没有脚本错误`,errors.length===0,errors);
 await context.close();
}
} finally {await browser.close();await fs.writeFile(path.join(out,'结果.json'),JSON.stringify(results,null,2));}
console.log(JSON.stringify(results,null,2));
if(results.some(x=>!x.ok))process.exitCode=1;
