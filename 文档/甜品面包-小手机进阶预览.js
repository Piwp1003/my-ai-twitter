/* Further phone UI previews, isolated from the production phone runtime. */
const widgetCatalog=[['clock','clock','数字时钟','18:42'],['calendar','calendar','日历','09'],['music','music','音乐盒','沿海慢行'],['photo','photo','照片','喜欢的瞬间'],['todo','check','待办','今天的三件事'],['quote','chat','TA 说的话','那我陪你。'],['note','diary','便签','记得照顾自己'],['weather','cloud','天气','16°'],['days','heart','纪念日','第 128 天'],['battery','settings','电量','82%'],['contact','people','最近在聊','桐沢宿弥'],['unread','bell','未读','2 条新消息'],['mood','heart','心情','还不错'],['year','calendar','年度进度','93%'],['fortune','sun','今日运势','小吉'],['food','bag','今天吃什么','热乎的面'],['progress','book','阅读进度','84 / 230']];
function widgetGallery(){return '<p class="gallery-intro">点开查看款式，或轻点 ＋ 直接添加。</p><div class="widget-gallery">'+widgetCatalog.map(([k,i,t,v])=>'<article class="widget-card"><button data-act="previewWidget" data-k="'+k+'" class="widget-card-preview"><span class="widget-mini '+(k==='photo'?'photo-mini':'')+'">'+icon(i)+'<b>'+v+'</b><i></i><i></i></span></button><footer><span>'+t+'</span>'+btn('＋','chooseWidget','data-k="'+k+'"','','添加'+t)+'</footer></article>').join('')+'</div>'}
function wallpaperPair(){return '<div class="wallpaper-pair"><div class="wallpaper-phone" style="background:'+(cfg.wallImage?'url(&quot;'+cfg.wallImage+'&quot;) center/cover':wallpapers[cfg.wall||0])+'"><small>星期四 · 十二月十日</small><strong>18:42</strong><span class="wallpaper-notice"></span><em>锁定屏幕</em></div><div class="wallpaper-phone home-mock" style="background:'+(cfg.wallImage?'url(&quot;'+cfg.wallImage+'&quot;) center/cover':wallpapers[cfg.wall||0])+'"><div>'+Array.from({length:12},()=>'<i></i>').join('')+'</div><span class="mock-dock"><i></i><i></i><i></i><i></i></span><em>主屏幕</em></div></div>'}
const originalOpenApp=openApp;
openApp=function(id){if(!state.editing&&!['beauty','lock','notifications'].includes(id)){cfg.recent=[id,...(cfg.recent||[]).filter(x=>x!==id)].slice(0,8);save()}originalOpenApp(id)};
const originalDrawOverlay=drawOverlay;
drawOverlay=function(){
 if(state.overlay==='switcher'){
 const recent=(cfg.recent||[]).filter(id=>app(id));
 $('#overlay').innerHTML='<section class="switcher-screen"><header>'+btn(icon('back'),'closeOverlay','','','返回')+'<h2>最近打开</h2>'+btn('清空','clearRecent')+'</header><p>左右滑动选择应用</p><div class="switcher-deck">'+(recent.length?recent.map(id=>{let a=app(id);return '<article class="recent-card"><header><span style="color:'+phoneAppColors[id]+'">'+phoneAppGlyph(id)+'</span><b>'+esc(cfg.names[id]||a.name)+'</b>'+btn('×','dismissRecent','data-id="'+id+'"','','移除'+a.name+'最近记录')+'</header>'+btn('<div class="recent-mock"><span>'+esc(a.name)+'</span><div class="recent-block"></div><i></i><i></i><i></i><i></i><small>轻点返回应用</small></div>','resumeRecent','data-id="'+id+'"','recent-open')+'</article>'}).join(''):'<div class="recent-empty">'+icon('mini')+'<h3>还没有打开的应用</h3><p>打开过的应用会出现在这里。</p>'+btn('去资源库看看','library','','primary')+'</div>')+'</div>'+btn('回到桌面','home','','switcher-home')+'</section>';return;
 }
 if(state.overlay==='widgetDetail'){
 const a=widgetCatalog.find(x=>x[0]===state.widget);const size=state.widgetDraftSize||(['music','quote','note'].includes(a[0])?'wide':'small');
 const content=widget(a[0],0);
 $('#overlay').innerHTML='<div class="overlay-shade"><section class="sheet widget-detail"><header>'+btn(icon('back'),'addWidget','','','返回小组件列表')+'<h2>'+a[2]+'</h2>'+btn('×','closeOverlay','','','关闭弹窗')+'</header><p class="gallery-intro">选择大小，放到你的桌面上。</p><div class="widget-stage '+size+'">'+content+'</div><div class="size-options">'+btn('小尺寸','widgetSize','data-size="small"',size==='small'?'selected':'')+btn('宽尺寸','widgetSize','data-size="wide"',size==='wide'?'selected':'')+'</div>'+btn('＋ 添加到主屏幕','confirmWidget','','widget-confirm')+'<small class="widget-detail-hint">当前页放不下时，自动安排到下一页。</small></section></div>';return;
 }
 originalDrawOverlay();
 if(state.overlay==='addWidget'){$('.sheet .widget-options').outerHTML=widgetGallery()}
 if(state.overlay==='appearance')$('.sheet header').insertAdjacentHTML('afterend',wallpaperPair());
 if(state.overlay==='controls')$('.sheet').insertAdjacentHTML('beforeend',btn('最近打开的应用','switcher','','list-row'));
};
actions.switcher=()=>{state.overlay='switcher';drawOverlay()};
actions.resumeRecent=e=>{state.overlay=null;openApp(e.dataset.id)};
actions.dismissRecent=e=>{cfg.recent=(cfg.recent||[]).filter(id=>id!==e.dataset.id);save();drawOverlay()};
actions.clearRecent=()=>{cfg.recent=[];save();drawOverlay()};
actions.previewWidget=e=>{state.widget=e.dataset.k;state.widgetDraftSize=null;state.overlay='widgetDetail';drawOverlay()};
actions.widgetSize=e=>{state.widgetDraftSize=e.dataset.size;drawOverlay()};
actions.confirmWidget=()=>{cfg.widgetSizes||={};cfg.widgetSizes[state.widget]=state.widgetDraftSize||(['music','quote','note'].includes(state.widget)?'wide':'small');actions.chooseWidget({dataset:{k:state.widget}})};
document.addEventListener('input',e=>{
 if(e.target.matches('.library input[name=q]')){
 state.query=e.target.value;const doc=new DOMParser().parseFromString(library(state.query),'text/html');$('.library-scroll').innerHTML=doc.querySelector('.library-scroll').innerHTML;
 if(!$('.library-scroll').children.length)$('.library-scroll').innerHTML='<p class="search-empty">没有找到这个应用</p>';
 }
});

