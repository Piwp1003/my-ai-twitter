(()=>{'use strict';
 const paint=()=>{
  const image=document.querySelector('.character-hero>img');if(image&&!image.dataset.film){image.dataset.film='1';image.src='忧郁雨季素材/cats.jpg';}
  document.querySelectorAll('.cat-wordstickers,.character-caption .character-little-note').forEach(e=>e.hidden=true);
 };
 const root=document.getElementById('screen');if(root)new MutationObserver(paint).observe(root,{childList:true,subtree:true});paint();
})();
