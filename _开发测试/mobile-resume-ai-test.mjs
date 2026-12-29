import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
const b=await launchBrowser(chromium),p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
try {
 const errors=[];
 p.setDefaultTimeout(8000);
 p.on('pageerror',e=>errors.push(e.message));
 await p.route(/^https?:/,r=>r.abort());
 await p.goto(fileUrl(process.cwd()+'/index.html'));
 await p.waitForFunction(()=>window.__guyuBooted&&window.GYPostBilingual&&window.gyOpenControlCenter);
 await p.waitForTimeout(700);

 await p.evaluate(()=>{
    document.documentElement.classList.add('native-host');
    regexScripts=Array.from({length:480},(_,i)=>({id:'a'+i,name:'示例规则 '+i,find:'输入',replace:'测试文本'.repeat(8000)+'尾部',target:'both'}));
    gyOpenControlCenter('features');
 });
 const click=tab=>p.locator('#gsuControlTabs [data-gsu-tab='+tab+']').click();
 await click('ai');
 const rows=p.locator('#regexScriptsList>div');
 await rows.first().waitFor({state:'visible'});
 assert.equal(await rows.count(),24);
 const snippet=rows.first().locator('[data-regex-index]');
 assert((await snippet.textContent()).length<350);
 await snippet.evaluate(el=>el.click());
 assert((await snippet.textContent()).endsWith('尾部'));
 await snippet.evaluate(el=>el.click());
 assert((await snippet.textContent()).length<350);
 await p.locator('#regexScriptsList .gy-ai-more').click();
 assert.equal(await rows.count(),48);
 await p.evaluate(()=>{
   for(let i=0;i<8;i++){switchMainView('home');switchMainView('ai-enhance')}
   window.wakes=0;
   const original=gyRunForegroundTasks;
   gyRunForegroundTasks=()=>{wakes++;original()};
   for(let i=0;i<6;i++){
    document.dispatchEvent(new Event('pause'));
    document.dispatchEvent(new Event('visibilitychange'));
    document.dispatchEvent(new Event('resume'));
   }
 });
 await p.waitForTimeout(720);
 assert.equal(await p.evaluate(()=>wakes),1);
 assert.equal(await p.locator('#gsuControlTabs [aria-selected=true]').innerText(),'AI 增强');
 await p.evaluate(()=>{
   const vv=visualViewport;
   Object.defineProperty(vv,'height',{value:0,configurable:true});
   Object.defineProperty(window,'innerHeight',{value:0,configurable:true});
   window.dispatchEvent(new Event('resize'));
   if(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-vh'))<=0)throw Error('zero viewport');
   delete vv.height;
   Object.defineProperty(window,'innerHeight',{value:844,configurable:true});
   document.dispatchEvent(new Event('resume'));
 });
 await p.waitForTimeout(500);
 assert(await p.evaluate(()=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--app-vh'))>7));
 await click('alive');await click('ai');
 for(const width of [320,390,430]){
    await p.setViewportSize({width,height:844});
    await p.waitForTimeout(120);
    assert(await p.evaluate(()=>document.querySelector('#gsuControlTabs').scrollWidth<=document.querySelector('#gsuControlTabs').clientWidth+1));
    assert(await p.evaluate(()=>getComputedStyle(document.querySelector('#setPanel-auto')).scrollbarWidth==='none'));
 }
 assert.deepEqual(errors,[]);
 console.log('PASS AI click, 480 scripts, expand, 8 switches, foreground coalescing, viewport recovery and phone widths');
}finally{await b.close()}
