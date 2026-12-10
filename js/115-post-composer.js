/* Small UI adapter. Native userPost/triggerManualAIPost and pending media/quote stay intact. */
(()=>{'use strict';
const root=document.getElementById('postCreateModal'),text=document.getElementById('userPostInput');if(!root||!text)return;
const count=document.getElementById('pcCount'),options=document.getElementById('advancedPostOptions'),toggle=document.getElementById('pcOptionsToggle');
function sync(){count.textContent=Array.from(text.value).length+' 字';toggle.setAttribute('aria-expanded',String(options.style.display!=='none'));}
text.addEventListener('input',sync);
document.getElementById('pcLocationToggle').onclick=()=>{const row=document.getElementById('pcLocationRow');row.hidden=!row.hidden;document.getElementById('pcLocationToggle').setAttribute('aria-expanded',String(!row.hidden));if(!row.hidden)document.getElementById('advLoc').focus()};
toggle.onclick=()=>{options.style.display=options.style.display==='none'?'grid':'none';sync()};
window.gyComposerPublish=async()=>{const button=document.getElementById('pcPublish');if(button.disabled)return;button.disabled=true;try{await userPost()}finally{button.disabled=false;sync()}};
text.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing){e.preventDefault();gyComposerPublish()}});
new MutationObserver(()=>{if(root.style.display==='none')return;sync();if(document.getElementById('advLoc').value)document.getElementById('pcLocationRow').hidden=false;}).observe(root,{attributes:true,attributeFilter:['style']});
new MutationObserver(sync).observe(options,{attributes:true,attributeFilter:['style']});sync();
})();
