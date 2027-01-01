import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
const b=await launchBrowser(chromium);
try{
    const p=await b.newPage();
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route(/^https?:/,r=>r.abort());
    await p.goto(fileUrl(process.cwd()+'/index.html'),{timeout:60000});
    await p.waitForFunction(()=>window.__guyuBooted&&window.gyInjectSrc&&window.gyPostRegen);
    const overlap=await p.evaluate(async()=>{
        let finish,fail,last;
        const first=gyInjectInScene('chat',()=>new Promise(r=>finish=r));
        const second=gyInjectInScene('post',()=>new Promise((_,reject)=>fail=reject));
        const third=gyInjectInScene('post',()=>new Promise(r=>last=r));
        finish();await first;
        const log=[gyInjectScene(),gyInjectOn('mem.chat')];
        fail(new Error('fixture'));await second.catch(()=>{});
        try{gyInjectInScene('group',()=>{throw Error('fixture')})}catch{}
        log.push(gyInjectScene(),gyInjectOn('mem.chat'));
        last();await third;
        return [...log,gyInjectScene()];
    });
    assert.deepEqual(overlap,['post',false,'post',false,'']);
    const result=await p.evaluate(async()=>{
        myApiKey='fixture';myApiUrl='https://test.invalid';myModel='fixture';
        const c={id:91,name:'花狸',persona:'PUBLIC_CARD',chatSummary:'PRIVATE_SUMMARY',worldbooks:[],
            diaryData:{letters:[{content:'PRIVATE_LETTER',subject:'去看海'}],diaries:[{content:'PRIVATE_DIARY',timestamp:1}]}};
        myCharacters=[c];globalPosts=[];npcReplyMaxCount=0;
        globalChats[91]=[{sender:91,text:'PRIVATE_FIRST',timestamp:1},{sender:'me',text:'PRIVATE_RAW',timestamp:2},
            {sender:91,text:'PRIVATE_RECALLED',recalled:true,timestamp:3},{sender:91,text:'天气好<status>HIDE_STAT</status>',timestamp:4}];
        gyWorkshopPlans.surface={'chat.historyStatus':false};
        worldbooks=[{id:'private',enabled:true,isGlobal:true,keywords:'PRIVATE_RAW',content:'PRIVATE_TRIGGER'}];
        const requests=[];
        sendChatRequest=async(api,content)=>{
            requests.push(JSON.stringify(content));
            return {choices:[{message:{content:JSON.stringify({text:'周二的花市',tag:null})}}]};
        };
        const saved=JSON.stringify(globalChats);
        currentUser.persona='PRIVATE_PROFILE';
        window.__gymMemoryFor=()=>'PRIVATE_PREFIX\n【你和对方一起听歌的记忆】PRIVATE_MUSIC\n【临时的歌单】PRIVATE_PLAYLIST';
        window.__gyMapCtxFor=()=>'【你现在在哪】PRIVATE_LOCATION\n【你那边今天的天气】PUBLIC_WEATHER';
        const direct=gyInjectInScene('chat',()=>buildBasePrompt(c,true));
        const comment=gyInjectInScene('chat',()=>gyPublicBasePrompt('comment',c,'好漂亮'));
        const forum=gyPublicBasePrompt('forum',c,'周末出游');
        await executeGenerationInner([c],null,null,null,'花狸');
        const post=globalPosts[0];
        await gyPostRegen(post.id);
        gyInjectSetIn('comment','mem.chat',true);
        gyInjectSetIn('comment','music.mem',true);
        gyInjectSetIn('comment','__gymMemoryFor|临时的歌单',true);
        const explicit=gyPublicBasePrompt('comment',c,'好漂亮');
        const separate=gyPublicBasePrompt('post',c,'花市');
        gyInjectSameIn('comment','mem.chat');
        gyInjectSameIn('comment','music.mem');
        gyInjectSameIn('comment','__gymMemoryFor|临时的歌单');
        window.__gymMemoryFor=()=>'PRIVATE_LATE\n【你和对方一起听歌的记忆】PRIVATE_MUSIC';
        const reset=gyPublicBasePrompt('comment',c,'好漂亮');
        gyInjectSrcSetIn('post','post','recentChat',true);
        await gyPostRegen(post.id);
        gyInjectSrcSetIn('post','post','recentChat',false);
        const again=gyPostChatContext(c.id);
        const readers=[];
        npcReplyMaxCount=1;currentUser.persona='PRIVATE_PERSONA';
        callChatCompletionAPI=async(api,text)=>{
            readers.push(text);return {choices:[{message:{content:'[]'}}]};
        };
        post.text='公开讨论内容<think>PRIVATE_THOUGHT</think>';
        await spawnNpcComments(post.id,false);
        window.gyNpcPick=()=>({n:1,npcs:[{name:'阿兰',tone:'随和',tie:'PRIVATE_TIE'}]});
        anonPosts=[{id:'anon',anonName:'匿名圆圆',char:c,text:'假期',replies:[]}];
        await spawnNpcComments('anon','anon');
        window.__gyPeekCtxFor=()=>`【新功能 'A' "B"】PRIVATE_OTHER`;
        const probe=()=>gyInjectInScene('post',()=>getBoxPrompt(c)).includes('PRIVATE_OTHER');
        const states=[probe()];
        gyInjectOpenScope('post');
        gyInjectToggleG('plugin');
        const row=()=>Array.from(document.querySelectorAll('.gyinj-row')).find(x=>x.textContent.includes(`新功能 'A' "B"`));
        row().querySelector('input').click();
        states.push(probe(),gyInjectInScene('group',()=>getBoxPrompt(c)).includes('PRIVATE_OTHER'));
        row().querySelector('.gyinj-peek').click();
        states.push(probe());
        const welcome=[];
        myCharacters.push({id:92,name:'雪豆',persona:'NEW_CARD',chatSummary:'PRIVATE_NEW'});
        groupChats=[{id:'g_welcome',members:['me',91,92]}];
        globalChats.g_welcome=[];
        sendChatRequest=async(api,prompt)=>{
            welcome.push(prompt);
            return {choices:[{message:{content:'NO'}}]};
        };
        await triggerGroupWelcomeSequence('g_welcome',92);
        delete globalChats.g_welcome;
        return {welcome,states,direct,comment,forum,requests,explicit,separate,reset,again,readers,same:JSON.stringify(globalChats)===saved};
    });
    assert.equal(result.requests.length,3);
    assert.deepEqual(result.states,[false,true,false,false]);
    assert.equal(result.welcome.length,2);
    assert.match(result.welcome[0],/雪豆/);
    assert.doesNotMatch(result.welcome[0],/NEW_CARD/);
    assert.match(result.welcome[1],/NEW_CARD/);
    assert.doesNotMatch(result.welcome.join(''),/PRIVATE_/);
    for(const text of [result.comment,result.forum,result.separate,result.reset,...result.requests.slice(0,2)]){
        assert.match(text,/PUBLIC_CARD/);
        assert.doesNotMatch(text,/PRIVATE_|HIDE_STAT/);
    }
    assert.match(result.direct,/PRIVATE_SUMMARY/);
    assert.match(result.direct,/PRIVATE_FIRST/);
    assert.match(result.direct,/PRIVATE_LETTER/);
    assert.match(result.direct,/PRIVATE_PROFILE/);
    assert.match(result.direct,/PRIVATE_PREFIX[\s\S]*PRIVATE_MUSIC[\s\S]*PRIVATE_PLAYLIST/);
    assert.match(result.comment,/PUBLIC_WEATHER/);
    assert.match(result.explicit,/PRIVATE_MUSIC[\s\S]*PRIVATE_PLAYLIST/);
    assert.doesNotMatch(result.explicit,/PRIVATE_PREFIX|PRIVATE_PROFILE|PRIVATE_LOCATION/);
    assert.match(result.explicit,/PRIVATE_SUMMARY/);
    assert.doesNotMatch(result.explicit,/PRIVATE_RAW|PRIVATE_FIRST|PRIVATE_LETTER/);
    assert.match(result.requests[2],/PRIVATE_RAW/);
    assert.match(result.requests[2],/PRIVATE_TRIGGER/);
    assert.doesNotMatch(result.requests[2],/HIDE_STAT|PRIVATE_RECALLED|PRIVATE_SUMMARY/);
    assert.equal(result.again,'');
    assert.equal(result.readers.length,2);
    assert.match(result.readers[0],/花狸.*[\s\S]*公开讨论内容/);
    assert.match(result.readers[1],/匿名圆圆[\s\S]*阿兰/);
    assert.doesNotMatch(result.readers[1],/花狸/);
    assert.doesNotMatch(result.readers.join(''),/PUBLIC_CARD|PRIVATE_/);
    assert(result.same);
    assert.deepEqual(errors,[]);
    console.log('PASS post, rewrite, public scene defaults, independent opt-ins, trigger isolation, raw chat preserved');
}finally{await b.close()}
