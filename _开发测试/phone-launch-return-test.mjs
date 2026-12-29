import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';

const browser = await launchBrowser(chromium);
try {
    const p = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const errors = [];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route(/^https?:/,r=>r.abort());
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
    await p.waitForTimeout(400);
    assert.deepEqual(await p.evaluate(()=>fullscreenCalls),[true]);
    const home = () => p.evaluate(()=>document.elementFromPoint(160,320)?.closest('#gyPmHome')!=null);
    assert(await home());
    for(const key of ['diary','book','music','forum','theater','chars','home','today','calendar','map','mem','chat','kit','photos','anon','gossip','days','now','wallet']){
        await p.evaluate(()=>{
            gyPmOpen('set');
            window.launcher=document.querySelector('#gyPmHome .pm-pages');
        });
        assert.equal(await p.locator('#gyPmBar').evaluate(el=>el.getBoundingClientRect().top),52); // 42px hardware inset, 52px design minimum
        await p.evaluate(key=>{gyPmHome();gyPmOpen(key)},key);
        await p.waitForTimeout(360);
        assert(!await home(),key+' did not open');
        assert(!await p.locator('#pmCatSettings').isVisible(),key+' shows settings');
        if (key==='today') {
            const r=await p.locator('#gyTodayPage').boundingBox();
            assert.equal(r.y,52);
            assert.equal(r.y+r.height,844);
        }
        if (key==='home') {
            const r=await p.locator('#gyHomeHeader').boundingBox();
            assert(r.y>=86 && r.height<=60);
        }
        await p.evaluate(()=>gyBack('test'));
        await p.waitForTimeout(380);
        assert(await home(),key+' did not return to launcher');
        assert(await p.evaluate(()=>launcher===document.querySelector('#gyPmHome .pm-pages') && Math.abs(launcher.scrollLeft-launcher.clientWidth)<2),key+' reset launcher');
    }
    await p.evaluate(()=>{gyPmOpen('chat');switchChatSession('t')});
    await p.locator('#gyPmXHead [aria-label="更多"]').click({timeout:3000});
    assert(await p.locator('#chatMoreMenu').isVisible());
    await p.evaluate(()=>{gyChatMoreToggle();gyPmHome();gyPmDesktopConfig().pages[0][0].id='test-clock';gyPmBeauty()});
    await p.locator('.cat-layout button').click({timeout:3000});
    assert.notEqual(await p.evaluate(()=>gyPmDesktopConfig().pages[0][0].id),'test-clock');
    await p.evaluate(()=>gyPmSwapLayout());
    assert.equal(await p.evaluate(()=>gyPmDesktopConfig().pages[0][0].id),'test-clock');
    await p.evaluate(()=>gyPmSet(false,true));
    assert.deepEqual(await p.evaluate(()=>fullscreenCalls),[true,false]);
    assert.deepEqual(errors,[]);
    console.log('PASS 19 launcher returns, camera inset, chat menu, layout restore, fullscreen exit');
} finally {
    await browser.close();
}
