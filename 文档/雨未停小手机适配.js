(()=>{'use strict';document.body.classList.add('rain-phone-preview');
 const leave=()=>parent.postMessage({rainPhoneExit:true},'*');
 function brand(){const label=document.querySelector('.character-top>span');if(label){label.setAttribute('role','button');label.tabIndex=0;label.title='返回谷雨';label.setAttribute('aria-label','返回谷雨全站目录');}}
 document.addEventListener('click',e=>{if(e.target.closest('.character-top>span[role=button]'))leave();});
 document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.character-top>span[role=button]')){e.preventDefault();leave();}});
 const screen=document.getElementById('screen');if(screen)new MutationObserver(brand).observe(screen,{childList:true,subtree:true});
 requestAnimationFrame(()=>{if(typeof actions!=='undefined'&&typeof actions.characterHome==='function')actions.characterHome();brand();});
})();

(()=>{'use strict';
 const paint=()=>{
  const image=document.querySelector('.character-hero>img');if(image&&!image.dataset.film){image.dataset.film='1';image.src='忧郁雨季素材/cats.jpg';}
  document.querySelectorAll('.cat-wordstickers,.character-caption .character-little-note').forEach(e=>e.hidden=true);
 };
 const root=document.getElementById('screen');if(root)new MutationObserver(paint).observe(root,{childList:true,subtree:true});paint();
})();
