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
    const books=panel.locator(':scope > details[data-key^="W"]');
    assert.equal(await books.count(),26);
    const counts=await books.evaluateAll(items=>items.map(x=>Number(x.firstElementChild.textContent.split('/').at(-1))));
    assert.equal(counts.reduce((a,b)=>a+b,0),279);
    const craft=panel.locator('[data-key="W25"]');
    await craft.locator('summary').click();
    await craft.getByText('添加勾选条目').click();
    await p.waitForFunction(()=>worldbooks.length===8);
    const volume=panel.locator('[data-key="W26"]');
    await volume.locator(':scope > summary').click();
    await volume.getByText('添加勾选条目').waitFor();
    assert.equal(await volume.locator('input:checked').count(),0);
    assert.equal(await volume.locator('input').count(),40);
    for(const section of await volume.locator('details').all()){
        await section.locator('summary').click();
        assert.equal(await section.locator('input').count(),5);
        await section.locator('input').last().check();
    }
    assert(await volume.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await volume.getByText('添加勾选条目').click();
    await p.waitForFunction(()=>worldbooks.length===16);
    const result=await p.evaluate(()=>{
        const rows=worldbooks.slice(1);
        const c={worldbooks:rows.map(w=>w.id)};
        const run=t=>getCharacterWorldbookEntries(c,t,null,'chat').map(w=>w.title);
        const off=run('学校');
        rows.forEach(w=>w.gyBook.enabled=true);
        return [off,run('学校'),run('片场谈判'),rows.every(w=>!!gyBookReview(w))];
    });
    assert.deepEqual(result[0],[]);
    assert.deepEqual(result[1].sort(),['转场与回响','校园 · 信息渠道','自定义 · 信息渠道'].sort());
    assert.deepEqual(result[2].sort(),['转场与回响','交涉的信息差','娱乐行业 · 信息渠道','自定义 · 信息渠道'].sort());
    assert(result[3]);
    assert.deepEqual(errors,[]);
    console.log('PASS W25–26, 26 volumes, 279 entries, 8 topics, opt-in at 320px');
}finally{await b.close()}
