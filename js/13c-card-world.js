// 复用角色表单和世界书。原文件单独存放，不拼入任何提示词。
(()=>{
    let current=null,storage;
    const name='gyx_cardworld';
    const names=window.__gyxStoreNames||=[];
    if(!names.includes(name))names.push(name);
    function db(){
        if(!storage){
            storage=localforage.createInstance({name,storeName:'kv'});
        }
        return storage;
    }
    function offer(id,list,file,split){
        const modal=document.getElementById(id);
        if(!modal||list.length<2)return;
        const checks=[...modal.querySelectorAll(split?'.gyCardSplitPick':'.gyMultiCardPick')];
        const box=document.createElement('details');
        box.style.cssText='margin:12px 0;padding:12px;border-radius:12px;background:#eff7fa;color:#274654;font-size:14px;line-height:1.65';
        box.innerHTML=`<summary>作为一个世界导入</summary>
          <p>保留整份原卡，按上方勾选逐人核对。仅下方公共内容会建成共用世界书。个人资料分别导入，原卡附带的脚本、开场白及世界书不会自动共用。</p>
          <input aria-label="世界名" placeholder="世界名" maxlength="80">
          <textarea aria-label="公共设定" rows="3" placeholder="大家都知道的背景、地点、约定"></textarea>
          <details><summary>私事与知情人（可选）</summary>
          <p>仅在勾选者本人的私聊中使用，群聊和合写不注入。可在角色资料修改。</p>
          <textarea aria-label="私事" rows="2" placeholder="仅以下成员知道的事"></textarea><div></div></details>
          <button type="button" class="btn-post">保留原卡并逐人导入</button><p role="status"></p>`;
        const name=box.querySelector('input'),[shared,secret]=box.querySelectorAll('textarea');
        name.value=file.name.replace(/\.[^.]+$/,'').slice(0,80);
        for(const el of [name,shared,secret])el.style.cssText='display:block;width:100%;box-sizing:border-box;margin:8px 0;padding:8px;font:inherit';
        const members=checks.map(input=>{
            const d=list[Number(input.value)],c=split?d:d.data||d;
            const label=document.createElement('label'),knows=document.createElement('input');
            knows.type='checkbox';knows.disabled=!input.checked;
            label.style.cssText='display:inline-flex;gap:5px;padding:6px';
            label.append(knows,String(c.name));box.querySelector('div').append(label);
            return {input,c,knows};
        });
        modal.addEventListener('click',()=>members.forEach(({input,knows})=>{
            knows.disabled=!input.checked;if(!input.checked)knows.checked=false;
        }));
        checks.at(-1).closest('label').after(box);
        const button=box.querySelector('button'),status=box.querySelector('[role=status]');
        button.onclick=async()=>{
            const selected=members.filter(m=>m.input.checked),title=name.value.trim(),content=shared.value.trim(),note=secret.value.trim();
            if(selected.length<2||!title||!content){status.textContent='请勾选至少两人，填写世界名和公共设定。';return}
            if(note&&!selected.some(m=>m.knows.checked)){status.textContent='请指定私事的知情人。';return}
            const key=uidGen('cardworld'),world={key,title,content,filename:file.name};
            const queue=selected.map(({c,knows})=>({
                type:'card',world,note:knows.checked?note:'',
                data:split?{name:c.name,description:c.persona}:
                    {name:c.name,description:c.description||c.persona,personality:c.personality,scenario:c.scenario},
                b64Image:split?window.__gyCardSplitB64:window.__gyMultiCardB64
            }));
            modal.inert=true;
            try{
                const raw=await fileToBase64(new Blob([file],{type:'application/octet-stream'}));
                if(!raw)throw Error('原件无法读取');
                await db().setItem(key,raw);
            }catch{status.textContent='原件未保存，请检查文件和本机空间。';return}
            finally{modal.inert=false}
            if(!modal.isConnected){await db().removeItem(key);return}
            modal.remove();pendingCharImportQueue=queue;advanceCharImportQueue();
        };
    }
    function clear(){
        if(current){
            pendingCharImportQueue=pendingCharImportQueue.filter(x=>x.world!==current.world);
            if(!current.world.book)db().removeItem(current.world.key).catch(()=>{});
        }
        current=null;
        document.getElementById('gyWorldCardInfo')?.remove();
    }
    function panel(ref){
        const box=document.createElement('div');
        box.id='gyWorldCardInfo';box.className='input-group';
        const text=document.createElement('label'),btn=document.createElement('button');
        text.textContent='所属世界 · '+ref.title;
        btn.type='button';btn.className='btn-secondary';btn.textContent='下载原卡 · '+ref.filename;
        btn.onclick=async()=>{
            const raw=await db().getItem(ref.key).catch(()=>null);
            if(typeof raw!=='string'||!raw.startsWith('data:')){btn.textContent='未找到本机原件';return}
            const a=document.createElement('a');a.href=raw;a.download=ref.filename;a.click();
        };
        const input=document.createElement('textarea');
        input.placeholder='仅在此人私聊中使用的私事';input.rows=2;input.value=ref.note||'';
        input.style.width='100%';
        box.append(text,btn,input);
        document.getElementById('charName').parentElement.before(box);
        return input;
    }
    function edit(char){
        clear();
        if(char.gyCardWorld)panel(char.gyCardWorld);
    }
    function form(item){
        current=item;
        panel({...item.world,note:item.note});
    }
    function attach(char){
        const input=document.querySelector('#gyWorldCardInfo textarea');
        if(!input)return;
        if(!current){
            if(char.gyCardWorld)char.gyCardWorld.note=input.value.trim();
            return;
        }
        const world=current.world;
        if(!world.book){
            let id=Date.now();
            while(worldbooks.some(w=>String(w.id)===String(id)))id++;
            world.book=id;
            worldbooks.push({id,gyBook:{id:world.key,name:world.title,enabled:true},title:world.title+' · 公共设定',
                category:world.title,content:world.content,keywords:'',isGlobal:false,enabled:true,
                position:'after_persona',weight:50,priority:0,probability:100});
        }
        if(!char.worldbooks.includes(world.book))char.worldbooks.push(world.book);
        const {key,title,filename,book}=world;
        char.gyCardWorld={key,title,filename,book,note:input.value.trim()};
        current=null;
    }
    function privateEntry(c,scene,sessionId,entries){
        const ref=c?.gyCardWorld;
        if(!ref?.note||scene!=='chat'||sessionId==null||String(c.id)!==String(sessionId))return;
        const parent=entries.find(w=>w.id===ref.book&&w.gyBook?.id===ref.key&&!w.isGlobal);
        if(parent)entries.push({...parent,id:ref.key+'-'+c.id,title:'本人知情 · '+ref.title,content:ref.note});
    }
    window.gyCardWorld={offer,clear,edit,form,attach,privateEntry};
})();
