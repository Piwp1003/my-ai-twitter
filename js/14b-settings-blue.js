// Keep runtime-added settings entries in the same outline icon style.
(function () {
 function init() {
  const menu = document.querySelector('#setIndex .set-menu');
  if (!menu) return;
  const paths = {
   '使用指南':'<path d="M4 4h6l2 2 2-2h6v15h-6l-2 2-2-2H4ZM12 6v15"/>',
   '客服':'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="m5 5 4 4m6 6 4 4M5 19l4-4m6-6 4-4"/>',
   '下载安装包':'<path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/>',
   '全部开关':'<path d="M5 3v18M12 3v18M19 3v18M2 8h6m1 8h6m1-9h6"/>',
   '注入内容管理':'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h4"/>'
  };
  function paint() {
   menu.querySelectorAll('.set-entry-ico:not(:has(svg))').forEach(icon => {
    const title = icon.parentElement.querySelector('.set-entry-title')?.textContent || '';
    const p = paths[title] || '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 8h8m-8 4h8m-8 4h5"/>';
    icon.setAttribute('aria-hidden','true');
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
   });
  }
  paint();
  new MutationObserver(paint).observe(menu,{childList:true,subtree:true});
 }
 if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
