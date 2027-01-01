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

    p.setDefaultTimeout(8000);
    await p.evaluate(()=>{
        worldbooks=[{id:1,title:'甲',content:'专属内容',isGlobal:true},{id:2,title:'乙',content:'递归标记',keywords:'专属内容',recursive:true,isGlobal:true}];
        switchMainView('worldbook');renderWorldbookCards();
    });
    const first=p.locator('#worldbookContainer .gl-entry').first();
    const move=first.locator('.gl-range').last();
    await move.locator('summary').click();
    await move.locator('select').selectOption('new');
    await move.locator('input').fill('一本书');
    await move.locator('button').click();
    const volume=p.locator('.gl-volume');
    const ids=scene=>p.evaluate(k=>getCharacterWorldbookEntries(null,'',null,k).map(w=>w.id),scene);
    assert.deepEqual(await ids('chat'),[]);
    await volume.locator(':scope > label input').check();
    const range=volume.locator(':scope > .gl-range');
    await range.locator('summary').click();
    await range.locator('select').selectOption('include');
    await range.locator('input[value=chat]').check();
    await range.locator('button').click();
    assert.deepEqual(await ids('chat'),[1,2]);
    assert.deepEqual(await ids('group'),[]);
    assert.equal(await p.evaluate(()=>getStoryWorldbookText([],'')),'');
    const macro=scene=>p.evaluate(k=>applyMacros('<%- getwi("甲") %>',null,'s',k),scene);
    assert.equal(await macro('chat'),'专属内容');
    assert.equal(await macro('novel'),'');
    const child=volume.locator('.gl-entry .gl-range').first();
    await child.locator('summary').click();
    await child.locator('select').selectOption('all');
    await child.locator('button').click();
    assert.deepEqual(await ids('group'),[1,2]);
    await volume.locator(':scope > label input').uncheck();
    assert.deepEqual(await ids('group'),[]);
    assert.equal(await macro('chat'),'');
    const imported=await p.evaluate(async()=>{
        const file=new File([JSON.stringify({entries:[{comment:'开',constant:true,content:'导入甲'},{comment:'关',disable:true,content:'导入乙'}]})],'书名.json');
        await handleWbFileUpload({target:{files:[file]}});
        confirmWbImportAll();
        return worldbooks.slice(-2).map(w=>[w.gyBook?.name,w.enabled,gyBookInScene(w,'chat')]);
    });
    assert.deepEqual(imported,[['书名',true,false],['书名',false,false]]);
    await p.evaluate(()=>{worldbooks.at(-2).title='B';worldbooks.at(-1).title='A';renderWorldbookCards()});
    const book=p.locator('.gl-volume').filter({hasText:'书名'});
    await book.evaluate(e=>e.open=true);
    const tools=book.locator('.gl-volume-tools');
    await tools.locator('summary').click();
    await tools.locator('select').selectOption('title');
    assert.deepEqual(await book.locator('.gl-entry h2').allTextContents(),['A','B']);
    await tools.locator('summary').click();
    await tools.locator('.gl-volume-options input').first().check();
    await tools.getByText('启用所选',{exact:true}).click();
    assert.deepEqual(await p.evaluate(()=>worldbooks.slice(-2).map(w=>[w.title,w.enabled,gyBookInScene(w,'chat')])),[['B',true,false],['A',true,false]]);
    assert(await book.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await p.evaluate(()=>{
        myCharacters=[{id:'c1',name:'角色甲',worldbooks:[900,worldbooks.at(-1).id]},{id:'c2',name:'角色乙',worldbooks:[901]}];
        globalNovels=[{id:'n',title:'海边',worldbooks:[902]}];
        for(const w of worldbooks.slice(-2))w.isGlobal=true;
        renderWorldbookCards();
    });
    const targets=book.locator(':scope > .gl-targets');
    await targets.locator('summary').click();
    const pick=text=>targets.locator('label').filter({hasText:text}).locator('input');
    assert(await pick('角色甲').evaluate(e=>e.indeterminate));
    await pick('全局生效').uncheck();
    await pick('角色乙').check();
    await targets.locator('input[type=search]').fill('海边');
    await pick('海边').check();
    await targets.locator('button').click();
    assert(await p.evaluate(()=>{
        const a=worldbooks.at(-2),b=worldbooks.at(-1);
        return !a.isGlobal&&!b.isGlobal&&myCharacters[0].worldbooks.join()===[900,b.id].join()&&
            myCharacters[1].worldbooks.join()===[901,a.id,b.id].join()&&globalNovels[0].worldbooks.join()===[902,a.id,b.id].join();
    }));
    const result=await p.evaluate(async()=>{
        const original=worldbooks.slice(-2),old=saveTextFileForApp;
        for(const w of original)w.gyBook={...w.gyBook,enabled:true,scope:{mode:'include',scenes:['chat']}};
        Object.assign(original[0],{position:'at_depth',depth:3,depthRole:'user',group:'竞选',category:'测试',
            owner:'PRIVATE',secondaryKeywords:'甲',secondaryLogic:'not_any',delayTurns:4,stickyTurns:2,cooldownTurns:5,
            gyEntryScope:{mode:'exclude',scenes:['novel']}});
        let raw;
        try{saveTextFileForApp=(n,t)=>raw=t;gyExportVolume(original)}finally{saveTextFileForApp=old}
        await handleWbFileUpload({target:{files:[new File([raw],'改名.json')]}});
        confirmWbImportAll();
        const copies=worldbooks.slice(-2);
        return {private:raw.includes('PRIVATE'),same:copies[0].gyBook.id===original[0].gyBook.id,
            unique:new Set(worldbooks.map(w=>w.id)).size===worldbooks.length,
            data:copies.map(gyPortableBookEntry),before:original.map(gyPortableBookEntry),book:copies[0].gyBook};
    });
    assert(!result.private&&!result.same&&result.unique);
    assert.deepEqual(result.data,result.before);
    assert.equal(result.book.enabled,false);
    assert.equal(result.book.name,'书名');
    assert.deepEqual(result.book.scope,{mode:'include',scenes:['chat']});
    assert.deepEqual(errors,[]);
    console.log('PASS whole book, inheritance, override, disabled and recursion');
}finally{await b.close()}
