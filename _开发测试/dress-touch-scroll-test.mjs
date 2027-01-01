import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';

const browser = await launchBrowser(chromium);
try {
    const p = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors = [];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route(/^https?:/,r=>r.abort());
    await p.addInitScript(()=>localStorage.setItem('gyPlayOn','1'));
    await p.goto(fileUrl(process.cwd()+'/index.html'));
    await p.waitForFunction(()=>window.__guyuBooted && window.__gyPmResponsiveLoaded);
    await p.waitForTimeout(700);
    await p.evaluate(async()=>{
        AUTO_FEATURE_DEFS.forEach(d=>setAutoFeature(d.key,false,true));
        myCharacters=[{id:'t',name:'测试角色',worldbooks:[]}];
        window.fullscreenCalls=[];
        window.plus={navigator:{isFullscreen:()=>false,getStatusbarHeight:()=>42,setFullscreen:v=>fullscreenCalls.push(v)}};
        switchMainView('settings');
        gyPmSet(true,true);
        await gyPmHomeLoad();
        gyPmUnlock();
    });
    await p.waitForTimeout(500);

    await p.waitForFunction(()=>window.__gyPlayReady&&window.gyDressOpen);
    const cdp=await p.context().newCDPSession(p);
    for(const mode of [true,false]){
      if(!mode)await p.evaluate(()=>{document.querySelector('#gyCustomizationManager')?.remove();gyPmSet(false,true)});
      await p.waitForTimeout(350);await p.evaluate(()=>{switchMainView('miniHub');return gyDressOpen('extras').then(()=>true)});
      await p.waitForTimeout(650);
      const scroll=()=>p.evaluate(()=>{const w=document.querySelector('#gyCustomizationManager').shadowRoot.getElementById('workspace');return [w.scrollTop,w.scrollHeight-w.clientHeight]});
      for(let i=0;i<12;i++)await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x:180,y:540-i*24}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await p.waitForTimeout(350);
      const [top,max]=await scroll();
      assert.ok(top>0&&Math.abs(max-top)<2,JSON.stringify({mode,top,max}));
      await p.locator('#gyxVrOv .gyx-chip').first().tap();
      await p.waitForTimeout(450);
      assert.equal((await scroll())[0],top);
      console.log('PASS dress extras scroll and selection',mode,top);
    }
    assert.deepEqual(errors,[])
}finally{await browser.close()}
