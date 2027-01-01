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
    assert.equal(await panel.locator('details[data-key]:not([data-key^=W])').count(),12);
    assert.deepEqual(await p.evaluate(()=>worldbooks.filter(w=>w.enabled===false).map(w=>w.title)),['故纸重逢','有话直说','来日方长']);
    const prompt=()=>p.evaluate(()=>gyPublicBasePrompt('post',{id:12,name:'荷',persona:'人物',worldbooks:[]}));
    assert.match(await prompt(),/今天原本要做什么/);
    const tone=panel.locator('[data-key="life"] select');
    await tone.selectOption('1');
    assert.match(await prompt(),/多写一件他愿意/);
    assert.equal(await p.evaluate(()=>worldbooks[1].content.includes('多写一件他愿意')),false);
    await tone.selectOption('-1');
    assert.match(await prompt(),/只在行程影响/);
    const impressions=await p.evaluate(()=>{
        const w=worldbooks.find(w=>w.gyBuiltin==='knowledge');
        return [true,false].map(v=>{
            aliveSettings.allowFirstImpressions=v;
            return gyBookForPrompt(w).content.includes('额外编造');
        });
    });
    assert.deepEqual(impressions,[false,true]);
    const entry=p.locator('#worldbookContainer article').filter({hasText:'今天原本要做什么'});
    await entry.locator('.gl-switch input').first().click();
    assert.doesNotMatch(await prompt(),/今天原本要做什么/);
    await entry.locator('[data-edit]').click();
    await p.locator('#newWbContent').fill('手工改过');
    await p.locator('#saveWbBtn').click();
    assert.equal(await p.evaluate(()=>worldbooks.find(w=>w.gyBuiltin==='life').content),'手工改过');
    await p.evaluate(()=>{window.appConfirm=async()=>true});
    await panel.getByText('恢复原文',{exact:true}).click();
    await p.waitForFunction(()=>worldbooks[1].content.includes('今天原本'));
    await p.waitForTimeout(1100);
    await p.reload({timeout:60000});await boot();
    assert.equal(await p.evaluate(()=>worldbooks[1].gyTone),-1);
    assert.deepEqual(await p.evaluate(()=>[worldbooks.length,new Set(worldbooks.map(w=>w.id)).size,
        worldbooks[0].content,worldbooks[1].enabled,worldbooks[1].isGlobal,worldbooks[1].gyBuiltin]),[13,13,'原本的同名条目',false,true,'life']);
    assert.deepEqual(errors,[]);
    console.log('PASS 12 templates, 320px, same title, install, disable, edit, restore, reload');
}finally{await b.close()}
