/* Material-matched layouts for all 17 widget types. */
const widgetMaterialArt={"clock": "cat-widget-clock.svg", "calendar": "cat-widget-calendar.svg", "music": "cat-widget-music.svg", "photo": "cat-widget-photo.svg", "todo": "cat-widget-todo.svg", "quote": "cat-widget-quote.svg", "note": "cat-widget-note.svg", "weather": "cat-widget-weather.svg", "days": "cat-widget-days.svg", "battery": "cat-widget-battery.svg", "contact": "cat-widget-contact.svg", "unread": "cat-widget-unread.svg", "mood": "cat-widget-mood.svg", "year": "cat-widget-year.svg", "fortune": "cat-widget-fortune.svg", "food": "cat-widget-food.svg", "progress": "cat-widget-progress.svg", "accent-heart": "cat-widget-accent-heart.svg", "accent-bow": "cat-widget-accent-bow.svg"};
const widgetMaterialBase=widget;
widget=function(k,i){
 const original=widgetMaterialBase(k,i);if(cfg.materialDecor===false)return original;
 const doc=new DOMParser().parseFromString(original,'text/html'),el=doc.querySelector('section');
 el.classList.add('material-widget');el.dataset.material=k;
 const remove=el.querySelector('.remove-icon');remove?.remove();
 const contents=el.innerHTML;
 el.innerHTML=(remove?.outerHTML||'')+'<div class="material-widget-body">'+contents+'</div><span class="widget-color-wash" aria-hidden="true"></span><span class="widget-collage" aria-hidden="true"><img class="widget-art" src="忧郁雨季素材/'+widgetMaterialArt[k]+'" alt="" aria-hidden="true"><img class="collage-accent" src="忧郁雨季素材/'+widgetMaterialArt['accent-heart']+'" alt="" aria-hidden="true"></span>';
 return el.outerHTML;
};
const beforeWidgetMaterials=decoratePhone;
decoratePhone=function(){beforeWidgetMaterials();document.querySelectorAll('.material-widget .clock-friend').forEach(e=>e.remove());document.querySelectorAll('.material-widget .album-art').forEach(e=>{e.innerHTML=icon('music')});};
const beforeWidgetGallery=widgetGallery;
widgetGallery=function(){const html=beforeWidgetGallery();if(cfg.materialDecor===false)return html;const doc=new DOMParser().parseFromString(html,'text/html');doc.querySelectorAll('.widget-card').forEach(card=>{const k=card.querySelector('[data-act=previewWidget]').dataset.k,mini=card.querySelector('.widget-mini');mini.classList.add('material-mini');mini.dataset.material=k;mini.querySelector('.svg')?.remove();mini.insertAdjacentHTML('beforeend','<span class="mini-collage"><img class="mini-art" src="忧郁雨季素材/'+widgetMaterialArt[k]+'" alt=""><img class="mini-accent" src="忧郁雨季素材/'+widgetMaterialArt['accent-bow']+'" alt=""></span>')});return doc.body.innerHTML};
render();
if(location.hash==='#widgets')actions.addWidget();


if(location.hash==='#cats'){cfg.materialDecor=true;actions.characterDesktop()}
