/* The leftmost home page, before the existing app desktops. */
function characterHomeView(){
 const cover=cfg.characterCover||portrait;
 return '<section class="character-home"><header class="character-top"><span>谷雨 <i>/</i> 角色</span>'+btn(icon('more'),'characterOptions','','','角色卡选项')+'</header><article class="character-hero"><img src="'+cover+'" alt="角色卡图片"><span class="character-index">01 <i> / </i> CHARACTER</span><div class="character-veil"></div><div class="character-title"><span class="character-eyebrow">与你的日常</span><h1>桐沢宿弥</h1><p>@k_tsukumo</p></div></article><div class="character-caption"><span>留一点时间，<br>给想见的人。</span><span class="character-little-note">今天，也有你。</span></div><div class="character-actions">'+btn(icon('chat')+'<span>发消息</span>'+icon('back'),'characterChat','','character-primary')+btn('角色主页 ↗','characterProfile','','character-secondary')+'</div><div class="character-footer"><span>向左滑，进入桌面</span><div class="page-dots">'+btn('','characterHome','','on','角色主页')+cfg.pages.map((_,i)=>btn('','page','data-page="'+i+'"','','桌面第'+(i+1)+'页')).join('')+'</div></div><div class="dock">'+cfg.dock.map(id=>appIcon(id,true)).join('')+'</div></section>';
}
const beforeCharacterRender=render;
render=function(){
 const character=state.screen==='home'&&state.page===-1&&!state.locked;
 if(character)state.page=0;
 beforeCharacterRender();
 if(character){state.page=-1;$('#screen').innerHTML=characterHomeView();$('#device').classList.add('character-active')}
 else{$('#device').classList.remove('character-active');if(state.screen==='home'&&!state.locked){const dots=$('.home>.page-dots');if(dots)dots.insertAdjacentHTML('afterbegin',btn('','characterHome','','character-dot','角色主页'))}}
};
actions.characterHome=()=>{state.page=-1;state.screen='home';state.locked=false;state.editing=false;state.overlay=null;render()};
actions.characterChat=()=>{state.overlay=null;state.screen='chat';render()};
actions.characterProfile=()=>openApp('characters');
actions.characterOptions=()=>{state.overlay='characterOptions';drawOverlay()};
actions.characterCover=()=>{$('#characterCoverInput').click()};
const beforeCharacterOverlay=drawOverlay;
drawOverlay=function(){if(state.overlay==='characterOptions'){$('#overlay').innerHTML='<div class="overlay-shade"><section class="sheet"><header><h2>角色卡</h2>'+btn('×','closeOverlay','','','关闭弹窗')+'</header><p class="gallery-intro">角色卡图片完整铺在卡片里，裁切仅用于适配展示。</p>'+btn('更换展示图片','characterCover','','list-row')+btn('查看角色主页','characterProfile','','list-row')+btn('回到应用桌面','characterDesktop','','list-row')+'</section></div>';return}beforeCharacterOverlay()};
actions.characterDesktop=()=>{state.page=0;actions.home()};
for(const name of ['edit','addWidget']){const old=actions[name];actions[name]=(...args)=>{if(state.page===-1){state.page=0;render()}old(...args)}}
const coverInput=document.createElement('input');coverInput.id='characterCoverInput';coverInput.type='file';coverInput.accept='image/*';coverInput.hidden=true;document.body.append(coverInput);
coverInput.onchange=()=>{const f=coverInput.files[0];if(!f)return;if(f.size>7*1024*1024){toast('请选择 7 MB 以内的图片');return}const r=new FileReader();r.onload=()=>{cfg.characterCover=r.result;save();state.overlay=null;render()};r.readAsDataURL(f);coverInput.value=''};
let characterSwipe;
document.addEventListener('pointerdown',e=>{if(state.screen==='home'&&!state.editing&&!state.overlay)characterSwipe={x:e.clientX,y:e.clientY};else characterSwipe=null},true);
document.addEventListener('pointerup',e=>{
 if(!characterSwipe)return;const dx=e.clientX-characterSwipe.x,dy=e.clientY-characterSwipe.y;characterSwipe=null;
 if(state.screen!=='home'||state.editing||state.overlay||Math.abs(dx)<55||Math.abs(dx)<=Math.abs(dy))return;
 if(state.page===-1||state.page===0&&dx>0){e.stopImmediatePropagation();clearTimeout(longPress);swipe=null;state.ignoreClick=Date.now()+300;if(dx<0){state.page=0;render();$('.home-scroll')?.classList.add('page-forward')}else actions.characterHome()}
},true);
document.addEventListener('keydown',e=>{if(e.target.matches('input,textarea,select')||state.screen!=='home'||state.overlay)return;if(state.page===0&&e.key==='ArrowLeft'){e.stopImmediatePropagation();e.preventDefault();actions.characterHome()}else if(state.page===-1&&['ArrowLeft','ArrowRight'].includes(e.key)){e.stopImmediatePropagation();e.preventDefault();if(e.key==='ArrowRight'){state.page=0;render()}}},true);
if(location.hash==='#character')actions.characterHome();else render();

