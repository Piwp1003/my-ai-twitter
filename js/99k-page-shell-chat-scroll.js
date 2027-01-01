// Keep functional pages inside the app column and preserve a reader's chat position.
(function(){
 'use strict';
 const svg='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 5-7 7 7 7M5 12h15"/></svg>';
 const states=new WeakMap();
 window.gyChatEnterLatest=function(){const area=document.getElementById('chatMessagesArea');if(!area)return;const s=stateFor(area);s.sid=null;s.follow=true;s.userScrolling=false;s.clear();area.scrollTop=area.scrollHeight;};
 const featureSelector='.gy-blue-panel:not(.gyx-inhub),#gyInnerOv:not([data-gy-merged]),.gy-blue-native,.gy-world-map';
 const origins=new WeakMap(),shown=new WeakSet(),parameters=new Map();let openingOrigin=null;
 const visible=root=>root.isConnected&&root.getClientRects().length&&getComputedStyle(root).visibility!=='hidden';
 const embedded=root=>!!root.closest('.gsu-help-embedded,.gsu-embedded,.gy-space-native,[data-gy-merged],#gylDialog');
 const openRoots=()=>[...document.querySelectorAll(featureSelector)].filter(r=>!embedded(r)&&visible(r));
 const topRoot=roots=>roots.sort((a,b)=>(parseInt(getComputedStyle(a).zIndex)||0)-(parseInt(getComputedStyle(b).zIndex)||0)).at(-1);
 function source(exclude){return{route:viewHistory.at(-1)||'home',param:parameters.get(viewHistory.at(-1)),parent:topRoot(openRoots().filter(r=>r!==exclude)),history:viewHistory.slice(),sid:currentChatSessionId,mode:chatListViewMode,list:chatListShowingList,y:scrollY};}
 window.gyBeforeMainNavigation=function(route,param){parameters.set(route,param);if(route==='chat')window.gyChatEnterLatest();};
 function originLabel(root,origin){const label=origin.parent?.querySelector('.gbu-title-return,.gyp-title')?.textContent?.trim()||({home:'主页',chat:'聊天',miniHub:'小功能',settings:'设置',profile:'个人资料',novel:'故事',diary:'信件与日记'}[origin.route])||'上一页';const crumb=root.querySelector('.gyx-hd .gbu-crumb,.gyinr-hd .gbu-crumb');if(crumb&&crumb.textContent!==label)crumb.textContent=label;root.querySelectorAll('.gbu-title-return').forEach(b=>b.setAttribute('aria-label',b.textContent.trim()+'，返回'+label));}
 function remember(root,origin){if(!origins.has(root))origins.set(root,origin);shown.add(root);originLabel(root,origins.get(root));const parent=origin.parent;if(parent?.isConnected&&!root.contains(parent)&&!parent.contains(root)){const z=+getComputedStyle(parent).zIndex||0;if((+getComputedStyle(root).zIndex||0)<=z)root.style.setProperty('z-index',String(z+1),'important');}}
 function wrapOpen(owner,key){const fn=owner?.[key];if(typeof fn!=='function'||fn.__gySourceReturn)return;const wrapped=function(){const before=openRoots(),prior=new Map(before.map(r=>[r.id,r])),origin=openingOrigin||source(),previous=openingOrigin;let result;openingOrigin=origin;try{result=fn.apply(this,arguments)}finally{openingOrigin=previous;}for(const root of openRoots()){const old=prior.get(root.id);if(old&&old!==root)remember(root,origins.get(old)||origin);else if(!before.includes(root))remember(root,origin);}return result;};Object.assign(wrapped,fn);wrapped.__gySourceReturn=true;owner[key]=wrapped;}
 function installOpenTracking(){for(const key of ['gyInnerOpen','gyHubOpenItem','gyOpenMiniFeature'])wrapOpen(window,key);wrapOpen(window.GYX,'panel');}
 window.gyReturnFeatureFrom=function(root){root=root?.matches?.(featureSelector)?root:topRoot(openRoots());if(!root)return false;const origin=origins.get(root)||source(root);
  if(root.classList.contains('gy-blue-native')){root.dataset.gbuDisplay=root.style.display;root.classList.remove('on');root.style.display='none';shown.delete(root);origins.delete(root);}else root.remove();
  if(origin.parent?.isConnected){if(!visible(origin.parent))origin.parent.style.display=origin.parent.dataset.gbuDisplay||'flex';return true;}
  if((viewHistory.at(-1)||'home')!==origin.route){switchMainView(origin.route,origin.param);if(origin.route==='chat'){chatListViewMode=origin.mode;if(origin.sid&&currentChatSessionId!==origin.sid)switchChatSession(origin.sid);chatListShowingList=origin.list;renderChatCharList();gyBlueChatSync?.();}viewHistory.splice(0,viewHistory.length,...origin.history);window.scrollTo(0,origin.y);}
  return true;
 };
 const nearBottom=el=>el.scrollHeight-el.clientHeight-el.scrollTop<=64;
 function stateFor(area){
  let s=states.get(area);if(s)return s;
  s={sid:null,messages:[],follow:true,unread:0,frame:0};states.set(area,s);
  const badge=document.createElement('button');badge.id='gyChatNewMessages';badge.type='button';badge.hidden=true;badge.setAttribute('aria-live','polite');area.after(badge);s.badge=badge;
  const place=()=>{const r=area.getBoundingClientRect();badge.style.bottom=Math.max(12,innerHeight-r.bottom+12)+'px';badge.style.right=Math.max(12,innerWidth-r.right+12)+'px';badge.style.maxWidth=Math.max(100,r.width-24)+'px';};s.place=place;
  const clear=()=>{s.unread=0;badge.hidden=true;};s.clear=clear;
  badge.onclick=()=>{s.follow=true;area.scrollTop=area.scrollHeight;clear()};
  const intent=()=>{s.userScrolling=true;};for(const event of ['wheel','touchstart','pointerdown','keydown'])area.addEventListener(event,intent,{passive:true});
  area.addEventListener('scroll',()=>{const near=nearBottom(area);if(near||s.userScrolling||!s.follow)s.follow=near;s.userScrolling=false;if(s.follow&&near)clear();place()},{passive:true});
  const settle=()=>{if(s.frame)return;s.frame=requestAnimationFrame(()=>{s.frame=0;if(s.follow)area.scrollTop=area.scrollHeight;place()})};
  new MutationObserver(settle).observe(area,{subtree:true,childList:true,characterData:true});
  s.resize=new ResizeObserver(settle);s.resize.observe(area);
  area.addEventListener('load',settle,true);area.addEventListener('loadedmetadata',settle,true);window.addEventListener('resize',settle);
  return s;
 }
 // Jump within the existing reader without letting a pending resize snap it back to the end.
 window.gyChatJumpTo=function(area,index){
  const row=area.querySelector('[data-chat-index="'+index+'"]');
  if(!row)return false;
  const s=stateFor(area);s.follow=false;s.userScrolling=false;
  area.scrollTop+=row.getBoundingClientRect().top-area.getBoundingClientRect().top-16;
  if(!nearBottom(area)&&!s.unread){s.badge.textContent='回到最新 ↓';s.badge.hidden=false;s.place();}
  row.classList.remove('gy-review-target');
  requestAnimationFrame(()=>row.classList.add('gy-review-target'));
  return true;
 };
 window.gyChatScrollBefore=function(area,sid,history){
  const s=stateFor(area),same=s.sid===sid,follow=!same||(s.follow&&!s.userScrolling)||nearBottom(area);
  const r=area.getBoundingClientRect();let anchor=null;
  if(same&&!follow){for(const row of area.querySelectorAll('[data-chat-index]')){const b=row.getBoundingClientRect();if(b.bottom>r.top){anchor={message:s.messages[Number(row.dataset.chatIndex)],offset:b.top-r.top};break}}}
  const old=new Set(s.messages);return{same,follow,top:area.scrollTop,anchor,added:same?history.filter(m=>!old.has(m)).length:0};
 };
 window.gyChatScrollAfter=function(area,sid,history,snapshot){
  const s=stateFor(area),p=snapshot||{follow:true,same:false,added:0};s.sid=sid;s.messages=history.slice();s.follow=p.follow;
  s.resize.disconnect();s.resize.observe(area);if(area.lastElementChild)s.resize.observe(area.lastElementChild);
  if(p.follow){area.scrollTop=area.scrollHeight;s.clear()}
  else{
   area.scrollTop=p.top;
   if(p.anchor?.message){const i=history.indexOf(p.anchor.message),row=area.querySelector('[data-chat-index="'+i+'"]');if(row)area.scrollTop+=row.getBoundingClientRect().top-area.getBoundingClientRect().top-p.anchor.offset;}
   s.unread+=p.added;if(s.unread){s.badge.textContent=s.unread+' 条新消息 ↓';s.badge.hidden=false;}
  }
  s.place();
 };
 function backButton(action){const b=document.createElement('button');b.type='button';b.className='gy-page-back gy-unified-back';b.dataset.gyPageBack='1';b.setAttribute('aria-label','返回');b.title='返回';b.innerHTML=svg;b.onclick=action;return b;}
 function mainBack(){if(typeof goBackToPreviousView==='function')goBackToPreviousView();else switchMainView('home');}
 function miniBack(root){if(typeof gyBlueMiniReturn==='function')gyBlueMiniReturn(root);else switchMainView('miniHub');}
 function decoratePages(){
  document.querySelectorAll('.main-content > [id^="view-"]').forEach(view=>{
   if(view.id==='view-home'){view.querySelectorAll(':scope > .gy-page-heading,#gyHomeHeader [data-gy-page-back]').forEach(el=>el.remove());return;}
   if(view.id==='view-chat')return;
   let heading=view.querySelector(':scope > .header-title');
   if(!heading){heading=document.createElement('div');heading.className='header-title gy-page-heading';const title=document.createElement('span');title.textContent=view.querySelector('h1,h2')?.textContent||'返回';heading.append(title);view.prepend(heading);}
   if(!heading.querySelector('.back-btn,.gy-unified-back,[data-gy-page-back]'))heading.prepend(backButton(mainBack));
  });
  const chatTop=document.getElementById('chatTopBar');if(chatTop&&!chatTop.querySelector('[data-gy-page-back]'))chatTop.prepend(backButton(mainBack));
  document.querySelectorAll('.gy-blue-native').forEach(root=>{if(embedded(root))return;let head=root.querySelector('[data-gbu-nav],.modal-header,[class$="-hd"],.header-title');if(!head){head=document.createElement('div');head.className='header-title gy-page-heading';const title=document.createElement('span');title.textContent=root.querySelector('h1,h2,h3')?.textContent||'小功能';head.append(title);const box=root.querySelector(':scope > .modal-box,:scope > [class$="-box"],:scope > [class$="-card"]')||root;box.prepend(head);}if(!head.querySelector('.gy-unified-back,.back-btn,.bk,.gyp-back,[data-gy-page-back]'))head.prepend(backButton(()=>miniBack(root)));});
  document.querySelectorAll('.gy-blue-panel .gyx-hd,#gyInnerOv .gyinr-hd,.gy-blue-native [data-gbu-nav],.gy-blue-native .gy-page-heading,.gy-blue-native .modal-header').forEach(head=>{if(embedded(head))return;if(!head.querySelector('.gy-unified-back,.back-btn,.bk,.gyp-back,[data-gy-page-back]'))head.prepend(backButton(()=>miniBack(head.closest('.gy-blue-native'))));});
  const heartCrumb=document.querySelector('#gyInnerOv .gbu-crumb');if(heartCrumb){heartCrumb.removeAttribute('onclick');heartCrumb.onclick=null;heartCrumb.disabled=true;}
 }
 function layout(){const main=document.querySelector('.main-content');if(!main)return;const r=main.getBoundingClientRect(),mobile=innerWidth<=900;document.documentElement.style.setProperty('--gy-feature-left',(mobile?0:Math.max(0,r.left))+'px');document.documentElement.style.setProperty('--gy-feature-width',(mobile?innerWidth:r.width)+'px');const roots=openRoots();for(const root of document.querySelectorAll(featureSelector)){if(!embedded(root)&&visible(root)){if(!shown.has(root))remember(root,source(root));else originLabel(root,origins.get(root));}else{shown.delete(root);origins.delete(root);}}document.body.classList.toggle('gy-functional-open',roots.length>0);if(roots.length)document.body.classList.remove('gy-home-nav-hidden');installOpenTracking();}
 // Auxiliary dialogs and the movie chat are not full pages, but must remain above their owner.
 const lifted=new Map();
 function liftDialogs(){const pages=openRoots(),owner=topRoot(pages);for(const [el,prior]of lifted)if(!visible(el)){if(prior.value)el.style.setProperty('z-index',prior.value,prior.priority);else el.style.removeProperty('z-index');lifted.delete(el);}if(!owner)return;for(const el of document.querySelectorAll('.modal-overlay,.gyx-ov,.fb-chat')){if(!visible(el)||pages.includes(el)||embedded(el)||el.contains(owner)||owner.contains(el))continue;const z=+getComputedStyle(owner).zIndex||0;if((+getComputedStyle(el).zIndex||0)<=z){if(!lifted.has(el))lifted.set(el,{value:el.style.getPropertyValue('z-index'),priority:el.style.getPropertyPriority('z-index')});el.style.setProperty('z-index',String(z+1),'important');}}}
 let queued=false;const scan=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;decoratePages();layout();liftDialogs()})};
 document.addEventListener('click',e=>{const back=e.target.closest('[data-gy-page-back],.gbu-title-return,.gyp-back,.gy-unified-back,.back-btn,.bk');const root=back?.closest(featureSelector);if(root&&!embedded(back)&&(back.matches('[data-gy-page-back],.gbu-title-return,.gyp-back')||back.closest('[class$="-hd"],.modal-header,.header-title,.gyp-bar'))){e.preventDefault();e.stopImmediatePropagation();gyReturnFeatureFrom(root);return;}if(!e.target.closest('#mobileBottomNav .mnav-item,.sidebar-left [onclick*="switchMainView"]'))return;document.querySelectorAll('.gy-blue-panel,#gyInnerOv,.gy-world-map').forEach(p=>p.remove());document.querySelectorAll('.gy-blue-native').forEach(p=>{if(!p.getClientRects().length)return;p.dataset.gbuDisplay=p.style.display;p.style.display='none';});},true);
 const shells=featureSelector+',.modal-overlay,.gyx-ov,.fb-chat,.main-content > [id^="view-"],#chatTopBar,.gyx-hd,.gyinr-hd,.modal-header,.header-title,[data-gbu-nav]';
 const needsLayout=m=>{
  if(m.target.matches(shells))return true;
  if(m.type!=='childList')return false;
  for(const nodes of [m.addedNodes,m.removedNodes])for(const node of nodes){
   if(node.nodeType===1&&(node.matches(shells)||(node.childElementCount&&node.querySelector(shells))))return true;
  }
  return false;
 };
 new MutationObserver(ms=>{if(!queued&&ms.some(needsLayout))scan()}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['style','class']});window.addEventListener('resize',scan);new ResizeObserver(layout).observe(document.querySelector('.main-content'));decoratePages();layout();
})();
