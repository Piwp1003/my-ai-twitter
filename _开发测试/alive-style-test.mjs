import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium);
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>d.dismiss());
 await page.route(/^https?:/,r=>r.abort());
 await page.addInitScript(()=>{localStorage.setItem('gyPlayOn','1');localStorage.setItem('gySoftOn','1')});
 await page.goto(fileUrl(path.resolve('index.html')));
 await page.waitForFunction(()=>window.__guyuBooted&&window.gyxPromiseData&&window.gyxEyeOpen&&window.gyContinuity);
 await page.waitForTimeout(700);
 await page.evaluate(async()=>GYS.ready());
 await page.evaluate(()=>{
    const check=(v,msg)=>{if(!v)throw Error(msg)};
    const now=Date.now(),H=3600000;
    const c={id:'sam',name:'小满'}, other={id:'other',name:'初夏'};
    myCharacters=[c,other]; globalChats={sam:[],other:[]};
    setAutoFeature('gyNoRepeat',true,true);
    allowActionTags=true;
    const sample=(first,second)=>[
        {sender:'sam',text:first},{sender:'me',text:'嗯'},
        {sender:'sam',text:second},{sender:'me',text:'好啦'}
    ];
    const prompt=(mode='online')=>getChatNaturalnessPrompt('sam',mode,'sam');
    const lines=sample('你其实就是想让我哄你吧','你这是在试探我吗');
    globalChats.sam=lines;
    check(prompt().includes('猜对方的动机'),'mind reading');
    check(GYS.chatHint({id:'c:sam',msgs:lines.map(m=>({from:m.sender==='me'?'me':'c:sam',text:m.text}))}).includes('猜对方的动机'),'phone');
    globalChats.sam=lines.map(m=>({...m,sender:m.sender==='me'?'sam':'me'}));
    check(!prompt().includes('猜对方的动机'),'ignore user style');
    globalChats.sam=lines.map(m=>({...m,text:'“'+m.text+'”'}));
    check(!prompt().includes('猜对方的动机'),'quotes');
    globalChats.sam=sample('刚才还说不喜欢现在倒好了','既然你这么说不如再来一次');
    check(prompt().includes('对比或调侃'),'contrast');
    globalChats.sam=sample('（他翻转手腕伸出手指再摊开掌心）','（他抬起手肘，松开指节，翻过手腕）');
    check(prompt('offline').includes('分解过程') && !prompt().includes('分解过程'),'action mode');
    allowActionTags=false;
    check(!prompt('offline').includes('分解过程'),'actions off');
    allowActionTags=true;
    globalChats.sam=sample('（尾音带着微沙的质地）','（他的声音有了棱角）');
    check(prompt('offline').includes('抽象情绪'),'modifiers');
    globalChats.sam[0].recalled=true;
    check(!prompt('offline').includes('抽象情绪'),'one example is not a habit');
    globalChats.sam=lines;
    setAutoFeature('gyNoRepeat',false,true);
    check(!prompt().includes('猜对方的动机'),'respects repeat switch');
    humanFeelEnabled=true;
    check(!getHumanFeelPromptText().includes('直接推进'),'no forced scene');
    gyPLSave('core.humanFeel','自定义语气规则');
    check(getHumanFeelPromptText()==='自定义语气规则','custom text');
    humanFeelEnabled=false;
    check(!getHumanFeelPromptText(),'disabled protocol');
 });
 assert.deepEqual(errors,[]);
 console.log('PASS style repetition, attribution, phone, online/offline, switches and custom prompts');
}finally{await browser.close()}
