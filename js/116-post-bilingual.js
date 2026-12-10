/* Render existing bilingual social content without changing its stored text or requesting a translation. */
(()=>{'use strict';
const legacyKeys=new WeakMap();let nextLegacy=0;
const states=new Map(),formats=new Map(),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function split(item){const raw=String(item?.text||''),stored=(!item?.gyTranslationSource||item.gyTranslationSource===raw)?[item?.translation,item?.gyxTrans,item?.zh,item?.chinese,item?.zh_CN,item?.chinese_translation,item?.translation?.text,item?.translation?.zh,item?.translation?.['zh-CN']].find(v=>typeof v==='string'&&v.trim()):'';
const tail=raw.match(/(?:\s*#[^#\n]+#\s*)+$/),suffix=tail?tail[0].trim():'',text=tail?raw.slice(0,tail.index).trim():raw;
let pair=typeof window.gyBilingualSplit==='function'?gyBilingualSplit(text,stored):{original:text,translation:stored||''};
if(!pair.translation){const tags=text.match(/<gy_translation\s*>([\s\S]*?)<\/gy_translation\s*>/i);if(tags)pair={original:text.replace(/<gy_translation\s*>[\s\S]*?<\/gy_translation\s*>/gi,'').trim(),translation:tags[1].trim()};}
// Also accept explicit labels in either order. Unlabelled Chinese-only content stays unchanged.
if(!pair.translation){const foreign='(?:原文|日文(?:原文)?|日语|英文(?:原文)?|英语|韩文|韩语|粤语|Original|Japanese|English)',zh='(?:中文(?:翻译|译文)?|翻译|译文|Chinese(?: translation)?)';let m=text.match(new RegExp('^\\s*'+foreign+'\\s*[：:]\\s*([\\s\\S]+?)\\n+\\s*'+zh+'\\s*[：:]\\s*([\\s\\S]+)$','i'));if(m)pair={original:m[1].trim(),translation:m[2].trim()};else{m=text.match(new RegExp('^\\s*'+zh+'\\s*[：:]\\s*([\\s\\S]+?)\\n+\\s*'+foreign+'\\s*[：:]\\s*([\\s\\S]+)$','i'));if(m)pair={original:m[2].trim(),translation:m[1].trim()};}}
if(pair.translation)pair.original=pair.original.replace(/^\s*(?:原文|日文(?:原文)?|日语|英文(?:原文)?|英语|韩文|韩语|粤语|Original|Japanese|English)\s*[：:]\s*/i,'').trim();
if(pair.original&&pair.translation&&pair.original!==pair.translation){if(suffix){pair.original=pair.original.trim()+'\n'+suffix;if(!pair.translation.trim().endsWith(suffix))pair.translation=pair.translation.trim()+'\n'+suffix}return pair}return{original:raw,translation:''};}
function replyKey(postId,reply){let id=reply.id;if(!id){id=legacyKeys.get(reply);if(!id){id='legacy-'+(++nextLegacy);legacyKeys.set(reply,id)}}return 'reply:'+postId+':'+id;}
function entry(item,key){const pair=split(item),fingerprint=JSON.stringify([String(item?.text||''),pair.original,pair.translation]);let state=states.get(key);if(!state||state.fingerprint!==fingerprint){state={...pair,fingerprint,originalShown:false};states.set(key,state)}return state;}
function display(item,key){const s=entry(item,key);return s.translation&&!s.originalShown?s.translation:s.original;}
function control(item,key){const s=entry(item,key);return s.translation?'<div class="gy-social-translation"><button type="button" data-gy-post-translation="'+esc(key)+'" aria-pressed="'+s.originalShown+'" aria-label="'+(s.originalShown?'显示中文翻译':'显示原文')+'">'+(s.originalShown?'显示翻译':'显示原文')+'</button></div>':'';}
function rendered(text,f){const html=f.context==='plain'?renderPlainChatText(text):formatPostText(text,f.charId,{statusContext:f.context});return f.ns!=null?namespaceInjectedIds(html,f.ns):html;}
function body(item,key,charId,context='post',ns){const s=entry(item,key),f={charId,context,ns},text=s.translation&&!s.originalShown?s.translation:s.original;if(!s.translation)return rendered(text,f);formats.set(key,f);return '<div class="gy-social-bilingual-body" data-gy-post-bilingual-body="'+esc(key)+'">'+rendered(text,f)+'</div>';}
document.addEventListener('click',e=>{const button=e.target.closest('[data-gy-post-translation]');if(!button)return;e.preventDefault();e.stopPropagation();const key=button.dataset.gyPostTranslation,state=states.get(key),f=formats.get(key);if(!state||!state.translation)return;state.originalShown=!state.originalShown;
for(const node of document.querySelectorAll('[data-gy-post-bilingual-body]'))if(node.dataset.gyPostBilingualBody===key&&f)node.innerHTML=rendered(state.originalShown?state.original:state.translation,f);
for(const b of document.querySelectorAll('[data-gy-post-translation]'))if(b.dataset.gyPostTranslation===key){b.textContent=state.originalShown?'显示翻译':'显示原文';b.setAttribute('aria-label',state.originalShown?'显示中文翻译':'显示原文');b.setAttribute('aria-pressed',String(state.originalShown));}
},true);
window.GYPostBilingual={split,display,control,body,replyKey};
})();
