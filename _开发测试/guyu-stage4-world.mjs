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
    for (const id of ['W01','W02','W03','W04','W06','W05']){
        const vol=panel.locator('[data-key="'+id+'"]');
        await vol.locator(':scope > summary').click();
        await vol.getByText('添加勾选条目').waitFor();
        assert.equal(await vol.locator(':scope > label input:checked').count(),id==='W05'?9:8);
        if(id==='W05'){
            const sections=vol.locator('details[data-key^="W05-"]');
            assert.equal(await sections.count(),8);
            assert.equal(await sections.locator('input').count(),40);
            assert.equal(await sections.locator('input:checked').count(),0);
            for(const n of [0,2]){
                const section=sections.nth(n);
                await section.locator('summary').click();
                await section.locator('input').nth(1).check();
            }
        }
        assert(await vol.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        await vol.getByText('添加勾选条目').click();
        await p.waitForFunction(id=>worldbooks.some(w=>w.gyBook?.template===id),id);
        await vol.locator(':scope > summary').click();
    }
    assert.deepEqual(await p.evaluate(()=>{
        const rows=worldbooks.slice(1);
        const wind=rows.filter(w=>w.gyBook.template==='W05');
        const c={worldbooks:wind.map(w=>w.id)};
        const run=t=>getCharacterWorldbookEntries(c,t,null,'chat').filter(w=>w.title.includes(' · ')).map(w=>w.title);
        const off=run('学校家宴');
        wind.forEach(w=>w.gyBook.enabled=true);
        return [rows.length,rows.every(w=>!!gyBookReview(w)),off,run('学校'),run('家宴'),run('学校家宴'),run('上班')];
    }),[51,true,[],['校园与成长 · 机会'],['家族与社交 · 机会'],['校园与成长 · 机会','家族与社交 · 机会'],[]]);
    assert.deepEqual(errors,[]);
    console.log('PASS W01–06, 8 optional themes, mixed selection and keyword isolation');
}finally{await b.close()}
