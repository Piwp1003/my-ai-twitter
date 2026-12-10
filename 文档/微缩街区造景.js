/* Rainy-corner art direction, reusable for a town: real silhouettes, muted pigments, warm windows, tiny street life. */
window.gyMakeMicroTown=function(E){
 'use strict';const {T,scene,renderer,bounds,groundY,winM,lampM,roads}=E;
 const glow=[],wet=[],lamps=[],ripples=[],shopLights=[],root=new T.Group();root.name='微缩街区生活细节';scene.add(root);
 let seed=4128;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const lut=new T.DataTexture(new Uint8Array([100,174,222,255]),4,1,T.RedFormat);lut.needsUpdate=true;lut.minFilter=lut.magFilter=T.NearestFilter;
 const materials=new Map(),outlineMat=new T.LineBasicMaterial({color:'#192633',transparent:true,opacity:.43});
 function material(c){const k=String(c);if(!materials.has(k))materials.set(k,new T.MeshToonMaterial({color:c,gradientMap:lut}));return materials.get(k);}
 function mesh(geo,m,x,y,z,g=root,edge=false){const o=new T.Mesh(geo,typeof m==='number'||typeof m==='string'?material(m):m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;g.add(o);if(edge)o.add(new T.LineSegments(new T.EdgesGeometry(geo,26),outlineMat));return o;}
 const cube=new T.BoxGeometry(1,1,1);
 function box(w,h,d,m,x,y,z,g=root,edge=false){const o=mesh(edge?new T.BoxGeometry(w,h,d):cube,m,x,y,z,g,edge);if(!edge)o.scale.set(w,h,d);return o;}
 function cylinder(r,h,m,x,y,z,g=root,n=8){return mesh(new T.CylinderGeometry(r,r,h,n),m,x,y,z,g);}
 function line(a,b,r,c,g=root){const av=new T.Vector3(...a),bv=new T.Vector3(...b),o=cylinder(r,av.distanceTo(bv),c,0,0,0,g);o.position.copy(av).add(bv).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),bv.sub(av).normalize());return o;}
 function tex(w,h,paint){const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;return t;}
 function panel(w,h,texture,x,y,z,g,rot=0,emission=0){const m=new T.MeshStandardMaterial({map:texture,roughness:.85,emissiveMap:texture.userData.microWindows?windowMask(texture):texture,emissive:'#ffdba4',emissiveIntensity:emission,side:T.DoubleSide});if(emission)glow.push(m);const p=mesh(new T.PlaneGeometry(w,h),m,x,y,z,g);p.rotation.y=rot;p.castShadow=false;return p;}
 function windowMask(image){return tex(image.image.width,image.image.height,(c,w,h)=>{c.drawImage(image.image,0,0);const d=c.getImageData(0,0,w,h),a=d.data;for(let i=0;i<a.length;i+=4){const lit=(a[i]===229&&a[i+1]===212)||(a[i]===203&&a[i+1]===187);a[i]=a[i+1]=a[i+2]=lit?255:0;a[i+3]=255;}c.putImageData(d,0,0);});}
function label(text,color='#526f67',bg='#e3dfca',sub=''){return tex(512,128,(c,w,h)=>{c.fillStyle=bg;c.fillRect(0,0,w,h);c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.font='bold 57px "Microsoft YaHei","Yu Gothic",sans-serif';c.fillText(text,w/2,sub?48:64,w-30);if(sub){c.font='18px Arial';c.fillText(sub,w/2,102,w-30);}});}
 const clear=new T.MeshBasicMaterial({color:'#bdded5',transparent:true,opacity:.09,side:T.DoubleSide,depthWrite:false});
 const roofs=['#566f7b','#7c7270','#697c72','#6c7087','#8c7a74'];
 const walls=['#c8c5b3','#bcc8c2','#d5c6b4','#b5bec9','#d8cfbb'];
 function start(x,z,face=[0,1]){const g=new T.Group();g.position.set(x,groundY(x,z),z);g.rotation.y=Math.atan2(face[0],face[1]);scene.add(g);return g;}
 function roof(w,d,y,color,g){
  const rise=Math.min(w,d)*.35;for(const side of [-1,1]){const r=box(w+.65,.15,(d+.65)/2/Math.cos(Math.atan2(rise,d/2)),color,0,y+rise/2,side*(d+.65)/4,g,true);r.rotation.x=side*Math.atan2(rise,d/2);}
  box(w+.75,.17,.2,color,0,y+rise+.04,0,g);for(const side of [-1,1])box(w+.8,.1,.1,'#a0aaa6',0,y-.05,side*(d+.62)/2,g);
  for(let i=0;i<5;i++)for(const side of [-1,1]){const z=side*(d*.08+i*d*.09),yy=y+rise*(1-Math.abs(z)/(d/2))+.12;box(w+.4,.023,.04,'#8d9492',0,yy,z,g);}
 }
 function facade(w,h,color,floors=2){const image=tex(256,256,(c,W,H)=>{c.fillStyle=color;c.fillRect(0,0,W,H);for(let r=0;r<floors;r++)for(let n=0;n<2;n++){const x=25+n*125,y=24+r*118;c.fillStyle='#65787e';c.fillRect(x-4,y-4,78,66);c.fillStyle=(n+r)%3?'#e5d4a0':'#98acaf';c.fillRect(x,y,70,58);c.fillStyle='#697a7a';c.fillRect(x+33,y,4,58);c.fillRect(x,y+28,70,3);c.fillStyle='#bab7a3';c.fillRect(x-4,y+62,80,6);}c.fillStyle='#aaa998';for(let y=0;y<H;y+=12)c.fillRect(0,y,W,1);});image.userData.microWindows=true;return image;}
 function aircon(w,d,y,g){box(.78,.56,.34,'#aeb9b7',w*.31,y,d/2+.2,g,true);const t=tex(128,96,(c,W,H)=>{c.fillStyle='#aab7b7';c.fillRect(0,0,W,H);c.strokeStyle='#687c85';c.lineWidth=6;c.beginPath();c.arc(45,48,31,0,Math.PI*2);c.stroke();for(let y=16;y<80;y+=11){c.beginPath();c.moveTo(8,y);c.lineTo(81,y);c.stroke();}c.fillStyle='#7b9094';c.fillRect(95,15,15,62);});panel(.7,.49,t,w*.31,y,d/2+.375,g);}
 function house(x,z,w,d,h,wall,roofColor,face=[0,1]){
  const g=start(x,z,face),col=walls[Math.floor(rnd()*walls.length)],rf=roofs[Math.floor(rnd()*roofs.length)];g.name='有门廊、窗框与瓦屋顶的住宅';
  box(w+.35,.32,d+.4,'#7b8589',0,.2,0,g,true);box(w,h,d,col,0,.38+h/2,0,g,true);roof(w,d,h+.42,rf,g);
  panel(w-.35,h-.35,facade(w,h,col,h>4.1?2:1),0,.4+h/2,d/2+.022,g,0,.75);
  panel(d-.3,h-.35,facade(d,h,col,h>4.1?2:1),w/2+.022,.4+h/2,0,g,Math.PI/2,.58);
  box(1.13,1.9,.12,'#666a60',-w*.22,1.34,d/2+.12,g,true);box(.16,.035,.035,'#c8bea2',-w*.22+.36,1.32,d/2+.2,g);
  box(1.75,.11,1.02,rf,-w*.22,2.44,d/2+.35,g,true);box(1.6,.15,.7,'#a1a79b',-w*.22,.43,d/2+.35,g);
  aircon(w,d,1.15,g);box(.34,.5,.22,'#8c7770',-w/2+.28,1.27,d/2+.16,g);box(.4,.1,.26,'#687977',-w/2+.28,1.55,d/2+.17,g);
  cylinder(.24,.38,'#9c7c6c',w/2-.25,.63,d/2+.55,g);mesh(new T.IcosahedronGeometry(.4,1),'#637e6a',w/2-.25,1.04,d/2+.55,g);
  if(h>4.2){box(w*.79,.09,.76,'#929c98',0,h*.57,d/2+.4,g);for(const yy of [h*.57+.3,h*.57+.64])box(w*.79,.04,.035,'#77898c',0,yy,d/2+.78,g);for(let n=0;n<5;n++)box(.035,.64,.035,'#77898c',-w*.37+n*w*.185,h*.57+.32,d/2+.78,g);}
  return g;
 }
 function tower(x,z,w,d,h,col,bands=true){
  const g=start(x,z);g.name='带窗框、楼层与屋顶设备的街区楼房';const color=walls[Math.floor(rnd()*walls.length)];box(w,h,d,color,0,h/2+.25,0,g,true);box(w+.3,.24,d+.3,'#6e7e88',0,h+.3,0,g,true);
  const rows=Math.max(2,Math.floor(h/2.7)),cols=Math.max(2,Math.floor(w/1.5));const fac=tex(256,512,(c,W,H)=>{c.fillStyle=color;c.fillRect(0,0,W,H);for(let r=0;r<rows;r++)for(let n=0;n<cols;n++){const xx=12+n*(W-12)/cols,yy=12+r*(H-12)/rows,ww=(W-28)/cols,hh=(H-26)/rows;c.fillStyle='#7e9195';c.fillRect(xx-2,yy-2,ww*.7+4,hh*.65+4);c.fillStyle=(n+r)%4?'#cbbb8e':'#6e8b91';c.fillRect(xx,yy,ww*.7,hh*.65);c.fillStyle='#82948c';c.fillRect(xx+ww*.32,yy,2,hh*.65);}});
  fac.userData.microWindows=true;panel(w-.15,h-.25,fac,0,h/2+.25,d/2+.025,g,0,.8);panel(d-.15,h-.25,fac,w/2+.025,h/2+.25,0,g,Math.PI/2,.6);
  for(let y=3.1;y<h;y+=3.0)box(w+.09,.10,d+.09,'#95a19e',0,y,0,g);
  box(w*.3,1.0,d*.24,'#a6b2ad',-w*.22,h+.9,-d*.17,g,true);cylinder(Math.min(w,d)*.11,.5,'#687f89',w*.25,h+.75,-d*.15,g,12);
  box(w*.39,2.0,.16,'#627c85',0,1.3,d/2+.1,g);box(w*.48,.12,1.15,'#687c83',0,2.44,d/2+.48,g,true);return g;
 }
 function shop(x,z,w,d,h,face,title='日和 MART',type='convenience'){
  const g=start(x,z,face);g.name=title;if(shopLights.length<4){const light=new T.PointLight('#ffd4a0',9,18,2);light.position.set(0,2.7,d*.1);g.add(light);shopLights.push(light);}const tea=type==='tea',eat=type==='eat';const bodyColor=tea?'#bba68c':'#ccd0c1';box(w+.65,.25,d+.65,'#87928f',0,.2,0,g,true);box(w,.22,d,'#e2d7b8',0,.42,0,g);const tile=tex(256,256,(c,W,H)=>{for(let r=0;r<8;r++)for(let n=0;n<8;n++){c.fillStyle=(n+r)%2?'#e4d4ae':'#c8c9b0';c.fillRect(n*32,r*32,31,31);}});const floor=mesh(new T.PlaneGeometry(w-.14,d-.14),new T.MeshStandardMaterial({map:tile,roughness:.8,emissive:'#ba8d59',emissiveIntensity:.14}),0,.55,0,g);floor.rotation.x=-Math.PI/2;
  box(w,h,.16,bodyColor,0,h/2+.5,-d/2,g,true);box(.14,h,d,bodyColor,-w/2,h/2+.5,0,g,true);box(.14,h,d,bodyColor,w/2,h/2+.5,0,g,true);
  for(let row=0;row<2;row++){const sh=box(w*.69,.13,.68,'#a4aaa0',-.2,.65+row*.65,-d*.19,g);for(let n=0;n<8;n++)box(.23,.35,.29,['#baac87','#8fae9b','#bca0a1','#d0bb8b'][n%4],-w*.29+n*w*.08,.91+row*.65,-d*.19,g);}
  box(w*.75,1.6,.5,'#b3c5bd',0,1.4,-d/2+.5,g);const drinks=tex(256,128,(c,W,H)=>{c.fillStyle='#d9dfcc';c.fillRect(0,0,W,H);for(let r=0;r<3;r++)for(let n=0;n<14;n++){c.fillStyle=['#a9b789','#cfb5a0','#8eaaa9','#c3a7ae'][n%4];c.fillRect(n*18+4,r*40+9,10,26);}c.strokeStyle='#819891';c.lineWidth=3;for(let i=0;i<4;i++){c.beginPath();c.moveTo(i*64,0);c.lineTo(i*64,H);c.stroke();}});panel(w*.71,1.45,drinks,0,1.45,-d/2+.77,g,0,1);
  box(w*.25,1.0,d*.48,'#a9967c',-w*.33,1.02,.15,g,true);box(w*.29,.09,d*.53,'#ddcfaf',-w*.33,1.58,.15,g);box(.35,.3,.1,'#4a6871',-w*.31,1.78,.38,g);
  box(w-.14,h*.72,.02,clear,0,h*.43+.5,d/2+.025,g);for(const xx of [-w/2,0,w/2])box(.06,h*.78,.06,'#6c898f',xx,h*.43+.5,d/2+.05,g);
  for(const yy of [.58,h*.8+.5])box(w,.065,.07,'#69868c',0,yy,d/2+.05,g);
  const banner=label(title,tea?'#f0dbad':eat?'#efdfbc':'#438d7b',tea?'#5a655a':eat?'#8c6864':'#d7dfc9',eat?'NOODLES · LATE NIGHT':tea?'TEA HOUSE':'24 HOURS');
  box(w+.4,.65,.4,tea?'#657067':'#dee0cd',0,h+.3,d/2+.14,g,true);panel(w+.3,.57,banner,0,h+.3,d/2+.35,g,0,1.1);
  box(w+.65,.15,1.1,tea?'#506b64':eat?'#917675':'#6e9b8d',0,h+.78,d/2+.05,g,true);box(w+.48,.045,.05,lampM,0,h+.67,d/2+.59,g);box(w*.7,.06,.28,lampM,0,h-.12,0,g);
  box(w+.2,.17,d*.36,'#667c7d',0,h+.8,-d*.33,g,true);for(const xx of [-w/2,w/2])box(.1,.16,d+.2,'#7d918c',xx,h+.8,0,g);
  if(eat||tea)for(const xx of [-w*.36,w*.36]){cylinder(.27,.63,'#b48b78',xx,2.2,d/2+.44,g,10);box(.4,.07,.33,'#4c5f62',xx,2.56,d/2+.44,g);}
  box(.76,1.75,.61,'#7da1a6',w/2+.69,1.12,d/2-.5,g,true);panel(.64,1.23,label('DRINK','#d1e2ca','#76a3a4','つめたい'),w/2+.69,1.3,d/2-.18,g,0,.9);
  for(let i=0;i<2;i++){box(.34,.65,.4,'#aebcb6',w/2-.25-i*.45,.65,d/2+.5,g);box(.27,.1,.35,'#7d9e94',w/2-.25-i*.45,1.0,d/2+.5,g);}
  box(1.65,.025,.53,'#52706a',0,.37,d/2+.48,g);if(eat){for(const xx of [-w*.31,-w*.04]){cylinder(.29,.09,'#ac8b71',xx,.94,d*.18,g);cylinder(.045,.5,'#6e8087',xx,.67,d*.18,g);}panel(1.1,.69,label('麺 600','#ead4a3','#645c4c'),-w*.33,2.1,-d/2+.11,g,0,.22);}aircon(w,d,1.2,g);addGlow(x,z+1,10,8,'#f3b984',.26);return g;
 }
 function tree(x,z,s=1,kind='round'){
  const g=new T.Group();g.position.set(x,groundY(x,z),z);root.add(g);cylinder(.24*s,2.5*s,'#7c7568',0,1.25*s,0,g);
  const cols=kind==='pink'?['#a98f96','#b6a0a2','#948b8b']:['#627a68','#738971','#506d60'];
  if(kind==='pine'){for(let n=0;n<3;n++)mesh(new T.ConeGeometry((1.7-n*.3)*s,2.5*s,7),cols[n],0,(2+n*.95)*s,0,g);}
  else for(let i=0;i<3;i++){const o=mesh(new T.IcosahedronGeometry((i?1.35:1.8)*s,1),cols[i],(i===1?-1:i===2?.9:0)*s,(3.1+(i?-.1:.5))*s,(i===1?.5:-.35)*s,g);if(kind==='willow')o.scale.y=1.6;}
 }
 function temple(x,z,face,title){const g=start(x,z,face);box(12,.8,9,'#8c9186',0,.6,0,g,true);box(8.7,4.2,6,'#9e8872',0,3.1,0,g,true);for(const xx of [-3.7,-1.2,1.2,3.7])box(.26,4.1,.26,'#765d51',xx,3.1,3.15,g);roof(10,7,5.3,'#596a73',g);for(let i=0;i<4;i++)box(7,.2,2.2-i*.35,'#a2a393',0,.2+i*.2,5.2-i*.22,g);panel(3,.55,label(title,'#d4c09a','#655a4a'),0,4.6,3.3,g,0,.3);for(const xx of [-5,5]){cylinder(.23,1.4,'#b8b5a0',xx,1.45,4.5,g);box(.8,.7,.8,'#c0b995',xx,2.35,4.5,g,true);box(1.1,.15,1.1,'#697e7c',xx,2.79,4.5,g);}return g;}
 const moon=new T.DirectionalLight('#a9c5ed',1.2);moon.position.set(bounds.cx-70,110,bounds.cz+50);scene.add(moon);const rim=new T.DirectionalLight('#b39fbb',.4);rim.position.set(bounds.cx+50,70,bounds.cz-70);scene.add(rim);
 const halo=tex(128,128,(c,W,H)=>{const g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#ffffff');g.addColorStop(.35,'#ffffff7f');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,W,H);});
 function addGlow(x,z,w,d,color,opacity=.2){const mm=new T.MeshBasicMaterial({map:halo,color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending});const p=mesh(new T.PlaneGeometry(w,d),mm,x,groundY(x,z)+.41,z);p.rotation.x=-Math.PI/2;p.castShadow=false;wet.push({mesh:p,opacity});return p;}
 function street(){
  const {cx,cz,size}=bounds;box(size+1.0,1.15,size+1.0,'#26384c',cx,-4.05,cz,root,true);box(size+.5,.25,size+.5,'#78858a',cx,-3.37,cz,root,true);
  roads.forEach(([a,b,w],index)=>{const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<10)return;const ang=Math.atan2(dx,dz),nx=-dz/len*(w/2+1),nz=dx/len*(w/2+1);
   for(let step=7;step<len-3;step+=18){const x=a[0]+dx*step/len+nx,z=a[1]+dz*step/len+nz,y=groundY(x,z);cylinder(.09,5.6,'#6f838c',x,y+2.9,z);const lamp=box(1.35,.11,.65,lampM,x,y+5.7,z);lamp.rotation.y=ang;addGlow(x-nx*.45,z-nz*.45,7,9,'#ffbc79',.40);}
   if(index%3===0&&len>18){const x=a[0]+dx*.33,z=a[1]+dz*.33;for(let n=0;n<6;n++){const t=(n-2.5)*.62,o=box(w-.6,.025,.32,'#b7c3c4',x+dx/len*t,groundY(x,z)+.37,z+dz/len*t);o.rotation.y=ang;}}
   if(index%2===0){const x=a[0]+dx*.64,z=a[1]+dz*.64;const p=mesh(new T.CircleGeometry(w*.64,24),new T.MeshStandardMaterial({color:'#859da4',roughness:.18,metalness:.6,transparent:true,opacity:.24,depthWrite:false}),x,groundY(x,z)+.365,z);p.rotation.x=-Math.PI/2;p.scale.y=2.1;wet.push({mesh:p,opacity:.24});const s=addGlow(x,z,2.6,6,index%4?'#8ac4be':'#d6afc1',.16);}
  });
  // A few utility poles and sagging cables connect buildings to streets, instead of decorative floating wires.
  roads.filter((r,i)=>i%5===0).slice(0,7).forEach(([a,b,w])=>{const length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<18)return;const aa=[a[0]+2,groundY(a[0]+2,a[1]+2),a[1]+2],bb=[b[0]+2,groundY(b[0]+2,b[1]+2),b[1]+2];for(const v of [aa,bb]){cylinder(.12,7.5,'#7d8793',v[0],v[1]+3.8,v[2]);box(1.1,.12,.15,'#5a6f7e',v[0],v[1]+7.3,v[2]);for(const dx of [-.43,.43])cylinder(.065,.18,'#b9c7c7',v[0]+dx,v[1]+7.45,v[2]);}for(const offset of [-.4,.4]){const curve=new T.CatmullRomCurve3([new T.Vector3(aa[0]+offset,aa[1]+7.5,aa[2]),new T.Vector3((aa[0]+bb[0])/2+offset,(aa[1]+bb[1])/2+6,(aa[2]+bb[2])/2),new T.Vector3(bb[0]+offset,bb[1]+7.5,bb[2])]);mesh(new T.TubeGeometry(curve,16,.018,4,false),'#283e53',0,0,0);}});
 }
 function weather(wx,night){const dark=night>.4;moon.intensity=dark?1.15:.18;rim.intensity=dark?.38:.12;shopLights.forEach(l=>l.intensity=dark?9:1);glow.forEach(m=>m.emissiveIntensity=dark?.7:.02);wet.forEach(({mesh,opacity})=>{mesh.visible=wx==='rain';mesh.material.opacity=opacity*(dark?1:.55);});renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=dark?1.22:1.06;scene.background=new T.Color(dark?'#121b2e':wx==='sun'?'#cbd8d9':'#9eafb9');scene.fog.color.copy(scene.background);}
 return{house,tower,tree,shop,temple,street,weather,material,root};
};
