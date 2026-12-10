/* Local media and reading prototypes. Imported files stay on this device. */
const catFilmSeed=[{id:'sample-film',title:'晚风电影院',description:'一场慢下来的夜晚。',demo:true}];
const catFilms=()=>cfg.catFilms??catFilmSeed;
const catFilmUrls=new Map();let catFilmId='sample-film',catFilmTab='talk';
const catFilm=()=>catFilms().find(f=>f.id===catFilmId)||catFilms()[0];
const catBookSeed=[{id:'sample-book',title:'把日子放慢一点',parts:['傍晚的窗边\n\n窗外的风吹过树梢，把一天的忙碌轻轻翻了过去。桌上的水还温着，猫趴在书旁，偶尔动一动耳朵。\n\n她把手机翻过去，决定先读完眼前这一页。','一小段路\n\n两个人没有约定目的地，只沿着亮起路灯的街道往前走。路过面包店时，他们同时停了下来。\n\n“明天还来吗？”\n\n“好。”','留给明天\n\n有些日子没有发生大事，却因为有人一起度过，被记得很久。\n\n回家以后，她在便签上写下：下次，也一起走慢一点。'],sample:true}];
const catBooks=()=>cfg.catBooks??catBookSeed;
let catBookId='sample-book',catReadMode='shelf',catMediaSelected='ta',catReadQuote='';
const catBook=()=>catBooks().find(b=>b.id===catBookId)||catBooks()[0];
function catFilmPage(){const f=catFilm();if(!f)return '<div class="view cat-media-page">'+viewHeader('一起看电影','home')+'<div class="view-content">'+btn('添加影片','catFilmImport','','widget-confirm')+'</div></div>';
 const url=catFilmUrls.get(f.id)||f.url,notes=(cfg.catFilmNotes||[]).filter(n=>n.film===f.id);
 return '<div class="view cat-media-page">'+viewHeader('一起看电影','home')+'<div class="view-content"><div class="cat-media-heading"><div><small>AN EVENING TOGETHER</small><h1>'+esc(f.title)+'</h1></div>'+btn(icon('more'),'catFilmOptions','','','影片选项')+'</div><div class="cat-film-screen">'+(url?'<video id="catFilmVideo" data-film="'+f.id+'" src="'+esc(url)+'" controls playsinline preload="metadata"></video>':'<div class="cat-film-placeholder"><img src="忧郁雨季素材/cat-widget-clock.svg" alt=""><b>'+esc(f.title)+'</b><p>'+(f.demo?'示例封面 · 可导入本地视频': '本地视频需重新选择')+'</p>'+btn(f.demo?'选择自己的影片':'重新选择视频','catFilmFile','','','选择本地视频')+'</div>')+'</div><div class="cat-media-companion"><img src="'+portrait+'" alt=""><div><b>'+(catMediaSelected==='ta'?'桐沢宿弥':'独自观看')+'</b><p>ฅ( •ω• )ฅ 一起留一点时间</p></div>'+btn('换搭子','catMediaCompanion')+'</div><div class="cat-media-tabs">'+[['talk','聊聊'],['subtitles','字幕'],['library','片库']].map(([v,t])=>btn(t,'catFilmTab','data-tab="'+v+'"',catFilmTab===v?'selected':'')).join('')+'</div>'+(catFilmTab==='library'?'<div class="cat-media-library">'+catFilms().map(v=>btn('<img src="忧郁雨季素材/cat-widget-clock.svg" alt=""><div><b>'+esc(v.title)+'</b><p>'+(v.demo?'示例影片':v.url?'视频直链':'本地影片')+'</p></div>','catPickFilm','data-id="'+v.id+'"',v.id===f.id?'selected':'')).join('')+btn('＋ 添加影片','catFilmImport','','cat-media-add')+'</div>':catFilmTab==='subtitles'?'<div class="cat-subtitle-list">'+(f.subtitles?.length?f.subtitles.map(s=>'<p><time>'+s.time+'</time>'+esc(s.text)+'</p>').join(''):'<div class="cat-calendar-empty"><span>STILL HERE, STILL WITH YOU</span><p>还没有字幕，支持 SRT / VTT / ASS 文本。</p></div>')+btn('导入字幕','catFilmSubtitles','','cat-media-add')+'</div>':'<div class="cat-media-comments">'+notes.map(n=>'<article><small>'+esc(n.who)+' · '+n.time+'</small><p>'+esc(n.text)+'</p></article>').join('')+'<form class="cat-media-input" data-form="catFilmTalk"><input name="text" required maxlength="300" aria-label="观影讨论" placeholder="聊聊刚才的片段…"><button type="submit">记下来</button></form>'+btn('看一条角色回应示例','catFilmExample','','cat-media-example')+'<small class="cat-media-disclaimer">独立预览只记录讨论，不调用 AI。</small></div>')+'</div></div>';
}
function catReadingPage(){const b=catBook();if(catReadMode==='shelf'||!b)return '<div class="view cat-media-page">'+viewHeader('一起阅读','home')+'<div class="view-content"><div class="cat-calendar-heading"><div><small>READ AT OUR OWN PACE</small><h1>留一页，慢慢读</h1></div>'+btn(icon('plus'),'catBookImport','','photo-import','导入书籍')+'</div><div class="cat-book-shelf">'+catBooks().map((book,i)=>btn('<span class="cat-book-cover"><img src="忧郁雨季素材/'+['cat-widget-progress.svg','cat-widget-todo.svg','cat-widget-note.svg'][i%3]+'" alt=""><b>'+esc(book.title)+'</b><small>'+(book.parts.length)+' 个部分</small></span>','catOpenBook','data-id="'+book.id+'"','','阅读'+book.title)).join('')+'</div>'+btn('导入一本书','catBookImport','','cat-media-add')+'</div></div>';
 const pos=Math.min((cfg.catBookPositions||{})[b.id]||0,b.parts.length-1),notes=(cfg.catReadNotes||[]).filter(n=>n.book===b.id&&n.part===pos);
 return '<div class="view cat-reader">'+viewHeader(b.title,'catBookShelf')+'<div class="cat-reader-tools">'+btn('书架','catBookShelf')+btn('目录','catBookContents')+btn('搭子','catMediaCompanion')+btn('字号','catReadStyle')+btn('读后感','catReflection')+'</div><div class="cat-reader-body" id="catReaderText" style="font-size:'+(cfg.catReadFont||15)+'px">'+b.parts[pos].split(/\n+/).filter(Boolean).map(p=>'<p>'+esc(p)+'</p>').join('')+'</div><div class="cat-read-navigation">'+btn('上一部分','catBookStep','data-step="-1" '+(pos===0?'disabled':''))+'<span>'+(pos+1)+' / '+b.parts.length+'</span>'+btn('下一部分','catBookStep','data-step="1" '+(pos===b.parts.length-1?'disabled':''))+'</div><div class="cat-reader-discuss"><header><span>和 TA 聊聊这段</span>'+btn('引用选文','catQuoteSelection')+'</header>'+(catReadQuote?'<blockquote>'+esc(catReadQuote)+btn('×','catClearQuote')+'</blockquote>':'')+'<div class="cat-read-notes">'+notes.map(n=>'<p><b>'+esc(n.who)+'</b>'+esc(n.text)+'</p>').join('')+'</div><form class="cat-media-input" data-form="catReadTalk"><input name="text" aria-label="阅读讨论" required maxlength="300" placeholder="记一句自己的想法…"><button type="submit">记录</button></form></div></div>';
}
const catMediaGeneric=generic;
generic=function(id){if(cfg.materialDecor!==false&&id==='film')return catFilmPage();if(cfg.materialDecor!==false&&id==='reading')return catReadingPage();return catMediaGeneric(id)};
actions.catFilm=()=>{state.overlay=null;state.editing=false;openApp('film')};
actions.catRead=()=>{state.overlay=null;state.editing=false;openApp('reading')};
actions.catFilmTab=e=>{catFilmTab=e.dataset.tab;render()};
actions.catPickFilm=e=>{catFilmId=e.dataset.id;catFilmTab='talk';render()};
actions.catFilmImport=()=>{state.overlay='catFilmImport';drawOverlay()};
actions.catFilmOptions=()=>{state.overlay='catFilmOptions';drawOverlay()};
actions.catFilmFile=()=>{$('#catFilmInput').click()};
actions.catFilmSubtitles=()=>{$('#catSubtitleInput').click()};
actions.catFilmExample=()=>{const f=catFilm();cfg.catFilmNotes=[...(cfg.catFilmNotes||[]),{film:f.id,who:'角色回应示例',time:'此刻',text:'等看完这段，我们再说说喜欢的地方。'}];save();render()};
actions.catMediaCompanion=()=>{state.overlay='catMediaCompanion';drawOverlay()};
actions.catSetCompanion=e=>{catMediaSelected=e.dataset.who;state.overlay=null;render()};
actions.catBookImport=()=>{state.overlay='catBookImport';drawOverlay()};
actions.catBookFile=()=>{$('#catBookInput').click()};
actions.catBookShelf=()=>{catReadMode='shelf';state.overlay=null;render()};
actions.catOpenBook=e=>{catBookId=e.dataset.id;catReadMode='reader';catReadQuote='';state.overlay=null;render()};
actions.catBookStep=e=>{const b=catBook(),pos=(cfg.catBookPositions||{})[b.id]||0;cfg.catBookPositions||={};cfg.catBookPositions[b.id]=Math.max(0,Math.min(b.parts.length-1,pos+(+e.dataset.step)));catReadQuote='';save();render()};
actions.catBookContents=()=>{state.overlay='catBookContents';drawOverlay()};
actions.catJumpBook=e=>{cfg.catBookPositions||={};cfg.catBookPositions[catBook().id]=+e.dataset.part;save();state.overlay=null;catReadQuote='';render()};
actions.catReadStyle=()=>{state.overlay='catReadStyle';drawOverlay()};
actions.catReadFont=e=>{cfg.catReadFont=+e.dataset.size;save();state.overlay=null;render()};
actions.catReflection=()=>{state.overlay='catReflection';drawOverlay()};
actions.catQuoteSelection=()=>{const selection=getSelection();if(!selection?.toString().trim()||!$('#catReaderText').contains(selection.anchorNode)){toast('先选中原文中的一段文字');return}catReadQuote=selection.toString().trim().slice(0,300);render()};
actions.catClearQuote=()=>{catReadQuote='';render()};
function catAddBook(title,text){if(!text.trim())return;const parts=text.split(/\n\s*\n/).flatMap(t=>{const result=[];for(let i=0;i<t.length;i+=800)result.push(t.slice(i,i+800));return result}).filter(t=>t.trim());const id='book-'+Date.now();cfg.catBooks=[...catBooks(),{id,title:title.trim()||'未命名的书',parts}];catBookId=id;catReadMode='reader';state.overlay=null;state.screen='generic';state.app='reading';save();render()}
const catMediaOverlay=drawOverlay;
drawOverlay=function(){
 const key=state.overlay;
 let body='',title='';
 if(key==='catFilmImport'){title='添加影片';body=btn('选择本地视频','catFilmFile','','list-row')+'<form data-form="catFilmUrl"><label>片名<input name="title" required maxlength="60"></label><label>视频直链<input name="url" type="url" required placeholder="https://…/video.mp4"></label><button class="widget-confirm" type="submit">加入片库</button></form><p class="cat-media-disclaimer">视频不写入预览存储；本地文件刷新后需重新选择。</p>'}
 else if(key==='catFilmOptions'){title='观影选项';body=btn('换一部影片','catFilmImport','','list-row')+btn('导入字幕','catFilmSubtitles','','list-row')+btn('选择一起看的搭子','catMediaCompanion','','list-row')+'<p class="cat-media-disclaimer">角色发言、观影感想和邀请在正式接入时沿用原功能；本预览不会调用模型。</p>'}
 else if(key==='catMediaCompanion'){title='留个位置给谁';body='<div class="cat-companion-options">'+btn('<img src="'+portrait+'" alt=""><span>桐沢宿弥</span>','catSetCompanion','data-who="ta"',catMediaSelected==='ta'?'selected':'')+btn('<img src="忧郁雨季素材/cat-friend.svg" alt=""><span>先自己待一会儿</span>','catSetCompanion','data-who="me"',catMediaSelected==='me'?'selected':'')+'</div>'}
 else if(key==='catBookImport'){title='导入书籍';body=btn('选择文件 · TXT / DOCX / PDF / EPUB','catBookFile','','list-row')+'<form data-form="catBookPaste"><label>书名<input name="title" maxlength="80" placeholder="给这段文字取个名字"></label><label>粘贴正文<textarea name="text" rows="5" required placeholder="也可以直接粘贴想一起读的文字…"></textarea></label><button class="widget-confirm">加入书架</button></form><p class="cat-media-disclaimer">原功能的 PDF / EPUB / 在线找书入口在正式接入时保留；当前独立预览支持 TXT、DOCX 和粘贴文字。</p>'}
 else if(key==='catBookContents'){title='目录';const b=catBook();body='<div class="cat-reader-contents">'+b.parts.map((p,i)=>btn('<span>'+String(i+1).padStart(2,'0')+'</span>'+esc(p.split('\n')[0].slice(0,32)),'catJumpBook','data-part="'+i+'"')).join('')+'</div>'}
 else if(key==='catReadStyle'){title='阅读字号';body='<div class="size-options">'+[14,16,18].map(size=>btn(size+' px','catReadFont','data-size="'+size+'"',cfg.catReadFont===size?'selected':'')).join('')+'</div>'}
 else if(key==='catReflection'){title='读完，留一句';body='<form data-form="catReadReflection"><label>自己的读后感<textarea name="text" rows="6" maxlength="2000">'+esc((cfg.catReflections||{})[catBook().id]||'')+'</textarea></label><button class="widget-confirm">保存读后感</button></form><p class="cat-media-disclaimer">本预览手动记录；正式版保留原角色读后感生成入口。</p>'}
 else{return catMediaOverlay()}
 $('#overlay').innerHTML='<div class="overlay-shade"><section class="sheet"><header><h2>'+title+'</h2>'+btn('×','closeOverlay','','','关闭弹窗')+'</header>'+body+'</section></div>';
};
function catMakeInput(id,accept){const e=document.createElement('input');e.type='file';e.id=id;e.accept=accept;e.hidden=true;document.body.append(e);return e}
const catFilmInput=catMakeInput('catFilmInput','video/*'),catSubtitleInput=catMakeInput('catSubtitleInput','.srt,.vtt,.ass,.txt'),catBookInput=catMakeInput('catBookInput','.txt,.docx,.pdf,.epub');
catFilmInput.onchange=()=>{const f=catFilmInput.files[0];if(!f)return;const current=catFilm();const id=current&&!current.demo&&!current.url?current.id:'film-'+Date.now();cfg.catFilms=[...catFilms().filter(v=>v.id!==id),{id,title:f.name.replace(/\.[^.]+$/,''),local:true}];catFilmUrls.set(id,URL.createObjectURL(f));catFilmId=id;catFilmTab='talk';state.overlay=null;save();render();catFilmInput.value=''};
catSubtitleInput.onchange=async()=>{const file=catSubtitleInput.files[0];if(!file)return;const text=await file.text(),lines=text.replace(/\r/g,'').split('\n'),subtitles=[];for(let i=0;i<lines.length;i++){if(lines[i].includes('-->')){const time=lines[i].split('-->')[0].trim();let words=[];while(i+1<lines.length&&lines[i+1].trim())words.push(lines[++i]);subtitles.push({time,text:words.join(' ').replace(/<[^>]*>/g,'')})}}if(!subtitles.length&&/\.ass$/i.test(file.name)){for(const row of lines){if(/^Dialogue:/i.test(row)){const cols=row.replace(/^Dialogue:\s*/i,'').split(',');if(cols.length>=10)subtitles.push({time:cols[1].trim(),text:cols.slice(9).join(',').replace(/\{[^}]*\}/g,'').replace(/\\N/g,' ')})}}}if(!subtitles.length){toast('没有识别到带时间轴的字幕');return}const f=catFilm();cfg.catFilms=catFilms().map(v=>v.id===f.id?{...v,subtitles}:v);catFilmTab='subtitles';state.overlay=null;save();render();catSubtitleInput.value=''};
catBookInput.onchange=async()=>{const f=catBookInput.files[0];if(!f)return;if(/\.(pdf|epub)$/i.test(f.name)){toast('此独立预览暂不解析 PDF / EPUB，正式接入时沿用原导入器');catBookInput.value='';return}if(f.size>3*1024*1024){toast('独立预览请使用 3 MB 以内的文件');return}try{const text=/\.docx$/i.test(f.name)?(await mammoth.extractRawText({arrayBuffer:await f.arrayBuffer()})).value:await f.text();catAddBook(f.name.replace(/\.[^.]+$/,''),text)}catch{toast('未能读取文件，请使用 TXT 或粘贴正文')}catBookInput.value=''};
document.addEventListener('submit',e=>{const f=e.target;if(!['catFilmUrl','catFilmTalk','catBookPaste','catReadTalk','catReadReflection'].includes(f.dataset.form))return;e.preventDefault();const d=Object.fromEntries(new FormData(f));
 if(f.dataset.form==='catFilmUrl'){try{const u=new URL(d.url);if(!['http:','https:'].includes(u.protocol))throw 0;const id='film-'+Date.now();cfg.catFilms=[...catFilms(),{id,title:d.title.trim(),url:u.href}];catFilmId=id;state.overlay=null;save();render()}catch{toast('请填写有效的视频直链')}return}
 if(f.dataset.form==='catBookPaste'){catAddBook(d.title,d.text);return}
 if(f.dataset.form==='catReadReflection'){cfg.catReflections||={};cfg.catReflections[catBook().id]=d.text.trim();save();state.overlay=null;render();return}
 if(!d.text.trim())return;
 if(f.dataset.form==='catFilmTalk'){cfg.catFilmNotes=[...(cfg.catFilmNotes||[]),{film:catFilm().id,who:'我',time:'此刻',text:d.text.trim()}]}
 if(f.dataset.form==='catReadTalk'){const b=catBook(),part=(cfg.catBookPositions||{})[b.id]||0;cfg.catReadNotes=[...(cfg.catReadNotes||[]),{book:b.id,part,who:'我',text:(catReadQuote?'「'+catReadQuote+'」 ':'')+d.text.trim()}];catReadQuote=''}
 save();render();
});
document.addEventListener('error',e=>{if(e.target.id==='catFilmVideo')toast('视频无法载入，请检查直链或重新选择本地文件')},true);
render();
if(location.hash==='#cat-film')actions.catFilm();


document.addEventListener('timeupdate',e=>{const v=e.target;if(v.id!=='catFilmVideo')return;cfg.catFilmPositions||={};cfg.catFilmPositions[v.dataset.film]=v.currentTime;if(!v._lastStored||Math.abs(v.currentTime-v._lastStored)>3){v._lastStored=v.currentTime;save()}},true);
document.addEventListener('pause',e=>{if(e.target.id==='catFilmVideo')save()},true);
document.addEventListener('loadedmetadata',e=>{const v=e.target;if(v.id!=='catFilmVideo')return;const position=cfg.catFilmPositions?.[v.dataset.film];if(position&&Number.isFinite(v.duration))v.currentTime=Math.min(position,Math.max(0,v.duration-.1))},true);
