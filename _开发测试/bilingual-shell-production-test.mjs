import {chromium} from 'playwright';import {launchBrowser,fileUrl} from './_launch.mjs';import path from 'node:path';import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium);try{
 const page=await browser.newPage({viewport:{width:430,height:1100},deviceScaleFactor:2});page.setDefaultTimeout(12000);const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>localStorage.setItem('gyPlayOn','1'));await page.route(/^https?:/,r=>r.abort());await page.goto(fileUrl(path.resolve('index.html')));await page.waitForFunction(()=>window.gyBilingualSplit&&window.__gyPlayReady,{},{timeout:60000});await page.waitForTimeout(1200);await page.addStyleTag({content:'#toastContainer,#gymRoot,#gyxPet,#gyxBrOv{display:none!important}'});
 await page.evaluate(()=>{const at=Date.now();myCharacters=[{id:'bilingual-lin',name:'林',persona:'用粤语聊天，附简体中文翻译。',avatar:'',greetings:[]}];groupChats=[{id:'g_bilingual',name:'一起聊天',members:['bilingual-lin']}];globalChats={'bilingual-lin':[{sender:'bilingual-lin',text:'今日忙咗成日，終於可以坐低抖吓喇。\n<gy_translation>今天忙了一整天，终于可以坐下来歇一会儿了。</gy_translation>',timestamp:at-60000},{sender:'me',text:'辛苦啦，记得喝点水。',timestamp:at-50000},{sender:'bilingual-lin',text:'放心啦，我有好好照顧自己。\n你呢？今日過得點呀？',translation:'放心，我有好好照顾自己。\n你呢？今天过得怎么样？',timestamp:at-40000},{sender:'me',text:'有一点累，想听你说说话。',timestamp:at-30000},{sender:'bilingual-lin',text:'咁你就乖乖坐喺度，唔使急住講嘢，我陪住你。<gy_translation>那你就好好坐着，不用急着说话，我陪着你。</gy_translation>',timestamp:at-20000}]};chatListViewMode='list';chatListShowingList=false;currentChatSessionId='bilingual-lin';gyChatReplyMode='manual';switchMainView('chat');switchChatSession('bilingual-lin');renderChatMessages();});
 assert.equal(await page.locator('.gy-chat-translation').count(),3);assert.equal(await page.locator('.chat-bubble .gy-chat-translation').count(),0);assert(!(await page.locator('#chatMessagesArea').innerText()).includes('gy_translation'));assert.equal(await page.locator('.chat-bubble.other').first().innerText(),'今日忙咗成日，終於可以坐低抖吓喇。');assert.equal(await page.locator('#gyBlueChatName').textContent(),'林');
 const area=page.locator('#chatMessagesArea');
 const layout=page.getByLabel('译文位置');
 await page.locator('#chatMoreBtn').click();
 assert.equal(await layout.inputValue(),'outside');
 const original=await area.innerHTML();
 await layout.selectOption('inside');
 assert.equal(await area.getAttribute('data-translation-layout'),'inside');
 assert.equal(await area.innerHTML(),original);
 assert(await area.locator('.gy-chat-translation').evaluateAll(items=>items.every(t=>{
    const a=t.previousElementSibling.getBoundingClientRect(),b=t.getBoundingClientRect();
    return Math.abs(a.bottom-b.top)<1 && Math.abs(a.width-b.width)<1;
 })));
 assert.equal(await page.evaluate(()=>localStorage.getItem('gyChatTranslationLayout')),'inside');
 await layout.selectOption('outside');
 if(await layout.isVisible())await page.locator('#chatMoreBtn').click();
 assert.equal(await area.getAttribute('data-translation-layout'),'outside');
 for(const width of [320,360,430,768,1440]){await page.setViewportSize({width,height:1100});await page.waitForFunction(()=>{const t=document.querySelectorAll("#chatMessagesArea .gy-chat-translation");return t.length===3&&[...t].every(e=>e.clientWidth>0)});assert(await page.locator('#mobileTopbar').isHidden());assert(await page.locator('#gyBlueChatHeader').isVisible());assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const wide=await page.locator('.chat-bubble').evaluateAll(es=>es.filter(e=>e.getBoundingClientRect().width>document.getElementById('view-chat').clientWidth*.8+1).length);assert.equal(wide,0);assert(await page.locator('.gy-chat-translation').evaluateAll(es=>es.every(e=>getComputedStyle(e).borderTopWidth==='0px'&&e.scrollWidth<=e.clientWidth+1)));}
 await page.setViewportSize({width:430,height:1100});await page.locator('#chatMessagesArea').evaluate(e=>e.scrollTop=0);await page.screenshot({path:'文档/正式双语聊天-无边框.png'});
 await page.evaluate(()=>{globalChats.g_bilingual=[{sender:'bilingual-lin',text:'一齊行吓啦。<gy_translation>一起走走吧。</gy_translation>',timestamp:Date.now()}];switchChatSession('g_bilingual')});assert.equal(await page.locator('.gy-chat-translation').count(),1);
 // “Hi” may have a pending/retry control. Only completed translations count here.
 const translated=page.locator('.gy-chat-translation[aria-label="中文翻译"]');
 await page.evaluate(()=>{globalChats['bilingual-lin']=[{sender:'bilingual-lin',text:'普通中文消息',timestamp:Date.now()},{sender:'bilingual-lin',text:'Hi',swipes:['Hi','早唞。<gy_translation>晚安。</gy_translation>'],currentSwipe:0,timestamp:Date.now()}];switchChatSession('bilingual-lin')});assert.equal(await translated.count(),0);await page.evaluate(()=>swipeMessage('bilingual-lin',1,1));assert.equal(await translated.count(),1);await page.evaluate(()=>swipeMessage('bilingual-lin',1,-1));assert.equal(await translated.count(),0);
 // Real generation paths use a stubbed model; no paid requests or synthetic user data are sent out.
 await page.evaluate(()=>{myApiKey='unit-key';myApiUrl='https://unit.invalid/v1';myModel='unit';enableStreaming=false;enableTypingIndicator=false;aliveGate=()=>null;getSemanticContext=async()=>'';window.__capturedPrompts=[];window.__fixture={replies:[{delay:-.01,text:'食咗飯未呀？',translation:'吃过饭了吗？'}]};window.callChatCompletionAPI=async(api,prompt)=>{__capturedPrompts.push(JSON.stringify(prompt));return{choices:[{message:{content:JSON.stringify(__fixture)}}]}};globalChats['bilingual-lin']=[{sender:'me',text:'请用粤语和中文双语回复。',timestamp:Date.now()}]});await page.evaluate(()=>triggerAIBatchReply('bilingual-lin','请用粤语和中文双语回复。'));await page.waitForFunction(()=>globalChats['bilingual-lin'].some(m=>m.text.includes('食咗')));assert.equal(await page.locator('.gy-chat-translation').last().innerText(),'吃过饭了吗？');assert(await page.evaluate(()=>__capturedPrompts.some(p=>p.includes('双语显示协议'))));
 await page.evaluate(()=>{window.__fixture={replies:[{delay:-.01,text:'早啲休息。<gy_translation>早点休息。</gy_translation>'}]};enableStreaming=true;window.streamCompletionText=async(api,prompt,onPart)=>{const raw=JSON.stringify(__fixture);onPart(raw,false);return{choices:[{message:{content:raw}}]}}});await page.evaluate(()=>triggerAIBatchReply('bilingual-lin','再说一句。'));assert.equal(await page.evaluate(()=>globalChats['bilingual-lin'].filter(m=>m.text.includes('早啲休息')).length),1);assert.equal(await page.locator('.gy-chat-translation').last().innerText(),'早点休息。');
 await page.evaluate(()=>{enableStreaming=false;window.__fixture={replies:[{text:'聽日見。',translation:'明天见。'}]};chatContextMenuMsgIdx=globalChats['bilingual-lin'].length-1});await page.evaluate(()=>contextActionRegenerateChat());assert.equal(await page.locator('.gy-chat-translation').last().innerText(),'明天见。');assert(await page.evaluate(()=>getChatRegenReplyBlock().includes('双语显示协议')));
 assert.equal(await page.evaluate(()=>gyVoiceClean('[语音]早唞。<gy_translation>晚安。</gy_translation>')),'早唞。');
 for(const route of ['home','settings','miniHub','diary','novel','anonForum','worldbook']){await page.evaluate(r=>switchMainView(r),route);assert(await page.locator('#mobileTopbar').isHidden());assert.equal(await page.locator('.mobile-topbar').count(),0);}
 await page.evaluate(()=>switchMainView('settings'));
 const support=page.locator('#gsuHelpEntry');
 await support.waitFor({state:'visible'});
 assert.match(await support.innerText(),/帮助与客服/);
 assert.equal(await page.locator('#setIndex #gyGuideEntry,#setIndex #gyHelpEntry,#setIndex [data-gyhub].set-entry').count(),0);
 await support.click();
 await page.locator('#gsuGuideHost #gyGuideOv').waitFor({state:'visible'});
 await page.locator('#gySupportHub [data-support="chat"]').click();
 await page.locator('#gsuHelpHost #gyHelpOv').waitFor({state:'visible'});
 await page.locator('#gySupportHub [data-support="guide"]').click();
 await page.locator('#gsuGuideHost #gyGuideOv').waitFor({state:'visible'});
 await page.locator('#gsuHelpBack').click();
 await support.waitFor({state:'visible'});
 assert.equal(await page.locator('#nav-refresh').count(),0);assert.equal(await page.locator('[onclick="refreshAppPage()"]').count(),1);await page.locator('#settingsRefreshEntry').click();assert(await page.locator('.gy-dialog-overlay').isVisible());await page.locator('.gy-dialog-cancel').click();await page.locator('#settingsRefreshEntry').scrollIntoViewIfNeeded();await page.screenshot({path:'文档/设置入口整理-刷新.png'});
 await page.evaluate(()=>switchMainView('miniHub'));await page.locator('.gbu-feature[data-feature=gyCognitionUnified]').waitFor({state:'visible'});assert(await page.locator('.gbu-feature[data-feature=hub_custom]').isVisible());assert(await page.locator('.gbu-feature[data-feature=mcp]').isVisible());assert(!await page.evaluate(()=>__gyBlueMiniItems.some(f=>['gyHelp','@play'].includes(f.id))));await page.locator('.gbu-feature[data-feature=hub_custom]').click();assert((await page.locator('.gbu-feature').count())>0);await page.locator('#view-mini-hub .gy-mini-title').click();assert(!await page.locator('#mobileDrawer').evaluate(e=>e.classList.contains('open')));await page.evaluate(()=>closeDrawer());
 assert.deepEqual(errors,[]);console.log('PASS: bilingual rendering, fields, plain Chinese, group/swipes, real nonstream+stream+regenerate with stub model, TTS original only, 80% width; old global bar removed and page headers retained; refresh in settings; feature settings back to mini; unified guide and support tabs.');
}finally{await browser.close()}
