/* Local fiction timeline. No prompts, timers or database writes on script load.
   A world key belongs to one save. Legacy events stay in their original save. */
(() => {
    'use strict';
    const valid = v => typeof v === 'string' && !!v.trim() && v.length <= 180;
    function requireValue(ok) { if (!ok) throw Error('无效的世界事件或知情范围'); }
    const unique = xs => [...new Set(xs)];
    function create(id, members) {
        requireValue(valid(id) && Array.isArray(members) && members.every(valid));
        return {version:1,id,members:unique(members),events:[]};
    }
    function append(state,input) {
        const {id,at,title,actors,scope='private',parent=null,type='life'}=input;
        requireValue(valid(id) && Number.isSafeInteger(at) && at>0 && valid(title) && valid(type)
            && ['private','public'].includes(scope) && Array.isArray(actors) && actors.length
            && actors.every(actor=>state.members.includes(actor)));
        const prior=parent===null?null:state.events.find(e=>e.id===parent);
        requireValue(parent===null || (prior && prior.at<=at && prior.readers.includes(actors[0])));
        const base={id,at,type,title,actors:unique(actors),scope,parent};
        const old=state.events.find(e=>e.id===id);
        if(old){
            requireValue(Object.keys(base).every(k=>JSON.stringify(base[k])===JSON.stringify(old[k])));
            return;
        }
        state.events.push({...base,readers:[...base.actors]});
    }
    function read(state,id,reader) {
        const e=state.events.find(v=>v.id===id);
        requireValue(e && e.scope==='public' && state.members.includes(reader));
        if(!e.readers.includes(reader))e.readers.push(reader);
    }
    function restore(raw) {
        requireValue(raw.version===1 && Array.isArray(raw.events));
        const state=create(raw.id,raw.members);
        for(const e of raw.events){
            append(state,e);
            for(const reader of e.readers)if(!e.actors.includes(reader))read(state,e.id,reader);
        }
        return state;
    }
    // Never pass a reader list, an unseen parent or another world's event to a character.
    function timeline(state,view='public',reader=null) {
        requireValue(['public','owner','role'].includes(view) && (view!=='role'||state.members.includes(reader)));
        const visible=state.events.filter(e=>view==='owner'||(view==='role'?e.readers.includes(reader):e.scope==='public'));
        const ids=new Set(visible.map(e=>e.id));
        return visible.map(({readers,...e})=>({...e,actors:[...e.actors],parent:ids.has(e.parent)?e.parent:null}))
            .sort((a,b)=>b.at-a.at||b.id.localeCompare(a.id));
    }
    // Render-time projection only. Deleting a source entry removes it on the next read.
    function project(raw,{theater=[],peers=[],characters=[]}={}){
        const state=restore(raw);
        const ids=new Set(state.events.map(e=>e.id));
        function add(id,e,type,people,title){
            const actors=people.map(String);
            if(!valid(id)||ids.has(id)||!actors.every(a=>state.members.includes(a))||
               !Number.isSafeInteger(e.at)||e.at<=0||!valid(title))return;
            append(state,{id,at:e.at,type,actors,title});
            ids.add(id);
        }
        for(const e of peers)if(e?.id)add('peer:'+e.id,e,'peer',[e.aId,e.bId],e.summary);
        for(const e of theater)if(e?.id)add(e.peerId?'peer:'+e.peerId:'scene:'+e.id,e,e.dice?'life':'scene',[e.charAId,e.charBId],e.summary);
        for(const c of characters)for(const h of c.happenings||[]){
            // Encounters belong to the two-person scene, never infer identity from a display name.
            if(!h||h.who)continue;
            add('life:'+(h.eventId||[c.id,h.at,h.what].join(':')),h,'life',[c.id],h.what);
        }
        for(const c of characters){
            if(!Array.isArray(c.statusLog))continue;
            for(const s of c.statusLog){
                if(s?.src==='account' && typeof s.id==='string' && s.id.startsWith('account:')){
                    add(s.id,s,'life',[c.id],String(s.label||'见闻')+' · '+String(s.activity||'').slice(0,120));
                    continue;
                }
                if(s?.src!=='todo'||typeof s.id!=='string'||!s.id.startsWith('todo:'+c.id+':'))continue;
                add(s.id,s,'life',[c.id],s.activity);
            }
        }
        return state;
    }
    // Serialize changes in one IndexedDB transaction, including concurrent tabs.
    function access(id,change){
        requireValue(valid(id));
        return new Promise((resolve,reject)=>{
            const open=indexedDB.open('gyWorldHistoryV1',1);
            open.onupgradeneeded=()=>open.result.createObjectStore('worlds',{keyPath:'id'});
            open.onerror=()=>reject(open.error);
            open.onsuccess=()=>{
                const db=open.result,tx=db.transaction('worlds',change?'readwrite':'readonly');
                const store=tx.objectStore('worlds'),request=store.get(id);
                let result,error;
                tx.oncomplete=()=>{db.close();resolve(result)};
                tx.onabort=()=>{db.close();reject(error||tx.error)};
                request.onsuccess=()=>{
                    try{
                        const current=request.result?restore(request.result):null;
                        result=change?change(current):current;
                        if(change)result?store.put(result):store.delete(id);
                    }catch(e){error=e;tx.abort()}
                };
            };
        });
    }
    window.gyWorldEvents=Object.freeze({
        create,restore,project,timeline,
        start:(id,members)=>access(id,s=>{requireValue(!s);return create(id,members)}),
        record:(id,event)=>access(id,s=>{append(s,event);return s}),
        markRead:(id,event,reader)=>access(id,s=>{read(s,event,reader);return s}),
        load:id=>access(id),
        forget:id=>access(id,()=>null)
    });
})();
