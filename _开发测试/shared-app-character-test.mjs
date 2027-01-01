import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import fs from 'node:fs';
const directory='插件/软件/源码/';
const packed=fs.readFileSync('js/61-soft.js','utf8');
for(const file of fs.readdirSync(directory).filter(f=>/^\d+-.*\.js$/.test(f)&&!f.startsWith('96-'))){
 const body=fs.readFileSync(directory+file,'utf8').replaceAll('\r\n','\n');
 new Function('X','applyMacros',body);
 assert(packed.includes(JSON.stringify(body).slice(1,-1)),file);
 assert(!body.includes('X.who('),file);
 assert(!body.includes('X.recent('),file);
}
const b=await launchBrowser(chromium);
try{
 const p=await b.newPage();
 p.setDefaultTimeout(10000);
 await p.addInitScript(()=>{localStorage.setItem('gyPlayOn','1');localStorage.setItem('gySoftOn','1')});
 await p.route(/^https?:/,r=>r.abort());
 await p.goto(fileUrl(process.cwd()+'/index.html'));
 await p.waitForFunction(()=>window.__guyuBooted&&window.GYS?.privatePrompt);
 const status=await p.evaluate(()=>{
 const c={id:'char-test',name:'林',persona:'PERSONA_MARK',chatSummary:'PRIVATE_MARK',worldbooks:[],firstMessage:'',alternateGreetings:[],postFreq:{interval:0,unit:'day'}};
 myCharacters.push(c);
 globalChats[c.id]=[{sender:'me',text:'MAIN_HISTORY_MARK',timestamp:1}];
 const t={msgs:[{from:'me',text:'最近',at:Date.now()-1000},{from:'me',text:'你好',at:Date.now()}]};
 const priv=GYS.privatePrompt(c,t),pub=GYS.actorPrompt(c);
 const natural=getChatNaturalnessPrompt(c.id,'online',c.id,t.msgs.map(m=>({sender:'me',text:m.text,timestamp:m.at})));
 c.persona='';c.description='OLD_CARD_MARK';
 return [GYS.actorPrompt(c).includes('OLD_CARD_MARK'),GYS.privatePrompt(c,t).includes('OLD_CARD_MARK'),priv.includes('PERSONA_MARK'),priv.includes(natural),priv.includes('PRIVATE_MARK'),pub.includes('PERSONA_MARK'),!pub.includes('PRIVATE_MARK'),!pub.includes('MAIN_HISTORY_MARK')];
 });
 console.log(status);assert(status.every(Boolean));
 const isolation=await p.evaluate(()=>{
    const c=myCharacters.find(c=>c.id==='char-test');
    c.persona="{{char}}会画画。<%- getchar('chatSummary') %>{{getvar::secret}}";
    const before=c.persona;
    const pub=gyInjectInScene('chat',()=>GYS.actorPrompt(c));
    const group=gyCastPersona(c,'group');
    gyInjectSetIn('post','core.cardVars',true);
    const opted=GYS.actorPrompt(c);
    gyInjectSameIn('post','core.cardVars');
    const closed=GYS.actorPrompt(c);
    gyWorkshopPlans.surface={'chat.historyStatus':false,'chat.history':false};
    const m={from:'林',text:'昨天看到的那幅画<status>PRIVATE_STATUS</status><Theater>PRIVATE_THEATER</Theater>'};
    const hint=GYS.topicHint({msgs:[m,...Array.from({length:18},()=>({from:'me'}))]});
    const priv=gyInjectInScene('post',()=>GYS.privatePrompt(c,{msgs:[m]}));
    gyWorkshopPlans.surface={};
    return {pub,group,opted,closed,priv,hint,intact:c.persona===before && m.text.includes('PRIVATE_STATUS')};
 });
 for(const text of [isolation.pub,isolation.group,isolation.closed]){
    assert.match(text,/林会画画/);
    assert.doesNotMatch(text,/PRIVATE_MARK|secret|getchar/);
 }
 assert.match(isolation.opted,/PRIVATE_MARK/);
 assert.match(isolation.priv,/PRIVATE_MARK/);
 assert.match(isolation.hint,/昨天看到的那幅画/);
 assert.doesNotMatch(isolation.hint,/PRIVATE_STATUS|PRIVATE_THEATER/);
 assert(isolation.intact);
 const sources=await p.evaluate(()=>{
    const c=myCharacters.find(c=>c.id==='char-test');
    const thread={msgs:[{from:'c:'+c.id,text:'OTHER_THREAD<status>OLD_STATE</status>'},
        {from:'me',text:'MISSING',unsent:true},{from:'me',text:'DELETED',recalled:true}]};
    gyWorkshopPlans.surface={'chat.historyStatus':false};
    globalChats[c.id].push({sender:c.id,text:'MAIN_THREAD<status>OLD_STATE</status>'},{sender:'me',text:'DELETED',recalled:true});
    let calls=0;
    GYS.chatReg('test',{lines:()=>{calls++;return GYS.promptRows(thread,6,true).map(m=>({t:m.text,at:1}))}});
    const read=()=>GYS.recentAll(c,'wechat');
    const both=read();
    const closed=GYS.publicRecent(c,8);
    gyInjectSrcSetIn('post','post','recentChat',true);
    const opened=GYS.publicRecent(c,8);
    gyInjectSrcSetIn('post','post','recentChat',false);
    gyInjectSrcSetIn('chat','chat','otherThreads',false);
    const main=read();
    gyInjectSrcSetIn('chat','chat','mainThread',false);
    const neither=read();
    const mapText=GYS.mainRecent(c,8,'map');
    gyInjectSrcSetIn('map','map','mainThread',false);
    const mapOff=GYS.mainRecent(c,8,'map');
    gyInjectSrcSetIn('chat','chat','otherThreads',true);
    const other=read();
    return {both,main,other,neither,calls,closed,opened,mapText,mapOff};
 });
 assert.match(sources.both,/MAIN_THREAD[\s\S]*OTHER_THREAD/);
 assert.match(sources.other,/OTHER_THREAD/);
 assert.match(sources.main,/MAIN_THREAD/);
 assert.doesNotMatch(sources.main,/OTHER_THREAD/);
 assert.doesNotMatch(sources.other,/MAIN_THREAD/);
 assert.doesNotMatch(sources.neither,/THREAD/);
 assert.doesNotMatch(JSON.stringify(sources),/OLD_STATE|MISSING|DELETED|PRIVATE_MARK/);
 assert.equal(sources.calls,2);
 assert.equal(sources.closed,'');
 assert.match(sources.mapText,/MAIN_THREAD/);
 assert.equal(sources.mapOff,'');
 assert.match(sources.opened,/MAIN_THREAD/);
 assert.doesNotMatch(sources.opened,/OTHER_THREAD/);
 const result=await p.evaluate(async()=>{
    const one={id:41,name:'白',persona:'{{char}}是画师。<first_mes>INTRO_ONLY</first_mes>',voicePrint:{text:'VOICE_A'},chatSummary:'HISTORY_A',worldbooks:[]};
    const two={id:42,name:'青',description:'{{char}}是园丁。<greetings>INTRO_ONLY</greetings>',voicePrint:{text:'VOICE_B'},chatSummary:'HISTORY_B',memorySummary:'PUBLIC_POST_B',worldbooks:[]};
    myCharacters=[one,two];globalChats[42]=[{sender:'me',text:'OTHER_PRIVATE',timestamp:1}];
    setAutoFeature('aliveVoice',true,true);
    const group={id:'g_alias',name:'春日',members:[41,42],groupNicks:{42:'小园'},speakOrder:'natural',chatSize:2};
    groupChats=[group];globalChats[group.id]=[{sender:'me',text:'早呀',timestamp:Date.now()}];
    const calls=[];
    sendChatRequest=async(api,content)=>{
        calls.push(JSON.stringify(content));
        return {choices:[{message:{content:'{"replies":[]}'}}]};
    };
    // 跳过旧卡首次读取时对 groups 数组的独立迁移。
    for(const c of myCharacters) c.groups=[];
    const snapshot=JSON.stringify(myCharacters);
    await gyGroup.run(group,'早呀',{},gyGroup.begin(group));
    const session={id:'test',title:'春日',chars:[41,42],turns:[]};
    const story=buildSsSystemPrompt(session,'');
    const chapter=gyStoryCastText([one,null,two]);
    const post=gyInjectInScene('post',()=>buildBasePrompt(two,false));
    const comment=gyInjectInScene('comment',()=>buildBasePrompt(two,false));
    const pub=GYS.actorPrompt(two);
    const dm=GYS.privatePrompt(two,{msgs:[{from:'me',text:'别的事',at:Date.now()}]});
    gyInjectSetIn('novel','core.voice',false);
    gyInjectSetIn('novel','mem.tweet',false);
    const muted=buildSsSystemPrompt(session,'');
    return {calls,story,chapter,post,comment,pub,dm,muted,same:snapshot===JSON.stringify(myCharacters)};
 });
 assert(result.same);
 assert.equal(result.calls.length,1);
 for(const text of [result.story,result.chapter,...result.calls,result.pub,result.dm,result.post,result.comment]){
    assert.match(text,/青是园丁/);
    assert.doesNotMatch(text,/白是园丁|INTRO_ONLY|OTHER_PRIVATE/);
    assert.equal(text.match(/VOICE_B/g)?.length,1);
 }
 for(const text of [result.story,result.chapter,...result.calls]){
    assert.match(text,/白是画师/);assert.doesNotMatch(text,/HISTORY_A|HISTORY_B/);
 }
 assert.match(result.calls[0],/小园/);
 assert.doesNotMatch(result.calls[0],/PUBLIC_POST_B/);
 assert.doesNotMatch(result.pub,/HISTORY_B/);
 assert.match(result.dm,/HISTORY_B/);
 assert.match(result.story,/PUBLIC_POST_B/);
 assert.doesNotMatch(result.muted,/VOICE_|PUBLIC_POST_B/);
 console.log('PASS shared roles, group aliases, old cards, novel and continuation names, private data boundaries and switches');
}finally{await b.close()}
