import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
const b=await launchBrowser(chromium);
try{
    const p=await b.newPage({viewport:{width:320,height:740}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route(/^https?:/,r=>r.abort());
    await p.goto(fileUrl(process.cwd()+'/index.html'),{timeout:60000});
    const boot=()=>p.waitForFunction(()=>window.__guyuBooted&&window.gyWorldbookRender);
    await boot();
    await p.evaluate(()=>{
        worldbooks=[{id:1,title:'各有其生',content:'原本的同名条目',isGlobal:false}];
        switchMainView('worldbook');
        renderWorldbookCards();
    });
    const panel=p.locator('#gyBookTemplates');
    await panel.locator(':scope > summary').click({timeout:5000});
    assert.equal(await p.evaluate(()=>worldbooks.length),1);
    await panel.locator('[data-key="W01"] > summary').click();
    await panel.locator('[data-key="life"] summary').click();
    await panel.locator('[data-key="life"]').getByText('添加这一条',{exact:true}).click();
    await panel.getByText(/添加剩余/).click();
    const state=await p.evaluate(()=>{
        const slow=worldbooks.find(w=>w.gyBuiltin==='slow');
        const speak=worldbooks.find(w=>w.gyBuiltin==='speak');
        const original=slow.content;
        const run=(check=true)=>{
            const t={};
            const text=gyPublicBasePrompt('post',{id:3,name:'甲',persona:'测试',worldbooks:[]});
            gyWorkshopPlans.adapt={check};
            const messages=gyBuiltinsPreset.apply([{role:'system',content:text},{role:'user',content:slow.title+': '+original}],{f:'发推文',d:''},'test',t);
            return [JSON.stringify(messages),t.usage?.adapt];
        };
        const none=run();
        speak.enabled=true;slow.enabled=true;
        const both=run();
        const off=run(false);
        slow.gyEntryScope={mode:'include',scenes:['chat']};
        speak.content='使用我自己的版本';
        const custom=run();
        delete slow.gyEntryScope;
        slow.keywords='从未出现的特殊短语';
        const missed=run();
        slow.keywords='';slow.gyBook={id:'v',enabled:false};
        const hidden=run();
        return {none,both,off,custom,missed,hidden};
    });
    for(const k of ['none','off','custom','missed','hidden'])assert(!/上一场争执留下什么|越过既有关系边界/.test(state[k][0]),k);
    assert(state.both[0].includes('上一场争执留下什么'));
    assert(state.both[0].includes('越过既有关系边界'));
    assert(state.both[1].includes('核对 · 来日方长'));
    assert.deepEqual(errors,[]);
    console.log('PASS active worldbook checks, disabled, scoped, keyword, custom and rain usage');
}finally{await b.close()}
