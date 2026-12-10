(()=>{'use strict';const A=window.GYCatPreview;
 const exit=document.createElement('button');exit.className='bakery-phone-exit';exit.textContent='↗ 返回谷雨';exit.setAttribute('aria-label','退出小手机预览，返回全站目录');exit.onclick=()=>A.navigate('more');document.body.append(exit);
 function decorate(){
  document.body.classList.toggle('is-bakery-phone',A.current()==='phone');
  document.querySelectorAll('#main .hero').forEach(hero=>{if(hero.querySelector('.bakery-cheek-face'))return;hero.insertAdjacentHTML('beforeend','<span class="bakery-cheek-face" aria-hidden="true">• ᴗ •</span><img class="bakery-cream-friend" src="./甜品面包素材/cream-friend.png" alt=""><span class="bakery-sweet-label" aria-hidden="true">刚出炉 ♡</span>');});
  document.querySelectorAll('.right .day-card').forEach(card=>{if(card.querySelector('.bakery-note-friend'))return;card.insertAdjacentHTML('beforeend','<img class="bakery-note-friend" src="./甜品面包素材/cream-heart.png" alt="">');});
 }
 document.addEventListener('guyu-cat-render',decorate);decorate();
 window.addEventListener('message',e=>{const frame=document.querySelector('#main iframe');if(e.data?.bakeryPhoneExit&&e.source===frame?.contentWindow&&A.current()==='phone')A.navigate('more');});
})();
