(()=>{'use strict';
 const initial=window.__gyCatOptions||{},urlQuery=new URLSearchParams(location.search);
 const query={get:key=>initial[key]??urlQuery.get(key)};
 document.body.classList.add('cat-child-embedded');
 if(query.get('software')==='1') document.body.classList.add('cat-software');
 if(query.get('decor')!=='0'){
  const sticker=document.createElement('img');sticker.className='cat-page-sticker';sticker.src='../img/phone-cat/cat-widget-accent-heart.png';sticker.alt='';document.body.append(sticker);
 }
 const wanted=query.get('tab');
 if(wanted){let attempts=0;const timer=setInterval(()=>{
  if(window.mergePreview){
   const api=window.mergePreview;
   for(const [id,g] of Object.entries(api.groups)){
    const feature=g.features.find(f=>f[1]===wanted||f[1].includes(wanted));
    if(g.title===wanted||feature){api.openPage(id);if(feature)api.choose(feature[0]);document.body.dataset.catInitialTab=wanted;clearInterval(timer);return;}
   }
  }
  const label=o=>o.textContent.trim().replace(/\s*·\s*预览$/,'');
  const selector=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>label(o)===wanted));
  if(selector){selector.value=[...selector.options].find(o=>label(o)===wanted).value;selector.dispatchEvent(new Event('change',{bubbles:true}));document.body.dataset.catInitialTab=wanted;clearInterval(timer);return;}
  const candidates=[...document.querySelectorAll('button,a,[role=tab],[role=button],[data-page],[data-view],[data-section],summary,[onclick]')].filter(e=>e.textContent.trim().includes(wanted)&&e.getBoundingClientRect().width&&e.textContent.trim().length<90).sort((a,b)=>a.textContent.trim().length-b.textContent.trim().length);
  if(candidates.length){candidates[0].click();document.body.dataset.catInitialTab=wanted;clearInterval(timer);}else if(++attempts>15)clearInterval(timer);
 },120);}
 let pending,active;
 document.addEventListener('pointerover',e=>{let el=e.target;while(el&&el!==document.body){if(el.scrollHeight>el.clientHeight+2&&/auto|scroll/.test(getComputedStyle(el).overflowY))break;el=el.parentElement;}if(!el||el===active)return;active?.classList.remove('cat-scroll-ready');active=el;clearTimeout(pending);pending=setTimeout(()=>active===el&&el.classList.add('cat-scroll-ready'),1400);},{passive:true});
 document.addEventListener('pointerout',e=>{if(active&&!active.contains(e.relatedTarget)){active.classList.remove('cat-scroll-ready');active=null;clearTimeout(pending);}},{passive:true});
})();
