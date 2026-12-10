/* One live home for appearance and decoration; original assets and actions stay intact. */
(function(){
 'use strict';
 const groups={appearance:{title:'角色形象',tabs:[['model','3D 小人'],['sprite','角色立绘'],['desktop','桌面上的 TA'],['voice','小人的声音']]},dress:{title:'装扮商城',tabs:[['shop','商城'],['theme','皮肤主题'],['bubble','聊天气泡'],['intro','开场动画合集'],['avatar','情侣头像']]}};
 const aliases={gyx3dVoice:['appearance','voice'],gyx3d:['appearance','model'],charSprite:['appearance','sprite'],gyxPet:['appearance','desktop'],gyxShop:['dress','shop'],gySkinBox:['dress','theme'],gyxDayNight:['dress','theme'],gyxMoodSkin:['dress','theme'],gyxBubble:['dress','bubble'],intro:['dress','intro'],gyxIntro:['dress','intro'],gyxAvatar:['dress','avatar']};
 const panels={gyx3dVoOv:'gyx3dVoiceOpen',gyx3dOv:'gyx3dOpen',gyxPetOv:'gyxPetOpen',gyxShopOv:'gyxShopOpen',gyxDnOv:'gyxDayNightOpen',gyxMsOv:'gyxMoodSkinOpen',gyxBwOv:'gyxBubbleOpen',gyxInOv:'gyxIntroOpen',gyxAvOv:'gyxAvatarOpen'};
 const routes={gyx3dVoiceOpen:aliases.gyx3dVoice,gyx3dOpen:aliases.gyx3d,gySpriteOpen:aliases.charSprite,gyxPetOpen:aliases.gyxPet,gyxShopOpen:aliases.gyxShop,gySkinQuick:aliases.gySkinBox,gyxDayNightOpen:aliases.gyxDayNight,gyxMoodSkinOpen:aliases.gyxMoodSkin,gyxBubbleOpen:aliases.gyxBubble,gyxIntroOpen:aliases.gyxIntro,gyxAvatarOpen:aliases.gyxAvatar};
 const originals={},$=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const arrow='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m12 5-7 7 7 7M5 12h15"/></svg>';
 const play='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m9 5 10 7-10 7Z"/></svg>';
 let group='',tab='',role='',busy=0,stage=null;
 window.gyCustomizationAlias=id=>aliases[id]||null;
 function clean(root){
  if(!root)return;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;
  while((n=walker.nextNode())){if(n.parentElement.closest('script,style,textarea,option,.chat-bubble'))continue;const value=n.textContent.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'');if(value!==n.textContent)n.textContent=value;}
  root.querySelectorAll('.in-it > b').forEach(b=>{b.innerHTML=play;b.setAttribute('role','button');b.tabIndex=0;b.setAttribute('aria-label','预览'+b.parentElement.querySelector('span').textContent);b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();b.click();}};});
 }
 function dispose(){if(stage){stage.dispose();stage=null;}}
 function ensure(g,t){
  let root=$('gyCustomizationManager');if(root&&group===g&&tab===t)return root;
  dispose();if(!root){root=document.createElement('div');root.id='gyCustomizationManager';root.className='gy-blue-panel gcu-page';root.dataset.gyNopage='1';document.body.append(root);}
  group=g;tab=t;const def=groups[g],cs=window.GYX?.chars?.()||[];if(!cs.some(c=>String(c.id)===role))role=String(window.GYX?.cur?.()?.id||cs[0]?.id||'');
  root.innerHTML='<div class="gyx-box"><header class="gyx-hd gcu-head"><button class="gcu-back gy-unified-back" data-gy-page-back="1" aria-label="返回" onclick="gyCustomizationBack()">'+arrow+'</button><strong>'+def.title+'</strong>'+(g==='appearance'?'<select aria-label="选择角色" onchange="gyCustomizationRole(this.value)">'+cs.map(c=>'<option value="'+esc(c.id)+'" '+(String(c.id)===role?'selected':'')+'>'+esc(c.remark||c.name)+'</option>').join('')+'</select>':'')+'</header><nav class="gcu-tabs" aria-label="'+def.title+'分区">'+def.tabs.map(([k,n])=>'<button aria-selected="'+(t===k)+'" onclick="gyOpenCustomization(\''+g+'\',\''+k+'\')">'+n+'</button>').join('')+'</nav><main id="gcuContent" class="gcu-content"></main></div>';
  return root;
 }
 window.gyCustomizationBack=()=>{dispose();const root=$('gyCustomizationManager');if(root)window.gyReturnFeatureFrom?.(root)||root.remove();};
 window.gyCustomizationRole=v=>{role=v;const g=group,t=tab;tab='';return window.gyOpenCustomization(g,t);};
 function section(title,id){const s=document.createElement('section');s.className='gcu-section';if(title)s.innerHTML='<h2>'+esc(title)+'</h2>';const host=document.createElement('div');host.id=id;s.append(host);$('gcuContent').append(s);return host;}
 function capture(id,title,html,cls){
  if(id==='gyx3dVoOv'&&$('gyCustomizationManager')?.__voiceMount)return $('gyCustomizationManager').__voiceMount(id,html,cls);
  const route=routes[panels[id]];if(!route)return null;
  ensure(...route);const content=$('gcuContent');let old=$(id),host=old?.parentElement;
  if(!host||!content.contains(host)){host=section(route[1]==='theme'?title.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'').trim():'','gcuHost'+id);}old?.remove();
  const node=document.createElement('div');node.id=id;node.className='gcu-native '+(cls||'');node.dataset.gyNopage='1';node.innerHTML='<div class="gyx-box"><div class="gyx-bd">'+html+'</div></div>';host.append(node);clean(node);return node;
 }
 function adopt(id){const node=$(id),content=$('gcuContent');if(!node||!content||content.contains(node))return;node.className='gcu-native gcu-adopted';node.dataset.gyNopage='1';node.style.cssText='display:block';node.querySelectorAll('.gysp-hd,h2,button[onclick="gySkinCloseQuick()"] > *').forEach(el=>{if(el.classList.contains('gysp-hd')||el.tagName==='H2')el.style.display='none';});section('',id+'Host').append(node);clean(node);
  if(id==='gySkinModal'){const box=node.firstElementChild;box.querySelectorAll('button[onclick="gySkinCloseQuick()"],.gysk-list + div').forEach(e=>e.remove());const label=document.createElement('label');label.className='gyx-btn lite';label.innerHTML='导入 CSS 皮肤<input type="file" accept=".css,text/css" style="display:none" onchange="gySkinPickFile(this)">';box.append(label);}
 }
 window.gyAppearanceVoiceNative=who=>run('gyx3dVoiceOpen',[who]);
 async function run(key,args=[]){if(!originals[key])throw new Error('功能正在加载，请稍后重试');busy++;try{const r=await originals[key](...args);if(key==='gySpriteOpen')adopt('gySpriteOv');if(key==='gySkinQuick')adopt('gySkinModal');return r;}finally{busy--;}}
 window.gyOpenCustomization=async function(g='dress',t){if(g==='appearance'&&window.gyAppearanceOpen&&!window.__gyAppearanceAdvanced)return gyAppearanceOpen(t||'model');if(g==='dress'&&window.gyDressOpen)return gyDressOpen(t||'theme');install();t=t||groups[g].tabs[0][0];if(!groups[g]?.tabs.some(x=>x[0]===t))return;
  ensure(g,t);const content=$('gcuContent');content.innerHTML='';
  try{if(g==='appearance'){
   if(t==='model'){await run('gyx3dOpen',['mine']);await modelPreview();}
   if(t==='sprite')await run('gySpriteOpen',[role]);
   if(t==='desktop')await run('gyxPetOpen');
  }else{
   if(t==='shop')await run('gyxShopOpen');
   if(t==='bubble')await run('gyxBubbleOpen');
   if(t==='intro')await run('gyxIntroOpen');
   if(t==='avatar')await run('gyxAvatarOpen',[role]);
   if(t==='theme'){await run('gySkinQuick');await run('gyxDayNightOpen');await run('gyxMoodSkinOpen');}
  }}catch(e){const p=document.createElement('p');p.className='gcu-hint';p.textContent=e.message;content.append(p);}
 };
 async function modelPreview(){
  const content=$('gcuContent');if(!content||group!=='appearance'||tab!=='model')return;
  const pane=document.createElement('section');pane.className='gcu-model';pane.innerHTML='<canvas id="gcuModelCanvas" aria-label="3D 小人，可拖动查看上下左右"></canvas><p class="gcu-hint">拖动查看上下左右 · 滚轮缩放</p><button class="gyx-btn" onclick="gyContourEdit()">捏一个低模小人</button>';content.prepend(pane);
  await window.gyx3dLib();if(!pane.isConnected)return;const G=window.GY3D,av=await window.gyx3dAvFor(window.GYX.char(role));if(!pane.isConnected){av?.dispose();return;}const cv=$('gcuModelCanvas');dispose();stage=new G.Stage(cv,{drag:false,fit:1.23,shadow:false,snap:true});stage.r.setPixelRatio(Math.min(1.5,devicePixelRatio||1));stage.set(av);const s=stage,frame=s.frame.bind(s);s.frame=()=>{if(cv.isConnected&&cv.clientWidth>0&&cv.clientHeight>0)frame();};s.spin=-.2;let drag;
  cv.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,spin:s.spin,tilt:s.tilt};cv.setPointerCapture(e.pointerId);};cv.onpointermove=e=>{if(drag){s.spin=drag.spin+(e.clientX-drag.x)*.012;s.tilt=Math.max(-1.35,Math.min(1.35,drag.tilt+(e.clientY-drag.y)*.008));}};cv.onpointerup=cv.onpointercancel=()=>drag=null;cv.onwheel=e=>{e.preventDefault();s.zoom=Math.max(.7,Math.min(1.7,s.zoom*(e.deltaY>0?.92:1.08)));};
 }
 window.gyContourEdit=function(){
  $('gcuEditor')?.remove();const dialog=document.createElement('dialog');dialog.id='gcuEditor';dialog.className='gcu-editor';dialog.innerHTML='<form method="dialog"><header><strong>捏一个低模小人</strong><button aria-label="关闭">×</button></header><label>名称<input name="name" value="我的低模小人" required></label><label>发型<select name="style"><option value="short">短发</option><option value="bob">齐肩发</option><option value="twin">双马尾</option></select></label><label>表情<select name="face"><option value="closed">闭眼微笑</option><option value="normal">平静</option><option value="happy">开心</option></select></label><label>发色<input name="hair" type="color" value="#359c9c"></label><label>衣服<input name="outfit" type="color" value="#ead7a5"></label><label>头部比例<input name="head" type="range" min="80" max="120" value="100"></label><label>身体比例<input name="body" type="range" min="80" max="120" value="100"></label><button type="button" class="gyx-btn" id="gcuSaveModel">保存并使用</button></form>';document.body.append(dialog);dialog.showModal();$('gcuSaveModel').onclick=async()=>{const form=dialog.querySelector('form'),v=Object.fromEntries(new FormData(form)),D=window.gyx3dData(),id='contour_'+Date.now().toString(36);D.models[id]={name:v.name||'低模小人',kind:'blueContour',at:Date.now(),options:{hair:v.hair,outfit:v.outfit,style:v.style,face:v.face,head:+v.head,body:+v.body}};if(role)D.who[role]=id;else D.me=id;await window.GYX.store('3d').set('cfg',D);window.gyxPetRefresh?.();dialog.close();dialog.remove();await window.gyOpenCustomization('appearance','model');};
 };
 function prune(){if(typeof GY_MINI_FEATURES!=='undefined')for(let i=GY_MINI_FEATURES.length-1;i>=0;i--)if(aliases[GY_MINI_FEATURES[i].id])GY_MINI_FEATURES.splice(i,1);}
 function install(){
  if(!window.GYX)return;
  const panel=window.GYX.panel;if(!panel.__gcu){const wrapped=function(id,title,html,cls){if(panels[id])return capture(id,title,html,cls);return panel.apply(this,arguments);};Object.assign(wrapped,panel);wrapped.__gcu=1;window.GYX.panel=wrapped;}
  for(const [key,route] of Object.entries(routes)){const fn=window[key];if(typeof fn!=='function'||fn.__gcu)continue;originals[key]=fn;const wrapped=async function(...args){if(route[0]==='appearance'&&window.gyAppearanceOpen&&!window.__gyAppearanceAdvanced&&!(key==='gyx3dOpen'&&args[0]&&args[0]!=='mine'))return gyAppearanceOpen(route[1],['gySpriteOpen','gyx3dVoiceOpen'].includes(key)?args[0]:null);if(route[0]==='dress'&&window.gyDressOpen)return gyDressOpen(route[1],key==='gyxAvatarOpen'?{role:args[0]}:{});if(key==='gySpriteOpen'&&args[0])role=String(args[0]);ensure(...route);const result=await run(key,args);if(key==='gyx3dOpen'&&group==='appearance'&&tab==='model'){$('gcuContent')?.querySelector('.gcu-model')?.remove();await modelPreview();}return result;};Object.assign(wrapped,fn);wrapped.__gcu=1;window[key]=wrapped;}
  if(window.gyMoodOpen&&!window.gyMoodOpen.__gcu){const f=window.gyMoodOpen;const w=function(t){return t==='intro'?window.gyOpenCustomization('dress','intro'):f.apply(this,arguments);};Object.assign(w,f);w.__gcu=1;window.gyMoodOpen=w;}
  prune();if(typeof registerMiniFeature==='function'){registerMiniFeature({id:'gyAppearanceUnified',title:'角色形象',icon:'',desc:'3D 小人、角色立绘、桌面上的 TA 与声音',onOpen:()=>window.gyOpenCustomization('appearance')});registerMiniFeature({id:'gyDressUnified',title:'装扮商城',icon:'',desc:'皮肤、气泡、开场动画合集与情侣头像',onOpen:()=>window.gyOpenCustomization('dress')});}
 }
 new MutationObserver(()=>{if(stage&&!$('gcuModelCanvas'))dispose();if($('gyCustomizationManager')){if(tab==='sprite')adopt('gySpriteOv');if(tab==='theme')adopt('gySkinModal');}}).observe(document.body,{childList:true,subtree:true});
 install();window.addEventListener('gy-play-ready',install);window.addEventListener('load',install);
})();
