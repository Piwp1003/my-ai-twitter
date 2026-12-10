/* Material-matched layouts for all 17 widget types. */
const widgetMaterialArt={"clock": "cat-widget-clock.png", "calendar": "cat-widget-calendar.png", "music": "cat-widget-music.png", "photo": "cat-widget-photo.png", "todo": "cat-widget-todo.png", "quote": "cat-widget-quote.png", "note": "cat-widget-note.png", "weather": "cat-widget-weather.png", "days": "cat-widget-days.png", "battery": "cat-widget-battery.png", "contact": "cat-widget-contact.png", "unread": "cat-widget-unread.png", "mood": "cat-widget-mood.png", "year": "cat-widget-year.png", "fortune": "cat-widget-fortune.png", "food": "cat-widget-food.png", "progress": "cat-widget-progress.png", "accent-heart": "cat-widget-accent-heart.png", "accent-bow": "cat-widget-accent-bow.png"};
const widgetMaterialBase=widget;
widget=function(k,i){
 const original=widgetMaterialBase(k,i);if(cfg.materialDecor===false)return original;
 const doc=new DOMParser().parseFromString(original,'text/html'),el=doc.querySelector('section');
 el.classList.add('material-widget');el.dataset.material=k;
 const remove=el.querySelector('.remove-icon');remove?.remove();
 const contents=el.innerHTML;
 el.innerHTML=(remove?.outerHTML||'')+'<div class="material-widget-body">'+contents+'</div><span class="widget-color-wash" aria-hidden="true"></span><span class="widget-collage" aria-hidden="true"><img class="widget-art" src="小手机装饰素材/'+widgetMaterialArt[k]+'" alt="" aria-hidden="true"><img class="collage-accent" src="小手机装饰素材/'+widgetMaterialArt['accent-heart']+'" alt="" aria-hidden="true"></span>';
 return el.outerHTML;
};
const beforeWidgetMaterials=decoratePhone;
decoratePhone=function(){beforeWidgetMaterials();document.querySelectorAll('.material-widget .clock-friend').forEach(e=>e.remove());document.querySelectorAll('.material-widget .album-art').forEach(e=>{e.innerHTML=icon('music')});};
const beforeWidgetGallery=widgetGallery;
widgetGallery=function(){const html=beforeWidgetGallery();if(cfg.materialDecor===false)return html;const doc=new DOMParser().parseFromString(html,'text/html');doc.querySelectorAll('.widget-card').forEach(card=>{const k=card.querySelector('[data-act=previewWidget]').dataset.k,mini=card.querySelector('.widget-mini');mini.classList.add('material-mini');mini.dataset.material=k;mini.querySelector('.svg')?.remove();mini.insertAdjacentHTML('beforeend','<span class="mini-collage"><img class="mini-art" src="小手机装饰素材/'+widgetMaterialArt[k]+'" alt=""><img class="mini-accent" src="小手机装饰素材/'+widgetMaterialArt['accent-bow']+'" alt=""></span>')});return doc.body.innerHTML};
render();
if(location.hash==='#widgets')actions.addWidget();


if(location.hash==='#cats'){cfg.materialDecor=true;actions.characterDesktop()}
