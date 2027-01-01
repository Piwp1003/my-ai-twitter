import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';

const browser=await launchBrowser(chromium);
try{
    const p=await browser.newPage({viewport:{width:320,height:844}});
    p.setDefaultTimeout(15000);
    const requests=[],errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route(/^https?:/,r=>r.abort());
    await p.route('**/chat/completions',r=>{
        const body=r.request().postDataJSON();
        requests.push(body);
        const answer='今天的晚霞像一只橘子。';
        if(body.stream) return r.fulfill({contentType:'text/event-stream',
            body:'data: '+JSON.stringify({choices:[{delta:{content:answer}}]})+'\n\ndata: [DONE]\n\n'});
        return r.fulfill({json:{choices:[{message:{content:answer}}]}});
    });
    await p.goto(fileUrl(process.cwd()+'/index.html'),{timeout:40000});
    const ready=()=>p.waitForFunction(()=>window.__guyuBooted&&window.gyWorkshopVoices,null,{timeout:35000});
    await ready();
    await p.evaluate(()=>{
        myModel='deepseek-v3'; reasoningVaultOn=false; samplerTemperature=.37;
        switchMainView('workshop');
    });
    const panel=p.locator('.gw-adapt');
    const model=panel.locator('[name=model]'),common=panel.locator('[name=common]'),check=panel.locator('[name=check]');
    const run=(id='claude-3',f='续写',d='')=>p.evaluate(([id,f,d])=>JSON.stringify(gyBuiltinsPreset.apply(
        [{role:'system',content:'BASE_PROMPT'},{role:'user',content:'用户的感情与关系'}],{f,d},id)),[id,f,d]);
    const baseline=await run();
    assert.doesNotMatch(baseline,/【演绎补充】|【本轮演绎检查】/);
    await panel.locator('summary').first().click();
    assert(!await common.isChecked()&&!await check.isChecked()&&await model.inputValue()==='');
    await model.selectOption('Gemini');
    assert.equal(await run('gemini-3'),baseline);
    await model.selectOption('GPT');
    assert.equal(await run('gpt-4'),baseline);
    await model.selectOption('Claude');
    assert.match(await run(),/爱慕者/);
    assert.equal(await run('DeepSeek-v3'),baseline);
    assert.match(await panel.locator('p').innerText(),/跳过 Claude/);
    await common.check();
    assert.match(await run('DeepSeek-v3'),/共同往事/);
    assert.match(await run('custom-alias'),/爱慕者/);
    await panel.locator('summary').last().click();
    await panel.getByLabel('编辑的条目').selectOption('Claude');
    await panel.locator('textarea').fill('CLAUDE_ONLY');
    await check.check();
    const result=await run();
    assert.match(result,/CLAUDE_ONLY/);
    assert.match(result,/【本轮演绎检查】/);
    assert.match(result,/共同往事/);
    for(const [f,d] of [['翻译',''],['聊天','回复格式坏了'],['小说','读完后的选择'],['未知','']])
        assert.doesNotMatch(await run('claude',f,d),/【演绎补充】|【本轮演绎检查】/);
    assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    const plan=p.locator('.gw-plans');
    await plan.locator('summary').click();
    await plan.locator('[data-action="new"]').click();
    await p.fill('.gy-dialog-input','分工方案');
    await p.locator('.gy-dialog-overlay').getByRole('button',{name:'确定'}).click();
    await plan.locator('.gw-plan').waitFor();
    await panel.locator('summary').first().click();
    await common.uncheck();
    await check.uncheck();
    await model.selectOption('');
    assert.match(await plan.locator('summary').textContent(),/已调整/);
    const action=async(key,name)=>{
        const old=await plan.elementHandle();
        await plan.locator('[data-action="'+key+'"]').click();
        await p.locator('.gy-dialog-overlay').getByRole('button',{name,exact:true}).click();
        await p.waitForFunction(el=>!el.isConnected,old);
    };
    await action('apply','切换');
    assert.equal(await run(),result);
    await action('undo','恢复');
    assert.equal(await run(),baseline);
    await action('apply','切换');
    await p.reload({timeout:40000});
    await ready();
    assert.equal(await run(),result);
    await p.evaluate(()=>{
        myApiKey='sk-test';myApiUrl='https://api.test.local/v1';myModel='claude-test';
        subApiKey='';subApiUrl='';reasoningVaultOn=false;
        switchMainView('storyStudio');
    });
    await p.getByRole('button',{name:'＋ 新建续写'}).click();
    for(const stream of [true,false]){
        await p.evaluate(v=>{enableStreaming=v},stream);
        await p.fill('#ssInput',stream?'写一段春天':'续写夏天');
        await p.click('#ssSend');
        await p.waitForFunction(n=>ssSession().turns.length===n&&ssSession().turns.at(-1).text.includes('橘子'),stream?2:4);
    }
    assert.equal(requests.length,2);
    assert(requests[0].stream&&!requests[1].stream);
    for(const body of requests){
        const prompt=JSON.stringify(body.messages);
        assert.equal(prompt.match(/CLAUDE_ONLY/g)?.length,1);
        assert.equal(prompt.match(/【本轮演绎检查】/g)?.length,1);
        assert.equal(body.temperature,.37);
    }
    await p.evaluate(()=>{
        aiPresets=[{id:'a',enabled:true,prompts:[
            {id:'a1',enabled:false,content:'BASE_PROMPT 关系'},
            {id:'a2',enabled:true,content:'缺席的角色知道关系吗'},
            {id:'a3',enabled:true,content:'有限视角'}
        ]}];
        gyWorkshopPlans.adapt={check:true};
    });
    assert.doesNotMatch(await run(),/本轮演绎检查/);
    const imported=await p.evaluate(()=>JSON.stringify(gyBuiltinsPreset.apply([
        {role:'system',content:'BASE_PROMPT 关系 有限视角'},{role:'user',content:'格式'}],{f:'聊天'},'gpt')));
    assert.match(imported,/信息有来源/);
    assert.doesNotMatch(imported,/亲疏变化|指定输出格式/);
    await p.evaluate(()=>{
        gyWorkshopPlans.adapt={model:'DeepSeek'};switchMainView('workshop');
    });
    assert.match(await run('deepseek'),/已有事务/);
    await panel.locator('summary').first().click();
    await panel.locator('summary').last().click();
    const level=panel.locator('[name=dsLevel]');
    assert.equal(await level.inputValue(),'clear');
    await level.selectOption('light');
    assert.match(await run('deepseek'),/轻微流露/);
    await level.selectOption('strong');
    assert.match(await run('deepseek'),/主动开口争取/);
    assert.doesNotMatch(await run('gemini'),/主动开口争取/);
    await panel.getByLabel('编辑的条目').selectOption('DeepSeek');
    await panel.locator('textarea').fill('MY_DS');
    assert(await level.isDisabled());
    assert.match(await run('deepseek'),/MY_DS/);
    assert.doesNotMatch(await run('deepseek'),/主动开口争取/);
    await panel.getByLabel('编辑的条目').selectOption('Claude');
    await panel.getByRole('button',{name:'恢复默认'}).click();
    await p.locator('.gy-dialog-overlay').getByRole('button',{name:'恢复',exact:true}).click();
    await p.waitForFunction(()=>!gyWorkshopPlans.adaptTexts.Claude);
    assert.match(await panel.locator('textarea').inputValue(),/爱慕者/);
    assert.deepEqual(errors,[]);
    console.log('PASS optional adapt entries, request-specific checks, editable text, plan undo/reload and both request paths');
}finally{await browser.close()}
