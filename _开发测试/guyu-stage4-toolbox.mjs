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
    p.setDefaultTimeout(12000);
    const totals=[10,6,6,6,6,6,6,6,6,7];
    const optional=[2,0,1,2,2,0,0,0,0,0];
    for(const [i,n] of totals.entries()){
        const id='W'+(i+14);
        const vol=panel.locator('[data-key="'+id+'"]');
        await vol.locator(':scope > summary').click();
        const ticks=vol.locator(':scope > label input');
        await ticks.last().waitFor();
        assert.equal(await ticks.count(),n);
        assert.equal(await vol.locator('input:checked').count(),n-optional[i]);
        await vol.getByText('清空勾选').click();
        assert.equal(await vol.locator('input:checked').count(),0);
        if(i===0){
            await ticks.nth(8).check();
            await vol.getByText('添加勾选条目').click();
            await p.waitForFunction(()=>worldbooks.length===2);
            assert.equal(await p.evaluate(()=>worldbooks[1].gyBuiltin),'W14-9');
            await ticks.nth(8).waitFor();
            assert(await ticks.nth(8).isDisabled());
        }
        await vol.getByText('按推荐勾选').click();
        assert.equal(await vol.locator('input:checked').count(),n-optional[i]);
        for(const t of await ticks.all())if(await t.isEnabled())await t.check();
        assert(await vol.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        await vol.getByText('添加勾选条目').click();
        await p.waitForFunction(([id,n])=>worldbooks.filter(w=>w.gyBook?.template===id).length===n,[id,n]);
        await vol.locator(':scope > summary').click();
    }
    const facts=await p.evaluate(()=>{
        const rows=worldbooks.slice(1);
        const c={worldbooks:rows.map(w=>w.id)};
        const get=t=>getCharacterWorldbookEntries(c,t,null,'chat').map(w=>w.gyBuiltin);
        const off=get('哈哈');
        const checks=rows.every(w=>gyBookReview(w)&&!w.isGlobal&&!w.gyBook.enabled);
        rows.filter(w=>w.gyBook.template==='W14').forEach(w=>w.gyBook.enabled=true);
        const a=get('还记得上回的暗号吗');
        const b=get('嗯');
        return [new Set(rows.map(w=>w.gyBuiltin)).size,new Set(rows.map(w=>w.gyBook.id)).size,checks,off,
            a.includes('W14-7'),b.includes('W14-7'),a.every(k=>k.startsWith('W14-')),rows.some(w=>/富余人才|西门|机位/.test(w.content))];
    });
    assert.deepEqual(facts,[65,10,true,[],true,false,true,false]);
    const privateBook=panel.locator('[data-key="W24"]');
    await privateBook.locator(':scope > summary').click();
    await privateBook.getByText('添加勾选条目').waitFor();
    assert.equal(await privateBook.locator('input').count(),20);
    assert.equal(await privateBook.locator('input:checked').count(),0);
    const talk=privateBook.locator('details').filter({hasText:'日常谈话'});
    await talk.locator('summary').click();
    await talk.locator('input').last().check();
    await privateBook.getByText('添加勾选条目').click();
    await p.waitForFunction(()=>worldbooks.length===67);
    assert.deepEqual(await p.evaluate(()=>worldbooks.slice(-1).map(w=>[w.gyBuiltin,w.gyBook.enabled,w.content.includes('明确成年')])),[['W24-6',false,false]]);
    await privateBook.getByText('添加勾选条目').waitFor();
    const arche=privateBook.locator('details').filter({hasText:'原型选读'});
    await arche.locator('summary').click();
    assert.equal(await arche.locator('input').count(),9);
    await arche.locator('input').last().check();
    await privateBook.getByText('添加勾选条目').click();
    await p.waitForFunction(()=>worldbooks.length===68);
    assert.deepEqual(await p.evaluate(()=>worldbooks.slice(-1).map(w=>[w.gyBuiltin,w.gyBook.enabled,w.content.includes('明确成年')])),[['W24-18',false,true]]);
    assert.deepEqual(errors,[]);
    console.log('PASS W14–24, 85 entries, custom-only, optional preferences, trigger isolation, talk and K9');
}finally{await b.close()}
