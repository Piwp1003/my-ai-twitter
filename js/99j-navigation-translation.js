// Home-only mobile navigation and message-scoped translation.
(function(){
 'use strict';
 const arrow='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 5-7 7 7 7M5 12h15"/></svg>';
 const pending=new WeakSet();
 window.contextActionTranslateChat=async function(){
  const sid=currentChatSessionId,msg=(globalChats[sid]||[])[chatContextMenuMsgIdx];
  document.getElementById('chatContextMenu').style.display='none';if(!msg||pending.has(msg))return;
  const pair=gyBilingualSplit(msg.text,window.gyBilingualStoredTranslation?gyBilingualStoredTranslation(msg):msg.translation||msg.gyxTrans);
  if(pair.translation){msg.translation=pair.translation;renderChatMessages();return;}
  if(!pair.original.trim())return appAlert('这条消息没有可以翻译的文字。');
  const api=getApiConfig(true);if(!api?.key)return appAlert('请先在设置里配置 API。');
  pending.add(msg);
  try{
   await gyBilingualTranslateMessage(msg,sid);
  }catch(e){await appAlert('翻译失败：'+(e.message||'请稍后重试'));}finally{pending.delete(msg)}
 };
 function init(){
  const home=document.getElementById('view-home'),tabs=home?.querySelector('.top-tabs');if(!tabs)return;
  const header=document.createElement('div');header.id='gyHomeHeader';tabs.before(header);
  const avatar=document.createElement('button');avatar.type='button';avatar.id='gyHomeAvatar';avatar.setAttribute('aria-label','打开侧边栏');avatar.onclick=()=>toggleDrawer();
  const image=document.createElement('img');image.alt='用户头像';image.width=36;image.height=36;avatar.append(image);header.append(avatar,tabs);
  let previous=0,travel=0,direction=0,active=false;
  function sync(){const on=home.style.display!=='none';document.body.classList.toggle('gy-home-active',on);if(on!==active){active=on;document.body.classList.remove('gy-home-nav-hidden');previous=window.scrollY;travel=0;direction=0;}
   const src=typeof currentUser!=='undefined'?currentUser.avatarImg:'';if(src){if(image.getAttribute('src')!==src)image.src=src;image.hidden=false;avatar.classList.remove('empty')}else{image.hidden=true;avatar.classList.add('empty');}
  }
  function scroll(e){if(!active||innerWidth>900)return;const target=e.target;if(![document,document.documentElement,document.body,home,home.parentElement].includes(target))return;
   const y=target===document?window.scrollY:target.scrollTop;if(y<0)return;const delta=y-previous;previous=y;if(y<=5){travel=0;document.body.classList.remove('gy-home-nav-hidden');return}if(Math.abs(delta)<1)return;
   const next=Math.sign(delta);travel=next===direction?travel+Math.abs(delta):Math.abs(delta);direction=next;if(travel>=12){document.body.classList.toggle('gy-home-nav-hidden',next>0);travel=0;}
  }
  document.addEventListener('scroll',scroll,{capture:true,passive:true});new MutationObserver(sync).observe(home,{attributes:true,attributeFilter:['style']});window.addEventListener('resize',()=>{document.body.classList.remove('gy-home-nav-hidden');previous=window.scrollY;travel=0;});
  function arrows(){document.querySelectorAll('.back-btn,#gyBlueChatBack,button,span.bk,a').forEach(el=>{if(el.classList.contains('gy-unified-back')||el.closest('#gyHomeHeader'))return;const text=el.textContent.trim();if(!el.matches('.back-btn,#gyBlueChatBack')&&!/^[←‹↩⬅⟵](?:\s*返回.*)?$/.test(text))return;el.classList.add('gy-unified-back');el.setAttribute('aria-label',el.getAttribute('aria-label')||text.replace(/^[←‹↩⬅⟵]\s*/, '')||'返回');el.innerHTML=arrow+(text.length>1?'<span>'+text.replace(/^[←‹↩⬅⟵]\s*/,'')+'</span>':'');});}
  let scheduled=false;new MutationObserver(()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;arrows();sync()})}).observe(document.body,{subtree:true,childList:true});arrows();sync();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
