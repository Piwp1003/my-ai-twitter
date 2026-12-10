import {chromium} from 'playwright';
import {launchBrowser,fileUrl} from './_launch.mjs';
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const b=await launchBrowser(chromium),report={date:'2026-12-06',routes:[],errors:[]};
try {
 const p=await b.newPage({viewport:{width:1440,height:1000}});
 p.on('pageerror',e=>report.errors.push(e.stack));p.on('dialog',d=>d.dismiss());
 await p.route(/^https?:/,r=>r.abort());
 await p.addInitScript(()=>localStorage.setItem('gyPlayOn','1'));
 await p.goto(fileUrl(path.resolve('index.html')));
 await p.waitForFunction(()=>window.__gyPlayReady&&window.GYSocialPages&&window.gyCognitionOpen);
 await p.evaluate(()=>{setAutoFeature('helpPop',false,true);GYX.set('gyxBrief',false);document.getElementById('gyxBrOv')?.remove();myCharacters=[{id:'entry-a',name:'入口测试',persona:'温和',avatarEmoji:'入',worldbooks:[]},{id:'entry-b',name:'第二角色',persona:'开朗',worldbooks:[]}];currentChatSessionId='entry-a';globalChats={'entry-a':[]};GYX.ask=async()=>null;GYX.reach=async()=>true;GYX.say=()=>{};GYX.notify=()=>{};updateCharSelects()});
 const audit=()=>p.evaluate(()=>{
  const roots=[document];for(const e of document.querySelectorAll('*'))if(e.shadowRoot)roots.push(e.shadowRoot);
  const ignore=new Set(['if','for','while','switch','catch','function','return','typeof','void','delete','new','parseInt','parseFloat','isNaN','Number','String','Boolean','Object','Array','Date','setTimeout','clearTimeout','alert','confirm','prompt','encodeURIComponent','decodeURIComponent','JSON.stringify','Math.max','Math.min','Math.round']);
  const missing=[],names=new Set();let handlers=0;
  for(const root of roots)for(const el of root.querySelectorAll('[onclick],[onchange],[oninput],[onsubmit]')){
   if(!el.getClientRects().length||getComputedStyle(el).visibility==='hidden')continue;
   for(const attr of ['onclick','onchange','oninput','onsubmit']){
    const code=el.getAttribute(attr);if(!code)continue;handlers++;
    const clean=code.replace(/(['"`])(?:\\.|(?!\1)[^\\])*?\1/g,'');
    for(const m of clean.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*\(/g)){
     const name=m[1];if(ignore.has(name)||/^(this|event|e|el|b|x|r|n|c|d|s|t|v|f|node|btn)\./.test(name))continue;
     names.add(name);let type;try{type=Function('return typeof '+name)()}catch{type='undefined'}
     if(type==='undefined')missing.push({name,id:el.id,text:el.textContent.trim().slice(0,50),code});
    }
   }
  }
  return {handlers,names:[...names],missing,loading:[...document.querySelectorAll('#gySpaceLoading,.gch-empty')].filter(e=>e.getClientRects().length).map(e=>e.textContent)};
 });
 const run=async(label,fn,arg)=>{try{await p.evaluate(fn,arg);await p.waitForTimeout(70);report.routes.push({label,...await audit()})}catch(e){report.routes.push({label,error:e.message})}};
 const groups=await p.evaluate(()=>Object.entries(gyLifeSpaceGroups).flatMap(([g,d])=>d.features.map(f=>[g,f[0]])));
 for(const pair of groups)await run('space:'+pair.join('/'),async([g,id])=>{switchMainView('miniHub');if(id==='phone')setAutoFeature('phoneOn',true,true);await gyLifeSpaceOpen(g,id,'entry-a')},pair);
 for(const k of ['prompts','notes','roll','time','fair'])await run('cognition:'+k,k=>{switchMainView('miniHub');gyCognitionOpen(k)},k);
 for(const k of ['letters','usage','now','npc','web','stories','forum'])await run('confirmed:'+k,k=>{switchMainView('miniHub');GYConfirmed.open(k)},k);
 const catalog=await p.evaluate(()=>GY_BLUE_UI.collect().map(f=>({id:f.id,title:f.title})));
 for(const f of catalog.filter(f=>!/^gys|^gyComm$|^mcp$/.test(f.id)))await run('catalog:'+f.id,async id=>{switchMainView('miniHub');await gyHubOpenItem(id)},f.id);
 for(const k of Object.keys(await p.evaluate(()=>gyHubAddonDefinitions)))await run('addon:'+k,async k=>{switchMainView('miniHub');await gyHubAddonOpen(k,'entry-a')},k);
 for(const k of ['gallery','emoticon','gyxDuo'])await run('image:'+k,async k=>{switchMainView('miniHub');await gyImageHubOpen(k,'entry-a')},k);
 for(const k of ['main','image','voice','vector','call'])await run('api:'+k,async k=>{await gyOpenApiSettings(k,'entry-a')},k);
 for(const [key,tabs] of Object.entries({period:['日历','历史记录','提醒与共享'],dual:['两层好感','变化记录','判断设置'],doing:['正在发生','已发生','互动设置'],scoop:['快讯广场','参与评论','发布设置'],mystic:['抽一份答案','我的收藏'],traces:['全部','思维链收纳盒','TA 的草稿箱','让 TA 重说','你打了又删','收纳设置'],call:['画面与铃声','拒接与查岗','语音留言','通话小结'],care:['今天的我','照顾记录','照顾设置']}))for(const tab of tabs)await run('interaction:'+key+'/'+tab,async([key,tab])=>{switchMainView('miniHub');await gyInteractionOpen(key,tab,'entry-a')},[key,tab]);
 for(const id of await p.evaluate(()=>gyGameHallGames.map(g=>g[0])))await run('game:'+id,async id=>{switchMainView('miniHub');await gyUnifiedGameHallOpen(id)},id);
 for(const id of await p.evaluate(()=>GY_BLUE_UI_MANIFEST.settings.map(x=>x.slice('setPanel-'.length))))await run('settings:'+id,id=>{switchMainView('settings');openSettingsPanel(id)},id);
 for(const key of ['features','auto','alive','recap','ai'])await run('control:'+key,k=>gyOpenControlCenter(k),key);
 for(const key of ['morning','wake','sleep','night'])await run('morning:'+key,k=>{switchMainView('miniHub');gyMorningOpen(k)},key);
 for(const key of ['today','move','date','weather','place'])await run('map:'+key,k=>{gymapOpenTab(k)},key);
 report.version=await p.evaluate(()=>GY_VERSION);
 fs.writeFileSync('文档/其他改版页面-入口深查.json',JSON.stringify(report,null,2));
 const issues=report.routes.filter(r=>r.error||r.missing?.length||r.loading?.length);
 console.log(JSON.stringify({routes:report.routes.length,issues,errors:report.errors},null,2));assert.deepEqual(issues,[]);assert.deepEqual(report.errors,[]);
}finally{await b.close()}
