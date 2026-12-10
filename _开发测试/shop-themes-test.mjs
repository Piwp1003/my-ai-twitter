import{chromium}from'playwright';import{launchBrowser,fileUrl}from'./_launch.mjs';import fs from'node:fs/promises';
const browser=await launchBrowser(chromium),out='文档/商城主题接入检查',results=[];
const check=(name,ok,data)=>results.push({name,ok:!!ok,data});await fs.mkdir(out,{recursive:true});
try{for(const mode of ['desktop','mobile','phone']){
 const context=await browser.newContext({viewport:{width:mode==='mobile'?390:1440,height:mode==='mobile'?844:1000}}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.route(/^https?:/,r=>r.abort());
 await page.addInitScript(()=>{localStorage.setItem('gyPlayOn','1');localStorage.setItem('gyxIntroCfg',JSON.stringify({on:false}));});
 await page.goto(fileUrl(process.cwd()+'/index.html'));await page.waitForFunction(()=>window.__guyuBooted&&window.__gyPlayReady&&window.GYShopThemes&&window.gyxBubbleData,null,{timeout:40000});await page.waitForTimeout(700);
 await page.evaluate(async mode=>{AUTO_FEATURE_DEFS.forEach(d=>setAutoFeature(d.key,false,true));myCharacters=[{id:'theme-test',name:'测试角色',worldbooks:[]}];currentChatSessionId='theme-test';globalCustomCSS='body{--theme-original-test:preserved}';applyGlobalCSS();if(mode==='phone'){gyPmSet(true,true);await gyPmHomeLoad();gyPmUnlock();}await gyOpenCustomization('dress','theme');},mode);
 await page.locator('.builtin-theme').first().waitFor();
 check(`${mode}:只有前两套主题`,await page.locator('.builtin-theme').count()===2&&await page.locator('.builtin-theme').allTextContents().then(t=>t.join('').includes('小猫来信')&&t.join('').includes('甜品面包')));
 await page.locator('.builtin-theme[data-value="bakery"]').click();
 check(`${mode}:选择仅预览`,await page.evaluate(()=>globalCustomCSS==='body{--theme-original-test:preserved}'&&document.getElementById('gyCustomizationManager').shadowRoot.getElementById('phone').dataset.builtinTheme==='bakery'));
 await page.screenshot({path:`${out}/套装选择-${mode}.png`});
 for(const id of ['bakery','cat-letter','cat-letter']){
  await page.locator(`.builtin-theme[data-value="${id}"]`).click();await page.locator('#apply').click();
  await page.waitForFunction(id=>globalCustomCSS===GYShopThemes[id].css,id);await page.waitForFunction(()=>!document.getElementById('gyCustomizationManager').shadowRoot.getElementById('apply').disabled);
  check(`${mode}:应用${id}`,await page.evaluate(id=>({same:globalCustomCSS===GYShopThemes[id].css,accent:getComputedStyle(document.body).getPropertyValue('--gy-accent')}),id).then(x=>x.same));
 }
 check(`${mode}:反复应用不重复存皮肤`,await page.evaluate(()=>{const l=JSON.parse(localStorage.getItem('gy_skinbox_list')||'[]');return Object.values(GYShopThemes).every(t=>l.filter(s=>s.name===t.skinName).length===1);}));
 await page.locator('#cancelDress').click();await page.waitForFunction(()=>globalCustomCSS==='body{--theme-original-test:preserved}');
 check(`${mode}:取消恢复原CSS`,await page.evaluate(()=>globalCustomCSS==='body{--theme-original-test:preserved}'));
 await page.locator('.builtin-theme[data-value="bakery"]').click();await page.locator('#apply').click();await page.waitForFunction(()=>globalCustomCSS===GYShopThemes.bakery.css);await page.waitForFunction(()=>!document.getElementById('gyCustomizationManager').shadowRoot.getElementById('apply').disabled);
 if(mode==='phone'){
  await page.evaluate(()=>{gyPmHome();gyPmPage(0);});await page.waitForTimeout(400);
  check('小手机实际图标已切甜品素材',await page.evaluate(()=>{const e=document.querySelector('#gyPmHome .pm-ic.img img');return e&&getComputedStyle(e).content.includes('theme-bakery');}));
  await page.screenshot({path:`${out}/甜品小手机.png`});
 }
 await page.reload();await page.waitForFunction(()=>window.__guyuBooted&&window.GYShopThemes,null,{timeout:40000});await page.waitForTimeout(600);
 check(`${mode}:重载保留主题`,await page.evaluate(()=>globalCustomCSS===GYShopThemes.bakery.css));
 await page.evaluate(()=>gyOpenCustomization('dress','theme'));await page.locator('.builtin-theme').first().waitFor();
 check(`${mode}:重开商城识别当前主题`,await page.locator('.builtin-theme[data-value="bakery"]').getAttribute('aria-pressed')==='true');
 await page.locator('[data-set="skin"][data-value="original"]').click();await page.locator('#apply').click();await page.waitForFunction(()=>globalCustomCSS==='');
 check(`${mode}:可以恢复原样`,await page.evaluate(()=>globalCustomCSS===''));
 check(`${mode}:没有脚本错误`,errors.length===0,errors);await context.close();
}}finally{await browser.close();await fs.writeFile(out+'/结果.json',JSON.stringify(results,null,2));}
console.log(JSON.stringify(results.filter(x=>!x.ok),null,2));console.log(`${results.filter(x=>x.ok).length}/${results.length} passed`);if(results.some(x=>!x.ok))process.exitCode=1;
