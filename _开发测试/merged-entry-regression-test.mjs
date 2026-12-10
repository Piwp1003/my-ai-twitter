import {chromium} from 'playwright';import {launchBrowser,fileUrl} from './_launch.mjs';import path from 'node:path';import assert from 'node:assert/strict';
const b=await launchBrowser(chromium);try{
 const p=await b.newPage({viewport:{width:1440,height:1000}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));await p.route(/^https?:/,r=>r.abort());
 await p.addInitScript(()=>localStorage.setItem('gyPlayOn','1'));
 await p.goto(fileUrl(path.resolve('index.html')));await p.waitForFunction(()=>window.__gyPlayReady&&window.GYSocialPages);
 await p.evaluate(()=>{setAutoFeature('helpPop',false,true);GYX.set('gyxBrief',false);myCharacters=[{id:'a',name:'甲',persona:'温和',worldbooks:[]},{id:'b',name:'乙',persona:'开朗',worldbooks:[]}];currentChatSessionId='a';updateCharSelects();GYX.ask=async()=>null});
 await p.evaluate(()=>{gyOpenControlCenter('recap');gyOpenAllSwitches('手机')});await p.waitForTimeout(350);
 assert.equal(await p.locator('#gsuControlTabs [aria-selected=true]').textContent(),'自动行为');assert(await p.locator('#gyswQ').isVisible());assert.equal(await p.locator('#gyswQ').inputValue(),'手机');
 await p.evaluate(()=>{switchMainView('miniHub');setAutoFeature('phoneOn',false,true)});await p.evaluate(()=>gyLifeSpaceOpen('daily','phone','a'));
 assert(await p.locator('#gySpaceOpenSettings').isVisible());await p.locator('#gySpaceOpenSettings').click();await p.waitForTimeout(250);assert(await p.locator('#gyswQ').isVisible());assert.equal(await p.locator('#gyswQ').inputValue(),'手机');
 await p.evaluate(()=>setAutoFeature('phoneOn',true,true));await p.evaluate(()=>gyLifeSpaceOpen('daily','phone','a'));
 console.log('phone open',await p.evaluate(()=>({space:!!document.getElementById('gyLifeSpaces'),title:document.getElementById('gyphTitle')?.textContent,phoneParent:document.getElementById('view-phone')?.parentElement.id,nav:[...document.querySelectorAll('.main-content>[id^=view-]')].filter(e=>e.style.display==='block').map(e=>e.id)})));
 await p.locator('#gySpaceRole').selectOption('b');await p.waitForTimeout(120);
 assert.match(await p.locator('#gyphTitle').textContent(),/乙/);
 await p.evaluate(()=>gyPhoneShade());assert(await p.locator('#gyphBody').isVisible());
 await p.evaluate(()=>{setAutoFeature('phoneOn',false,true);return gyLifeSpaceOpen('daily','phone','a')});assert(await p.locator('#gySpaceOpenSettings').isVisible());assert.equal(await p.locator('#gySpaceContent #view-phone').count(),0,'disabled phone must not show the previously opened role');
 await p.evaluate(()=>switchMainView('home'));assert.equal(await p.locator('#gyLifeSpaces').count(),0);
 assert.deepEqual(errors,[]);console.log('PASS enabled phone role selection and native controls');
}finally{await b.close()}
