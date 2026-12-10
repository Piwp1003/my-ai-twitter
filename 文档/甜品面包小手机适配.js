(()=>{'use strict';document.body.classList.add('bakery-phone-preview');
 const leave=()=>parent.postMessage({bakeryPhoneExit:true},'*');
 function brand(){const label=document.querySelector('.character-top>span');if(label){label.setAttribute('role','button');label.tabIndex=0;label.title='返回谷雨';label.setAttribute('aria-label','返回谷雨全站目录');}}
 document.addEventListener('click',e=>{if(e.target.closest('.character-top>span[role=button]'))leave();});
 document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.character-top>span[role=button]')){e.preventDefault();leave();}});
 const screen=document.getElementById('screen');if(screen)new MutationObserver(brand).observe(screen,{childList:true,subtree:true});
 requestAnimationFrame(()=>{if(typeof actions!=='undefined'&&typeof actions.characterHome==='function')actions.characterHome();brand();});
})();
