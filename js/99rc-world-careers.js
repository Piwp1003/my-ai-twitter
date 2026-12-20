/* 职业作品只保存经过校验的绘图、音符或关卡数据。 */
window.gyCareer=(()=>{
'use strict';
const labels={art:'画师',music:'音乐人',game:'独立游戏制作人'};
const titles={art:'数字插画',music:'器乐短曲',game:'灯阵解谜'};
const specs={
 art:'画一幅有明确主体、远近层次和留白的原创风景插画。600×470 画布，左上为原点。data 为 {"sky":["#六位色值","#六位色值"],"shapes":[["#颜色","M0 300 Q200 150 600 330 L600 470 L0 470 Z"],["#颜色",120,150,40]]}。颜色仅用 #RRGGBB。按从远到近顺序绘制 12 至 35 个图形，每个为填色和 SVG 路径数据（只用 M L Q C Z 和数字），或填色和圆心 x,y,半径。用小细节和光影增加画面丰富度。',
 music:'写一首 24 秒的原创器乐曲，4/4 拍，八小节，旋律有动机和变化。data 为 {"melody":[音符],"chords":[和弦]}。melody 恰好 64 个八分音符，MIDI 整数 55 到 88，休止为 0。chords 为 8 个三和弦，每个是含三个 36 到 67 的 MIDI 整数的数组，逐小节配合旋律。',
 game:'设计一关三乘三灯阵益智游戏。点一盏会切换自身和上下左右的灯，目标是全亮。data 为 {"steps":[1,4,6,9],"ending":"通关时揭晓的一句话"}。steps 为从全亮倒推关卡所按的 3 到 7 个不重复灯号，从左上角逐行编号 1 到 9。自选布局、故事和结局，简介写玩家任务，不泄露解法。'
};
const text=(v,n=120)=>typeof v==='string'?v.trim().slice(0,n):'';
const color=v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v);
const num=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
function valid(k,d){
 if(!d)return false;
 if(k==='art')return Array.isArray(d.sky)&&d.sky.length===2&&d.sky.every(color)&&Array.isArray(d.shapes)&&num(d.shapes.length,4,50)&&d.shapes.every(s=>Array.isArray(s)&&color(s[0])&&
   ((s.length===4&&s.slice(1).every(v=>Number.isFinite(v)&&Math.abs(v)<2000)&&s[3]>0)||
    (s.length===2&&typeof s[1]==='string'&&/^M[0-9MLQCZmlqcz., +\-]{4,600}$/i.test(s[1]))));
 if(k==='music')return Array.isArray(d.melody)&&d.melody.length===64&&d.melody.every(n=>n===0||num(n,55,88))&&d.melody.filter(Boolean).length>=12&&Array.isArray(d.chords)&&d.chords.length===8&&d.chords.every(c=>Array.isArray(c)&&c.length===3&&c.every(n=>num(n,36,67)));
 return k==='game'&&Array.isArray(d.steps)&&num(d.steps.length,3,7)&&new Set(d.steps).size===d.steps.length&&d.steps.every(n=>num(n,1,9))&&!!text(d.ending);
}
// Normalize common model formatting without inventing missing notes or puzzle moves.
function decode(raw,kind){
 if(typeof raw!=='string'||raw.length>100000)return;
 const start=raw.indexOf('{'),end=raw.lastIndexOf('}');
 if(start<0||end<=start)return;
 let obj;
 try{obj=JSON.parse(raw.slice(start,end+1))}catch{return}
 const d=obj?.data;
 if(!d)return;
 const numeric=v=>typeof v==='string'&&/^\d{1,3}$/.test(v.trim())?Number(v):v;
 const hex=v=>typeof v==='string'&&/^#?[a-f\d]{6}$/i.test(v.trim())?'#'+v.trim().replace('#','').toLowerCase():v;
 let data;
 if(kind==='music'&&Array.isArray(d.melody)&&Array.isArray(d.chords)){
    data={melody:d.melody.flat().map(numeric),chords:d.chords.map(c=>Array.isArray(c)?c.map(numeric):null)};
 }else if(kind==='art'&&Array.isArray(d.sky)&&Array.isArray(d.shapes)){
    data={sky:d.sky.map(hex),shapes:d.shapes.map(s=>Array.isArray(s)?[hex(s[0]),...s.slice(1).map(v=>typeof v==='string'?numeric(v.trim()):v)]:null)};
 }else if(kind==='game'&&Array.isArray(d.steps)){
    data={steps:d.steps.map(numeric).sort((a,b)=>a-b),ending:text(d.ending)};
 }
 if(!valid(kind,data))return;
 return {...obj,data};
}
function wav(buffer){
 const samples=buffer.getChannelData(0),view=new DataView(new ArrayBuffer(44+samples.length*2));
 const tag=(i,str)=>[...str].forEach((c,j)=>view.setUint8(i+j,c.charCodeAt(0)));
 const u32=(i,n)=>view.setUint32(i,n,true),u16=(i,n)=>view.setUint16(i,n,true);
 tag(0,'RIFF');u32(4,view.byteLength-8);tag(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,1);
 u32(24,buffer.sampleRate);u32(28,buffer.sampleRate*2);u16(32,2);u16(34,16);
 tag(36,'data');u32(40,samples.length*2);
 for(let i=0;i<samples.length;i++){
    const fade=Math.min(1,(samples.length-i)/(.03*buffer.sampleRate));
    view.setInt16(44+i*2,Math.round(32767*fade*Math.max(-1,Math.min(1,samples[i]))),true);
 }
 return new Blob([view],{type:'audio/wav'});
}
async function create(api,person,kind,book,plan){
 const life=(person.happenings||[]).slice(-3).map(h=>text(h?.what,100)).filter(Boolean);
 const context={作者:person.name,性格:text(person.persona,1500),灵感素材:life,系列:book?.title,目标:plan?.target,过往作品:book?.chapters.slice(-4).map(c=>c.content)};
 const r=await callChatCompletionAPI(api,[
  {role:'system',content:'你是一位'+labels[kind]+'。根据角色个性和生活素材创作新作品，避免重复，勿泄露私人资料。只输出一个 JSON 对象，格式为 {"series":"系列名","title":"本件作品名","intro":"简短作品简介","note":"第一人称创作手记","idea":"下次灵感","invite":"用本人语气邀请对方欣赏作品，30字以内，不透露隐私和解法","data":{}}。'+specs[kind]},
  {role:'user',content:JSON.stringify(context)}
 ],0);
 let raw=r?.choices?.[0]?.message?.content||'';
 if(typeof raw==='string'&&typeof extractReasoningForNovel==='function')raw=extractReasoningForNovel(raw).rest;
 const o=decode(raw,kind);
 if(!text(o?.title)||!text(o?.intro)||!valid(kind,o?.data))throw Error(titles[kind]+'数据不完整，未保存。');
 const title=text(o.title,40);
 return {series:book?.title||text(o.series,40)||title,content:title+' · '+text(o.intro,240),journalNote:text(o.note,240),journalIdea:text(o.idea),journalInvite:text(o.invite,70),piece:{title,kind,data:o.data}};
}
function drawArt(data,scale){
    const canvas=document.createElement('canvas');canvas.width=600*scale;canvas.height=470*scale;
    const g=canvas.getContext('2d');g.scale(scale,scale);
    const sky=g.createLinearGradient(0,0,0,470);
    data.sky.forEach((c,i)=>sky.addColorStop(i,c));g.fillStyle=sky;g.fillRect(0,0,600,470);
    for(const [fill,x,y,r] of data.shapes){
      g.fillStyle=fill;
      if(typeof x==='string')g.fill(new Path2D(x));
      else{g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill()}
    }
    return canvas;
}
function mount(container,piece,id){
 const {kind,data}=piece||{};
 if(!valid(kind,data)){container.textContent='作品数据不完整';return}
 const root=container.attachShadow({mode:'open'});
 root.innerHTML='<style>'+css+'</style><section></section>';
 const area=root.querySelector('section');

 let ctx,timer,offset=0,start=0,active=false;
 function exporter(ext,make){
    const button=document.createElement('button'),status=document.createElement('small');
    button.className='export';button.textContent='保存 '+ext.toUpperCase();
    status.setAttribute('role','status');area.append(button,status);
    button.onclick=async()=>{
       button.disabled=true;status.textContent='正在导出…';
       try{
          const blob=await make();
          if(!blob||!blob.size)throw Error();
          if(!container.isConnected)return;
          const a=document.createElement('a'),url=URL.createObjectURL(blob);
          a.download=(text(piece.title,50).replace(/[\\/:*?"<>|\x00-\x1f]/g,'_')||titles[kind])+'.'+ext;
          a.href=url;area.append(a);a.click();a.remove();
          setTimeout(()=>URL.revokeObjectURL(url),60000);status.textContent='已请求下载';
       }catch{status.textContent='导出失败，请换用支持下载的浏览器。'}
       finally{button.disabled=false}
    };
 }
 if(kind==='art'){
    const canvas=drawArt(data,2);
    area.innerHTML='<button id="art"><span>放大查看</span></button><dialog><button>关闭大图</button></dialog>';
    const btn=area.querySelector('#art'),dialog=area.querySelector('dialog');
    btn.prepend(canvas);
    exporter('png',()=>new Promise(resolve=>canvas.toBlob(resolve,'image/png')));
    btn.onclick=()=>{dialog.prepend(canvas);dialog.showModal()};
    dialog.querySelector('button').onclick=()=>dialog.close();
    dialog.onclose=()=>btn.prepend(canvas);
 }else if(kind==='music')music();else game();
 const parent=container.getRootNode(),dialog=parent.host.closest('dialog');
 function cleanup(){
    stop();observer.disconnect();dialog.removeEventListener('close',cleanup);window.removeEventListener('pagehide',cleanup);
 }
 const observer=new MutationObserver(()=>{if(!container.isConnected)cleanup()});
 observer.observe(parent,{childList:true,subtree:true});
 dialog.addEventListener('close',cleanup);window.addEventListener('pagehide',cleanup);
function stop(){
 clearInterval(timer);
 if(ctx)ctx.close();
 ctx=null;active=false;
}
function music(){
 const {melody,chords}=data;
 area.innerHTML='<div class="player"><button class="play" aria-label="播放">▶</button><div class="wave">'+melody.map(n=>'<i style="height:'+(n?12+(n-67)*1.8:5)+'px"></i>').join('')+'</div></div><div class="clock"><small id="pos">00:00</small><small>00:24</small></div><p role="status"></p>';
 const btn=area.querySelector('button'),bars=area.querySelectorAll('i');
 function update(){
   area.querySelector('#pos').textContent='00:'+String(Math.floor(offset)).padStart(2,'0');
   bars.forEach((b,i)=>b.style.background=i<offset/.375?'#159fe6':'');
   btn.textContent=active?'Ⅱ':'▶';btn.setAttribute('aria-label',active?'暂停':'播放');
 }
 function schedule(ctx,start,offset){
 function sound(n,t,length,v){
    if(!n||t+length<=offset)return;
    const freq=440*Math.pow(2,(n-69)/12);
    for(const k of [1,2,3]){
      const osc=ctx.createOscillator(),gain=ctx.createGain();
      const elapsed=Math.max(0,offset-t),at=start+Math.max(t,offset);
      osc.frequency.value=freq*k;
      const peak=v/(k*k)*Math.exp(-6*elapsed/length);
      gain.gain.setValueAtTime(0,at);
      gain.gain.linearRampToValueAtTime(peak,at+.012);
      gain.gain.exponentialRampToValueAtTime(.00001,at+.015+length-elapsed);
      osc.connect(gain).connect(ctx.destination);osc.start(at);osc.stop(at+length-elapsed+.03);
    }
 }
      melody.forEach((n,i)=>sound(n,i*.375,1.35,.105));
      chords.forEach((c,i)=>[0,1,2,1].forEach((k,j)=>sound(c[k],i*3+j*.75,1.75,.069)));
 }
 exporter('wav',async()=>{
    const offline=new OfflineAudioContext(1,44100*24,44100);
    schedule(offline,0,0);
    return wav(await offline.startRendering());
 });
 btn.onclick=async()=>{
    if(active){offset=Math.max(0,ctx.currentTime-start);stop();update();return}
    try{
      if(window.gymNowInfo?.()?.playing)window.gymToggle?.();
      const audio=ctx=new AudioContext();active=true;update();await audio.resume();if(audio!==ctx)return;
      start=ctx.currentTime+.04-offset;
      schedule(ctx,start,offset);
      timer=setInterval(()=>{offset=Math.max(0,ctx.currentTime-start);if(offset>=24){stop();offset=0}update()},80);
    }catch{stop();update();area.querySelector('[role=status]').textContent='当前浏览器无法播放合成音频。'}
 };
}
function game(){
 area.innerHTML='<p>点一盏灯，它和上下左右的灯都会切换明暗。把九盏灯全部点亮，完成挑战。</p><div class="grid"></div><div class="line"><span id="status" role="status"></span><button id="hint">提示</button><button id="reset">重新开始</button></div><p id="msg"></p>';
 const grid=area.querySelector('.grid'),state=area.querySelector('#status'),msg=area.querySelector('#msg');
 const saveKey='gyLamp.v1.'+id;
 let mask,moves,best=null;
 const initial=data.steps.map(n=>n-1).reduce((m,i)=>flip(m,i),511);

 function flip(m,i){return m^(1<<i)^(i%3?1<<(i-1):0)^(i%3<2?1<<(i+1):0)^(i>2?1<<(i-3):0)^(i<6?1<<(i+3):0)}
 for(let i=0;i<9;i++){
    const b=document.createElement('button');
    b.setAttribute('aria-label','第'+(i+1)+'盏灯');
    b.innerHTML='<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18 37h12m-10 5h8M17 32c0-6-6-6-6-15a13 13 0 0 1 26 0c0 9-6 9-6 15Z" fill="currentColor" fill-opacity=".19"/><path d="M24 32V21l-5-5m5 5 5-5"/></svg>';
    b.onclick=()=>{mask=flip(mask,i);moves++;paint()};grid.append(b);
 }
 function paint(){
    [...grid.children].forEach((b,i)=>{b.disabled=mask===511;b.setAttribute('aria-pressed',!!(mask&(1<<i)))});
    state.textContent=moves+' 步 · 已亮 '+(mask.toString(2).split('1').length-1)+'/9';
    if(mask===511&&moves>0)best=Math.min(best??moves,moves);
    if(best)state.textContent+=' · 最佳 '+best+' 步';
    msg.textContent=mask===511?text(data.ending):'';
    if(id)try{localStorage.setItem(saveKey,JSON.stringify({mask,moves,best,initial}))}catch{msg.textContent+=' 本机无法保存进度。'}
    area.querySelector('#hint').disabled=mask===511;
 }
 area.querySelector('#hint').onclick=()=>{
    for(let s=1;s<512;s++){
      let m=mask;
      for(let i=0;i<9;i++)if(s&(1<<i))m=flip(m,i);
      if(m===511){msg.textContent='试试第 '+(Math.log2(s&-s)+1)+' 盏灯，从左上角开始，按行计数。';break}
    }
 };
 area.querySelector('#reset').onclick=()=>{mask=initial;moves=0;paint()};
 mask=initial;moves=0;
 if(id)try{
    const saved=JSON.parse(localStorage.getItem(saveKey));
    if(saved?.initial===initial&&num(saved.mask,0,511)&&num(saved.moves,0,1e7)){
       mask=saved.mask;moves=saved.moves;best=num(saved.best,1,1e7)?saved.best:null;
    }
 }catch{}
 paint();
}

}
const css=`
*{box-sizing:border-box}button{border:0;background:none;padding:0;cursor:pointer;font:inherit}
.export{color:#1389cb;margin:12px 12px 0 0;font-size:14px}.export+small{color:#678293}
canvas{display:block;width:100%;border-radius:6px}dialog canvas{max-height:76vh;object-fit:contain}
p{margin:6px 0;font-size:14px;color:#587387;line-height:1.7}section{padding:14px 0}
#art{width:100%;display:block;cursor:zoom-in;position:relative}
#art span{position:absolute;bottom:11px;right:11px;padding:3px 10px;background:#122d48a8;border-radius:18px;color:white;font-size:12px}
dialog{border:0;padding:0;background:transparent;width:min(96vw,850px);max-width:96vw}dialog::backdrop{background:#081f34ed}
dialog button{display:block;margin:15px auto;color:white;padding:8px 24px;border:1px solid #fff6;border-radius:30px}
dialog svg{max-height:75vh}.caption{display:flex;justify-content:space-between;align-items:center}
small{font-size:12px;color:#7a95a6}h3{font-weight:500;color:#148acb;font-size:14px;margin:21px 0 9px}
blockquote{margin:0;border-color:#99d5f8;padding:10px 13px;line-height:1.9}
footer{padding:2px 16px 25px}.play{background:#159fe6;color:white;border-radius:30px;width:46px;height:46px;flex:none}
.wave{display:flex;align-items:center;gap:2px;height:54px;flex:1}.wave i{background:#cce9fa;flex:1;border-radius:3px}
.player{display:flex;align-items:center;gap:14px;margin-top:14px}.clock{display:flex;justify-content:space-between;margin-left:60px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:16px auto;width:min(100%,310px);background:#173756;padding:17px;border-radius:9px}
.grid button{aspect-ratio:1;border-radius:7px;background:#254964;color:#7696aa;display:grid;place-items:center}
.grid button[aria-pressed=true]{background:#376181;color:#ffda90}.grid svg{width:55%;height:55%}
.line{display:flex;justify-content:space-between;align-items:center;gap:10px}.line button{color:#1389cb;font-size:14px;padding:6px 0}
#status{color:#306080}button:focus-visible{outline:2px solid #169fe6}


`;
return {labels,titles,create,mount,thumbnail:piece=>piece?.kind==='art'&&valid('art',piece.data)?drawArt(piece.data,.3):null};
})();
