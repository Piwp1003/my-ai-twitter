import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await launchBrowser(chromium,{headless:true});
const p=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];p.on('pageerror',e=>errors.push(e.message));
const root=process.cwd(),doc=path.join(root,'文档');
const click=async(s)=>p.locator(s+':visible').first().click();
const action=async(a,extra='')=>click(`[data-action="${a}"]${extra}`);
const snap=async(name)=>p.screenshot({path:path.join(doc,name+'.png')});
try{
 await p.goto(fileUrl(path.join(doc,'网易云音乐新版预览.html')));
 await snap('网易云新版-桌面');
 await action('nav','[data-page="box"]');
 assert.equal(await p.locator('.mode-switch button').count(),3);
 await action('boxTab','[data-tab="together"]');await action('invite');
 await action('member','[data-id="ta"]');await click('#closeDialog');
 await p.evaluate(()=>{state.position=87;state.playing=false;render()});
 const before=await p.evaluate(()=>({song:state.current,pos:state.position,listeners:[...state.listeners]}));
 for(let i=0;i<3;i++){
  await action('display','[data-mode="float"]');assert.equal(await p.locator('#floatingPlayer').count(),1);
  await action('display','[data-mode="hidden"]');assert.equal(await p.locator('#floatingPlayer').count(),0);
  await p.getByRole('button',{name:'恢复播放器',exact:true}).click();assert.equal(await p.locator('.dock').count(),1);
 }
 assert.deepEqual(await p.evaluate(()=>({song:state.current,pos:state.position,listeners:[...state.listeners]})),before);
 await action('boxTab','[data-tab="skin"]');
 for(const skin of ['mini','vinyl','card','capsule']){await action('skin',`[data-skin="${skin}"]`);await action('display','[data-mode="float"]');assert.equal(await p.locator('#floatingPlayer.'+skin).count(),1)}
 await action('skin','[data-skin="mini"]');await action('floatLyrics');
 await snap('网易云新版-音乐盒');
 await p.evaluate(()=>{state.floatPos={x:9999,y:9999};placeFloat()});
 let r=await p.locator('#floatingPlayer').boundingBox();assert(r.x+r.width<=1440&&r.y+r.height<=1000);
 await action('nav','[data-page="player"]');assert.equal(await p.locator('#floatingPlayer').count(),0);await snap('网易云新版-播放页');
 await action('back');assert.equal(await p.locator('#floatingPlayer').count(),1);
 await action('display','[data-mode="inline"]');await action('boxTab','[data-tab="library"]');
 const rate=8000,seconds=30,buf=Buffer.alloc(44+rate*seconds*2);buf.write('RIFF');buf.writeUInt32LE(buf.length-8,4);buf.write('WAVEfmt ',8);buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(1,22);buf.writeUInt32LE(rate,24);buf.writeUInt32LE(rate*2,28);buf.writeUInt16LE(2,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(buf.length-44,40);
 await p.locator('#audioFiles').setInputFiles({name:'本地试听.wav',mimeType:'audio/wav',buffer:buf});
 await p.locator('.track-title').filter({hasText:'本地试听'}).click();
 await p.waitForFunction(()=>audio.duration>20&&!audio.paused);
 await action('display','[data-mode="float"]');assert.equal(await p.evaluate(()=>audio.paused),false);
 await action('display','[data-mode="hidden"]');assert.equal(await p.evaluate(()=>audio.paused),false);
 await p.getByRole('button',{name:'恢复播放器',exact:true}).click();assert.equal(await p.evaluate(()=>audio.paused),false);
 await p.evaluate(()=>{audio.pause();state.playing=false;render()});
 await p.goto(fileUrl(path.join(doc,'网易云音乐新版预览.html')));
 for(const width of [390,320]){
  await p.setViewportSize({width,height:844});await action('nav','[data-page="home"]');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'root overflow '+width);
  if(width===390)await snap('网易云新版-手机首页');
  await action('nav','[data-page="box"]');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'box overflow '+width);
  await action('display','[data-mode="float"]');
  r=await p.locator('#floatingPlayer').boundingBox();assert(r.x>=0&&r.x+r.width<=width);
  if(width===390)await snap('网易云新版-手机音乐盒');
  await action('nav','[data-page="player"]');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'player overflow '+width);
  if(width===390)await snap('网易云新版-手机播放页');
  await action('back');await action('display','[data-mode="inline"]');
 }
 await p.setViewportSize({width:1440,height:1000});
 for(const page of ['home','box','me','fm','notes','together','comments','likes','history','charts','originals','radio','allLists']){
  await p.evaluate(page=>navigate(page),page);
  assert.deepEqual(await p.evaluate(()=>Array.from(document.querySelectorAll('[data-action]')).map(e=>e.dataset.action).filter(a=>typeof actions[a]!=='function')),[],page+' missing actions');
 }
 await p.evaluate(()=>navigate('comments'));
 await action('writeComment');await p.locator('#dialogBody textarea, #dialogBody input').fill('这首歌很适合傍晚。');
 await p.locator('#dialogBody button[type="submit"]').click();
 assert(await p.locator('.comment').filter({hasText:'这首歌很适合傍晚。'}).count()>0);
 await action('replyComment');await p.locator('#dialogBody textarea, #dialogBody input').fill('一起听。');await p.locator('#dialogBody button[type="submit"]').click();
 assert(await p.locator('.comment').filter({hasText:'一起听。'}).count()>0);
 const missing=await p.evaluate(()=>Array.from(document.querySelectorAll('[data-action]')).map(e=>e.dataset.action).filter(a=>typeof actions[a]!=='function'));
 assert.deepEqual(missing,[]);assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(doc,'网易云音乐新版预览-验收.json'),JSON.stringify({previewOnly:true,passed:true,checks:['桌面与390/320手机无横向溢出','音乐盒入口','三种显示反复切换与恢复','进度与一起听成员保留','四种悬浮皮肤','浮窗边界','完整播放页往返','导入WAV实际播放并跨显示切换不中断','当前页面按钮事件与运行错误'],errors},null,2));
 console.log('PASS music preview');
}finally{await browser.close()}
