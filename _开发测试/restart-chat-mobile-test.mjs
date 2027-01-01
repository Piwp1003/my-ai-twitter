import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
const b=await launchBrowser(chromium);
try {
 const p=await b.newPage({viewport:{width:320,height:690},isMobile:true,hasTouch:true});
 const errors=[]; p.on('pageerror',e=>errors.push(e.message));
 await p.route(/^https?:/,r=>r.abort());
 p.setDefaultTimeout(6500);
 await p.goto(fileUrl(process.cwd()+'/index.html'));
 await p.waitForFunction(()=>window.__guyuBooted);
 await p.evaluate(()=>{
   window.alert=()=>{};
   myCharacters=[{id:'a',name:'小满',chatSummary:'旧约定',firstMessage:'你好',alternateGreetings:[],worldbooks:[]}];
   switchMainView('chat');
   globalChats={a:Array.from({length:2000},(_,i)=>({sender:'me',text:'旧消息'+i,timestamp:Date.now()}))};
   currentChatSessionId='a';chatListShowingList=true;
   window.plus={android:{}};
 });
 const open=async()=>{
    await p.evaluate(()=>{window.testDone=restartChatWithGreeting('a')});
    await p.waitForSelector('.gy-dialog-has-discard');
    const sizes=await p.locator('.gy-dialog-actions button').evaluateAll(btns=>btns.map(b=>{
      const r=b.getBoundingClientRect();
      return [b.textContent,r.x,r.width,r.bottom,r.height,r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&r.height>25&&b.scrollWidth<=b.clientWidth+1];
    }));
    assert.equal(sizes.length,3);assert.ok(sizes.every(x=>x.at(-1)),JSON.stringify(sizes));
 };
 await open();
 await p.locator('.gy-dialog-cancel').press('Enter');
 await p.evaluate(()=>window.testDone);
 console.log(await p.evaluate(()=>[globalChats.a.length,globalChats.a.filter(m=>m.sender!=='me').map(m=>m.text?.slice(0,100))]));
 assert.equal(await p.evaluate(()=>globalChats.a.length),2000);
 await open();
 await p.locator('.gy-dialog-ok').tap();
 await p.evaluate(()=>window.testDone);
 await p.waitForSelector('#greetingPickerModal');
 await p.locator('#greetingPickerList [onclick="skipGreetingPicker()"]').tap();
 await p.waitForFunction(()=>globalChats.a.length===1);
 assert.deepEqual(await p.evaluate(()=>[myCharacters[0].archivedChats[0].messages.length,myCharacters[0].chatSummary,chatListShowingList]),[2000,'',false]);
 await open();await p.locator('.gy-dialog-discard').tap();await p.evaluate(()=>window.testDone);
 assert.deepEqual(await p.evaluate(()=>[globalChats.a.length,myCharacters[0].archivedChats.length]),[0,1]);
 assert.deepEqual(errors,[]);console.log('PASS mobile cancel, archive 2000, greeting, discard');
}finally{await b.close()}
