import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium,{ignoreDefaultArgs:['--hide-scrollbars']});
try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 p.setDefaultTimeout(8000);
 await p.route(/^https?:/,r=>r.abort());
 await p.addInitScript(()=>localStorage.setItem('gyPlayOn','1'));
 await p.goto(fileUrl(path.resolve('index.html')));
 await p.waitForFunction(()=>window.__gyPlayReady&&window.gysWxState);
 await p.evaluate(()=>GYS.ready());
 await p.evaluate(()=>{
   GYX.set('gyxBrief',false);setAutoFeature('helpPop',false,true);
   myCharacters=[{id:'a',name:'小壹'}];
   gysWxState().th={'c:a':{id:'c:a',who:'c:a',kind:'dm',members:['c:a'],msgs:[],at:Date.now()}};
   globalEmoticons=Array.from({length:60},(_,i)=>({desc:'表情'+i,url:'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="40" height="40"%3E%3C/svg%3E'}));
   gysWechatOpen('chats');gysWx.open('c:a');
 });
 const input=p.locator('#wxIn'),root=p.locator('#gys_wechat');
 await input.tap();
 await p.keyboard.insertText('你好');
 await input.evaluate(e=>{window.original=e;e.setSelectionRange(1,1);e.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}))});
 await p.setViewportSize({width:390,height:480});
 await p.waitForTimeout(350);
 assert.deepEqual(await input.evaluate(e=>[e===original,e===document.activeElement,e.selectionStart,e.value]),[true,true,1,'你好']);
 await input.evaluate(e=>{e.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',isComposing:true,bubbles:true}));e.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}))});
 assert.equal(await input.inputValue(),'你好');
 await p.evaluate(()=>GYS.repaint('wechat'));
 assert.deepEqual(await input.evaluate(e=>[e===document.activeElement,e.selectionStart,e.value]),[true,1,'你好']);
 await input.fill('多行内容\n'.repeat(20));
 async function scroll(el){
   const result=await el.evaluate(e=>{window.gyGhostScroll.show();e.scrollTop=20;return [getComputedStyle(e).scrollbarWidth,e.scrollTop>0,e.scrollWidth<=e.clientWidth+1]});
   assert.deepEqual(result,['none',true,true]);
 }
 await scroll(input);
 await p.setViewportSize({width:320,height:680});
 await root.getByRole('button',{name:'表情',exact:true}).tap();
 await scroll(root.locator('.wx-emo'));
 await input.tap();
 assert.equal(await root.locator('.wx-emo').count(),0);
 assert(await input.evaluate(e=>e===document.activeElement));
 await p.evaluate(()=>{GYS.pickSticker(()=>{})});
 await scroll(p.locator('.gy-sticker-picker'));
 await p.locator('.gy-sticker-picker header button').tap();
 console.log('PASS mobile focus, composition, resize, selection, draft and touch scroll');
}finally{await browser.close()}
