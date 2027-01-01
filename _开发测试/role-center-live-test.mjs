import{chromium}from'playwright';import{launchBrowser,fileUrl}from'./_launch.mjs';import path from'node:path';import fs from'node:fs';import assert from'node:assert/strict';
const b=await launchBrowser(chromium),errors=[],checks=[];const picture='data:image/png;base64,'+fs.readFileSync('文档/角色展示素材/实验角色卡.png').toString('base64');
try{const p=await b.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});p.on('pageerror',e=>errors.push(e.message));await p.route(/^https?:/,async r=>{if(r.request().url().includes('social.mock')){await new Promise(ok=>setTimeout(ok,12000));try{await r.fulfill({status:200,contentType:'application/json',body:'{"choices":[{"message":{"content":"回复"}}]}'})}catch{}return}await r.abort()});await p.addInitScript(()=>localStorage.setItem('gyPlayOn','1'));await p.goto(fileUrl(path.resolve('index.html')));await p.waitForFunction(()=>window.__gyPlayReady&&window.GYSocialPages);
await p.evaluate(img=>{setAutoFeature('helpPop',false,true);GYX.set('gyxBrief',false);currentUser.name='个人验收';currentUser.avatarImg=img;currentUser.bgImg=img;myCharacters.push({id:'social-a',name:'社交验收A',handle:'@social_a',persona:'这是一个认真生活的普通人。',bio:'原签名',avatarImg:img,avatarEmoji:'验',bgImg:img,isFollowing:true,lifeState:{activity:'正在读书'},worldbooks:[],group:'校园',gyPresentation:{ratio:'4 / 3',position:'28%',unknownRetained:'keep-me'},customUnknownField:{a:9}});myCharacters.push({id:'social-b',name:'社交验收B',handle:'@social_b',persona:'另一个普通人',avatarEmoji:'乙',worldbooks:[]});currentChatSessionId='social-a';globalPosts.push({id:'social-p',char:myCharacters.at(-2),text:'原帖正文 #验收',timestamp:Date.now(),stats:{comments:1,likes:2,retweets:3,views:4},replies:[{id:'social-r',char:currentUser,text:'原评论',timestamp:Date.now(),likes:0}]},{id:'social-q',char:currentUser,text:'原引用',quotedPostId:'social-p',timestamp:Date.now(),stats:{comments:0,likes:0,retweets:1,views:1},replies:[]});saveAllData();switchMainView('characterCenter')},picture);
p.setDefaultTimeout(4000);
await p.evaluate(()=>{const c=myCharacters[0];c.anniversaries=[{event:'初见',date:'2025-01-02'}];memoryEntries[c.id]=[{title:'约定',content:'周末读书'}];globalChats[c.id]=[{timestamp:Date.now(),sender:'me'}];charRelationships.push({fromId:c.id,toId:'social-b',label:'朋友'});});
for(const width of [1440,390,320]){
 await p.setViewportSize({width,height:880});await p.waitForTimeout(280);
 await p.screenshot({path:'_tmp/rc-wall'+width+'.png'});
 await p.locator('[data-social=archive]').first().click();
 await p.screenshot({path:'_tmp/rc-info'+width+'.png'});
 assert.equal(await p.locator('.rc-tabs button').count(),4);
 assert.match(await p.locator('.rc-data').innerText(),/朋友/);
 for(let i=0;i<4;i++){
 await p.click('[data-rc="'+i+'"]');
 assert(await p.locator('#gyRoleDetail').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
 if(i===2)assert.match(await p.locator('.rc-data').innerText(),/周末读书/);
 }
 await p.click('[data-social=roster]');
}
await p.locator('.rc-star').first().click();await p.click('#socialStars');assert.equal(await p.locator('.social-character').count(),1);
await p.click('[data-social=archive]');await p.click('[data-rc="1"]');await p.click('[data-social=edit]');assert(await p.locator('#characterFormView').isVisible());await p.click('#gyPublicProfile summary');await p.fill('#charBio','修改签名');await p.click('#saveCharBtn');await p.waitForSelector('#gyRoleDetail:visible');assert.match(await p.locator('.rc-cover').innerText(),/修改签名/);assert.deepEqual(await p.evaluate(()=>[myCharacters[0].customUnknownField.a,myCharacters[0].anniversaries[0].event,memoryEntries['social-a'][0].content,myCharacters[0].gyPresentation.starred]),[9,'初见','周末读书',true]);await p.click('[data-rc="3"]');await p.click('[data-social=configure]');assert(await p.isVisible('#charActMode'));assert(await p.isVisible('#collapse-char-knowledge'));await p.evaluate(()=>showRoleList());await p.click('[data-rc="2"]');await p.click('[data-social=memory]');assert.equal(await p.evaluate(()=>currentMemoryHubTargetId),'social-a');
assert.equal(await p.evaluate(()=>myCharacters[0].gyPresentation.unknownRetained),'keep-me');assert.deepEqual(errors,[]);console.log('PASS')
}finally{await b.close()}