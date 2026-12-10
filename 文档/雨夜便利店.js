/* All geometry and texture artwork is local and procedural. No interface, network or app state. */
(()=>{'use strict';
 const T=GY3D.THREE,canvas=document.getElementById('diorama');
 const scene=new T.Scene();scene.background=new T.Color('#101526');
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 const camera=new T.OrthographicCamera(-10,10,10,-10,.1,100);
 const world=new T.Group();world.name='雨夜便利店 · 正方形收藏底座';scene.add(world);
 let seed=70812;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const gradient=new T.DataTexture(new Uint8Array([100,170,220,255]),4,1,T.RedFormat);gradient.needsUpdate=true;gradient.minFilter=T.NearestFilter;gradient.magFilter=T.NearestFilter;
 const mats=new Map();
 function mat(c,glow=0){const key=c+':'+glow;if(!mats.has(key))mats.set(key,new T.MeshToonMaterial({color:c,gradientMap:gradient,emissive:glow?c:'#000000',emissiveIntensity:glow}));return mats.get(key);}
 const metal=new T.MeshStandardMaterial({color:'#50617a',roughness:.35,metalness:.65});
 const edgeMat=new T.LineBasicMaterial({color:'#152033',transparent:true,opacity:.48});
 const glass=new T.MeshBasicMaterial({color:'#b6e7dd',transparent:true,opacity:.105,depthWrite:false,side:T.DoubleSide});
 const warmGlass=new T.MeshBasicMaterial({color:'#ffe5b5',transparent:true,opacity:.08,depthWrite:false,side:T.DoubleSide});
 const palette={wall:'#a9b5bb',trim:'#40566b',cream:'#f4dfbd',green:'#459d89',orange:'#eea478',sidewalk:'#626d83',curb:'#b0b6c6',road:'#30384f',ink:'#202e42'};
 function outline(mesh){const lines=new T.LineSegments(new T.EdgesGeometry(mesh.geometry,25),edgeMat);mesh.add(lines);return mesh;}
 function mesh(geo,material,x,y,z,parent=world,edges=false){const m=new T.Mesh(geo,typeof material==='string'?mat(material):material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);if(edges)outline(m);return m;}
 function box(w,h,d,c,x,y,z,parent=world,edges=false){return mesh(new T.BoxGeometry(w,h,d),c,x,y,z,parent,edges);}
 function cyl(r,h,c,x,y,z,parent=world,n=12){return mesh(new T.CylinderGeometry(r,r,h,n),c,x,y,z,parent);}
 function ball(r,c,x,y,z,parent=world){return mesh(new T.SphereGeometry(r,12,8),c,x,y,z,parent);}
 function line(a,b,r,c,parent=world){const av=new T.Vector3(...a),bv=new T.Vector3(...b),m=cyl(r,av.distanceTo(bv),c,0,0,0,parent,8);m.position.copy(av).add(bv).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),bv.sub(av).normalize());return m;}
 function tube(points,r,c,parent=world){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));return mesh(new T.TubeGeometry(curve,24,r,6,false),c,0,0,0,parent);}
 function texture(w,h,paint){const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());return tex;}
 function texmat(tex,glow=.0){return new T.MeshStandardMaterial({map:tex,roughness:.7,emissiveMap:tex,emissive:'#ffffff',emissiveIntensity:glow,side:T.DoubleSide});}
 function panel(w,h,tex,x,y,z,rot=0,glow=.0,parent=world){const p=mesh(new T.PlaneGeometry(w,h),texmat(tex,glow),x,y,z,parent);p.rotation.y=rot;p.castShadow=false;return p;}
 function words(text,w=512,h=128,color='#f8f0de',bg='#34596b',sub=''){return texture(w,h,(c,W,H)=>{c.fillStyle=bg;c.fillRect(0,0,W,H);c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.font='bold '+Math.floor(H*(sub?.48:.62))+'px "Yu Gothic","Microsoft YaHei",sans-serif';c.fillText(text,W/2,H*(sub?.39:.5),W*.91);if(sub){c.font=Math.floor(H*.16)+'px sans-serif';c.fillText(sub,W/2,H*.8,W*.9);}});}
 function glowDisc(x,z,w,d,color,intensity=.22){const tex=texture(128,128,(c,W,H)=>{const g=c.createRadialGradient(W/2,H/2,0,W/2,H/2,W/2);g.addColorStop(0,'#ffffff');g.addColorStop(.4,'#ffffff80');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,0,W,H);});const m=new T.MeshBasicMaterial({map:tex,color,transparent:true,opacity:intensity,depthWrite:false,blending:T.AdditiveBlending});const p=mesh(new T.PlaneGeometry(w,d),m,x,.063,z);p.rotation.x=-Math.PI/2;p.castShadow=false;return p;}
 function point(c,intensity,x,y,z,d=7){const l=new T.PointLight(c,intensity,d,2);l.position.set(x,y,z);world.add(l);return l;}

 // A complete, bevelled square plinth. Every street and prop stays inside its perimeter.
 const shape=new T.Shape(),half=6.6,corner=.18;shape.moveTo(-half+corner,-half);shape.lineTo(half-corner,-half);shape.quadraticCurveTo(half,-half,half,-half+corner);shape.lineTo(half,half-corner);shape.quadraticCurveTo(half,half,half-corner,half);shape.lineTo(-half+corner,half);shape.quadraticCurveTo(-half,half,-half,half-corner);shape.lineTo(-half,-half+corner);shape.quadraticCurveTo(-half,-half,-half+corner,-half);
 const pedestal=mesh(new T.ExtrudeGeometry(shape,{depth:.4,bevelEnabled:true,bevelSize:.07,bevelThickness:.07,bevelSegments:2,steps:1}),mat('#283147'),0,-.48,0);pedestal.rotation.x=-Math.PI/2;pedestal.name='完整正方形底座';
 box(13.06,.075,13.06,palette.road,0,-.01,0);
 // Tiny recessed brass plate is part of the collectible, not interface chrome.
 panel(2.35,.17,words('雨 の 帰 り 道',768,70,'#d7c1a0','#293147'),-.6,-.28,6.675,0,.1);
 box(9.65,.18,8.05,palette.sidewalk,-1.62,.09,-2.36,world,true);
 box(9.68,.13,.13,palette.curb,-1.62,.15,1.68);box(.13,.13,8.1,palette.curb,3.24,.15,-2.33);
 for(let x=-6.3;x<3.2;x+=.65){box(.012,.008,8.0,'#768097',x,.187,-2.35);}
 for(let z=-6.2;z<1.5;z+=.65)box(9.45,.008,.012,'#768097',-1.6,.188,z);
 // The front street turns along the right side; worn paint sits on the wet asphalt.
 for(let z=2.4;z<6.3;z+=.64)box(1.62,.012,.33,'#cad1d6',2.15,.036,z);
 for(let x=-5.6;x<.9;x+=1.2)box(.6,.012,.045,'#cdbb9d',x,.036,4.2);
 for(let z=-5.6;z<1.2;z+=1.2)box(.045,.012,.6,'#cdbb9d',4.96,.036,z);
 // Painted parking bay, wheel stop and drainage channels.
 for(const x of [-5.6,-2.9])box(.045,.012,1.75,'#c4ced4',x,.038,2.85);
 box(2.75,.012,.045,'#c4ced4',-4.25,.038,3.72);box(1.48,.1,.16,'#bac0ce',-4.25,.09,2.13);
 for(let x=-6.1;x<3.25;x+=.45){box(.4,.015,.18,'#202c40',x,.051,1.93);for(let a=0;a<5;a++)box(.022,.018,.15,'#687487',x-.15+a*.075,.064,1.93);}
 for(let z=-5.8;z<1.7;z+=.45){box(.18,.015,.4,'#202c40',3.48,.05,z);for(let a=0;a<5;a++)box(.15,.018,.022,'#687487',3.48,.064,z-.15+a*.075);}
 const manhole=cyl(.42,.018,'#48556a',-1.1,.051,4.72,world,32);for(let i=-3;i<=3;i++)box(.56,.012,.018,'#798294',-1.1,.066,4.72+i*.075);cyl(.23,.022,'#566178',4.6,.048,1.5,world,24);

 // Store shell, with a deliberately removable-looking cutaway roof section.
 const sx=-.95,sz=-1.52,W=6.8,D=5.25,front=1.105,back=-4.145,left=-4.35,right=2.45;
 box(W,.15,D,'#efe0bf',sx,.29,sz,world,true);
 const tileFloor=texture(512,512,(c,w,h)=>{c.fillStyle='#e3d7b9';c.fillRect(0,0,w,h);for(let i=0;i<8;i++)for(let j=0;j<8;j++){c.fillStyle=(i+j)%2?'#e9e0c9':'#d6d5c2';c.fillRect(i*64+1,j*64+1,62,62);}});
 const floor=mesh(new T.PlaneGeometry(W-.15,D-.15),texmat(tileFloor,.1),sx,.375,sz);floor.rotation.x=-Math.PI/2;
 box(W,2.95,.15,palette.wall,sx,1.84,back,world,true);box(.15,2.95,D,palette.wall,left,1.84,sz,world,true);
 for(const x of [left,right])box(.14,3.25,.23,palette.trim,x,1.99,front,world,true);
 box(W,.37,.18,palette.cream,sx,.55,front);box(.15,.37,D,palette.cream,right,.55,sz);
 // Large clear storefront glass, slender frames and automatic sliding doors.
 for(const [a,b] of [[-4.25,-2.65],[-2.65,-1.05],[-1.05,.36],[.36,1.32],[1.32,2.35]]){
  box(b-a-.035,2.15,.027,glass,(a+b)/2,1.77,front+.012);box(.043,2.2,.06,palette.trim,a,1.76,front+.034);
 }
 box(W,.055,.07,palette.trim,sx,.72,front+.04);box(W,.055,.07,palette.trim,sx,2.84,front+.04);
 for(const z of [front,-.6,-2.3,back])box(.065,2.2,.047,palette.trim,right,1.77,z);
 box(.025,2.15,D-.2,glass,right+.01,1.77,sz);box(.07,.055,D,palette.trim,right+.03,.72,sz);
 box(1.94,.08,.12,'#273e4a',.36,2.88,front+.06);
 for(const x of [-.11,.83]){box(.9,2.2,.035,glass,x,1.7,front+.075);box(.035,2.2,.055,'#486777',x-.45,1.7,front+.09);box(.045,.3,.045,'#d1ded9',x+.32,1.52,front+.11);panel(.29,.12,words('自動ドア',256,80,'#456b69','#e9e7d6'),x,1.16,front+.11);}
 box(1.65,.025,.63,'#3f555d',.35,.213,1.51);for(let i=0;i<12;i++)box(1.53,.005,.014,'#6f7f81',.35,.23,1.25+i*.045);
 // Front and side illuminated fascias, familiar understated three-stripe convenience-store graphics.
 box(W+.5,.69,.45,'#ebe9d7',sx,3.16,front+.14,world,true);
 const sign=texture(1536,200,(c,w,h)=>{c.fillStyle='#e9eddd';c.fillRect(0,0,w,h);c.fillStyle='#4c9c88';c.fillRect(0,0,w,20);c.fillStyle='#e5a16f';c.fillRect(0,h-19,w,11);c.fillStyle='#438d7b';c.fillRect(0,h-8,w,8);c.textBaseline='middle';c.font='bold 100px "Yu Gothic","Microsoft YaHei",sans-serif';c.fillText('日和',105,98);c.font='600 81px Arial';c.fillText('MART',415,103);c.fillStyle='#668e80';c.font='33px Arial';c.fillText('24 HOURS',1130,91);c.font='21px Arial';c.fillText('YOUR NEIGHBORHOOD STORE',940,132);});
 panel(W+.36,.64,sign,sx,3.16,front+.373,0,.9);
 box(.45,.69,D+.22,'#d3dfcf',right+.13,3.16,sz,world,true);panel(D+.12,.64,sign,right+.372,3.16,sz,Math.PI/2,.65);
 box(W+.68,.13,1.23,'#66817f',sx,3.6,front+.1,world,true);box(W+.62,.055,.045,mat('#ffebbb',1.6),sx,3.515,front+.68);
 for(let i=0;i<4;i++)box(.035,.18,.65,'#486269',left+.8+i*1.7,3.44,front+.27);
 // Roof: the rear part is solid, front opening exposes the stocked interior like an architectural model.
 box(W+.3,.18,1.45,'#5b6d7b',sx,3.64,back+.55,world,true);
 for(const x of [left-.08,right+.08])box(.13,.2,D+.2,'#7c8a91',x,3.65,sz,world,true);
 box(W,.085,.12,'#8b999e',sx,3.68,back+.05);
 for(const z of [-2.4,-.76]){box(4.7,.08,.25,'#b2b9aa',-.82,3.04,z);box(4.55,.034,.19,mat('#ffedc6',1.9),-.82,2.98,z);}

 // Packaged goods use instancing: hundreds of individually placed cans, bottles, snacks and cartons.
 const productPools=new Map();
 const packages=['#e5b67c','#c9d78d','#ebaaac','#91c4c0','#cfb2d3','#e6d8b9','#8db4d0'];
 function product(x,y,z,w,h,d,index=0,kind='box'){
  const key=kind+index;if(!productPools.has(key)){const c=packages[index%packages.length],tex=texture(64,128,(ctx,W,H)=>{ctx.fillStyle=c;ctx.fillRect(0,0,W,H);ctx.fillStyle='#fff4dd';ctx.fillRect(3,26,58,53);ctx.fillStyle='#617066';ctx.fillRect(10,38,44,4);ctx.fillRect(17,49,30,3);ctx.fillStyle=index%2?'#6f9f7e':'#df987a';ctx.beginPath();ctx.arc(32,65,11,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f5f0df';ctx.fillRect(5,104,54,7);});productPools.set(key,{geo:kind==='bottle'?new T.CylinderGeometry(.5,.5,1,8):new T.BoxGeometry(1,1,1),material:texmat(tex,.06),items:[]});}
  productPools.get(key).items.push([x,y,z,w,h,d]);
 }
 function shelf(x,z,width=2.28,height=1.38,depth=.54,rows=3){
  box(width,.09,depth,'#b5b8a9',x,.44,z,world,true);for(const xx of [x-width/2+.035,x+width/2-.035])box(.045,height,.035,'#c3c7b7',xx,.43+height/2,z+.1);
  for(let r=0;r<rows;r++){const y=.53+r*.41;box(width,.045,depth,'#e6ddc4',x,y,z);box(width,.065,.035,'#c1d2bd',x,y-.018,z+depth/2);for(let i=0;i<14;i++){const h=.17+rnd()*.12;product(x-width/2+.13+i*(width-.2)/14,y+.025+h/2,z+.07,.10+rnd()*.025,h,.16,i%7,i%5===0?'bottle':'box');if(i%2===0)product(x-width/2+.13+i*(width-.2)/14,y+.025+h/2,z-.12,.12,h,.15,(i+2)%7);}
   for(let j=0;j<5;j++)box(.22,.04,.004,'#fff3b9',x-width/2+.21+j*.44,y-.015,z+depth/2+.019);
  }
 }
 shelf(-1.7,-.55,2.7,1.38,.59,3);shelf(-1.7,-1.95,2.7,1.38,.59,3);
 // Fully stocked chilled cabinet across the rear wall.
 box(4.8,2.38,.67,'#8faba8',-.05,1.56,-3.71,world,true);
 for(let door=0;door<4;door++){const x=-1.84+door*1.2;box(1.12,2.1,.03,mat('#dbe9d2',.34),x,1.62,-3.36);for(let r=0;r<5;r++){box(1.07,.035,.46,'#d4d5bf',x,.69+r*.37,-3.45);for(let n=0;n<7;n++)product(x-.44+n*.145,.81+r*.37,-3.18,.09,.19,.11,(n+r+door)%7,r>2?'bottle':'box');}box(1.13,2.13,.021,glass,x,1.61,-3.08);box(.035,2.15,.035,'#748e89',x-.57,1.62,-3.065);box(.025,.36,.035,'#d1dfd3',x+.42,1.6,-3.04);box(.016,1.99,.016,mat('#fff0c8',1.15),x-.52,1.63,-3.03);}
 panel(4.64,.22,words('COLD DRINKS   ·   お弁当   ·   MILK',1024,80,'#5b7c6f','#e6e5cd'),-.05,2.88,-3.36,0,.5);
 // Checkout with magazines, coffee, hot snacks, register and shopping baskets.
 box(1.4,.86,1.7,'#ae9478',-3.47,.81,-.07,world,true);box(1.55,.09,1.83,'#e2d8b9',-3.47,1.28,-.07,world,true);
 box(.34,.08,.31,'#657779',-3.38,1.38,.43);const screen=box(.39,.3,.055,'#3c5359',-3.38,1.57,.4,world,true);screen.rotation.x=-.22;panel(.31,.19,words('¥  728',256,120,'#b4efc3','#2f5653'),-3.38,1.57,.438,0,.45);
 box(.37,.48,.35,'#edf0dc',-3.56,1.56,-.51,world,true);panel(.2,.13,words('COFFEE',256,100,'#fff6d6','#54635a'),-3.56,1.67,-.32);cyl(.056,.1,'#e9decb',-3.55,1.4,-.29);
 box(.56,.54,.4,'#d2b796',-2.96,1.59,-.4,world,true);box(.51,.44,.025,warmGlass,-2.96,1.61,-.185);for(let i=0;i<4;i++)ball(.07,mat('#eab774',.12),-3.1+(i%2)*.24,1.45+Math.floor(i/2)*.19,-.3);
 box(.7,.74,.3,'#7e978a',-3.96,.76,.96);for(let i=0;i<5;i++){const p=box(.11,.45,.025,packages[i],-4.2+i*.12,1.15,1.00);p.rotation.x=-.19;}
 for(let n=0;n<4;n++){box(.45,.085,.36,'#568681',-2.45,.45+n*.08,.45);for(let i=0;i<5;i++)box(.045,.065,.37,'#2a5c62',-2.63+i*.09,.48+n*.08,.45);}
 // Bentō and onigiri case beside the entrance.
 box(.68,1.11,1.65,'#c2c7b5',1.82,.92,-.15,world,true);for(let r=0;r<3;r++){box(.69,.045,1.57,'#ebe2ca',1.82,.65+r*.34,-.15);for(let n=0;n<5;n++){box(.41,.07,.21,'#4a5d5b',1.81,.71+r*.34,-.74+n*.29);box(.35,.04,.17,'#e7cfab',1.81,.76+r*.34,-.74+n*.29);box(.06,.043,.15,'#7fa486',1.89,.785+r*.34,-.74+n*.29);}}
 box(.021,.86,1.58,glass,2.185,1.12,-.15);panel(.62,.18,words('おにぎり ¥128',512,100,'#638068','#f2dfb7'),1.82,1.56,.69,0,.2);
 // Interior notice, clock, wall trim and a fan. Enough detail to reward close inspection.
 for(const y of [.64,2.78])box(.025,.06,D-.25,'#6e9689',left+.09,y,sz);
 cyl(.205,.035,'#e7e6d0',-3.3,2.63,-4.035,world,32).rotation.x=Math.PI/2;
 line([-3.3,2.63,-3.996],[-3.3,2.76,-3.996],.008,'#34454c');line([-3.3,2.63,-3.99],[-3.18,2.58,-3.99],.008,'#34454c');
 panel(.6,.77,words('新発売',300,400,'#d08864','#f1dfb4','今日のおすすめ'),-3.91,1.87,-4.054);
 for(const p of productPools.values()){const inst=new T.InstancedMesh(p.geo,p.material,p.items.length),dummy=new T.Object3D();p.items.forEach((a,i)=>{dummy.position.set(a[0],a[1],a[2]);dummy.scale.set(a[3],a[4],a[5]);dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);});inst.castShadow=true;inst.receiveShadow=true;inst.name='店内商品';world.add(inst);}

 // Vending machine tucked to the left, with glowing drink display and real individual cans.
 const vx=-5.36,vz=-.42;box(.95,2.03,.69,'#6d879d',vx,1.23,vz,world,true);box(.84,1.82,.035,'#dee2d1',vx,1.27,vz+.36);
 box(.68,1.05,.045,mat('#d6f0db',.8),vx,1.58,vz+.389);
 for(let r=0;r<3;r++)for(let n=0;n<5;n++){cyl(.042,.18,packages[(n+r)%7],vx-.26+n*.13,1.26+r*.3,vz+.432);box(.085,.02,.035,'#71969d',vx-.26+n*.13,1.12+r*.3,vz+.44);}
 box(.62,.15,.04,'#273c52',vx,.59,vz+.41);box(.11,.15,.03,'#334b5e',vx+.29,.88,vz+.423);ball(.025,mat('#9edbd4',1.6),vx+.29,.99,vz+.45);panel(.73,.15,words('つめたい   DRINK',512,100,'#e6f2d8','#5b91a3'),vx,2.19,vz+.39,0,.55);
 // Side alley: external air conditioning, pipes, utility meter, crates and posters.
 box(.78,.73,.4,'#9eadb4',-4.47,.65,-3.25,world,true);const fan=cyl(.25,.045,'#526a7d',-4.47,.66,-3.025,world,24);fan.rotation.x=Math.PI/2;
 for(let n=0;n<9;n++)box(.58,.011,.012,'#bbc8c8',-4.47,.41+n*.065,-2.992);
 tube([[-4.6,.65,-3.41],[-4.72,.65,-3.6],[-4.72,2.6,-3.6],[-4.2,2.6,-3.6]],.033,'#87999f');
 box(.54,.7,.45,'#9faeb0',1.16,4.05,-3.68,world,true);cyl(.2,.035,'#475a6e',1.16,4.42,-3.68,world,24);
 box(.36,.53,.045,'#9caab3',-4.5,1.8,-2.1);for(let i=0;i<2;i++)cyl(.07,.04,'#34485a',-4.5,1.83+i*.13,-2.06).rotation.x=Math.PI/2;
 for(let j=0;j<2;j++){box(.62,.32,.46,'#777864',-5.25,.37+j*.32,-4.53,world,true);for(let n=0;n<5;n++)box(.014,.25,.47,'#9c9a7b',-5.51+n*.13,.38+j*.32,-4.53);}
 // Back wall and alley mouth make the corner feel inhabited without extending the base.
 box(3.1,.84,.18,'#5c6479',-4.71,.6,-5.89,world,true);for(let r=0;r<4;r++)for(let i=0;i<7;i++)box(.39,.013,.018,'#7d8092',-6.07+i*.44+(r%2)*.2,.29+r*.2,-5.786);
 panel(.53,.26,words('路地',256,128,'#e6d8bb','#5e7985'),-5.24,1.17,-5.77,0,.05);
 // A roofed notice board, printed festival and missing-cat notices.
 for(const x of [-4.31,-3.2])box(.045,1.85,.05,'#5c6c77',x,1.1,-5.4);
 box(1.32,1.04,.12,'#7f8b88',-3.76,1.65,-5.4,world,true);box(1.45,.08,.35,'#557174',-3.76,2.24,-5.39);
 panel(.43,.67,words('夏 祭',256,400,'#877c95','#ebdcba','八月の土曜日'),-4.1,1.68,-5.326);panel(.45,.43,words('ねこを探しています',256,230,'#675b64','#d9cfac','お知らせ'),-3.56,1.78,-5.325);
 panel(.62,.83,words('新しい\n毎日',400,600,'#f7edcd','#cd8d8d','STRAWBERRY MILK'),-2.8,1.72,front+.112,0,.05);
 // Umbrella rack, transparent umbrellas, waste sorting bins and a stack of crates.
 const ux=.35,uz=1.88;box(.68,.05,.29,'#405d70',ux,.26,uz);for(const x of [ux-.3,ux+.3])for(const z of [uz-.12,uz+.12])line([x,.28,z],[x,.81,z],.014,'#9db3bc');for(const z of [uz-.12,uz+.12])line([ux-.33,.8,z],[ux+.33,.8,z],.018,'#9db3bc');
 for(let i=0;i<3;i++){const x=ux-.21+i*.2;line([x,.33,uz],[x,1.18+i*.06,uz],.013,'#a8bdc3');tube([[x,1.15+i*.06,uz],[x+.01,1.23+i*.06,uz],[x+.08,1.24+i*.06,uz],[x+.1,1.17+i*.06,uz]],.014,['#e4bbbd','#adc5c6','#566f8c'][i]);const folded=mesh(new T.ConeGeometry(.065,.67,7),new T.MeshBasicMaterial({color:'#a2c9d3',transparent:true,opacity:.44,side:T.DoubleSide}),x,.65,uz);folded.rotation.z=.035;}
 for(let n=0;n<3;n++){const x=1.42+n*.37;box(.33,.7,.42,['#c4ccbf','#bcc7c4','#94aebe'][n],x,.57,1.62,world,true);box(.29,.09,.36,'#78938f',x,.98,1.62);box(.19,.07,.018,'#334d5b',x,.91,1.84);panel(.24,.13,words(['びん','かん','PET'][n],160,90,'#52746b','#d3dfce'),x,.58,1.84);}
 // A finely drawn city bicycle under the left awning, wheels, basket, chain and mudguards.
 function bike(x,z,angle){const g=new T.Group();g.position.set(x,.2,z);g.rotation.y=angle;world.add(g);for(const a of [-.61,.61]){const wheel=mesh(new T.TorusGeometry(.35,.025,6,32),'#2a3848',a,.37,0,g);for(let n=0;n<12;n++){const t=n*Math.PI/6;line([a,.37,0],[a+.33*Math.cos(t),.37+.33*Math.sin(t),0],.005,'#b0bdc5',g);}const mud=mesh(new T.TorusGeometry(.374,.018,5,22,Math.PI),'#acbcc2',a,.37,0,g);mud.rotation.z=0;}
  const a=[-.61,.37,0],b=[-.22,.77,0],c=[.03,.35,0],d=[.35,.86,0],e=[.61,.37,0];for(const [u,v] of [[a,b],[b,c],[c,a],[b,d],[c,d],[d,e]])line(u,v,.022,'#89a7a0',g);line([-.22,.77,0],[-.26,.92,0],.023,'#8da5a5',g);box(.3,.065,.17,'#43535d',-.27,.95,0,g);line(d,[.37,1.07,0],.018,'#b9c8c4',g);line([.37,1.07,-.21],[.37,1.07,.21],.018,'#b9c8c4',g);line([.37,1.07,-.21],[.25,1.05,-.21],.023,'#304454',g);line([.37,1.07,.21],[.25,1.05,.21],.023,'#304454',g);const chain=mesh(new T.TorusGeometry(.105,.018,6,20),'#b6c2bd',.03,.35,.02,g);line([.03,.35,.06],[.13,.25,.12],.018,'#9eadaa',g);box(.14,.025,.09,'#2e404c',.13,.25,.12,g);box(.36,.28,.29,glass,.59,1.0,0,g);for(const yy of [.87,.99,1.13])for(const zz of [-.15,.15])line([.4,yy,zz],[.78,yy,zz],.009,'#a5b8b8',g);for(let i=0;i<5;i++)for(const zz of [-.15,.15])line([.4+i*.095,.87,zz],[.4+i*.095,1.13,zz],.007,'#a5b8b8',g);
 }
 bike(-4.62,1.08,.17);
 // Corner guardrails, bollards, convex road mirror and real street signs.
 function rail(x,z,length,angle=0){const g=new T.Group();g.position.set(x,.19,z);g.rotation.y=angle;world.add(g);for(const a of [-length/2,length/2]){cyl(.046,.89,'#cad0c7',a,.42,0,g);box(.12,.045,.12,'#8f9e9e',a,.025,0,g);}for(const y of [.37,.78])line([-length/2,y,0],[length/2,y,0],.03,'#d0d3c8',g);}
 rail(-.45,2.19,1.24);rail(3.03,-.1,1.45,Math.PI/2);rail(-5.91,4.9,1.0,Math.PI/2);
 for(const x of [3.01,-6.02]){cyl(.065,.68,'#b6c9c8',x,.35,1.9);cyl(.069,.07,mat('#e8c99d',.1),x,.65,1.9);}
 cyl(.035,2.68,'#a8b8bb',3.05,1.53,-1.64);const roadSign=panel(.6,.46,words('止まれ',256,200,'#eee8d3','#a16f7a'),3.05,2.7,-1.61,0,.05);box(.65,.045,.05,'#c9c8b4',3.05,2.94,-1.64);
 cyl(.036,2.4,'#b18776',-5.9,1.38,-2.85);const mirror=mesh(new T.SphereGeometry(.32,24,12,0,Math.PI*2,0,Math.PI/2),new T.MeshStandardMaterial({color:'#95b1bf',roughness:.2,metalness:.8}),-5.9,2.64,-2.84);mirror.rotation.x=Math.PI/2;const rim=mesh(new T.TorusGeometry(.324,.025,7,32),'#c7977e',-5.9,2.64,-2.84);
 // Two utility poles with crossarms, ceramic insulators, cable sag and transformer.
 const poles=[[-5.85,-5.45],[5.78,-4.35]];
 for(const [x,z] of poles){cyl(.105,6.4,'#687280',x,3.38,z,world,12);cyl(.125,.6,'#89918e',x,.49,z);box(.075,.2,.02,'#d8d9c3',x,2.5,z+.11);for(const y of [5.88,6.38]){box(.83,.07,.09,'#4b596d',x,y,z);for(const dx of [-.34,.34]){cyl(.047,.15,'#b0c1c4',x+dx,y+.09,z);cyl(.06,.024,'#c3cfcd',x+dx,y+.15,z);}}
  box(.03,.7,.03,'#9ca5aa',x-.15,4.1,z);for(let a=0;a<3;a++)line([x-.16,3.9+a*.2,z-.06],[x+.16,3.9+a*.2,z-.06],.013,'#a9b0ad');}
 cyl(.19,.55,'#99a6ac',5.57,5.1,-4.35,world,12);tube([[5.57,5.39,-4.35],[5.52,5.68,-4.35],[5.77,5.9,-4.35]],.024,'#39465a');
 for(const dx of [-.32,0,.32])tube([[-5.85+dx,6.52,-5.45],[-.1+dx,5.77,-4.95],[5.78+dx,6.52,-4.35]],.015,'#253044');
 tube([[5.76,5.92,-4.35],[4.32,5.05,-3.2],[2.55,3.88,-2.95]],.019,'#273447');
 // Warm street lamp with a cyan edge reflected in the violet street.
 const lx=4.65,lz=2.68;cyl(.07,4.15,'#566d80',lx,2.12,lz);cyl(.15,.2,'#74888d',lx,.15,lz);tube([[lx,3.96,lz],[lx,4.37,lz],[lx-.28,4.53,lz],[lx-.68,4.53,lz]],.055,'#607989');box(.68,.1,.32,'#718b92',lx-.55,4.52,lz);box(.52,.034,.22,mat('#ffda9c',2.4),lx-.55,4.455,lz);
 point('#ffda9f',12,lx-.55,4.19,lz,8);glowDisc(lx-.6,lz,3.6,3.6,'#e9b07d',.3);

 // Stylized wet reflections: soft pools, stretched colored light and sharp broken specular strokes.
 const wet=new T.MeshStandardMaterial({color:'#667d92',transparent:true,opacity:.24,roughness:.16,metalness:.55,depthWrite:false});
 function puddle(x,z,rx,rz){const s=new T.Shape();for(let i=0;i<=20;i++){const a=i/20*Math.PI*2,r=.83+rnd()*.17;const xx=Math.cos(a)*rx*r,zz=Math.sin(a)*rz*r;if(!i)s.moveTo(xx,zz);else s.lineTo(xx,zz);}const m=mesh(new T.ShapeGeometry(s),wet,x,.059,z);m.rotation.x=-Math.PI/2;m.castShadow=false;return m;}
 for(const p of [[-.9,3.1,1.5,.55],[-4.4,5.24,1.3,.65],[4.55,-1.2,.65,1.05],[.42,5.6,1.1,.42],[5.7,4.9,.55,.8],[-5.5,2.94,.6,.36]])puddle(...p);
 glowDisc(-1.2,2.2,7.4,3.0,'#f8c487',.32);glowDisc(-5.3,.8,1.9,2.3,'#81c7e0',.23);glowDisc(3.0,-.3,2.9,5.4,'#74baa7',.23);
 const reflections=new T.Group();reflections.name='路面破碎霓虹倒影';world.add(reflections);
 for(let i=0;i<76;i++){const z=2.12+rnd()*3.86,x=-4.2+rnd()*6.4,w=.12+rnd()*.62;const color=i%5===0?'#85c5c0':i%4===0?'#edc2a7':'#bba99c';box(w,.007,.013+rnd()*.035,new T.MeshBasicMaterial({color,transparent:true,opacity:(.11+rnd()*.22)*(1-(z-2)/6)}),x,.072,z,reflections);}
 for(let i=0;i<20;i++)box(.1+rnd()*.4,.006,.025,new T.MeshBasicMaterial({color:'#86b5b7',transparent:true,opacity:.22}),3.7+rnd()*2.3,.073,-3.1+rnd()*5.1,reflections);
 // Rain rings on the open street, animated gently with seeded timing.
 const ripples=[];for(let i=0;i<18;i++){const x=i<12?-5.9+rnd()*11.6:3.7+rnd()*2.2,z=i<12?2.4+rnd()*3.7:-4.9+rnd()*6.8;const ring=mesh(new T.RingGeometry(.14,.153,28),new T.MeshBasicMaterial({color:'#a8c8d1',transparent:true,opacity:.15,depthWrite:false,side:T.DoubleSide}),x,.079,z);ring.rotation.x=-Math.PI/2;ring.castShadow=false;ripples.push({ring,phase:rnd()});}
 // Rain is confined to this tiny world rather than a full-screen filter.
 const rainCount=550,rainPositions=new Float32Array(rainCount*6),drops=[];for(let i=0;i<rainCount;i++)drops.push({x:(rnd()-.5)*12.7,y:rnd()*8.3,z:(rnd()-.5)*12.7,speed:3.0+rnd()*2.8,length:.10+rnd()*.16});
 const rainGeo=new T.BufferGeometry();rainGeo.setAttribute('position',new T.BufferAttribute(rainPositions,3));const rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:'#c2d0e1',transparent:true,opacity:.28,depthWrite:false}));rain.frustumCulled=false;world.add(rain);
 // A few frozen drops at the awning edge are bright enough to catch the shop light.
 for(let i=0;i<10;i++){const x=left+.25+i*.7;const drop=ball(.017,mat('#c6e1d9',.4),x,3.48,front+.7);drop.scale.y=2.1;}

 // Night palette: blue ambient, gentle moon rim, warm interior and restrained neon sources.
 scene.add(new T.HemisphereLight('#aec3ed','#51485c',.92));scene.add(new T.AmbientLight('#a4a9d3',.18));
 const moon=new T.DirectionalLight('#b4c8f4',1.25);moon.position.set(-7,12,7);moon.castShadow=true;moon.shadow.mapSize.set(1024,1024);moon.shadow.camera.left=-10;moon.shadow.camera.right=10;moon.shadow.camera.top=10;moon.shadow.camera.bottom=-10;moon.shadow.normalBias=.035;moon.shadow.bias=-.0004;world.add(moon);
 const rimLight=new T.DirectionalLight('#967da9',.65);rimLight.position.set(7,6,-7);world.add(rimLight);
 point('#ffd19a',8.5,-1.0,2.85,-1.65,8);point('#ffd4a3',5.0,-3.0,2.45,.35,5);point('#ffdfad',4.5,1.25,2.4,-.5,5);point('#f5c28a',4.5,-1.0,3.12,1.9,7);point('#9cdbda',3.0,-5.3,1.25,.1,4);

 // Orbit, 360-degree horizontal rotation, vertical orbit, pan and pinch all work without visible controls.
 const view={theta:.68,phi:1.02,zoom:1,target:new T.Vector3(0,1.95,0)},pointers=new Map();let gesture=null,lastTime=0,frameId=0;
 function updateCamera(){const r=25;camera.position.set(view.target.x+r*Math.sin(view.phi)*Math.sin(view.theta),view.target.y+r*Math.cos(view.phi),view.target.z+r*Math.sin(view.phi)*Math.cos(view.theta));camera.lookAt(view.target);camera.zoom=view.zoom;camera.updateProjectionMatrix();}
 function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);const aspect=w/h,extent=Math.max(9.1,9.1/aspect);camera.left=-extent*aspect;camera.right=extent*aspect;camera.top=extent;camera.bottom=-extent;updateCamera();}
 function centroid(){const p=[...pointers.values()];return{x:p.reduce((a,v)=>a+v.x,0)/p.length,y:p.reduce((a,v)=>a+v.y,0)/p.length,d:p.length>1?Math.hypot(p[1].x-p[0].x,p[1].y-p[0].y):0};}
 function anchor(){if(!pointers.size){gesture=null;return;}gesture={...centroid(),theta:view.theta,phi:view.phi,zoom:view.zoom,target:view.target.clone(),pan:[...pointers.values()].some(p=>p.button===2||p.shift)};}
 canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,button:e.button,shift:e.shiftKey});anchor();});
 canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId);pointers.set(e.pointerId,{...old,x:e.clientX,y:e.clientY});const p=centroid();if(pointers.size>1){view.zoom=T.MathUtils.clamp(gesture.zoom*p.d/Math.max(gesture.d,1),.58,3.6);pan(p.x-gesture.x,p.y-gesture.y);}else if(gesture.pan)pan(p.x-gesture.x,p.y-gesture.y);else{view.theta=gesture.theta-(p.x-gesture.x)*.006;view.phi=T.MathUtils.clamp(gesture.phi-(p.y-gesture.y)*.005,.18,1.48);}updateCamera();});
 function pan(dx,dy){const scale=(camera.top-camera.bottom)/(innerHeight*view.zoom),rightV=new T.Vector3().setFromMatrixColumn(camera.matrix,0),upV=new T.Vector3().setFromMatrixColumn(camera.matrix,1);view.target.copy(gesture.target).addScaledVector(rightV,-dx*scale).addScaledVector(upV,dy*scale);view.target.x=T.MathUtils.clamp(view.target.x,-4,4);view.target.y=T.MathUtils.clamp(view.target.y,-.5,5);view.target.z=T.MathUtils.clamp(view.target.z,-4,4);}
 for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{pointers.delete(e.pointerId);anchor();});
 canvas.addEventListener('contextmenu',e=>e.preventDefault());canvas.addEventListener('wheel',e=>{e.preventDefault();view.zoom=T.MathUtils.clamp(view.zoom*Math.exp(-e.deltaY*.001),.58,3.6);updateCamera();},{passive:false});
 canvas.addEventListener('dblclick',()=>{view.theta=.68;view.phi=1.02;view.zoom=1;view.target.set(0,1.95,0);updateCamera();});
 canvas.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')view.theta-=.12;else if(e.key==='ArrowRight')view.theta+=.12;else if(e.key==='ArrowUp')view.phi=Math.max(.18,view.phi-.08);else if(e.key==='ArrowDown')view.phi=Math.min(1.48,view.phi+.08);else if(e.key==='+'||e.key==='=')view.zoom=Math.min(3.6,view.zoom*1.1);else if(e.key==='-')view.zoom=Math.max(.58,view.zoom/1.1);else return;e.preventDefault();updateCamera();});
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function render(time){frameId=requestAnimationFrame(render);if(document.hidden)return;const dt=Math.min(.04,(time-lastTime)/1000||.016);lastTime=time;
  for(let i=0;i<rainCount;i++){const d=drops[i];if(!reduced){d.y-=d.speed*dt;const stop=d.x>left&&d.x<right&&d.z>back&&d.z<front+.7?3.72:.1;if(d.y<stop)d.y=8.1;}const j=i*6;rainPositions[j]=d.x;rainPositions[j+1]=d.y;rainPositions[j+2]=d.z;rainPositions[j+3]=d.x-.025;rainPositions[j+4]=d.y+d.length;rainPositions[j+5]=d.z-.015;}
  rainGeo.attributes.position.needsUpdate=true;
  ripples.forEach(({ring,phase})=>{const t=reduced?.4:(time*.00036+phase)%1;ring.scale.setScalar(.2+t*2.1);ring.material.opacity=(1-t)*.21;});
  renderer.render(scene,camera);
 }
 addEventListener('resize',resize);addEventListener('pagehide',()=>{cancelAnimationFrame(frameId);renderer.dispose();});resize();requestAnimationFrame(render);
 window.__rainyCorner={scene,camera,renderer,world,view,updateCamera,resize,products:[...productPools.values()].reduce((n,p)=>n+p.items.length,0),ready:true};
})();
