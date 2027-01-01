import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';

const b=await launchBrowser(chromium);
try{
    const p=await b.newPage({viewport:{width:320,height:820}});
    const errors=[],requests=[];
    p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
    await p.route(/^https?:/,r=>r.abort());
    await p.route('**/chat/completions',r=>{
        requests.push(r.request().postDataJSON());
        return r.fulfill({contentType:'text/event-stream',body:'data: '+JSON.stringify({choices:[{delta:{content:'春天<Theater>HIDDEN</Theater>'}}]})+'\n\ndata: [DONE]\n\n'});
    });
    await p.goto(fileUrl(process.cwd()+'/index.html'),{timeout:60000});
    const ready=()=>p.waitForFunction(()=>window.__guyuBooted&&window.gyWorkshopSurface);
    await ready();
    await p.evaluate(()=>{
        aiPresets=[{id:'a',name:'测试',enabled:true,prompts:[{id:'one',name:'附赠剧场',content:'APPEND_ME'}]}];
        regexScripts=[{id:'reg',name:'测试',enabled:true,displayOnly:true,find:'蓝色',replace:'粉色'}];
        autoRenderStatusChips=true;
        showStatusInChat=false;showStatusInPosts=true;
        showStatusInComments=true;showStatusInDiary=true;
        switchMainView('workshop');
    });
    const panel=p.locator('.gw-surface');
    const ui=key=>panel.locator('[name="'+key+'"]');
    const scene=async k=>panel.locator('select').selectOption(k);
    await panel.locator('summary').click();
    assert(!await ui('status').isChecked());
    await scene('group');
    assert(await ui('status').isDisabled());
    await ui('follow').uncheck();
    await ui('status').check();
    assert.deepEqual(await p.evaluate(()=>[showStatusInChat,gyWorkshopSurface.on('group','status')]),[false,true]);
    const chat=()=>p.evaluate(()=>{
        const char={id:77,name:'桥',avatar:'',worldbooks:[]};
        myCharacters=[char];groupChats=[{id:'g_1',name:'大家',members:[77]}];
        return ['77','g_1'].map(id=>{
            globalChats[id]=[{sender:77,text:'今天<status>地点：公园</status>',timestamp:Date.now()}];
            currentChatSessionId=id;
            renderChatMessages();
            const box=document.getElementById('chatMessagesArea');
            return [!!box.querySelector('.gy-chat-status'),box.textContent.includes('今天')];
        });
    });
    assert.deepEqual(await chat(),[[false,true],[true,true]]);
    await ui('follow').check();
    assert.deepEqual(await chat(),[[false,true],[false,true]]);
    await ui('history').uncheck();
    await ui('historyStatus').uncheck();
    const history=()=>p.evaluate(()=>{
        const original=regexScripts;
        regexScripts=[{enabled:true,promptOnly:true,charScope:['77'],find:'山青',replace:'水秀<status>NEW_SECRET</status>'}];
        try{
            const rows=[
                {sender:77,text:'入群以前',timestamp:1},
                {sender:77,text:'山青<Theater>HIDE_EXTRA</Theater><status>HIDE_STATE</status>',timestamp:3,groupKey:'src'},
                {sender:78,text:'山青',timestamp:4},
                {sender:77,text:'[Weather|HIDE_CHIP]',timestamp:5},
                {sender:'me',text:'<Theater>USER_ONLY</Theater>',timestamp:6,quote:{author:77,name:'桥',text:'原话<status>HIDE_QUOTED</status>',source:'src'}}
            ];
            const g=groupChats[0];
            g.memberSince={77:2};globalChats[g.id]=rows;
            const visible=gyGroup.historyFor(g,77,rows);
            const quotes=buildQuotableRecentMessages(g.id,myCharacters[0],true);
            return {
                group:buildTimeAwareHistoryTurns(visible,'其他',{groupMode:true}).map(t=>t.content).join(' '),
                plain:buildTimeAwareHistoryText(visible,'其他','group'),
                chat:buildTimeAwareHistoryText(visible,'其他','chat'),
                prompt:quotes.promptText,source:quotes.list[0].text,raw:rows[1].text
            };
        }finally{regexScripts=original}
    });
    const filtered=await history();
    for(const s of [filtered.group,filtered.plain,filtered.prompt]){
        assert.match(s,/水秀/);assert.match(s,/山青/);
        assert.match(s,/USER_ONLY/);
        assert.doesNotMatch(s,/HIDE_|NEW_SECRET|入群以前/);
    }
    assert.match(filtered.group,/原话/);
    assert.match(filtered.chat,/HIDE_EXTRA.*HIDE_STATE/);
    assert.match(filtered.raw,/HIDE_EXTRA/);
    assert.equal(filtered.source,filtered.raw);
    await ui('historyRegex').uncheck();
    assert.doesNotMatch((await history()).group,/水秀/);
    await scene('chat');
    assert(await ui('history').isChecked() && await ui('historyRegex').isChecked());
    await scene('post');
    await ui('status').uncheck();
    assert(!await p.isChecked('#showStatusInPosts'));
    await ui('html').uncheck();
    await ui('regex').uncheck();
    await ui('theater').uncheck();
    const post=k=>p.evaluate(k=>GYPostBilingual.body({text:'蓝色[Weather|雨天]<Theater>秘密</Theater><div id="test-card">正午</div><script>BAD_SCRIPT</script>'},k+':1',77,k),k);
    const html=await post('post');
    assert.match(html,/蓝色.*正午/);
    assert.doesNotMatch(html,/<script|BAD_SCRIPT|test-card|雨天|秘密/);
    const comment=await post('comment');
    assert.match(comment,/粉色/);
    assert.match(comment,/ai-status-chip/);
    assert.match(comment,/秘密/);
    assert.match(comment,/test-card/);
    await p.evaluate(async()=>{
        gyVaultSetOn(true);
        for(const key of ['note_ten','note_rewrite']) await gyReasoningVaultSink({key,t:Date.now(),feature:'测试',model:'mock',text:'场景记录'+key});
        const host=document.createElement('div');
        host.id='surface-notes';
        document.body.append(host);
        window.testRenderNote=(scene)=>{
            const item={text:'Original',translation:'翻译',gyNoteKey:'note_ten'};
            host.innerHTML=GYPostBilingual.control(item,'post:note')+GYPostBilingual.body(item,'post:note',77,scene,'demo');
        };
        testRenderNote('post');
    });
    const note=p.locator('#surface-notes [data-round="note_ten"]');
    assert.equal(await note.count(),1);
    await p.evaluate(()=>document.querySelector('#surface-notes [data-gy-post-translation]').click());
    assert.match(await p.locator('#surface-notes').innerText(),/Original/);
    assert.equal(await note.count(),1);
    await ui('note').uncheck();
    await p.evaluate(()=>testRenderNote('post'));
    assert.equal(await note.count(),0);
    await p.evaluate(()=>testRenderNote('comment'));
    assert.equal(await note.count(),1);
    assert.doesNotMatch(await p.evaluate(()=>formatPostText('<think>LEGACY_ONLY</think>正文',77,{statusContext:'comment'})),/LEGACY_ONLY/);
    const versions=await p.evaluate(async()=>{
        document.getElementById('surface-notes').remove();
        const post={id:'p_key',char:myCharacters[0],text:'旧版',gyNoteKey:'note_ten',replies:[],stats:{},likedBy:[],timestamp:Date.now()};
        const original=sendChatRequest;
        globalPosts.push(post);
        try{
            myApiKey='sk-test';
            sendChatRequest=async()=>({gyNoteKey:'note_rewrite',choices:[{message:{content:'{"text":"新版"}'}}]});
            await gyPostRegen(post.id);
            const current=post.gyNoteKey;
            gyPostRegenUndo(post.id);
            return [current,post.gyNoteKey];
        }finally{sendChatRequest=original;gyVaultSetOn(false)}
    });
    assert.deepEqual(versions,['note_rewrite','note_ten']);
    await scene('story');
    assert(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    const source='吃饭<Theater>EXTRA_PLOT</Theater><x_status>EXTRA_STATUS</x_status>结束';
    const read=()=>p.evaluate(source=>{
        const turns=[{role:'user',text:'<Theater>BY_USER</Theater>'},{role:'assistant',text:source},{role:'assistant',text:'HIDDEN_TURN',hidden:true}];
        return {
            saved:turns[1].text,context:ssRecentContext(turns),history:buildSsHistory({turns}),append:getTheaterPromptInjection(null,'t'),
            shown:renderMarkdownLite(source,77,0,{statusContext:'story'}),live:gyWorkshopSurface.stream('正文<Theater>未结束')
        };
    },source);
    assert.match((await read()).append,/APPEND_ME/);
    await ui('append').uncheck();
    await ui('theater').uncheck();
    const partial=await read();
    assert.match(partial.history[1].content,/EXTRA_PLOT/);
    assert.doesNotMatch(partial.shown,/EXTRA_PLOT/);
    assert.equal(partial.live,'正文');
    assert.equal(partial.append,'');
    await ui('history').uncheck();
    await ui('historyStatus').uncheck();
    await ui('status').uncheck();
    const check=async()=>{
        const data=await read();
        assert.equal(data.history[1].content,'吃饭结束');
        assert.match(data.history[0].content,/BY_USER/);
        assert.equal(data.saved,source);
        assert.equal(data.shown,'吃饭结束');
        assert.doesNotMatch(data.context,/EXTRA_|HIDDEN_TURN/);
    };
    await check();
    await p.evaluate(()=>saveAllData({immediate:true}));
    await p.reload({timeout:60000});await ready();
    await check();
    await p.evaluate(()=>{
        myApiKey='sk-test';myApiUrl='https://api.test.local/v1';myModel='mock';subApiKey='';subApiUrl='';
        enableStreaming=true;reasoningVaultOn=false;
        worldbooks=[{id:'w',title:'隐藏内容不触发',isGlobal:true,enabled:true,keywords:'EXTRA_PLOT',content:'UNEXPECTED_WB'}];
        switchMainView('storyStudio');
    });
    await p.getByRole('button',{name:'＋ 新建续写'}).click();
    await p.evaluate(source=>ssSession().turns.push({id:'saved',role:'assistant',text:source}),source);
    await p.fill('#ssInput','再来一段');
    await p.click('#ssSend');
    await p.waitForFunction(()=>ssSession()?.turns.at(-1)?.text?.includes('春天'));
    assert.equal(requests.length,1);
    const payload=JSON.stringify(requests[0].messages);
    assert.match(payload,/吃饭结束/);
    assert.doesNotMatch(payload,/EXTRA_|UNEXPECTED_WB|APPEND_ME/);
    assert.doesNotMatch(await p.locator('#ssTurns').innerText(),/EXTRA_|HIDDEN/);
    assert.equal(await p.evaluate(()=>ssSession().turns[0].text),source);
    assert.deepEqual(errors,[]);
    console.log('PASS workshop surface switches, chat/group, bilingual display, story history, request, saved content');
}finally{await b.close()}
