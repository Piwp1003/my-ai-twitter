/* Music-box, notes and to-do previews; no audio service or production data. */
const catTracks=[{title:'沿海慢行',artist:'空想车站',duration:222,art:'cat-widget-music.png'},{title:'午后的小憩',artist:'晴天来信',duration:196,art:'cat-widget-battery.png'},{title:'晚风与猫',artist:'日落电台',duration:241,art:'cat-widget-clock.png'}];
const catTrack=()=>catTracks[(cfg.catTrackIndex||0)%catTracks.length];
const catTime=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
let catNotesTab='note';
function catPlayerView(){const t=catTrack(),liked=(cfg.catLiked||[]).includes(cfg.catTrackIndex||0),progress=cfg.progress??16;return '<div class="cat-music-player"><div class="cat-player-cover"><span class="cat-record"></span><div class="cat-cover-paper"><img src="小手机装饰素材/'+t.art+'" alt=""><small>SOFT LITTLE MOMENTS</small><b>'+t.title+'</b></div></div><div class="cat-track-title"><div><h3>'+t.title+'</h3><p>'+t.artist+'</p></div>'+btn(icon('heart'),'catLikeTrack','aria-pressed="'+liked+'"',liked?'liked':'','喜欢这首')+'</div><div class="cat-track-progress"><input id="playProgress" type="range" aria-label="播放进度" min="0" max="100" value="'+progress+'"><div><span id="catElapsed">'+catTime(progress/100*t.duration)+'</span><span>'+catTime(t.duration)+'</span></div></div><div class="cat-track-controls">'+btn(icon('prev'),'previousSong','','','上一首')+btn(icon(state.playing?'pause':'play'),'toggleMusic','','main-play','播放或暂停')+btn(icon('next'),'nextSong','','','下一首')+'</div><div class="cat-player-links">'+btn(icon('music')+' 播放列表','catTrackQueue')+btn('打开网易云 ↗','musicApp')+'</div><small class="cat-player-disclaimer">播放交互示意 · 不播放音频</small></div>'}
function catNotesView(){return '<div class="cat-notes-tabs">'+btn('便签','catNotesTab','data-tab="note"',catNotesTab==='note'?'selected':'')+btn('待办清单','catNotesTab','data-tab="todos"',catNotesTab==='todos'?'selected':'')+'</div>'+(catNotesTab==='note'?'<form data-form="catNote"><div class="cat-note-paper"><span>留给自己的话</span><textarea name="text" aria-label="便签内容" maxlength="500" rows="7">'+esc(cfg.note)+'</textarea><img src="小手机装饰素材/cat-widget-note.png" alt=""></div><button class="widget-confirm" type="submit">保存便签</button></form>':'<div class="cat-todo-summary"><img src="小手机装饰素材/cat-widget-todo.png" alt=""><div><b>今天的小事</b><p>已完成 '+cfg.todos.filter(t=>t.done).length+' / '+cfg.todos.length+'</p></div></div><div class="cat-todo-list">'+cfg.todos.map((t,i)=>'<div class="'+(t.done?'done':'')+'"><label><input type="checkbox" class="cat-todo-check" data-todo="'+i+'" '+(t.done?'checked':'')+'><span>'+esc(t.text)+'</span></label>'+btn('×','catRemoveTodo','data-index="'+i+'"','','删除待办')+'</div>').join('')+'</div><form class="cat-todo-add" data-form="catTodo">'+icon('plus')+'<input name="text" aria-label="新的待办" placeholder="记一件小事…" maxlength="80" required><button type="submit">添加</button></form>')}
const catPadOverlay=drawOverlay;
drawOverlay=function(){
 if(cfg.materialDecor!==false&&['player','catNotes','catTrackQueue'].includes(state.overlay)){
 const title=state.overlay==='player'?'音乐盒':state.overlay==='catNotes'?'随手记':'播放列表';
 const body=state.overlay==='player'?catPlayerView():state.overlay==='catNotes'?catNotesView():'<div class="cat-track-queue">'+catTracks.map((t,i)=>btn('<img src="小手机装饰素材/'+t.art+'" alt=""><div><b>'+t.title+'</b><p>'+t.artist+' · '+catTime(t.duration)+'</p></div><span>'+(i===(cfg.catTrackIndex||0)?'正在选择':'')+'</span>','catSelectTrack','data-index="'+i+'"',i===(cfg.catTrackIndex||0)?'selected':'')).join('')+'</div>';
 $('#overlay').innerHTML='<div class="overlay-shade"><section class="sheet cat-pad-sheet"><header><h2>'+title+'</h2>'+btn('×','closeOverlay','','','关闭弹窗')+'</header>'+body+'</section></div>';return;
 }
 catPadOverlay();if(cfg.materialDecor!==false&&state.overlay==='controls')$('.sheet').insertAdjacentHTML('beforeend',btn('便签与待办','catNotes','','list-row'));
};
actions.catNotes=e=>{catNotesTab=e?.dataset?.tab||'note';state.overlay='catNotes';drawOverlay()};
actions.catNotesTab=e=>{catNotesTab=e.dataset.tab;drawOverlay()};
actions.catRemoveTodo=e=>{cfg.todos.splice(+e.dataset.index,1);save();render()};
actions.catTrackQueue=()=>{state.overlay='catTrackQueue';drawOverlay()};
actions.catSelectTrack=e=>{cfg.catTrackIndex=+e.dataset.index;cfg.progress=0;save();state.overlay='player';render()};
actions.catLikeTrack=()=>{cfg.catLiked||=[];const i=cfg.catTrackIndex||0;cfg.catLiked=cfg.catLiked.includes(i)?cfg.catLiked.filter(x=>x!==i):[...cfg.catLiked,i];save();drawOverlay()};
const catPrevSong=actions.previousSong,catNextSong=actions.nextSong;
actions.previousSong=()=>{if(cfg.materialDecor===false)return catPrevSong();cfg.catTrackIndex=((cfg.catTrackIndex||0)+catTracks.length-1)%catTracks.length;cfg.progress=0;save();render()};
actions.nextSong=()=>{if(cfg.materialDecor===false)return catNextSong();cfg.catTrackIndex=((cfg.catTrackIndex||0)+1)%catTracks.length;cfg.progress=0;save();render()};
const catPadWidget=widget;
widget=function(k,i){let html=catPadWidget(k,i);if(cfg.materialDecor===false)return html;const doc=new DOMParser().parseFromString(html,'text/html');
 if(k==='music'){doc.querySelector('h3').textContent=catTrack().title;doc.querySelector('.music-copy p').textContent=catTrack().artist+' · 音乐盒'}
 if(['note','todo'].includes(k)){doc.querySelector('.material-widget-body')?.insertAdjacentHTML('beforeend',btn('编辑','catNotes','data-tab="'+(k==='note'?'note':'todos')+'"','cat-note-entry'))}
 return doc.body.innerHTML;
};
document.addEventListener('submit',e=>{const f=e.target;if(!['catTodo','catNote'].includes(f.dataset.form))return;e.preventDefault();const text=new FormData(f).get('text').trim();if(f.dataset.form==='catNote'){cfg.note=text;save();render();toast('便签已保存')}else if(text){cfg.todos.push({text,done:false});save();render()}});
document.addEventListener('change',e=>{if(e.target.matches('.cat-todo-check'))render()});
document.addEventListener('input',e=>{if(e.target.id==='playProgress'&&$('#catElapsed')){cfg.progress=+e.target.value;$('#catElapsed').textContent=catTime(catTrack().duration*cfg.progress/100)}});
document.addEventListener('click',e=>{if(cfg.materialDecor===false||state.editing||state.overlay||Date.now()<(state.ignoreClick||0)||e.target.closest('button,input,label'))return;const w=e.target.closest('[data-widget=note],[data-widget=todo]');if(w){e.preventDefault();e.stopImmediatePropagation();actions.catNotes({dataset:{tab:w.dataset.widget==='note'?'note':'todos'}})}},true);
render();
if(location.hash==='#cat-notes')actions.catNotes();

