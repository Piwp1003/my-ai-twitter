/* 手机里的真实页面使用手机屏幕断点。退出模式时还原，不修改浏览器宽度。 */
(() => {
    'use strict';
    const originals=new WeakMap(), copies=new Map();
    let pending, previousWidth = 0;
    function applyRules(rules,on,width) {
        for(const rule of rules) {
            if(rule.type===CSSRule.MEDIA_RULE) {
                const original=originals.get(rule) || rule.conditionText;
                if(/(?:min|max)-width\s*:/.test(original)) {
                    originals.set(rule,original);
                    const adapted=original.replace(/\(\s*(min|max)-width\s*:\s*([\d.]+)(px|em|rem)\s*\)/gi,(_,bound,n,unit)=>{
                        const limit=+n*(unit==='px'?1:16);
                        return (bound==='min'?width>=limit:width<=limit)?'(min-width:0px)':'(max-width:0px)';
                    });
                    const next=on?adapted:original;
                    if(rule.media.mediaText!==next) rule.media.mediaText=next;
                }
            }
            if(rule.cssRules) applyRules(rule.cssRules,on,width);
        }
    }
    function sync() {
        // Only the desktop simulator needs emulated media queries. A real
        // phone already uses its own width, including when the keyboard opens.
        const on=document.body.classList.contains('gyphm-desk');
        const width=on ? parseFloat(document.documentElement.style.getPropertyValue('--pm-sw')) || 380 : 0;
        if (!on && !previousWidth) return;
        previousWidth=width;
        if(!on) {
            for(const [link,copy] of copies){link.disabled=copy.wasDisabled;copy.style.remove();}
            copies.clear();
        }
        for(const sheet of [...document.styleSheets]) {
            const node=sheet.ownerNode;
            if(!node || node.dataset?.pmReadable || copies.has(node)) continue;
            // 外壳仍由真实浏览器宽度定位。桌面 / 锁屏 / 动画的规则不改。
            if(!sheet.href && /#gyPmHome|#gyPm\s*\{/.test(node.textContent)) continue;
            let target=sheet;
            try{void target.cssRules;}catch(e){
                if(!on || !sheet.href) continue;
                const name=decodeURIComponent(new URL(sheet.href).pathname.split('/').pop());
                const css=window.__gyPmCssSources?.[name];if(!css) continue;
                const style=document.createElement('style');style.dataset.pmReadable='1';style.textContent=css;
                node.after(style);
                copies.set(node,{style,wasDisabled:node.disabled});node.disabled=true;target=style.sheet;
            }
            try{applyRules(target.cssRules,on,width);}catch(e){console.warn('[小手机适配]',e.message);}
        }
        for(const {style} of copies.values()) try{applyRules(style.sheet.cssRules,on,width);}catch(e){}
    }
    const schedule=()=>{clearTimeout(pending);pending=setTimeout(sync,20);};
    new MutationObserver(()=>{
        if (document.body.classList.contains('gyphm-desk') !== !!previousWidth) schedule();
    }).observe(document.body,{attributes:true,attributeFilter:['class']});
    new MutationObserver(records=>{
        if(records.some(r=>!r.target.dataset?.pmReadable && [...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.dataset?.pmReadable))) schedule();
    }).observe(document.head,{childList:true});
    document.head.addEventListener('load',schedule,true);
    window.addEventListener('resize',schedule);
    window.gyPmResponsiveSync=sync;
    sync();window.__gyPmResponsiveLoaded=true;
})();
