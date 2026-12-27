// Blue/white presentation of the existing chat. Keep original IDs and handlers.
(function () {
 'use strict';
 const svg = path => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
 const people=svg('<circle cx="8" cy="7" r="3"/><path d="M2 20v-2a6 6 0 0 1 12 0v2M16 4a3 3 0 0 1 0 6m1 4a5 5 0 0 1 5 4v2"/>');

 let systemTarget=null,systemTouchTimer;
 window.gySystemChatMenu=function(e,index,expectedSession){
  e.preventDefault();if(e.stopPropagation)e.stopPropagation();
  const sessionId=currentChatSessionId;if(expectedSession&&expectedSession!==sessionId)return;
  const message=(globalChats[sessionId]||[])[index];if(!message||message.sender!=='system')return;
  systemTarget={sessionId,message};
  const menu=document.getElementById('chatContextMenu');
  menu.innerHTML='<button class="context-btn" onclick="gySystemChatEdit()">编辑系统提示</button><button class="context-btn" style="color:#d74656" onclick="gySystemChatDelete()">删除系统提示</button>';
  menu.style.display='flex';menu.dataset.openAt=String(Date.now());
  const rect=e.currentTarget?.getBoundingClientRect();
  const x=Number.isFinite(e.pageX)&&e.pageX!==0?e.pageX:(rect?rect.left+scrollX:innerWidth/2);
  const y=Number.isFinite(e.pageY)&&e.pageY!==0?e.pageY:(rect?rect.bottom+scrollY:innerHeight/2);
  gyPlaceChatMenu(menu,x,y);
 };
 window.gySystemChatTouchEnd=function(){clearTimeout(systemTouchTimer);systemTouchTimer=null};
 window.gySystemChatTouchStart=function(e,index){
  window.gySystemChatTouchEnd();const touch=e.touches?.[0];if(!touch)return;
  const {pageX,pageY}=touch,sessionId=currentChatSessionId;
  systemTouchTimer=setTimeout(()=>{systemTouchTimer=null;window.gySystemChatMenu({preventDefault(){},stopPropagation(){},pageX,pageY},index,sessionId)},500);
 };
 function systemChanged(sessionId){
  if(currentChatSessionId===sessionId)renderChatMessages();
  renderChatCharList();return saveAllData({immediate:true});
 }
 window.gySystemChatEdit=async function(){
  const target=systemTarget;document.getElementById('chatContextMenu').style.display='none';if(!target)return;
  const {sessionId,message}=target,oldText=message.text;
  const result=await appPrompt('编辑系统提示（其他消息保持原样）：',oldText);
  if(result===null)return;const text=String(result).trim();
  if(!text){showToast('','内容不能为空','可以使用“删除系统提示”移除这条提示。');return}
  if(!(globalChats[sessionId]||[]).includes(message)||message.text!==oldText||text===oldText)return;
  message.text=text;message.editedAt=Date.now();await systemChanged(sessionId);
 };
 window.gySystemChatDelete=async function(){
  const target=systemTarget;document.getElementById('chatContextMenu').style.display='none';if(!target)return;
  const {sessionId,message}=target;
  if(!(await appConfirm('删除这条系统提示？')) )return;
  const messages=globalChats[sessionId]||[],index=messages.indexOf(message);if(index<0)return;
  messages.splice(index,1);await systemChanged(sessionId);
 };
 function init() {
  const view=document.getElementById('view-chat'); if(!view || document.getElementById('gyBlueChatHeader'))return;
  const row=document.getElementById('chatCharRow'), top=document.getElementById('chatTopBar');
  const header=document.createElement('div');header.id='gyBlueChatHeader';header.innerHTML='<button type="button" class="gy-chat-icon" id="gyBlueChatBack" aria-label="返回联系人">'+svg('<path d="m14 5-7 7 7 7M7 12h14"/>')+'</button><span id="gyBlueChatName"></span>';
  row.after(header);
  document.getElementById('gyBlueChatBack').onclick=()=>{chatListViewMode='list';backToContactList();saveAllData()};
  const nameButton=document.getElementById('gyBlueChatName');nameButton.setAttribute('role','button');nameButton.tabIndex=0;nameButton.onclick=()=>{const old=document.querySelector('#gyChatHead .gych-mid');if(old)old.click()};nameButton.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();nameButton.click()}};
  const more=document.getElementById('chatMoreBtn'),menu=document.getElementById('chatMoreMenu');
  more.className='gy-chat-icon';more.title='聊天功能';more.setAttribute('aria-label','聊天功能');more.setAttribute('aria-controls','chatMoreMenu');more.setAttribute('aria-expanded','false');
  more.innerHTML=svg('<path d="M3 6h18M3 18h18M8 3v6m8 6v6"/><circle cx="8" cy="6" r="2.5" fill="white"/><circle cx="16" cy="18" r="2.5" fill="white"/>');
  header.append(more,menu);
  // 只变更显示方式，不重绘消息或触发翻译。
  const area=document.getElementById('chatMessagesArea');
  const layout=document.createElement('label');
  layout.className='gy-translation-layout';
  layout.innerHTML='译文位置<select aria-label="译文位置"><option value="outside">气泡外</option><option value="inside">气泡内</option></select>';
  const picker=layout.querySelector('select');
  const key='gyChatTranslationLayout';
  try{if(localStorage.getItem(key)==='inside')picker.value='inside'}catch{}
  area.dataset.translationLayout=picker.value;
  picker.onchange=()=>{
    const bottom=area.scrollHeight-area.clientHeight-area.scrollTop<4;
    const top=area.getBoundingClientRect().top;
    const anchor=bottom?null:Array.from(area.querySelectorAll('[data-chat-index]')).find(row=>row.getBoundingClientRect().bottom>top);
    const y=anchor?.getBoundingClientRect().top;
    area.dataset.translationLayout=picker.value;
    if(bottom)area.scrollTop=area.scrollHeight;
    else if(anchor)area.scrollTop+=anchor.getBoundingClientRect().top-y;
    try{localStorage.setItem(key,picker.value)}catch{}
  };
  menu.prepend(layout);
  const emptyWrap=view.querySelector('.chat-more-wrap');if(emptyWrap)emptyWrap.remove();
  const title=document.createElement('span');title.id='gyBlueMessagesTitle';title.textContent='消息';title.setAttribute('aria-label','消息');top.prepend(title);
  const toggle=document.getElementById('chatListViewToggleBtn');
  const composer=view.querySelector('.chat-input-row');
  function composerButton(id,label,path,action){const b=document.createElement('button');b.type='button';b.id=id;b.className='gy-chat-icon';b.title=label;b.setAttribute('aria-label',label);b.innerHTML=svg(path);b.onclick=action;return b}
  composer.prepend(composerButton('gyBlueChatImage','添加图片','<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 4-7 5 8"/>',()=>document.getElementById('chatImageUploadInput').click()),composerButton('gyBlueChatStickers','表情包','<circle cx="12" cy="12" r="9"/><path d="M8 14s1 3 4 3 4-3 4-3M8 8v1m8-1v1"/>',()=>openEmoticonPicker('chat')));
  const send=document.getElementById('chatSendBtn');send.setAttribute('aria-label','发送消息');send.title='发送消息';send.innerHTML=svg('<path d="m3 3 18 9-18 9 4-9-4-9Zm4 9h14"/>');
  // Move the live voice input button with its recording state and handler intact.
  const mic=document.getElementById('chatMicBtn');if(mic){document.getElementById('chatToolIconsRow').append(mic);mic.classList.add('btn-edit-small')}
  const sync=()=>{
   const active=view.style.display!=='none';document.body.classList.toggle('gy-blue-chat-active',active);
   const list=chatListViewMode!=='row'&&chatListShowingList;
   view.classList.toggle('gy-chat-list',list);view.classList.toggle('gy-chat-row',chatListViewMode==='row');
   header.hidden=list;header.style.display=list?'none':'flex';
   const session=String(currentChatSessionId||'');const person=(session.startsWith('g_')?groupChats:myCharacters).find(c=>String(c.id)===session);
   document.getElementById('gyBlueChatName').textContent=person?.name||'消息';
   toggle.innerHTML=people;toggle.title=chatListViewMode==='row'?'切换到联系人列表':'切换到头像条';toggle.setAttribute('aria-label',toggle.title);
   menu.classList.remove('on');more.setAttribute('aria-expanded','false');
  };
  window.gyBlueChatSync=sync;
  new MutationObserver(sync).observe(view,{attributes:true,attributeFilter:['style']});
  new MutationObserver(()=>more.setAttribute('aria-expanded',String(menu.classList.contains('on')))).observe(menu,{attributes:true,attributeFilter:['class']});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')menu.classList.remove('on')});
  // All chat scroll regions share the same delayed scrollbar treatment.
  function scrollbar(el){let timer;const hide=()=>{clearTimeout(timer);el.classList.remove('gy-scroll-visible')};const arm=()=>{hide();timer=setTimeout(()=>el.classList.add('gy-scroll-visible'),1200)};el.addEventListener('pointerenter',arm);el.addEventListener('pointermove',e=>{if(e.target===el&&el.classList.contains('gy-scroll-visible'))return;arm()});el.addEventListener('pointerleave',hide);el.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')hide()});el.addEventListener('scroll',()=>{if(!el.matches(':hover'))hide()},{passive:true})}
  [view,row,menu,document.getElementById('chatMessagesArea'),document.getElementById('chatListVertical')].forEach(scrollbar);
  sync();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
