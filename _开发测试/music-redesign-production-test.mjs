import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
const b=await launchBrowser(chromium,{headless:true});
const p=await b.newPage({viewport:{width:1440,height:1000}});p.setDefaultTimeout(10000);
const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log('PAGEERROR',e.message)});p.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,240))});
const root=p.locator('#gys_music'),shot=async n=>p.screenshot({path:'文档/网易云新版-正式'+n+'.png'});
try{
 await p.route(/^https?:/,r=>r.abort());await p.addInitScript(()=>localStorage.setItem('gyPlayOn','1'));
 await p.goto(fileUrl(path.resolve('index.html')));await p.waitForFunction(()=>window.__gyPlayReady&&window.gysMusicOpenBox&&window.gymManagerHtml);await p.evaluate(()=>GYS.ready());await p.waitForTimeout(650);
 await p.evaluate(()=>{GYX.set('gyxBrief',false);setAutoFeature('helpPop',false,true);GYX.ask=async()=>null;currentUser.name='林';myCharacters=[{id:'mu-a',name:'桐沢宿弥',persona:'喜欢安静的歌',avatarEmoji:'桐'}];GYS.prof('music','me').gen=1;GYS.prof('music','c:mu-a').gen=1;const D=gysMusicState();D.daily={day:GYX.day(),ids:['mu-one','mu-two']};D.songs={'mu-one':{id:'mu-one',t:'晚风来信',a:'林间电台',al:'普通的一天',bid:'',ta:'',cmts:[{id:'mc-one',by:'c:mu-a',text:'这首歌适合傍晚。',at:Date.now(),likeN:2,likes:[],kids:[]}],cmtGen:Date.now(),cmtN:1,likeN:8},'mu-two':{id:'mu-two',t:'沿海慢行',a:'空想车站',al:'蓝色时刻',bid:'',cmts:[],cmtGen:Date.now(),cmtN:0,likeN:2}};D.lists=[{id:'ml-one',by:'me',name:'把日落装进耳机',desc:'慢一点',ids:['mu-one','mu-two'],at:Date.now()}];D.likes.me=['mu-one'];D.hist=[{id:'mu-one',at:Date.now()}];D.posts=[{id:'mp-one',by:'c:mu-a',sid:'mu-one',text:'今天回家的路上在听。',at:Date.now(),likes:[],cmts:[]}];gysMusicOpen('home');});
 assert.equal(await root.evaluate(e=>getComputedStyle(e).display),'grid');await shot('首页桌面');
 await root.getByRole('button',{name:'打开音乐盒',exact:true}).first().click();assert(await root.locator('#gymEmbedded').isVisible());
 await root.getByRole('button',{name:'播放器外观',exact:true}).click();assert(await root.locator('.gym-native-content').count());
 await root.locator('[data-gym-mode="float"]').click();assert.equal(await p.locator('#gymRoot').evaluate(e=>getComputedStyle(e).display),'block');
 assert.match(await root.locator('.gym-native-tabs .active').innerText(),/播放器外观/);
 await shot('音乐盒桌面');
 await root.locator('[data-gym-mode="hidden"]').click();assert(await p.locator('#gymRestoreChip').isVisible());await p.locator('#gymRestoreChip').click();
 await p.evaluate(()=>{gymHide();gymWxCollapse();gymTogglePlayer()});assert.equal(await p.locator('#gymRoot').evaluate(e=>getComputedStyle(e).display),'block');
 await root.locator('[data-gym-mode="inline"]').click();assert.equal(await p.locator('#gymRoot').evaluate(e=>getComputedStyle(e).display),'none');assert(await root.locator('.dock').isVisible());
 await root.getByRole('button',{name:'曲库 / 添加',exact:true}).click();
 const rate=8000,buf=Buffer.alloc(44+rate*120*2);buf.write('RIFF');buf.writeUInt32LE(buf.length-8,4);buf.write('WAVEfmt ',8);buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(1,22);buf.writeUInt32LE(rate,24);buf.writeUInt32LE(rate*2,28);buf.writeUInt16LE(2,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(buf.length-44,40);
 const chooser=p.waitForEvent('filechooser');await root.getByRole('button',{name:/选择音频文件/}).click();await (await chooser).setFiles({name:'本地试听.wav',mimeType:'audio/wav',buffer:buf});await p.waitForFunction(()=>gymState().tracks.length>0);await p.waitForTimeout(400);
 const tid=await p.evaluate(()=>gymState().tracks[0].id);
 await p.evaluate(tid=>{const t=gymState().tracks[0];t.lrc='[00:00.00]第一句试听歌词\n[00:10.00]第二句试听歌词';gymPlayTrackId(tid)},tid);
 await p.waitForFunction(()=>gymNowInfo()?.playing&&gymNowInfo().d>100);
 await p.evaluate(()=>{gymSetSkin('mini-round');gymSetDisplay('float')});const floatBounds=await p.locator('#gymRoot').boundingBox();console.log('FLOAT',floatBounds,await p.locator('#gymBox').boundingBox());assert(floatBounds.width>=300&&floatBounds.width<=350);await shot('悬浮播放');
 for(const mode of ['float','hidden','inline','float','hidden','inline']){await p.evaluate(mode=>gymSetDisplay(mode),mode);assert.equal(await p.evaluate(()=>gymNowInfo().playing),true);assert.equal(await p.evaluate(()=>gymNowInfo().id),tid);}
 await p.evaluate(()=>gysMu.openPlayer());assert(await root.locator('.mu-native-player').isVisible());assert.equal(await root.locator('[data-lyric-time]').count(),2);await shot('播放桌面');
 await root.locator('[data-mu-progress]').fill('15');await p.waitForTimeout(200);assert(await p.evaluate(()=>gymNowInfo().t>=14));
 await root.getByRole('button',{name:'切换悬浮窗',exact:true}).click();assert.equal(await p.evaluate(()=>gymNowInfo().playing),true);assert.equal(await p.locator('#gymRoot').evaluate(e=>getComputedStyle(e).display),'block');
 await p.evaluate(()=>gysMu.openPlayer());await root.getByRole('button',{name:'返回音乐页面',exact:true}).click();assert.equal(await p.locator('#gymRoot').evaluate(e=>getComputedStyle(e).display),'block');
 await p.evaluate(()=>{gymHide();GYS.close('music')});assert(await p.locator('#gymRestoreChip').isVisible());await p.locator('#gymRestoreChip').click();assert.equal(await p.evaluate(()=>gymDisplay()),'float');
 await p.evaluate(()=>{gysMusicOpen('me');gymSetDisplay('inline')});assert(await root.getByRole('button',{name:'在线音乐 / 账号登录',exact:true}).isVisible());
 await p.evaluate(()=>gysMu.cmts('mu-one'));await root.locator('#muCin').fill('测试评论已保存');await root.locator('.mu-cin span').click();await p.waitForFunction(()=>gysMusicState().songs['mu-one'].cmts.some(c=>c.text==='测试评论已保存'));
 await p.evaluate(()=>gysMu.like('mu-two'));await p.evaluate(()=>gysMu.list('ml-one'));assert.match(await root.locator('.gys-body').innerText(),/沿海慢行/);
 await p.evaluate(()=>{gymToggle();gysMusicOpenBox('lib')});await root.locator('.gym-tr .gym-mini-b').filter({hasText:'编辑'}).first().click();await root.locator('#gymEditTitle').fill('本地试听改名');
 for(const mode of ['float','hidden','inline']){await p.evaluate(mode=>gymSetDisplay(mode),mode);assert.equal(await root.locator('#gymEditTitle').inputValue(),'本地试听改名');}
 await root.getByRole('button',{name:'保存',exact:true}).click();
 await p.waitForFunction(()=>gymState().tracks[0].title==='本地试听改名');
 await p.waitForFunction(()=>Object.values(gysMusicState().songs).some(s=>s.bid===gymState().tracks[0].id&&s.t==='本地试听改名'));
 for(const width of [390,320]){await p.setViewportSize({width,height:844});await p.evaluate(()=>gysMusicOpen('home'));assert(await root.evaluate(e=>e.scrollWidth<=e.clientWidth+1));if(width===390)await shot('首页手机');await p.evaluate(()=>gysMusicOpenBox('skin'));assert(await root.evaluate(e=>e.scrollWidth<=e.clientWidth+1));if(width===390)await shot('音乐盒手机');await p.evaluate(()=>{gymSetDisplay('float');gymResetPosition()});let r=await p.locator('#gymRoot').boundingBox();assert(r.x>=0&&r.x+r.width<=width+1);await p.evaluate(()=>gysMu.openPlayer());assert(await root.evaluate(e=>e.scrollWidth<=e.clientWidth+1));if(width===390)await shot('播放手机');}
 const names=[...new Set([...fs.readFileSync('插件/软件/源码/70-网易云.js','utf8').matchAll(/gysMu\.(\w+)/g)].map(m=>m[1]))];assert.deepEqual(await p.evaluate(ns=>ns.filter(n=>typeof gysMu[n]!=='function'),names),[]);
 const record=await root.locator('.record').boundingBox(),controls=await root.locator('.record-side>.play-controls').boundingBox();assert(record.y>140&&record.y+record.height<560);assert(controls.y>620);
 await p.evaluate(()=>{GYS.close('music');gymSetDisplay('hidden');gyOpenFeaturePage('music')});assert(await root.locator('#gymEmbedded').isVisible());assert.equal(await p.evaluate(()=>gymDisplay()),'hidden');assert.equal(await p.locator('#gymMgr').evaluate(e=>e.classList.contains('gy-as-page')),false);
 await p.waitForTimeout(600);await p.reload();await p.waitForFunction(()=>window.__gyPlayReady&&window.gysMusicOpenBox&&window.gymManagerHtml);await p.evaluate(()=>GYS.ready());await p.waitForTimeout(650);
 assert.equal(await p.evaluate(()=>gymState().tracks[0].title),'本地试听改名');assert(await p.evaluate(()=>gysMusicState().songs['mu-one'].cmts.some(c=>c.text==='测试评论已保存')));assert(await p.evaluate(()=>gysMusicState().likes.me.includes('mu-two')));
 assert.deepEqual(errors,[]);fs.writeFileSync('文档/网易云新版-正式接入验收.json',JSON.stringify({version:385,passed:true,date:'2026-12-09',nativeStores:true,realAudio:true,displayModesKeepPlayback:true,hiddenRecovery:true,musicBoxEntrances:true,originalHandlers:true,commentsAndLikesPersist:true,libraryEditPersists:true,lyricsSeek:true,widths:[1440,390,320],errors},null,2));console.log('PASS native music redesign');
}catch(e){console.log('LAYOUT',await p.evaluate(()=>{const r=document.getElementById('gys_music');return {width:r.clientWidth,scroll:r.scrollWidth,children:[...r.children].map(e=>({tag:e.tagName,cls:e.className,display:getComputedStyle(e).display,width:e.getBoundingClientRect().width})),overflow:[...r.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&getComputedStyle(e).position!=='fixed').slice(0,18).map(e=>({cls:e.className,w:e.getBoundingClientRect().width,right:e.getBoundingClientRect().right,grid:getComputedStyle(e).gridTemplateColumns}))}}));await p.screenshot({path:'文档/网易云新版-检查现场.png'});console.error(e);throw e}finally{await b.close()}
