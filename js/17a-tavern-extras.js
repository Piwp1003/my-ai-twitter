// 快捷回复仅生成草稿。
(()=>{
 'use strict';
 const key='gyTavernExtras.v1';
 function library(){
   const rows=JSON.parse(localStorage.getItem(key)||'[]');
   return Array.isArray(rows)?rows:[];
 }
 function importFile(d,file){
   if(!d||typeof d!=='object')return false;
   const name=String(d.name||file.replace(/\.json$/i,'')).slice(0,150);
   let entry;
   if(Array.isArray(d.qrList)){
     const items=d.qrList.filter(q=>typeof q?.message==='string'&&q.message.trim()).map(q=>({
       title:String(q.label||q.title||q.message.slice(0,36)),message:q.message,hidden:!!q.isHidden
     }));
     if(!items.length){appAlert('这套快速回复没有可用文字');return true}
     entry={name,kind:'qr',items,before:!!d.placeBeforeInput,inject:!!d.injectInput,
       color:typeof d.color==='string'&&CSS.supports('color',d.color)?d.color:'',borderOnly:!!d.onlyBorderColor};
   }else return false;
   try{
     const rows=library();
     if(!rows.some(x=>JSON.stringify(x)===JSON.stringify(entry)))rows.unshift(entry);
     localStorage.setItem(key,JSON.stringify(rows));
     appAlert('已收录 '+entry.items.length+' 条快捷回复。可从聊天功能里的「快捷回复」打开，点击填入草稿，手动发送。');
   }catch{appAlert('无法保存快捷回复，请检查本机存储空间。')}
   return true;
 }
 function node(parent,tag,text){
   const el=document.createElement(tag);
   if(text!=null)el.textContent=text;
   parent.append(el);return el;
 }
 function button(parent,label,fn){
   const b=node(parent,'button',label);b.type='button';b.onclick=fn;return b;
 }
 function open(){
   const id=currentChatSessionId,rows=globalChats[id];
   if(!id||!rows)return;
   document.getElementById('chatMoreMenu')?.classList.remove('on');
   document.getElementById('gyTavernExtras')?.close();
   const dialog=node(document.body,'dialog');dialog.id='gyTavernExtras';
   dialog.onclose=()=>dialog.remove();
   node(dialog,'style',[
    '#gyTavernExtras{box-sizing:border-box;width:min(92vw,460px);max-height:80vh;padding:16px;border:0;border-radius:18px;background:#f4f7fb;color:#203a51;overflow:auto;overflow-wrap:anywhere;font:15px/1.6 system-ui}',
    '#gyTavernExtras::backdrop{background:#12283c55}',
    '#gyTavernExtras button,#gyTavernExtras input{font:inherit;max-width:100%;padding:8px 11px;margin:4px 4px 4px 0;border:0;border-radius:10px;background:white;color:#185b82;white-space:normal}',
    '#gyTavernExtras p{white-space:pre-wrap;margin:6px 0}#gyTavernExtras article{padding:8px;margin:6px 0;background:white;border-radius:12px}',
    '#gyTavernExtras h3{margin:10px 0 4px}#gyTavernExtras button[aria-pressed=true]{color:white;background:#23658b}'
   ].join(''));
   button(dialog,'关闭',()=>dialog.close()).style.float='right';
   node(dialog,'h3','快捷回复');
   const file=node(dialog,'input');file.type='file';file.accept='.json';file.hidden=true;
   file.onchange=async()=>{
     const f=file.files[0];if(!f)return;
     try{
       if(importFile(JSON.parse((await f.text()).replace(/^\uFEFF/,'')),f.name))draw();
       else appAlert('请选择快捷回复 JSON。普通预设请从预设页导入。');
     }catch{appAlert('无法读取 JSON 文件')}
     file.value='';
   };
   button(dialog,'导入快捷回复',()=>file.click());
   const body=node(dialog,'div');
   function valid(){return currentChatSessionId===id&&globalChats[id]===rows}
   // 解析管道和嵌套条件。只解析原始模板，用户输入及变量永远当数据。
   function split(src){
     const out=[];let start=0,depth=0;
     for(let i=0;i<src.length;i++){
       const t=src.slice(i,i+2);
       if(t==='{:'){depth++;i++;continue}
       if(t===':}'){depth--;i++;continue}
       if(src[i]==='|'&&!depth&&/^\|+\s*(?:\/|$)/.test(src.slice(i))){
         out.push(src.slice(start,i).trim());
         while(src[i+1]==='|')i++;
         start=i+1;
       }
     }
     if(depth)throw Error('条件分支不完整');
     out.push(src.slice(start).trim());
     return out.filter(Boolean);
   }
   async function interactive(entry,q){
     const input=document.getElementById('chatInput'),old=input.value;
     const vars=new Map();
     let pipe='',result=null,steps=0;
     const expand=v=>v.replace(/\{\{(pipe|input|newline|user|char|getvar::[^}]+)\}\}/gi,(_,name)=>{
       if(name.startsWith('getvar::'))return vars.get(name.slice(8))||'';
       if(name==='pipe')return pipe;
       if(name==='input')return old;
       if(name==='newline')return '\n';
       return gyTavernBridge.substitudeMacros('{{'+name+'}}',{charId:id}).value;
     });
     function ask(title,choices){
       body.replaceChildren();node(body,'h3',q.title);node(body,'p',title);
       dialog.scrollTop=0;
       return new Promise((resolve,reject)=>{
         let settled=false;
         const pick=v=>{if(!settled){settled=true;resolve(v)}};
         if(choices)for(const label of choices)button(body,label,()=>pick(label));
         else{
           const box=node(body,'textarea');box.rows=4;
           box.style.cssText='box-sizing:border-box;width:100%;font:inherit;padding:8px';
           button(body,'确定',()=>pick(box.value));button(body,'跳过',()=>pick(''));box.focus();
         }
         button(body,'返回列表',()=>{if(!settled){settled=true;reject(null)}});
       });
     }
     async function run(src,depth=0){
       if(depth>12)throw Error('分支嵌套过深');
       for(const cmd of split(src)){
         if(++steps>400||!valid()||!dialog.open)throw Error('对话已变化或步骤过多');
         const m=/^\/([\w-]+)\s*([\s\S]*)$/.exec(cmd);
         if(!m)throw Error('无法识别这条命令');
         const [,op,raw]=m;
         if(op==='if'){
           const head=raw.split('{:')[0],args=Object.create(null);
           for(const a of head.matchAll(/(\w+)=("[^"]*"|\S+)/g))args[a[1]]=a[2].replace(/^"|"$/g,'');
           if(!['eq','neq'].includes(args.rule))throw Error('不支持的判断');
           const left=vars.get(args.left)??expand(args.left||''),right=expand(args.right||'');
           let level=0,start=0;const branches=[];
           for(const t of raw.matchAll(/\{:|:\}/g)){
             if(t[0]==='{:'){if(level++===0)start=t.index+2}
             else if(--level===0)branches.push(raw.slice(start,t.index));
           }
           const part=branches[(left===right)===(args.rule==='eq')?0:1];
           if(part)await run(part,depth+1);
         }else if(op==='buttons'){
           const labels=/^labels=(\[[^\n]*?\])\s*([\s\S]*)$/.exec(raw);
           if(!labels)throw Error('按钮参数不完整');
           pipe=await ask(labels[2],JSON.parse(labels[1]));
         }else if(op==='input'){
           pipe=await ask(raw.replace(/(?:okButton|cancelButton)="[^"]*"\s*/g,''));
         }else if(op==='run'){
           const next=entry.items.find(x=>x.title===expand(raw));
           if(!next)throw Error('未找到关联回复');
           await run(next.message,depth+1);
         }else if(op==='setvar'||op==='addvar'){
           const a=/^key=(\S+)\s*([\s\S]*)$/.exec(raw);
           if(!a)throw Error('变量缺少名称');
           const v=a[2]?expand(a[2].replace(/^"([\s\S]*)"$/,'$1')):op==='addvar'?' ':pipe;
           vars.set(a[1],(op==='addvar'?vars.get(a[1])||'':'')+v);
         }else if(op==='flushvar')vars.delete(raw);
         else if(op==='abort')throw null;
         else if(op==='setinput'||op==='send')result=expand(raw);
         else if(op==='hide'||op==='unhide'){
           const range=/^(\d+)(?:\s*-\s*(\d+))?$/.exec(expand(raw).trim());
           if(!range)throw Error('请输入楼层或起止范围，例如 0-3');
           const lo=+range[1],hi=+(range[2]??lo);
           if(lo>hi||hi>=rows.length)throw Error('可选楼层为 0 到 '+(rows.length-1));
           const snapshot=rows.slice(lo,hi+1);
           await ask((op==='hide'?'从后续聊天上下文隐藏':'恢复到后续聊天上下文')+'第 '+lo+'–'+hi+' 楼，保留原文。',['确认']);
           if(!valid()||!snapshot.every((m,i)=>rows[lo+i]===m))throw Error('聊天已变化');
           for(const m of snapshot)if(op==='hide')m.gyQrHidden=true;else delete m.gyQrHidden;
           saveAllData({immediate:true});
         }else if(!['echo','trigger'].includes(op))throw Error('暂不支持 /'+op+'，未执行');
       }
     }
     try{
       await run(q.message);
       if(!valid()||!dialog.open)return;
       if(result==null){draw();return}
       if(input.value!==old)throw Error('草稿已变化，请重新选择');
       if(old&&!result.includes(old)){
         const action=await ask('已有草稿，选择如何放入新内容。',['追加','替换']);
         if(!valid()||input.value!==old)return;
         if(action==='追加')result=old+'\n'+result;
       }
       input.value=result;input.dispatchEvent(new Event('input',{bubbles:true}));dialog.close();input.focus();
     }catch(e){
       if(!valid()){dialog.close();return}
       draw();if(e)node(body,'p',e.message);
     }
   }
   function draft(entry,q,hint){
     if(!valid()){dialog.close();return}
     const input=document.getElementById('chatInput'),old=input.value;
     let value=q.message.trim();
     if(/^\/(?:buttons|setvar|if|run|setinput|input\b[\s\S]*?\|)/.test(value))return interactive(entry,q);
     if(value.startsWith('/')){
       if(!/^\/(?:input|send|pass|echo|evalmacro)\s+/i.test(value)||/\|\s*\//.test(value)){
         hint.textContent='这条回复含尚未支持的酒馆命令，已保留原文，未执行。';return;
       }
       value=value.replace(/^\/\S+\s+/,'');
     }
     const contains=/\{\{input\}\}/i.test(value);
     value=value.replace(/\{\{input\}\}/gi,()=>old);
     const char=myCharacters.find(x=>String(x.id)===String(id));
     value=value.replace(/\{\{char\}\}/gi,()=>char?.name||groupChats.find(x=>String(x.id)===String(id))?.name||'');
     if(old&&!contains)value=entry.inject&&entry.before?value+' '+old:old+' '+value;
     input.value=value;
     input.dispatchEvent(new Event('input',{bubbles:true}));
     dialog.close();input.focus();
   }
   function draw(){
     body.replaceChildren();
     const list=library().filter(x=>x.kind==='qr');
     if(!list.length)node(body,'p','导入后可在这里选择快捷回复。');
     for(const entry of list){
       const section=node(body,'section');
       node(section,'h3',entry.label||entry.name);
       if(entry.kind==='qr'){
         node(section,'small','仅填入草稿，不自动发送或运行脚本。');
         const hint=node(section,'p'),regular=node(section,'div'),hidden=node(section,'details');
         node(hidden,'summary','隐藏条目');
         hidden.hidden=!entry.items.some(q=>q.hidden);
         for(const q of entry.items){
           const b=button(q.hidden?hidden:regular,q.title,()=>draft(entry,q,hint));
           if(entry.color){
             if(entry.borderOnly)b.style.border='1px solid '+entry.color;
             else b.style.backgroundColor=entry.color;
           }
         }
       }
     }
   }
   draw();dialog.showModal();
 }
 window.gyTavernExtras={open,importFile};
})();