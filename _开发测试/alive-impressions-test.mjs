import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import assert from 'node:assert/strict';
const b=await launchBrowser(chromium);
try{
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await p.route(/^https?:/,r=>r.abort());
 p.setDefaultTimeout(6000);
 const toggle=p.locator('#alivePanelBody #aliveFirstImpressions');
 async function open(expected){
    await p.goto(fileUrl(process.cwd()+'/index.html'));
    await p.waitForFunction(()=>window.__guyuBooted&&window.gyOpenControlCenter);
    await p.waitForTimeout(650);
    await p.evaluate(()=>gyOpenControlCenter('alive'));
    await toggle.waitFor({state:'visible'});
    assert.equal(await toggle.isChecked(),expected);
    assert.equal(await p.evaluate(()=>aliveSettings.allowFirstImpressions),expected);
 }
 await open(false);
 await p.evaluate(()=>{
    const assertHint=(ok,msg)=>{if(!ok)throw Error(msg)};
    const thread=[{sender:'r',text:'刚刚还说没事，喝点水？'},{sender:'me',text:'嗯'},
      {sender:'r',text:'你倒是说话呀，记得喝水？'},{sender:'me',text:'我回来了'}];
    const hint=gyNaturalReaction(false,thread);
    for(const key of ['前两轮','作息或喝水','作对比'])assertHint(hint.includes(key),key);
    assertHint(!hint.includes('我回来了'),'no verbatim input');
    assertHint(!gyNaturalReaction(false,thread.slice(2)).includes('前两轮'),'one turn');
    const phone=thread.map(m=>({from:m.sender,text:m.text}));
    assertHint(gyNaturalReaction(false,phone)===hint,'same cues on phone');
    phone[2].recalled=true;
    assertHint(!gyNaturalReaction(false,phone).includes('前两轮'),'ignore recalls');
    assertHint(gyNaturalReaction(false,[{from:'me',text:'别再问了'}]).includes('划了界限'),'respect refusal');
    assertHint(gyNaturalReaction(false,[{from:'me',text:'晚饭吃什么'}]).includes('顺着聊'),'user initiated');
    const scene=[{from:'r',text:'一声低笑'},{from:'me',text:'好啊'},{from:'r',text:'又一声低笑'}];
    assertHint(gyNaturalReaction(true,scene).includes('动作描写重复')&&!gyNaturalReaction(false,scene).includes('动作描写重复'),'scene only');
 });
 await toggle.check();
 await p.waitForTimeout(600);
 await open(true);
 await toggle.uncheck();
 await p.waitForTimeout(600);
 await open(false);
 await p.evaluate(()=>{
    const check=(ok,name)=>{if(!ok)throw Error(name)};
    allowActionTags=false;
    chatReplyStyleMode='classic';
    check(!getChatNaturalnessPrompt('test','offline').includes('一个简单动作'),'actions disabled');
    check(getChatMultiReplyBlock().includes('1到4条') && !/真实详尽|替换平淡/.test(getChatMultiReplyBlock()+getChatRegenReplyBlock()),'classic length without forced description');
    allowActionTags=true;
    check(getChatNaturalnessPrompt('test','offline').includes('一个简单动作') && !getChatNaturalnessPrompt('test','online').includes('一个简单动作'),'scene only');
    const c={id:'actor',voicePrint:{text:'习惯用短句'}};
    setAutoFeature('aliveVoice',true,true);
    globalChats.actor=[{sender:'system',text:'这是系统消息'},{sender:'me',text:'这是我的消息'},{sender:'actor',text:'这条已撤回',recalled:true},{sender:'other',text:'别人的话'},{sender:'actor',text:'今天晚点回来'}];
    check(aliveVoiceSamples(c).join()==='今天晚点回来','sample ownership');
    check(aliveVoicePrompt(c).includes('习惯用短句') && !aliveVoicePrompt(c).includes('务必照着来'),'voice habits');
    setAutoFeature('aliveVoice',false,true);
    check(!aliveVoicePrompt(c),'voice disabled');
    const log=globalChats.g_test=[
       {sender:'me',text:'我想你了！'},{sender:'actor',text:'想你了'},
       {sender:'me',text:'我喜欢你！'},{sender:'other',text:'我喜欢你？你可真会哄人'},
       {sender:'me',text:'最讨厌你！'},{sender:'other',text:'最讨厌你？你真会撒娇'}];
    const hint=id=>getChatNaturalnessPrompt('g_test','online',id);
    check(hint('other').includes('原话当开场') && hint('other').includes('嘴甜不甜') && !hint('actor').includes('嘴甜不甜'),'voice isolation');
    log.at(-1).unsent=true;
    check(!hint('other').includes('嘴甜不甜'),'unsent');
    const phrases=[{from:'a',text:'说起来我刚才还在想你'},{from:'me',text:'什么'},{from:'a',text:'说起来我刚才还在想别的'}];
    check(gyNaturalReaction(false,phrases).includes('开头很像'),'repeated opening');
    setAutoFeature('gyNoRepeat',false,true);
    check(!gyNaturalReaction(false,phrases).includes('开头很像'),'repeat setting');
 });
 console.log('PASS alive panel, opt in, opt out, reload and mode instructions');
}finally{await b.close()}
