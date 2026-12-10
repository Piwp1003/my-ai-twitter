(()=>{'use strict';
 const sync=()=>document.body.classList.toggle('rain-phone-shell',location.hash==='#phone');
 addEventListener('hashchange',sync);sync();
 addEventListener('message',event=>{const frame=document.querySelector('.preview-stage iframe');if(event.source===frame?.contentWindow&&event.data?.rainPhoneExit)location.hash='more';});
 const art=(name)=>'忧郁雨季素材/'+name+'.jpg';
 function photo(selector,name){document.querySelectorAll(selector).forEach(img=>{if(!img.dataset.film){img.dataset.film='1';img.src=art(name);}});}
 function decorate(){
  photo('.sidebar-note img','cats');photo('.day-card img','sparkler');photo('.listen-card img','ipod');photo('.post-picture img','snow-letter');photo('.profile-cover.mine img','rain-night');
  const brand=document.querySelector('.brand small');if(brand)brand.textContent='在没有颜色的夜里，靠近一点。';
  const label=document.querySelector('.preview-bar>span');if(label)label.textContent='谷雨 · 黑白胶片主题预览';
 }
 const root=document.getElementById('main');if(root)new MutationObserver(decorate).observe(root,{childList:true,subtree:true});decorate();
})();
