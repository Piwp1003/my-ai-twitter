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
    for(const [id,base,count] of [['W07','knowledge',8],['W08','subtext',8],['W09','ripples',8],['W10','papers',6],['W11','speak',8],['W12','slow',8]]){
        const vol=panel.locator('[data-key="'+id+'"]');
        await vol.locator(':scope > summary').click();
        const compact=vol.locator('[data-key="'+base+'"]');
        await compact.locator('summary').click();
        await compact.getByText('添加这一条',{exact:true}).click();
        const ticks=vol.locator(':scope > label input');
        assert.equal(await ticks.last().isChecked(),id!=='W12');
        await ticks.last().uncheck();
        await vol.getByText('添加勾选条目').click();
        await p.waitForFunction(([id,n])=>worldbooks.filter(w=>w.gyBook?.template===id).length===n,[id,count-1]);
        await ticks.last().check();
        await vol.getByText('添加勾选条目').click();
        await p.waitForFunction(([id,n])=>worldbooks.filter(w=>w.gyBook?.template===id).length===n,[id,count]);
        assert.equal(await vol.evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
        assert.deepEqual(await p.evaluate(([id,base])=>{
            const rows=worldbooks.filter(w=>w.gyBook?.template===id);
            return [worldbooks.filter(w=>w.gyBuiltin===base).length,new Set(rows.map(w=>w.gyBook.id)).size,
                rows.every(w=>!w.isGlobal&&!w.gyBook.enabled&&!!gyBookReview(w)),new Set(rows.map(w=>w.content)).size];
        },[id,base]),[1,1,true,count]);
    }
    const result=await p.evaluate(()=>{
        const rows=worldbooks.filter(w=>w.gyBook);
        rows.forEach(w=>w.gyBook.enabled=true);
        const run=t=>getCharacterWorldbookEntries({worldbooks:rows.map(w=>w.id)},t,null,'chat');
        const a=run('听说有人在群里说起小时候的事');
        const b=run('嗯');
        const before=worldbookCharBudget;
        worldbookCharBudget=1;
        const tiny=run('嗯').length;
        worldbookCharBudget=before;
        return [a.some(w=>w.title==='已知与听闻'),a.some(w=>w.title==='有人旁听'),a.some(w=>w.title==='职业和童年留下的注意习惯'),
            b.some(w=>w.keywords),tiny,a.some(w=>/收件栏|主持人|摆给/.test(w.content))];
    });
    assert.deepEqual(result,[true,true,true,false,1,false]);
    assert.deepEqual(errors,[]);
    console.log('PASS grouped editions, partial add, scope, triggers, review and budget');
}finally{await b.close()}
