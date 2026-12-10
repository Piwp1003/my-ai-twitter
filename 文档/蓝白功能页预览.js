const $=s=>document.querySelector(s);
const gift='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h18v4H3ZM5 12v9h14v-9M12 8v13"/><path d="M12 8c-7 0-6-6-3-5 2 0 3 5 3 5Zm0 0c7 0 6-6 3-5-2 0-3 5-3 5Z"/></svg>';
let selectedTab='active',serial=10,timer;
let records=[
{id:1,person:'林',text:'今晚 23:00 前放下手机',by:'ta',time:'23:00',reward:'周末一起看一部电影',done:null},
{id:2,person:'林',text:'晚饭后出去走一会儿',by:'me',time:'19:30',reward:'',done:null},
{id:3,person:'林',text:'记得好好吃早餐',by:'ta',time:'12月1日',reward:'一杯你想喝的',done:true},
{id:4,person:'林',text:'把今天想说的话写下来',by:'ta',time:'11月30日',reward:'一个很久的抱抱',done:true},
{id:5,person:'林',text:'今天早点睡',by:'ta',time:'11月29日',reward:'一起看电影',done:false},
{id:6,person:'林',text:'出门走十分钟',by:'ta',time:'11月28日',reward:'陪你去散步',done:true}];
function toast(text){$('.toast').textContent=text;$('.toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('.toast').hidden=true,2300)}
function render(){const person=$('#person').value,all=records.filter(r=>r.person===person),active=all.filter(r=>r.done===null),past=all.filter(r=>r.by==='ta'&&r.done!==null),done=past.filter(r=>r.done);$('#activeCount').textContent=active.length;$('#activeBadge').textContent=active.length;$('#successRate').innerHTML=(past.length?Math.round(done.length/past.length*100):0)+'<em>%</em>';$('#rewardCount').textContent=done.length;
const list=$('#promiseList');list.replaceChildren();all.filter(r=>selectedTab==='active'?r.done===null:r.done!==null).forEach(r=>{
 const article=document.createElement('article');article.className='promise';const top=document.createElement('div');top.className='promise-top';const avatar=document.createElement('span');avatar.className='avatar';avatar.textContent=r.person[0];const origin=document.createElement('small');origin.textContent=r.by==='ta'?r.person+' 跟你约的':'你跟 '+r.person+' 约的';const time=document.createElement('time');time.textContent=r.done===null?r.time+' 检查':r.time;top.append(avatar,origin,time);const h=document.createElement('h2');h.textContent=r.text;article.append(top,h);
 if(r.reward){const reward=document.createElement('p');reward.className='reward';reward.innerHTML=gift;const text=document.createElement('span');text.textContent='做到了就奖励：'+r.reward;reward.append(text);article.append(reward)}
 const actions=document.createElement('div');actions.className='promise-actions';if(r.done===null){[true,false].forEach(ok=>{const b=document.createElement('button');b.type='button';b.textContent=ok?(r.by==='ta'?'做到了':'TA 做到了'):'没做到';b.onclick=()=>{r.done=ok;r.time='今天';render();toast(ok?'已经记下这次做到的小事':'已经记下，下次再一起努力')};actions.append(b)})}else{const status=document.createElement('span');status.className=r.done?'status':'status muted';status.textContent=r.done?'已做到':'没做到';actions.append(status)}article.append(actions);list.append(article)
});if(!list.children.length){const p=document.createElement('p');p.className='hint';p.style.padding='30px 0';p.textContent=selectedTab==='active'?'现在没有进行中的约定，定一个小约定吧。':'还没有以前的约定。';list.append(p)}$('.ask-row').hidden=selectedTab!=='active'}
$('#person').onchange=render;
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{selectedTab=b.dataset.tab;document.querySelectorAll('[data-tab]').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',String(x===b))});render()});
$('#newButton').onclick=()=>{$('#newPerson').value=$('#person').value;$('#newDialog').showModal()};$('#newDialog [data-close]').onclick=()=>$('#newDialog').close();
$('#promiseForm').onsubmit=e=>{e.preventDefault();const text=$('#promiseText').value.trim();if(!text){$('#promiseText').focus();return}records.unshift({id:++serial,person:$('#newPerson').value,text,by:'me',time:$('#promiseTime').value,reward:'',done:null});$('#person').value=$('#newPerson').value;$('#newDialog').close();$('#promiseForm').reset();document.querySelector('[data-tab=active]').click();toast('约好了（仅保存在本次预览）')};
$('#askButton').onclick=()=>{records.unshift({id:++serial,person:$('#person').value,text:'今天记得好好喝水',by:'ta',time:'21:00',reward:'一个很久的抱抱',done:null});render();toast('已添加一条示例约定，未调用 API')};
$('#settingsButton').onclick=()=>$('#settingsDialog').showModal();$('#sidebarButton').onclick=()=>{$('#sidebar').showModal();$('#sidebarButton').setAttribute('aria-expanded','true')};$('#sidebar').addEventListener('close',()=>$('#sidebarButton').setAttribute('aria-expanded','false'));
document.querySelectorAll('[data-explain]').forEach(b=>b.onclick=()=>{$('#infoTitle').textContent=b.dataset.explain;$('#infoDialog').showModal()});
document.querySelectorAll('.close').forEach(b=>b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg>');
document.querySelectorAll('.scroll-body,dialog,.desktop-nav').forEach(el=>{let dwell;const hide=()=>{clearTimeout(dwell);el.classList.remove('scrollbar-visible')};const arm=()=>{hide();dwell=setTimeout(()=>el.classList.add('scrollbar-visible'),1200)};el.addEventListener('pointerenter',arm);el.addEventListener('pointermove',arm);el.addEventListener('pointerleave',hide);el.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')hide()})});
render();
