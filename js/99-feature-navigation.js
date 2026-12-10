// Sidebar destinations now live in the mini-feature registry (and remain searchable).
(function(){
 const icon=path=>'<svg class="mini-nav-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
 registerMiniFeature({id:'stories',icon:icon('<path d="M4 19a3 3 0 0 1 3-3h13M7 3h13v18H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z"/>'),title:'故事',desc:'我们的故事、续写与已有篇章',cat:'回忆',onOpen:()=>switchMainView('novel')});
 registerMiniFeature({id:'letters-diary',icon:icon('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>'),title:'信件与日记',desc:'寄来的信件、TA 的日记和我的日记',cat:'回忆',onOpen:()=>switchMainView('diary')});
 registerMiniFeature({id:'anonymous-forum',icon:icon('<path d="M21 11a8 8 0 0 1-8 8H5l-3 3V11a9 9 0 0 1 19 0Z"/><path d="M7 10h10m-10 4h6"/>'),title:'匿名论坛',desc:'匿名发帖、浏览话题与参与讨论',cat:'生活',onOpen:()=>switchMainView('anonForum')});
 document.addEventListener('contextmenu',e=>{const entry=e.target.closest('#miniFeatureList .set-entry');if(entry&&entry.getAttribute('onclick')?.includes("'stories'"))openNovelCSSModal(e)});
})();
