import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';

const browser=await launchBrowser(chromium);
try{
    const p=await browser.newPage({viewport:{width:320,height:800}});
    p.setDefaultTimeout(17000);
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
    await p.route(/^https?:/,r=>r.abort());
    await p.goto(fileUrl(process.cwd()+'/index.html'),{timeout:45000});
    await p.waitForFunction(()=>window.__guyuBooted&&window.gyWorkshopTools);
    await p.mouse.move(0,0);
    const result=await p.evaluate(async()=>{
        const scope={mode:'include',scenes:['novel']};
        worldbooks=[
            {id:300,title:'限定',content:'SESSION_ONLY',enabled:true,isGlobal:false,gyBook:{id:'b',name:'书',enabled:true,scope}},
            {id:301,title:'禁用',content:'OFF',enabled:false,isGlobal:false,gyEntryScope:scope},
            {id:302,title:'关键词',content:'KEYWORD_ONLY',enabled:true,isGlobal:false,keywords:'密语'}
        ];
        aiPresets=[{id:'p',name:'测试',enabled:true,prompts:[
            {id:'a',name:'甲剧场',content:'PRIVATE',enabled:true,gyEntryScope:{mode:'include',scenes:['chat']}},
            {id:'b',name:'乙剧场',content:'PUBLIC',enabled:true,gyEntryScope:scope,gyGroup:'旧雨'}
        ]}];
        myCharacters=[{id:'c',name:'甲',worldbooks:[300]}];
        globalNovels=[{id:'n',title:'书',worldbooks:[301]}];
        storySessions=[{id:'s',title:'续写',worldbooks:[300,301,302],turns:[]}];
        gyModExportOpen(true);
        const warn=document.querySelector('#gyModWarn').textContent;
        const save=saveTextFileForApp;
        let data;
        try{saveTextFileForApp=(name,text)=>data=JSON.parse(text);await gyModExportGo(['world','chars','writing'])}
        finally{saveTextFileForApp=save}
        const targets=()=>[myCharacters[0].worldbooks,globalNovels[0].worldbooks,storySessions[0].worldbooks];
        worldbooks=[];aiPresets=[];
        for(const x of [myCharacters,globalNovels,storySessions])x[0].worldbooks=[888];
        gyModImportOpen(data);
        await gyModImportGo(['world'],{noAsk:true});
        const partial=JSON.stringify(targets());
        gyModImportOpen(data);
        await gyModImportGo(['world','chars','writing'],{noAsk:true});
        return {warn,partial,restored:targets(),theater:getTheaterPromptInjection(null,'s'),
            novel:getStoryWorldbookText([],'',null,null,storySessions[0].worldbooks),
            other:getStoryWorldbookText([]),key:getStoryWorldbookText([],'密语',null,null,storySessions[0].worldbooks),
            group:aiPresets[0].prompts[1].gyGroup,scope:worldbooks[0].gyBook.scope};
    });
    assert.match(result.warn,/角色绑定/);
    assert.equal(result.partial,'[[888],[888],[888]]');
    assert.deepEqual(result.restored,[[300],[301],[300,301,302]]);
    assert.equal(result.theater,'PUBLIC');
    assert.match(result.novel,/SESSION_ONLY/);
    assert.doesNotMatch(result.novel,/OFF|KEYWORD_ONLY/);
    assert.equal(result.other,'');
    assert.match(result.key,/KEYWORD_ONLY/);
    assert.equal(result.group,'旧雨');
    assert.deepEqual(result.scope,{mode:'include',scenes:['novel']});
    await p.reload({timeout:60000});
    await p.waitForFunction(()=>window.__guyuBooted);
    assert.deepEqual(await p.evaluate(()=>storySessions[0].worldbooks),[300,301,302]);
    assert.deepEqual(errors,[]);
    console.log('PASS world-only and combined restore, reload, story and theater scene isolation');
}finally{await browser.close()}
