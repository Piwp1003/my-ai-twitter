// Shared dialog presentation. Existing forms, handlers and state remain in place.
(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const closeSvg='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m6 6 12 12M6 18 18 6"/></svg>';
 window.gyBlueCloseStatus=function(){const d=$('gyBlueStatusDialog');if(d?.open)d.close();const b=$('charStatusBubble');if(b)b.style.display='none'};
 window.gyBlueShowStatusPopup=function(char){
  const bubble=$('charStatusBubble');if(!bubble)return;
  let dialog=$('gyBlueStatusDialog');
  if(!dialog){dialog=document.createElement('dialog');dialog.id='gyBlueStatusDialog';dialog.className='gy-blue-status-dialog';dialog.setAttribute('data-gy-nopage','1');dialog.setAttribute('data-gy-noresize','1');dialog.setAttribute('aria-labelledby','gyBlueStatusTitle');dialog.innerHTML='<div class="gbs-layout"><div class="gbs-heading"><h2 id="gyBlueStatusTitle">当前状态</h2><button type="button" class="gbs-close" aria-label="关闭当前状态">'+closeSvg+'</button></div><div class="gbs-body"></div><div class="gbs-footer"></div></div>';document.body.append(dialog);dialog.querySelector('.gbs-close').onclick=gyBlueCloseStatus;dialog.addEventListener('close',()=>{bubble.style.display='none'});dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)gyBlueCloseStatus()});}
  const body=dialog.querySelector('.gbs-body'),footer=dialog.querySelector('.gbs-footer');
  if(!body.contains(bubble)){const person=document.createElement('div');person.className='gbs-person';person.append($('charStatusPopupAvatar'),$('charStatusPopupName'));body.append(person,bubble);}
  const inner=bubble.querySelector('.char-status-bubble-inner');inner.replaceChildren($('charStatusPopupText'),$('charStatusScheduleToggle'),$('charStatusScheduleText'));
  footer.replaceChildren();const more=bubble.querySelector('.gyinr-more');if(more)footer.append(more);
  const toggle=$('charStatusScheduleToggle'),schedule=$('charStatusScheduleText');toggle.textContent='查看今日日程';toggle.onclick=e=>{e.stopPropagation();const expanded=schedule.dataset.expanded==='1';schedule.dataset.expanded=expanded?'0':'1';schedule.style.display=expanded?'none':'block';schedule.textContent=char.schedule?.text||'';toggle.textContent=expanded?'查看今日日程':'收起今日日程'};
  bubble.style.display='block';bubble.style.visibility='visible';if(!dialog.open)dialog.showModal();body.scrollTop=0;
 };
 // Scope styling to actual modal shells, excluding software, images, games and full pages.
 const excluded=/^(gys|gyWx|gyPm|gyph|gyComm|gyxApps|crop|.*(?:Viewer|Lightbox|Loading))/i;
 function delayScroll(el){if(el.dataset.gbuScroll)return;el.dataset.gbuScroll='1';let timer;const hide=()=>{clearTimeout(timer);el.classList.remove('gbu-scroll-visible')},arm=()=>{hide();timer=setTimeout(()=>el.classList.add('gbu-scroll-visible'),1200)};el.addEventListener('pointerenter',arm);el.addEventListener('pointermove',arm);el.addEventListener('pointerleave',hide);el.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')hide()})}
 function decorate(scope){
  const visit=(selector,fn)=>{if(scope.matches?.(selector))fn(scope);if(scope.childElementCount)scope.querySelectorAll(selector).forEach(fn)};
  visit('.modal-overlay,#gyApiTestOv',root=>{if(root.classList.contains('gy-blue-dialog')||root.matches('.gy-aspage,[data-gy-page]')||excluded.test(root.id)||root.closest('[id^="gys"],[id^="gyPm"],[id^="gyWx"],[id^="gyComm"],[id^="gyxApps"]'))return;root.classList.add('gy-blue-dialog')});if(matchMedia('(pointer:coarse)').matches)return;visit('#gyInnerOv .gyinr-bd,#gyBlueStatusDialog .gbs-body,.gy-blue-dialog:not(.gy-aspage)>.modal-box',delayScroll)}
 new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes)if(n.nodeType===1&&n.isConnected)decorate(n)}).observe(document.body,{childList:true,subtree:true});decorate(document);
})();
