// Original contour meshes, visually referenced to MOSO LowPoly. No third-party editor code is embedded.
(function(){
 'use strict';
 window.gyBuildContourAvatar=function(G,options={}){
 const T=G.THREE,av=new G.Avatar(),cfg=Object.assign({hair:'#359c9c',outfit:'#ead7a5',style:'short',face:'closed',head:100,body:100},options);
 av.kind='preview-lowpoly';av.legLen=.11;
 const mats=[],root=new T.Group(),hips=new T.Group(),body=new T.Group(),head=new T.Group();av.inner.add(root);root.add(hips);hips.add(body,head);
 head.position.y=.57;head.scale.setScalar(cfg.head/100);body.position.y=.20;body.scale.setScalar(cfg.body/100);
 const material=c=>{const m=new T.MeshLambertMaterial({color:c,side:T.DoubleSide});mats.push(m);return m};
 const hair=material(cfg.hair),skin=material('#ffe5ba'),cloth=material(cfg.outfit);
 // Continuous rounded contour volumes, instead of a spherical skull and separate bang slabs.
 function volume(points,parent,mat,z,depth,round=.018){
 const n=points.length,cx=points.reduce((s,p)=>s+p[0],0)/n,cy=points.reduce((s,p)=>s+p[1],0)/n;
 const pos=[],idx=[],rings=[[1,0],[.97,.38],[.87,.85],[.62,1.1]];
 for(const side of [-1,1])for(const [scale,height] of rings)for(const [x,y] of points)pos.push(cx+(x-cx)*scale,cy+(y-cy)*scale,depth/2+side*depth*height/2);
 for(let side=0;side<2;side++)for(let r=0;r<3;r++)for(let k=0;k<n;k++){const a=side*4*n+r*n+k,b=side*4*n+r*n+(k+1)%n,c=a+n,d=b+n;idx.push(a,b,c,b,d,c)}
 const central=points.map(([x,y])=>new T.Vector2(cx+(x-cx)*.62,cy+(y-cy)*.62));
 for(let side=0;side<2;side++)for(const tri of T.ShapeUtils.triangulateShape(central,[]))idx.push(...tri.map(i=>side*4*n+3*n+i));
 for(let i=0;i<idx.length;i+=3){const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3,cross=(pos[b]-pos[a])*(pos[c+1]-pos[a+1])-(pos[b+1]-pos[a+1])*(pos[c]-pos[a]);if(cross*(idx[i]>=4*n?1:-1)<0)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]];}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,mat);mesh.position.z=z;mesh.userData.contourVolume=true;parent.add(mesh);return mesh;
 }
 const back=[[-.34,-.28],[-.39,-.06],[-.385,.16],[-.34,.30],[-.24,.40],[-.09,.45],[.09,.45],[.24,.40],[.34,.30],[.385,.16],[.39,-.06],[.34,-.28],[.16,-.30],[-.16,-.30]];
 if(cfg.style==='bob'){back[0][1]=back[12][1]=back[13][1]=back[11][1]=-.38;}
 volume(back,head,hair,-.16,.22,.016);
 const faceMesh=volume([[-.285,.10],[-.27,.21],[-.16,.28],[0,.30],[.16,.28],[.27,.21],[.285,.10],[.28,-.10],[.24,-.18],[.15,-.235],[0,-.255],[-.15,-.235],[-.24,-.18],[-.28,-.10]],head,skin,-.02,.16,.018);
 const fringe=[[-.37,-.04],[-.39,.14],[-.34,.29],[-.24,.39],[-.09,.44],[.09,.44],[.24,.39],[.34,.29],[.38,.14],[.38,-.08],[.32,-.18],[.28,.00],[.20,.12],[.04,.025],[-.12,-.005],[-.23,-.05],[-.31,-.17]];
 volume(fringe,head,hair,.09,.13,.012);
 // Bridge the crown and both temples through the full depth. Separate closed
 // front/back pillows alone still leave a visible channel between their rims.
 const bridgePos=[],bridgeIndex=[];
 for(let i=0;i<10;i++){const a=back[i+1],b=fringe[i];bridgePos.push(a[0],a[1],-.05,b[0],b[1],.155,b[0],b[1]-.025,.155,a[0],a[1]-.025,-.05);}
 for(let i=0;i<9;i++)for(let j=0;j<4;j++){const a=i*4+j,b=i*4+(j+1)%4,c=a+4,d=b+4;bridgeIndex.push(a,b,c,b,d,c)}
 bridgeIndex.push(0,2,1,0,3,2,36,37,38,36,38,39);
 const bridgeGeometry=new T.BufferGeometry();bridgeGeometry.setAttribute('position',new T.Float32BufferAttribute(bridgePos,3));bridgeGeometry.setIndex(bridgeIndex);bridgeGeometry.computeVertexNormals();const bridge=new T.Mesh(bridgeGeometry,hair);bridge.userData.contourVolume=true;head.add(bridge);
 if(cfg.style==='twin')for(const side of [-1,1]){
 const tail=[[.28,.21],[.43,.23],[.52,.14],[.43,.03],[.52,-.04],[.43,-.13],[.51,-.20],[.40,-.29],[.48,-.35],[.36,-.41],[.30,-.32],[.33,-.20],[.29,-.08],[.32,.04]].map(([x,y])=>[x*side,y]);
 volume(tail,head,hair,-.12,.10,.012);
 }
 volume([[-.03,.10],[-.105,.025],[-.07,.005],[-.09,-.10],[.09,-.10],[.07,.005],[.105,.025],[.03,.10]],body,cloth,-.025,.045,.003);
 const neck=new T.Mesh(new T.CylinderGeometry(.024,.027,.17,10),skin);neck.position.set(0,.13,-.005);body.add(neck);
 const legs=[];for(const side of [-1,1]){const leg=new T.Group();leg.position.set(side*.041,.125,.005);hips.add(leg);const shaft=new T.Mesh(new T.CylinderGeometry(.024,.022,.115,8),skin);shaft.position.y=-.045;leg.add(shaft);const foot=new T.Mesh(new T.SphereGeometry(1,10,6),cloth);foot.scale.set(.030,.019,.044);foot.position.set(0,-.105,.015);leg.add(foot);legs.push(leg);}
 const arms=[];for(const side of [-1,1]){
 const arm=new T.Group();arm.position.set(side*.081,.020,.004);body.add(arm);
 volume([[-.009,.005],[.007,.008],[.047,-.056],[.032,-.062]].map(([x,y])=>[x*side,y]),arm,skin,0,.025,.002);
 volume([[.025,-.055],[.046,-.051],[.062,-.061],[.067,-.082],[.048,-.098],[.023,-.091],[.014,-.075]].map(([x,y])=>[x*side,y]),arm,skin,.003,.035,.003);arms.push(arm);
 }
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=320;const ctx=canvas.getContext('2d');
 function paint(name,open){
 ctx.clearRect(0,0,640,320);ctx.strokeStyle='#645747';ctx.fillStyle='#645747';ctx.lineWidth=9;ctx.lineCap='butt';
 for(const side of [-1,1]){const cx=320+side*172;
 if(name==='normal'){ctx.beginPath();ctx.ellipse(cx,105,13,23,0,0,7);ctx.fill();}
 else{ctx.beginPath();ctx.moveTo(cx-65,103-side*6);ctx.lineTo(cx+65,103+side*6);if(name==='happy'){ctx.moveTo(cx-65,110);ctx.quadraticCurveTo(cx,65,cx+65,110)}ctx.stroke();}
 const blush=ctx.createRadialGradient(cx,160,0,cx,160,77);blush.addColorStop(0,'rgba(222,126,119,.60)');blush.addColorStop(1,'rgba(222,126,119,0)');ctx.fillStyle=blush;ctx.fillRect(cx-80,125,160,75);ctx.fillStyle='#645747';
 }
 ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(300,233);ctx.lineTo(320,222);ctx.lineTo(340,233);ctx.stroke();
 if(open){ctx.fillStyle='#a96668';ctx.beginPath();ctx.ellipse(320,230,12,17,0,0,7);ctx.fill()}
 }
 paint(cfg.face,false);const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 const fm=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false});mats.push(fm);
 // Project every texture vertex onto the skin surface; no floating face plane.
 const faceGeometry=new T.PlaneGeometry(.52,.225,24,12),positions=faceGeometry.attributes.position;
 const ray=new T.Raycaster();head.updateWorldMatrix(true,true);
 for(let i=0;i<positions.count;i++){const x=positions.getX(i),y=positions.getY(i)-.14;ray.set(head.localToWorld(new T.Vector3(x,y,1)),new T.Vector3(0,0,-1));const hit=ray.intersectObject(faceMesh,false)[0];const local=hit?head.worldToLocal(hit.point.clone()):new T.Vector3(x,y,.06);positions.setXYZ(i,x,y,local.z+.001);}
 positions.needsUpdate=true;faceGeometry.computeVertexNormals();const marks=new T.Mesh(faceGeometry,fm);head.add(marks);
 // Place the head joint at the neck, so nodding cannot pull the chin away.
 head.children.forEach(part=>part.position.y+=.24);head.position.y-=.24;
 av.addJoint('hips',hips);av.addJoint('spine',body);av.addJoint('head',head);av.addJoint('armL',arms[0]);av.addJoint('armR',arms[1]);av.addJoint('legL',legs[0]);av.addJoint('legR',legs[1]);av.root3=root;av.mats=mats;
 let last='';av._face=(name,open)=>{const face=name==='normal'?cfg.face:name,key=face+!!open;if(key!==last){paint(face,open);texture.needsUpdate=true;last=key}};
 av.previewInfo={kind:'lowpoly',style:cfg.style,headScale:cfg.head/100,bodyScale:cfg.body/100,triangles:0};root.traverse(o=>{if(o.isMesh)av.previewInfo.triangles+=o.geometry.index?o.geometry.index.count/3:o.geometry.attributes.position.count/3});return av;
 };
})();
