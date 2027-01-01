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
    const vol=panel.locator('[data-key="W13"]');
    await vol.locator('summary').click();
    await vol.getByText('添加勾选条目').click();
    await p.waitForFunction(()=>worldbooks.length===13);
    const check=await p.evaluate(()=>{
        const rows=worldbooks.slice(1),c={worldbooks:rows.map(w=>w.id)};
        const run=t=>getCharacterWorldbookEntries(c,t,null,'chat').map(w=>w.title);
        const off=run('做饭');
        rows.forEach(w=>w.gyBook.enabled=true);
        return {off,plain:run('嗨'),kitchen:run('做饭'),outside:getCharacterWorldbookEntries(null,'做饭',null,'chat').length,
            leaked:rows.some(w=>w.content.includes('猫眼')),books:new Set(rows.map(w=>w.gyBook.id)).size};
    });
    assert.equal(check.books,1);
    assert.equal(check.leaked,false);
    assert.equal(check.outside,0);
    assert.deepEqual(check.off,[]);
    assert.equal(check.plain.length,3);
    assert(check.kitchen.includes('食物与做饭'));
    assert.deepEqual(errors,[]);
    console.log('PASS W13 installation, triggers, isolated examples, opt-in and role');
}finally{await b.close()}
