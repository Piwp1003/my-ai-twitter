import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
const b=await launchBrowser(chromium);
try{
    const p=await b.newPage({viewport:{width:390,height:844}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route(/^https?:/,r=>r.abort());
    await p.goto(fileUrl(process.cwd()+'/index.html'));
    await p.waitForFunction(()=>window.__guyuBooted && window.gyInjectScope);
    await p.evaluate(()=>{
        gyInjectSetIn('novel','wb.end',false);
        gyInjectSetIn('novel','preset.after_persona',false);
        const base={enabled:true,isGlobal:true,title:'同一条',content:'ONE_COPY',position:'before_persona',priority:10};
        worldbooks=[{...base,id:1},{...base,id:2},
            {...base,id:3,content:'HIDDEN_END',position:'end'},
            {...base,id:4,content:'X'.repeat(240),priority:1},
            {...base,id:5,content:'NOT_ALWAYS',keywords:'触发',probability:10},
            {...base,id:6,content:'DISABLED',enabled:false}];
        myCharacters=[{id:9,name:'甲',worldbooks:[]},{id:10,name:'乙',worldbooks:[]}];
        aiPresets=[{id:'test',name:'演示',enabled:true,prompts:[
            {id:'p1',content:'same'},{id:'p2',content:'same'},{id:'p3',content:'same',injectionDepth:1},
            {id:'p4',content:'same',enabled:false}]}];
        worldbookCharBudget=90;
        switchMainView('workshop');
        window.testSnapshot=()=>JSON.stringify([worldbookTriggerState,aiPresets,worldbooks,gyInjectPlanSettings()]);
        window.beforeTest=testSnapshot();
    });
    const result=p.locator('.gw-check>div');
    await p.locator('.gw-check summary').click();
    await result.locator('p').first().waitFor();
    assert.match(await result.innerText(),/主预设有 1 条正文/);
    assert.match(await result.innerText(),/1 条重复项/);
    assert.match(await result.innerText(),/预计跳过 1 条/);
    assert.doesNotMatch(await result.innerText(),/被此场景关闭/);
    await p.getByLabel('查看场景').selectOption('novel');
    assert.match(await result.innerText(),/主预设有 3 条已开启/);
    assert.match(await result.innerText(),/世界书有 1 条已开启/);
    assert(await p.evaluate(()=>beforeTest===testSnapshot()));
    const [story,novel,ordinary]=await p.evaluate(()=>{
        const session={id:'s1',turns:[],chars:[9,10],outline:'',wordCount:300};
        return [buildSsSystemPrompt(session,''),gyNovelWorldbookContext(['1','3','6'],['9','10'],''),
            getCharacterWorldbookText(myCharacters[0])];
    });
    for(const text of [story,novel]){
        assert.equal(text.match(/ONE_COPY/g)?.length,1);
        assert.doesNotMatch(text,/HIDDEN_END|NOT_ALWAYS|DISABLED/);
    }
    assert.match(ordinary,/HIDDEN_END/);
    const sent=[];
    const answer='门外的雨停了。';
    await p.route('**/chat/completions',r=>{
        const body=r.request().postDataJSON();
        sent.push(JSON.stringify(body.messages));
        if(body.stream) return r.fulfill({contentType:'text/event-stream',
            body:'data: '+JSON.stringify({choices:[{delta:{content:answer}}]})+'\n\ndata: [DONE]\n\n'});
        return r.fulfill({json:{choices:[{message:{content:answer}}]}});
    });
    await p.evaluate(()=>{
        myApiKey='sk-test';myApiUrl='https://api.test.local/v1';myModel='test';
        subApiUrl='';subApiKey='';enableStreaming=true;
        switchMainView('storyStudio');
    });
    await p.locator('#view-story-studio').waitFor({timeout:8000});
    await p.getByRole('button',{name:'＋ 新建续写'}).click();
    await p.fill('#ssInput','书店快关门了。');
    await p.click('#ssSend',{timeout:8000});
    await p.waitForFunction(text=>ssSession()?.turns.at(-1)?.text===text,answer,{timeout:10000});
    const request=sent.find(s=>s.includes('书店快关门了'));
    assert.equal(request?.match(/ONE_COPY/g)?.length,1);
    assert.doesNotMatch(request,/HIDDEN_END|NOT_ALWAYS|DISABLED/);
    assert.deepEqual(errors,[]);
    console.log('PASS local review, deduplication, novel and continuation scope, no trigger changes');
}finally{await b.close()}
