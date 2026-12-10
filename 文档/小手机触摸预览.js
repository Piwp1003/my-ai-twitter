
/* Lock-screen appearance and touch-only rearrangement. */
const baseLockPreview=lock;
lock=function(){let html=baseLockPreview();html=html.replace('<div class="lock-time">','<div class="lock-time '+(cfg.lockFont==='round'?'round-clock':'')+'" style="color:'+esc(cfg.lockColor||'#526c80')+'">');if(cfg.lockNotices===false)html=html.replace(/<div class="lock-notifications">[\s\S]*?<\/div>(?=<div class="lock-buttons">)/,'');return html};
const previousMoreOverlay=drawOverlay;
drawOverlay=function(){
 if(state.overlay==='lockStyle'){
 $('#overlay').innerHTML='<div class="overlay-shade"><section class="sheet lock-style-sheet"><header><h2>锁屏样式</h2>'+btn('×','closeOverlay','','','关闭弹窗')+'</header><div class="clock-sample '+(cfg.lockFont==='round'?'round-clock':'')+'" style="color:'+esc(cfg.lockColor||'#526c80')+'">18:42<small>十二月十日 · 星期四</small></div><p class="gallery-intro">时钟字体</p><div class="size-options">'+btn('轻盈','lockFont','data-font="light"',cfg.lockFont!=='round'?'selected':'')+btn('圆润','lockFont','data-font="round"',cfg.lockFont==='round'?'selected':'')+'</div><p class="gallery-intro">时钟颜色</p><div class="clock-swatches">'+['#526c80','#7c8c75','#a38a76','#9b8ba5','#f8fafb'].map(c=>btn('','lockColor','data-color="'+c+'" style="--swatch:'+c+'"','clock-swatch '+((cfg.lockColor||'#526c80')===c?'selected':''),'选择时钟颜色 '+c)).join('')+'</div><label class="switch-row">锁屏显示通知<input id="lockNotices" type="checkbox" '+(cfg.lockNotices!==false?'checked':'')+'></label>'+btn('查看锁屏','previewLock','','widget-confirm')+'<small class="widget-detail-hint">只保存到此预览，不改系统锁屏。</small></section></div>';return;
 }
 previousMoreOverlay();
 if(state.overlay==='appearance')$('.sheet').insertAdjacentHTML('beforeend',btn('锁屏时钟与通知','lockStyle','','list-row'));
};
actions.lockStyle=()=>{state.overlay='lockStyle';drawOverlay()};
actions.lockFont=e=>{cfg.lockFont=e.dataset.font;save();drawOverlay()};
actions.lockColor=e=>{cfg.lockColor=e.dataset.color;save();drawOverlay()};
actions.previewLock=()=>{state.overlay=null;actions.lock()};
document.addEventListener('change',e=>{if(e.target.id==='lockNotices'){cfg.lockNotices=e.target.checked;save()}});
let homeRenderPage=null;
const previousPhoneRender=render;
render=function(){const old=homeRenderPage;previousPhoneRender();document.querySelectorAll('.app-item').forEach(e=>{const c=cfg.colors[e.dataset.app];if(c){const i=e.querySelector('.app-icon');if(i)i.style.background=c}});
 const h=$('.home-scroll');if(h){if(old!==null&&old!==state.page&&!state.touchSort){h.classList.add(state.page>old?'page-forward':'page-backward')}homeRenderPage=state.page}else homeRenderPage=null;
};
let touchSort=null,edgeTurnTimer;
function stopTouchSort(){clearTimeout(edgeTurnTimer);edgeTurnTimer=null;document.querySelector('.touch-sort-ghost')?.remove();document.querySelectorAll('.sort-source').forEach(e=>e.classList.remove('sort-source'));state.touchSort=false;touchSort=null}
function reorderTouchApp(id,x,y){
 const target=document.elementFromPoint(x,y),dock=target?.closest('.dock'),desktop=target?.closest('.home-scroll');if(!dock&&!desktop)return;
 if(dock&&!cfg.dock.includes(id)&&cfg.dock.length>=4){toast('Dock 已满，先移出一个图标');return}
 const before=target.closest('.app-item')?.dataset.app;if(before===id)return;
 cfg.pages=cfg.pages.map(p=>p.filter(a=>a!==id));cfg.dock=cfg.dock.filter(a=>a!==id);
 const list=dock?cfg.dock:cfg.pages[state.page];const at=before?list.indexOf(before):-1;if(at<0)list.push(id);else list.splice(at,0,id);save();render();
}
document.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='touch'||!state.editing||state.overlay)return;
 const item=e.target.closest('.home .app-item');if(!item||e.target.closest('.remove-icon'))return;
 touchSort={id:item.dataset.app,x:e.clientX,y:e.clientY,active:false,html:item.querySelector('.app-icon').outerHTML};
 e.preventDefault();e.stopImmediatePropagation();
},true);
document.addEventListener('pointermove',e=>{
 if(!touchSort||e.pointerType!=='touch')return;e.preventDefault();e.stopImmediatePropagation();
 const d=touchSort;
 if(!d.active&&Math.hypot(e.clientX-d.x,e.clientY-d.y)>9){d.active=true;state.touchSort=true;state.ignoreClick=Date.now()+1000;const ghost=document.createElement('div');ghost.className='touch-sort-ghost';ghost.innerHTML=d.html;document.body.append(ghost);document.querySelector('.home [data-app="'+d.id+'"]')?.classList.add('sort-source')}
 if(!d.active)return;
 const ghost=document.querySelector('.touch-sort-ghost');ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';
 const r=$('#device').getBoundingClientRect(),direction=e.clientX<r.left+24?-1:e.clientX>r.right-24?1:0;
 if(direction&&!edgeTurnTimer)edgeTurnTimer=setTimeout(()=>{edgeTurnTimer=null;if(!touchSort)return;const next=state.page+direction;if(next<0)return;if(next>=cfg.pages.length){cfg.pages.push([]);cfg.widgets.push([])}state.page=next;render()},650);
 if(!direction){clearTimeout(edgeTurnTimer);edgeTurnTimer=null}
}, {capture:true,passive:false});
document.addEventListener('pointerup',e=>{
 if(!touchSort||e.pointerType!=='touch')return;e.preventDefault();e.stopImmediatePropagation();
 const d=touchSort;stopTouchSort();if(d.active){state.ignoreClick=Date.now()+500;reorderTouchApp(d.id,e.clientX,e.clientY)}else editIcon(d.id);
},true);
document.addEventListener('pointercancel',()=>{if(touchSort)stopTouchSort()},true);


render();
